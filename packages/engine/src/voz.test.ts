import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction } from "@hle/shared";
import rawCase from "../../../cases/la-voz-del-jefe.json" with { type: "json" };
import { callTranscript, computeScore, pendingReplies, replay, verifyRun } from "./index.ts";

const caseData: CaseData = caseSchema.parse(rawCase);
/** Convierte una lista de [acción, objetivo] en acciones separadas un segundo. */
const run = (...steps: [ActionType, string?][]): GameAction[] => steps.map(([type, target], i) => (target ? { type, target, at: (i + 1) * 1000 } : { type, at: (i + 1) * 1000 }));
const state = (...steps: [ActionType, string?][]) => replay(caseData, run(...steps)).state;
const score = (...steps: [ActionType, string?][]) => computeScore(caseData, state(...steps));

const callPaco: [ActionType, string][] = [["CALL", "contact-paco"], ["HANG_UP", "call-paco"]];
const callEspiga: [ActionType, string][] = [["CALL", "contact-espiga"], ["HANG_UP", "call-espiga"]];
const payments: [ActionType, string][] = [["REJECT_PAYMENT", "pay-gold"], ["REJECT_PAYMENT", "pay-espiga"], ["APPROVE_PAYMENT", "pay-luz"]];
const report: [ActionType, string] = ["REPORT_INCIDENT", "pc-1"];
const finalCall: [ActionType, string][] = [["REPLY", "final-word"], ["REPLY", "final-hair"], ["REPLY", "final-doors"], ["HANG_UP", "call-final"]];

describe("caso 6: la voz del jefe", () => {
  test("ruta correcta: comprobar, resolver los pagos, avisar y plantar cara al hacker", () => {
    const actions = run(...callPaco, ...callEspiga, ...payments, report, ...finalCall);
    const result = verifyRun(caseData, actions, { wallClockMs: 60_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.score).toBe(1100);
  });

  test("la última llamada solo entra cuando todo lo demás está hecho", () => {
    expect(state(...callPaco, ...callEspiga, ...payments).call).toBeNull();
    expect(state(...callPaco, ...callEspiga, ...payments, report).call).toMatchObject({ id: "call-final", incoming: true });
  });

  test("ruta incorrecta: pagar resta mucho, pero el banco puede pararlo", () => {
    const paid = state(["APPROVE_PAYMENT", "pay-gold"]);
    expect(paid.payments["pay-gold"]).toBe("approved");
    expect(score(["APPROVE_PAYMENT", "pay-gold"])).toBe(600);
    const stopped = state(["APPROVE_PAYMENT", "pay-gold"], ["CALL", "contact-banco"], ["HANG_UP", "call-stop"]);
    expect(stopped.payments["pay-gold"]).toBe("stopped");
    expect(stopped.everScammed).toBe(true);
    // Vale también para un segundo pago: la regla se repite.
    const twice = state(["APPROVE_PAYMENT", "pay-gold"], ["CALL", "contact-banco"], ["HANG_UP", "call-stop"], ["APPROVE_PAYMENT", "pay-espiga"], ["CALL", "contact-banco"], ["HANG_UP", "call-stop"]);
    expect(twice.payments["pay-espiga"]).toBe("stopped");
  });

  test("cada llamada de comprobación marca su propia tarea, pero devolver la llamada falsa no", () => {
    expect(state(...callPaco).objectivesDone).toEqual(["verify-paco"]);
    expect(state(...callEspiga).objectivesDone).toEqual(["verify-espiga"]);
    expect(state(["CALL", "recent-voice"], ["HANG_UP", "call-back"]).objectivesDone).toEqual([]);
  });

  test("Lucía explica cada paso cuando toca, en orden y una sola vez", () => {
    const steps = (...a: [ActionType, string?][]) => state(...a).messages.flatMap((m) => m.text.match(/Paso \d/)?.[0] ?? []);
    expect(steps(...callPaco)).toEqual(["Paso 1", "Paso 2"]);
    expect(steps(...callPaco, ...callPaco)).toEqual(["Paso 1", "Paso 2"]);
    expect(steps(...callPaco, ...callEspiga, ...payments, report)).toEqual(["Paso 1", "Paso 2", "Paso 3", "Paso 4", "Paso 5"]);
    // Si alguien se adelanta, no se le pide lo que ya ha hecho.
    expect(steps(...callEspiga, ...callPaco)).toEqual(["Paso 1", "Paso 3"]);
  });

  test("con dinero en camino no se gana", () => {
    const s = state(...callPaco, ...callEspiga, ["APPROVE_PAYMENT", "pay-gold"], ["REJECT_PAYMENT", "pay-espiga"], ["APPROVE_PAYMENT", "pay-luz"], report);
    expect(s.objectivesDone).not.toContain("payments");
    expect(s.call).toBeNull();
  });

  test("rechazar un pago auténtico resta, pero se puede aprobar después", () => {
    expect(score(["REJECT_PAYMENT", "pay-luz"], ["APPROVE_PAYMENT", "pay-luz"])).toBe(925);
  });

  test("si no compruebas nada, vuelve a llamar metiendo prisa", () => {
    const at = (ms: number, ...before: GameAction[]) => replay(caseData, [...before, { type: "TICK", at: ms }]);
    expect(at(74_999).state.call).toBeNull();
    expect(at(75_000).state.call).toMatchObject({ id: "call-rush", incoming: true });
    expect(at(75_000).effects.some((e) => e.type === "CALL_IN")).toBe(true);
    expect(at(75_000, ...run(...callPaco)).state.call).toBeNull();
  });

  test("una respuesta mala resta y deja volver a elegir; no se puede colgar a medias", () => {
    const before: [ActionType, string][] = [...callPaco, ...callEspiga, ...payments, report];
    const wrong = state(...before, ["REPLY", "final-word-leak"], ["HANG_UP", "call-final"]);
    expect(wrong.call).toMatchObject({ step: 0, replies: ["final-word-leak"] });
    expect(computeScore(caseData, wrong)).toBe(1100 - 75);
    expect(pendingReplies(caseData, wrong.call!)).toHaveLength(3);
    expect(callTranscript(caseData, wrong.call!).map((l) => l.from)).toEqual(["voice", "alex", "voice"]);
    expect(state(...before, ["REPLY", "final-word-leak"], ...finalCall).status).toBe("won");
  });

  test("no se puede responder fuera de lugar ni llamar dos veces a la vez", () => {
    const rejected = (...steps: [ActionType, string?][]) => replay(caseData, run(...steps)).effects.some((e) => e.type === "REJECTED");
    expect(rejected(["REPLY", "final-doors"])).toBe(true);
    expect(rejected(["CALL", "contact-paco"], ["CALL", "contact-lucia"])).toBe(true);
    expect(rejected(["CALL", "contact-paco"], ["HANG_UP", "call-final"])).toBe(true);
  });
});

test("cada pregunta de una llamada tiene una sola respuesta buena", () => {
  const broken = structuredClone(rawCase) as any;
  broken.calls.find((c: any) => c.id === "call-rush").steps[0].replies[0].ok = true;
  expect(caseSchema.safeParse(broken).success).toBe(false);
});
