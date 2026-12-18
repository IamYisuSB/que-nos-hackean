import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction } from "@hle/shared";
import rawCase from "../../../cases/lunes-negro.json" with { type: "json" };
import { computeScore, createInitialState, reduce, replay } from "./index.ts";

const caseData: CaseData = caseSchema.parse(rawCase);
const PC = "pc-lucia";
const a = (type: ActionType, target: string | undefined, at: number): GameAction => (target ? { type, target, at } : { type, at });
const isolate = (at: number) => a("ISOLATE", PC, at);
const clean = (at: number) => [a("SCAN", PC, at), a("QUARANTINE", "ransomware-2", at + 1000)];
const report = (at: number) => a("REPORT_INCIDENT", PC, at);
const spreadEntries = (actions: GameAction[]) => replay(caseData, actions).state.scoreLog.filter((e) => e.reason.includes("saltó"));

describe("caso 4: lunes negro", () => {
  test("empieza con el equipo cifrado y la partida en juego", () => {
    const state = createInitialState(caseData);
    expect(state.machines[PC]!.status).toBe("encrypted");
    expect(reduce(caseData, state, a("TICK", undefined, 1000)).state.status).toBe("playing");
  });

  test("ruta correcta: cortar, investigar, limpiar, restaurar la copia buena y avisar", () => {
    const { state } = replay(caseData, [
      isolate(10_000),
      a("VIEW_FILE_PROPERTIES", "file-etiqueta", 20_000),
      ...clean(30_000),
      a("RESTORE_BACKUP", "backup-viernes", 90_000),
      report(100_000),
    ]);
    expect(state.status).toBe("won");
    expect([...state.objectivesDone].sort()).toEqual(["clean", "isolate", "origin", "recover", "report"]);
    expect(computeScore(caseData, state)).toBe(1000 + 100);
  });

  test("ruta incorrecta: sin cortar la red en 60 segundos, el virus salta una sola vez y resta", () => {
    expect(spreadEntries([a("TICK", undefined, 59_999)])).toHaveLength(0);
    expect(spreadEntries([a("TICK", undefined, 60_000), a("TICK", undefined, 70_000), isolate(80_000)])).toHaveLength(1);
    // También sin TICK: el tiempo se calcula con la hora de la siguiente acción.
    expect(spreadEntries([isolate(61_000)])).toHaveLength(1);
  });

  test("con el equipo aislado o el virus en cuarentena no hay salto ni avisos de red", () => {
    expect(spreadEntries([isolate(10_000), a("TICK", undefined, 90_000)])).toHaveLength(0);
    expect(spreadEntries([...clean(10_000), a("TICK", undefined, 90_000)])).toHaveLength(0);
    const { effects } = replay(caseData, [isolate(10_000), a("TICK", undefined, 90_000)]);
    expect(effects.filter((e) => e.type === "NOTIFY")).toHaveLength(0);
  });

  test("ruta incorrecta: estropear las dos copias buenas pierde el caso", () => {
    const { state } = replay(caseData, [
      isolate(10_000),
      a("RESTORE_BACKUP", "backup-viernes", 20_000),
      a("RESTORE_BACKUP", "backup-jueves", 30_000),
    ]);
    expect(state.status).toBe("lost");
  });

  test("la copia del jueves recupera, pero resta por perder trabajo", () => {
    const { state } = replay(caseData, [isolate(10_000), ...clean(20_000), a("RESTORE_BACKUP", "backup-jueves", 30_000), report(40_000)]);
    expect(state.status).toBe("won");
    expect(computeScore(caseData, state)).toBe(1000 - 150 + 100);
  });

  test("las copias posteriores a la infección están cifradas", () => {
    const { state } = replay(caseData, [isolate(10_000), ...clean(20_000), a("RESTORE_BACKUP", "backup-lunes", 30_000)]);
    expect(state.machines[PC]!.status).toBe("encrypted");
    expect(computeScore(caseData, state)).toBe(1000 - 150);
  });

  test("con el virus ya en cuarentena se pueden ver sus propiedades, pero no abrirlo", () => {
    const { state } = replay(caseData, [...clean(1000), a("VIEW_FILE_PROPERTIES", "file-etiqueta", 5000)]);
    expect(state.objectivesDone).toContain("origin");
    expect(reduce(caseData, state, a("OPEN_FILE", "file-etiqueta", 6000)).effects[0]!.type).toBe("REJECTED");
  });

  test("el chat guía el primer paso que falta, aunque se salte alguno", () => {
    const said = (actions: GameAction[]) => replay(caseData, actions).state.messages.map((m) => m.text);
    const start = a("TICK", undefined, 500);
    expect(said([start]).at(-1)).toContain("Paso 1");
    // Primero investiga y luego corta la red: no se repite el paso 2.
    const skipped = said([start, a("VIEW_FILE_PROPERTIES", "file-etiqueta", 2000), isolate(3000)]);
    expect(skipped.filter((t) => t.includes("Paso 2"))).toHaveLength(0);
    expect(skipped.at(-1)).toContain("Paso 3");
    // Con el virus en cuarentena se marca su paso y llega el de la copia, sin decir la hora.
    const cleaned = said([start, isolate(1000), a("VIEW_FILE_PROPERTIES", "file-etiqueta", 2000), ...clean(3000)]);
    expect(replay(caseData, [start, isolate(1000), ...clean(3000)]).state.objectivesDone).toContain("clean");
    expect(cleaned.at(-1)).toContain("Paso 4");
    expect(cleaned.at(-1)).not.toMatch(/\d{1,2}:\d{2}/);
    // Sin mirar las Propiedades (opcional), al recuperar los archivos pasa al último paso.
    const recovered = said([start, isolate(1000), ...clean(2000), a("RESTORE_BACKUP", "backup-viernes", 5000)]);
    expect(recovered.at(-1)).toContain("Último paso");
  });

  test("al terminar la partida ya no llegan guías", () => {
    const { state, effects } = reduce(
      caseData,
      replay(caseData, [isolate(1000), ...clean(2000), a("RESTORE_BACKUP", "backup-viernes", 5000)]).state,
      report(6000),
    );
    expect(state.status).toBe("won");
    expect(effects.filter((e) => e.type === "MESSAGE").map((e) => (e.type === "MESSAGE" ? e.text : ""))).toEqual([
      "Recibido. Aviso a todos: nadie abre «etiquetas» de paquetes.",
    ]);
  });

  test("las pistas siguen el orden del trabajo", () => {
    // Antes de nada pasa un TICK, como en la partida: con él llega la guía del primer paso.
    const hint = (actions: GameAction[]) => replay(caseData, [a("TICK", undefined, 500), ...actions, a("USE_HINT", undefined, 50_000)]).state.messages.at(-1)!.text;
    expect(hint([])).toContain("aísla");
    expect(hint([isolate(1000)])).toContain("Propiedades");
    expect(hint([isolate(1000), a("VIEW_FILE_PROPERTIES", "file-etiqueta", 2000), ...clean(3000)])).toContain("15:41");
  });
});

test("un caso con salto a otro equipo tiene que decir cuánto resta", () => {
  const { spread: _, ...scoring } = rawCase.scoring;
  expect(caseSchema.safeParse({ ...rawCase, scoring }).success).toBe(false);
});
