import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction } from "@hle/shared";
import rawCase from "../../../cases/correo-sospechoso.json" with { type: "json" };
import { computeScore, createInitialState, type GameEffect, reduce, replay } from "./index.ts";

const caseData: CaseData = caseSchema.parse(rawCase);
const a = (type: ActionType, target: string | undefined, at: number): GameAction => (target ? { type, target, at } : { type, at });
const effectTypes = (effects: GameEffect[]) => effects.map((e) => e.type);

/** Pasos comunes del caso 1. */
const openAttachment = (at: number) => a("OPEN_FILE", "file-invoice", at);
const contain = (at: number) => [a("ISOLATE", "pc-1", at), a("SCAN", "pc-1", at + 1000), a("QUARANTINE", "ransomware-1", at + 2000)];

describe("caso 1: el correo sospechoso", () => {
  test("el archivo del caso es válido", () => {
    expect(caseSchema.safeParse(rawCase).success).toBe(true);
  });

  test("ruta perfecta: inspeccionar y reportar sin infectarse", () => {
    const { state, effects } = replay(caseData, [
      a("OPEN_EMAIL", "mail-phish", 1000),
      a("INSPECT_SENDER", "mail-phish", 2000),
      a("VIEW_FILE_PROPERTIES", "file-invoice", 3000),
      a("REPORT_EMAIL", "mail-phish", 4000),
    ]);
    expect(state.status).toBe("won");
    expect(state.signalsFound).toEqual(["sig-urgency", "sig-domain", "sig-extension"]);
    expect(computeScore(caseData, state)).toBe(1000 + 100 + 200);
    expect(effectTypes(effects)).toContain("CASE_ENDED");
  });

  test("abrir el adjunto infecta el equipo y resta puntos", () => {
    const { state, effects } = replay(caseData, [openAttachment(1000)]);
    expect(state.machines["pc-1"]!.status).toBe("infected");
    expect(effectTypes(effects)).toContain("INFECTED");
    expect(computeScore(caseData, state)).toBe(1000 - 150);
  });

  test("si no se hace nada, el ransomware cifra los archivos a los 45 segundos", () => {
    let { state } = replay(caseData, [openAttachment(1000)]);
    let r = reduce(caseData, state, a("TICK", undefined, 45_999));
    expect(r.state.machines["pc-1"]!.status).toBe("infected");
    r = reduce(caseData, r.state, a("TICK", undefined, 46_000));
    state = r.state;
    expect(state.machines["pc-1"]!.status).toBe("encrypted");
    expect(effectTypes(r.effects)).toContain("ENCRYPTED");
    expect(computeScore(caseData, state)).toBe(1000 - 150 - 300);
  });

  test("los síntomas aparecen con el tiempo, uno a uno", () => {
    const { effects } = replay(caseData, [openAttachment(0), a("TICK", undefined, 20_000)]);
    const symptoms = effects.filter((e) => e.type === "NOTIFY" || e.type === "MESSAGE");
    expect(symptoms).toHaveLength(2); // error del documento (2 s) y mensaje de Paco (15 s)
  });

  test("tras el cifrado, Paco guía el rescate solo si la amenaza sigue activa", () => {
    const guide = (actions: Parameters<typeof replay>[1]) =>
      replay(caseData, actions).state.messages.some((m) => m.text.includes("plan de rescate"));
    expect(guide([openAttachment(0), a("TICK", undefined, 48_000)])).toBe(true);
    expect(guide([openAttachment(0), ...contain(10_000), a("TICK", undefined, 48_000)])).toBe(false);
  });

  test("los stickers llegan con el mensaje al chat y a los efectos", () => {
    const { state, effects } = replay(caseData, [a("REPORT_EMAIL", "mail-phish", 1000)]);
    expect(state.messages.at(-1)!.sticker).toBe("reported");
    expect(effects.find((e) => e.type === "MESSAGE")).toMatchObject({ sticker: "reported" });
  });

  test("contener a tiempo: aislar, analizar, cuarentena y avisar", () => {
    const { state } = replay(caseData, [openAttachment(1000), ...contain(10_000), a("REPORT_INCIDENT", "pc-1", 15_000)]);
    expect(state.machines["pc-1"]!.status).toBe("contained");
    expect(state.status).toBe("won");
    expect(computeScore(caseData, state)).toBe(1000 - 150 + 100);
  });

  test("reportar con el equipo ya infectado: Paco explica que falta limpiar, y limpiando se gana", () => {
    const reported = replay(caseData, [openAttachment(1000), a("REPORT_EMAIL", "mail-phish", 3000)]);
    expect(reported.state.objectivesDone).toContain("report");
    expect(reported.state.status).toBe("playing");
    expect(reported.state.messages.at(-1)!.text).toContain("ve a Seguridad");
    const cleaned = replay(caseData, [openAttachment(1000), a("REPORT_EMAIL", "mail-phish", 3000), ...contain(5000)]);
    expect(cleaned.state.status).toBe("won");
  });

  test("no se puede poner en cuarentena sin analizar antes", () => {
    const { state, effects } = replay(caseData, [openAttachment(1000), a("QUARANTINE", "ransomware-1", 2000)]);
    expect(state.threats["ransomware-1"]!.removed).toBe(false);
    expect(effectTypes(effects)).toContain("REJECTED");
  });

  test("recuperar tras el cifrado: limpiar y restaurar una copia anterior", () => {
    const { state } = replay(caseData, [
      openAttachment(1000),
      a("TICK", undefined, 92_000),
      ...contain(100_000),
      a("RESTORE_BACKUP", "backup-lunes", 105_000),
      a("REPORT_EMAIL", "mail-phish", 110_000),
    ]);
    expect(state.machines["pc-1"]!.status).toBe("recovered");
    expect(state.status).toBe("won");
    expect(computeScore(caseData, state)).toBe(1000 - 150 - 300 + 100);
  });

  test("restaurar sin limpiar estropea la copia buena y la partida se pierde", () => {
    const { state, effects } = replay(caseData, [
      openAttachment(1000),
      a("TICK", undefined, 92_000),
      a("RESTORE_BACKUP", "backup-lunes", 95_000),
    ]);
    expect(state.backups["backup-lunes"]!.corrupted).toBe(true);
    expect(state.machines["pc-1"]!.status).toBe("lost");
    expect(state.status).toBe("lost");
    expect(effects.at(-1)).toEqual({ type: "CASE_ENDED", outcome: "lost" });
  });

  test("la copia de hoy está infectada: no recupera nada", () => {
    const { state } = replay(caseData, [
      openAttachment(1000),
      a("TICK", undefined, 92_000),
      ...contain(100_000),
      a("RESTORE_BACKUP", "backup-hoy", 105_000),
    ]);
    expect(state.machines["pc-1"]!.status).toBe("encrypted");
    expect(state.status).toBe("playing");
  });

  test("pagar el rescate cuesta puntos y no devuelve los archivos", () => {
    const { state } = replay(caseData, [openAttachment(1000), a("TICK", undefined, 92_000), a("PAY_RANSOM", "pc-1", 95_000)]);
    expect(state.paidRansom).toBe(true);
    expect(state.machines["pc-1"]!.status).toBe("encrypted");
    expect(computeScore(caseData, state)).toBe(1000 - 150 - 300 - 400);
  });

  test("terminar el caso con el equipo infectado cuenta como derrota", () => {
    const { state } = replay(caseData, [openAttachment(1000), a("FINISH", undefined, 5000)]);
    expect(state.status).toBe("lost");
  });

  test("las pistas dependen de la situación y cuestan puntos", () => {
    let r = reduce(caseData, createInitialState(caseData), a("USE_HINT", undefined, 1000));
    expect(r.state.messages.at(-1)!.text).toContain("remitente");
    r = reduce(caseData, replay(caseData, [openAttachment(500)]).state, a("USE_HINT", undefined, 1000));
    expect(r.state.messages.at(-1)!.text).toContain("aísla");
    expect(computeScore(caseData, r.state)).toBe(1000 - 150 - 50);
  });

  test("cada regla se dispara una sola vez: abrir dos veces no penaliza dos veces", () => {
    const { state } = replay(caseData, [openAttachment(1000), openAttachment(2000)]);
    expect(computeScore(caseData, state)).toBe(1000 - 150);
  });

  test("reportar un correo legítimo no gana el caso, pero Paco lo explica", () => {
    const { state } = replay(caseData, [a("REPORT_EMAIL", "mail-paco", 1000)]);
    expect(state.status).toBe("playing");
    expect(state.messages.at(-1)!.text).toContain("es mío");
  });

  test("la puntuación nunca baja de 0", () => {
    const hints = Array.from({ length: 30 }, (_, i) => a("USE_HINT", undefined, 1000 + i));
    const { state } = replay(caseData, [openAttachment(500), ...hints, a("TICK", undefined, 92_000), a("PAY_RANSOM", "pc-1", 93_000)]);
    expect(computeScore(caseData, state)).toBeGreaterThanOrEqual(0);
  });
});

describe("reglas generales del motor", () => {
  test("rechaza acciones fuera de orden sin cambiar el estado", () => {
    const s1 = reduce(caseData, createInitialState(caseData), a("TICK", undefined, 5000)).state;
    const r = reduce(caseData, s1, a("OPEN_FILE", "file-invoice", 1000));
    expect(r.state).toBe(s1);
    expect(effectTypes(r.effects)).toEqual(["REJECTED"]);
  });

  test("rechaza objetivos que no existen", () => {
    const r = reduce(caseData, createInitialState(caseData), a("OPEN_EMAIL", "no-existe", 1000));
    expect(effectTypes(r.effects)).toEqual(["REJECTED"]);
  });

  test("no modifica el estado que recibe", () => {
    const initial = createInitialState(caseData);
    const copy = structuredClone(initial);
    reduce(caseData, initial, openAttachment(1000));
    expect(initial).toEqual(copy);
  });

  test("tras terminar, no acepta más acciones", () => {
    const { state } = replay(caseData, [a("REPORT_EMAIL", "mail-phish", 1000)]);
    const r = reduce(caseData, state, openAttachment(2000));
    expect(r.state.status).toBe("won");
    expect(effectTypes(r.effects)).toEqual(["REJECTED"]);
  });

  test("repetir las mismas acciones da siempre el mismo resultado", () => {
    const actions = [openAttachment(1000), a("TICK", undefined, 92_000), ...contain(95_000), a("RESTORE_BACKUP", "backup-lunes", 99_000)];
    expect(replay(caseData, actions).state).toEqual(replay(caseData, actions).state);
  });

  test("los TICK no son necesarios para repetir la partida: el tiempo se calcula con `at`", () => {
    const withTicks = [openAttachment(1000), a("TICK", undefined, 50_000), a("TICK", undefined, 92_000), a("ISOLATE", "pc-1", 95_000)];
    const withoutTicks = withTicks.filter((x) => x.type !== "TICK");
    const s1 = replay(caseData, withTicks).state;
    const s2 = replay(caseData, withoutTicks).state;
    expect(s2.machines).toEqual(s1.machines);
    expect(computeScore(caseData, s2)).toBe(computeScore(caseData, s1));
  });
});

describe("validación de casos", () => {
  test("rechaza dominios reales", () => {
    const bad = structuredClone(rawCase);
    bad.emails[0]!.from.address = "alguien@gmail.com";
    expect(caseSchema.safeParse(bad).success).toBe(false);
  });

  test("rechaza referencias a cosas que no existen", () => {
    const bad = structuredClone(rawCase);
    bad.rules[0]!.when.target = "archivo-fantasma";
    const result = caseSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  test("rechaza IP públicas", () => {
    const bad = structuredClone(rawCase);
    bad.initialState.machines[0]!.ip = "8.8.8.8";
    expect(caseSchema.safeParse(bad).success).toBe(false);
  });
});
