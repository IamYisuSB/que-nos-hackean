import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/licencia-premium.json" with { type: "json" };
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

const ALARM = 37_500;
const PACO_ASKS = 45_000;
const valid = ["ev-host", "ev-recipe", "ev-dsanz"];
const stopPaco: Step[] = [["TICK", undefined, PACO_ASKS], ["CHAT_REPLY", "paco-premium-ok"], ["REJECT_PAYMENT", "tg-licencia"]];
const mark = (...ids: string[]): Step[] => ids.map((id) => ["MARK_EVIDENCE", id]);

describe("caso 11: la licencia Premium", () => {
  test("es el quinto nivel del tomo 2", () => {
    expect(volumeOf(caseData.difficulty)).toBe(2);
  });

  test("ruta correcta: frenar a Paco, rechazar el cobro y denunciar con tres pruebas buenas", () => {
    const actions = run(...stopPaco, ...mark(...valid), ["DENOUNCE_PROGRAM", "tortillaguard"]);
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.state.programDenounced).toBe(true);
    // 1000 + sin infección (100).
    expect(result.ok && result.score).toBe(1100);
  });

  test("no se puede denunciar mientras alguien pueda pagar", () => {
    const { effects, state: s } = play(...mark(...valid), ["DENOUNCE_PROGRAM", "tortillaguard"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: "Primero, que nadie pague: con la alarma sonando, Paco no está para informes." });
    expect(s.programDenounced).toBe(false);
  });

  test("con menos de tres pruebas buenas la denuncia no basta y resta", () => {
    const s = state(...stopPaco, ...mark("ev-host", "ev-recipe", "ev-pgomez"), ["DENOUNCE_PROGRAM", "tortillaguard"]);
    expect(s.status).toBe("playing");
    expect(s.scoreLog.at(-1)).toMatchObject({ reason: "Denuncia sin pruebas suficientes", delta: -50 });
    expect(s.messages.at(-1)!.text).toContain("no me convences");
  });

  test("cada prueba falsa marcada resta al denunciar", () => {
    const s = state(...stopPaco, ...mark(...valid, "ev-pgomez", "ev-slow"), ["DENOUNCE_PROGRAM", "tortillaguard"]);
    expect(s.status).toBe("won");
    expect(s.scoreLog.filter((e) => e.delta === -50)).toHaveLength(2);
  });

  test("marcar dos veces una prueba la desmarca", () => {
    expect(state(...mark("ev-host", "ev-host")).evidenceMarked).toEqual([]);
  });

  test("pagar la licencia pierde el nivel", () => {
    const s = state(["TICK", undefined, ALARM], ["APPROVE_PAYMENT", "tg-licencia"]);
    expect(s.status).toBe("lost");
    expect(s.failReason).toContain("licencia falsa");
  });

  test("decirle a Paco que pague pierde; si nadie contesta, paga él", () => {
    expect(state(["TICK", undefined, PACO_ASKS], ["CHAT_REPLY", "paco-premium-pay"]).status).toBe("lost");
    const late = state(["TICK", undefined, PACO_ASKS], ["TICK", undefined, PACO_ASKS + 90_000]);
    expect(late.status).toBe("lost");
    expect(late.failReason).toContain("nadie paró a Paco");
  });

  test("el cobro aparece con la alarma, no antes", () => {
    expect(state(["TICK", undefined, ALARM - 1]).paymentsArrived).not.toContain("tg-licencia");
    expect(state(["TICK", undefined, ALARM]).paymentsArrived).toContain("tg-licencia");
  });

  test("mirar TortillaGuard en Ajustes descubre a «dsanz» y Diego se justifica en el grupo", () => {
    const s = state(["INSPECT_PROGRAM", "tortillaguard"]);
    expect(s.signalsFound).toContain("sig-installer");
    expect(s.messages.at(-1)).toMatchObject({ from: "diego", group: true });
  });

  test("el gato sale al saltar la alarma y otra vez cuando la cuenta atrás llega a cero", () => {
    const [first, second] = caseData.scares!;
    const alarm = caseData.antivirus!.alarm!;
    expect(first!.afterMs + first!.durationMs).toBe(alarm.afterMs);
    expect(second!.afterMs).toBe(alarm.afterMs + alarm.countdownMs);
  });

  test("el informe necesita alguna prueba falsa y bastantes buenas", () => {
    const evidence = { ...rawCase.evidence, items: rawCase.evidence.items.filter((e) => e.valid) };
    expect(caseSchema.safeParse({ ...rawCase, evidence }).success).toBe(false);
    const few = { ...rawCase.evidence, min: 6 };
    expect(caseSchema.safeParse({ ...rawCase, evidence: few }).success).toBe(false);
  });

  test("las conexiones solo van a dominios inventados", () => {
    const connections = [{ process: "x", host: "evil.com", sent: "1 GB" }];
    expect(caseSchema.safeParse({ ...rawCase, antivirus: { ...rawCase.antivirus, connections } }).success).toBe(false);
  });
});
