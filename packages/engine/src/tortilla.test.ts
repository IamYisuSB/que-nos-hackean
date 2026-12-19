import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/tortilla-al-descubierto.json" with { type: "json" };
import { replay, verifyRun } from "./index.ts";

const caseData: CaseData = caseSchema.parse(rawCase);
type Step = [ActionType, (string | undefined)?, number?];
/** Acciones separadas un segundo, salvo que se indique el momento exacto (tercer valor, en ms). */
const run = (...steps: Step[]): GameAction[] => {
  let at = 0;
  return steps.map(([type, target, when]) => {
    at = when ?? at + 1000;
    return target ? { type, target, at } : { type, at };
  });
};
const play = (...steps: Step[]) => replay(caseData, run(...steps));
const state = (...steps: Step[]) => play(...steps).state;

const PACO_ASKS = 50_000;
/** Encontrar Seguridad, cortar la red, limpiar y recuperar. */
const rescue: Step[] = [
  ["INSPECT_PROGRAM", "seguridad"],
  ["ENABLE_PROGRAM", "seguridad"],
  ["ISOLATE", "pc-1"],
  ["SCAN", "pc-1"],
  ["QUARANTINE", "tortilla-locker"],
  ["RESTORE_BACKUP", "backup-viernes"],
];
const stopPaco: Step[] = [["TICK", undefined, PACO_ASKS], ["CHAT_REPLY", "paco-pay-ok"]];
const finish: Step[] = [["UNINSTALL_PROGRAM", "tortillaguard"], ["REPORT_INCIDENT", "pc-1"], ["REPORT_DATA_LEAK", "pc-1"]];

describe("caso 12: la tortilla al descubierto", () => {
  test("es el último nivel del tomo 2 y acaba con el final de la croqueta de boletus", () => {
    expect(volumeOf(caseData.difficulty)).toBe(2);
    expect(caseData.finale).toBe("croqueta-boletus");
  });

  test("ruta correcta: encontrar Seguridad, cortar la red, recuperar, echar a la tortilla y avisar de todo", () => {
    const actions = run(...rescue, ...stopPaco, ...finish);
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    // 1000 + avisar del incidente (100). Empieza infectado: no hay extra por caso limpio.
    expect(result.ok && result.score).toBe(1100);
  });

  test("Seguridad empieza apagada y con otro nombre, y se puede volver a activar", () => {
    const seguridad = caseData.programs!.find((p) => p.id === "seguridad")!;
    expect(seguridad.disguise).toBe("Optimizador Croquetil");
    expect(state().programs.seguridad).toEqual({ active: false, removed: false });
    const s = state(["ENABLE_PROGRAM", "seguridad"]);
    expect(s.programs.seguridad!.active).toBe(true);
    expect(s.messages.at(-1)!.text).toContain("Optimizador Croquetil");
  });

  test("TortillaGuard no se deja desinstalar hasta que hay un antivirus de verdad", () => {
    const { effects, state: s } = play(["UNINSTALL_PROGRAM", "tortillaguard"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: caseData.programs!.find((p) => p.id === "tortillaguard")!.uninstallRequiresText! });
    expect(s.programs.tortillaguard!.removed).toBe(false);
    const after = state(["ENABLE_PROGRAM", "seguridad"], ["UNINSTALL_PROGRAM", "tortillaguard"]);
    expect(after.programs.tortillaguard).toEqual({ active: false, removed: true });
  });

  test("al irse, la tortilla manda saludos a su jefe en el grupo, Diego dice que él no ha sido y vuelve la croqueta de boletus", () => {
    const { effects } = play(["ENABLE_PROGRAM", "seguridad"], ["UNINSTALL_PROGRAM", "tortillaguard"]);
    const group = effects.filter((e) => e.type === "MESSAGE" && e.group).map((e) => e.type === "MESSAGE" && e.from);
    expect(group).toEqual(["tortilla", "diego", "boletus"]);
    expect(effects).toContainEqual(expect.objectContaining({ type: "MESSAGE", from: "tortilla", text: expect.stringContaining("Saludos a mi jefe… el de verdad") }));
    expect(effects).toContainEqual(expect.objectContaining({ type: "MESSAGE", from: "diego", sticker: "not-me" }));
    expect(effects).toContainEqual(expect.objectContaining({ type: "MESSAGE", from: "boletus", text: expect.stringContaining("BOLETUS") }));
  });

  test("los programas del sistema no se pueden desinstalar, y la nube caducada no se activa", () => {
    expect(play(["UNINSTALL_PROGRAM", "correo"]).effects).toContainEqual({ type: "REJECTED", reason: "Correo es parte del sistema: no se puede desinstalar." });
    expect(play(["ENABLE_PROGRAM", "nube"]).effects).toContainEqual({ type: "REJECTED", reason: "CroqNube Copias: no se puede activar. Licencia caducada en 2024: no ha hecho copias desde entonces." });
  });

  test("sin avisar de la fuga no se gana, aunque los archivos ya estén recuperados", () => {
    const s = state(...rescue, ...stopPaco, ["UNINSTALL_PROGRAM", "tortillaguard"], ["REPORT_INCIDENT", "pc-1"]);
    expect(s.status).toBe("playing");
    expect(s.machines["pc-1"]!.status).toBe("recovered");
    expect(s.objectivesDone).not.toContain("report");
  });

  test("la copia del sábado ya estaba cifrada", () => {
    const s = state(["ENABLE_PROGRAM", "seguridad"], ["SCAN", "pc-1"], ["QUARANTINE", "tortilla-locker"], ["RESTORE_BACKUP", "backup-sabado"]);
    expect(s.backups["backup-sabado"]!.corrupted).toBe(true);
    expect(s.scoreLog.at(-1)).toMatchObject({ reason: "Restauraste una copia infectada" });
  });

  test("pagar el rescate pierde la partida", () => {
    const s = state(["PAY_RANSOM", "pc-1"]);
    expect(s.status).toBe("lost");
    expect(s.failReason).toContain("pagaste a la tortilla");
  });

  test("si nadie frena a Paco, paga él y se pierde", () => {
    expect(state(["TICK", undefined, PACO_ASKS], ["CHAT_REPLY", "paco-pay-yes"]).status).toBe("lost");
    const late = state(["TICK", undefined, PACO_ASKS], ["TICK", undefined, PACO_ASKS + 90_000]);
    expect(late.status).toBe("lost");
    expect(late.failReason).toContain("nadie frenó a Paco");
  });

  test("si el equipo sigue conectado, la tortilla termina de llevarse los datos y se pierde", () => {
    const s = state(["TICK", undefined, 150_000]);
    expect(s.status).toBe("lost");
    expect(s.failReason).toContain("nóminas");
    // Cortando la red a tiempo, no pasa.
    const safe = state(["ENABLE_PROGRAM", "seguridad"], ["ISOLATE", "pc-1"], ["TICK", undefined, 150_000]);
    expect(safe.failReason).toBeNull();
  });

  test("la queja de Marta por la red lenta llega al grupo, no al chat de Paco", () => {
    const marta = state(["TICK", undefined, 30_000]).messages.find((m) => m.from === "marta" && m.text.includes("pedales"));
    expect(marta?.group).toBe(true);
  });

  test("solo se puede avisar una vez de la fuga", () => {
    const { effects } = play(["REPORT_DATA_LEAK", "pc-1"], ["REPORT_DATA_LEAK", "pc-1"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: "Ya has avisado de la fuga de datos." });
  });
});
