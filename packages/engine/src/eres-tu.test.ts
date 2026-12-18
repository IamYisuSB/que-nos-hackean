import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/eres-tu.json" with { type: "json" };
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

const FIRST_PUSH = 40_000;
const PACO_ASKS = 48_000;
const PREMIUM = 80_000;
const asked: Step = ["TICK", undefined, PACO_ASKS];
const protect: Step[] = [["MFA_DENY", "paco"], ["CHAT_REPLY", "paco-mfa-ok"], ["BLOCK_ACCOUNT", "paco"], ["SECURE_ACCOUNT", "paco"]];

describe("caso 10: ¿Eres tú?", () => {
  test("es el cuarto nivel del tomo 2", () => {
    expect(volumeOf(caseData.difficulty)).toBe(2);
  });

  test("ruta correcta: decir que no, explicárselo a Paco, proteger su cuenta, rechazar el Premium y notificar", () => {
    const actions = run(asked, ...protect, ["TICK", undefined, PREMIUM], ["REJECT_PAYMENT", "tg-premium"], ["REPORT_INCIDENT", "pc-1"]);
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.score).toBe(1200);
  });

  test("no se puede ganar antes de que llegue el cobro de TortillaGuard", () => {
    expect(state(asked, ...protect, ["REPORT_INCIDENT", "pc-1"]).status).toBe("playing");
  });

  test("Paco manda la foto de las croquetas del bar al grupo", () => {
    const s = state(["TICK", undefined, 20_000]);
    expect(s.messages.find((m) => m.photo)).toMatchObject({ from: "paco", group: true, photo: "croquetas-bar" });
  });

  test("las peticiones se repiten cada 8 segundos y paran al bloquear la cuenta", () => {
    expect(state(["TICK", undefined, FIRST_PUSH - 1]).mfa.shown).toBe(0);
    expect(state(["TICK", undefined, FIRST_PUSH + 16_000]).mfa.shown).toBe(3);
    const blocked = state(["TICK", undefined, FIRST_PUSH], ["BLOCK_ACCOUNT", "paco"], ["TICK", undefined, FIRST_PUSH + 40_000]);
    expect(blocked.mfa.shown).toBe(1);
  });

  test("no se puede contestar si no hay ninguna petición pendiente", () => {
    const { effects } = play(["MFA_DENY", "paco"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: "No hay ninguna petición por contestar." });
  });

  test("aprobar la petición deja entrar al intruso: resta y cambia los objetivos", () => {
    const s = state(["TICK", undefined, FIRST_PUSH], ["MFA_APPROVE", "paco"]);
    expect(s.accounts.paco!.compromisedAt).toBe(FIRST_PUSH + 1000);
    expect(s.scoreLog.at(-1)).toMatchObject({ reason: "Aprobaste un inicio de sesión que no era de Paco Gómez", delta: -200 });
    expect(s.objectivesHidden).toContain("deny");
  });

  test("con la cuenta abierta 90 segundos después de aprobar, se pierde; bloqueada a tiempo, no", () => {
    const approved: Step[] = [["TICK", undefined, FIRST_PUSH], ["MFA_APPROVE", "paco"]];
    const lost = state(...approved, ["TICK", undefined, FIRST_PUSH + 1000 + 90_000]);
    expect(lost.status).toBe("lost");
    expect(lost.failReason).toContain("Paco");
    const saved = state(...approved, ["BLOCK_ACCOUNT", "paco"], ["TICK", undefined, FIRST_PUSH + 1000 + 90_000]);
    expect(saved.status).toBe("playing");
  });

  test("decirle a Paco que le dé a «Sí» le roba la cuenta y cierra la pregunta", () => {
    const s = state(asked, ["CHAT_REPLY", "paco-mfa-yes"]);
    expect(s.accounts.paco!.compromisedAt).toBe(PACO_ASKS + 1000);
    expect(s.prompts["paco-mfa"]!.expired).toBe(true);
  });

  test("si nadie contesta a Paco, acaba dándole a «Sí» desde el reloj", () => {
    const s = state(asked, ["TICK", undefined, PACO_ASKS + 90_000]);
    expect(s.accounts.paco!.compromisedAt).toBe(PACO_ASKS + 90_000);
  });

  test("el cobro del Premium aparece a mitad de partida y aceptarlo resta", () => {
    const { effects } = play(["REJECT_PAYMENT", "tg-premium"]);
    expect(effects.some((e) => e.type === "REJECTED")).toBe(true);
    const s = state(["TICK", undefined, PREMIUM], ["APPROVE_PAYMENT", "tg-premium"]);
    expect(s.paymentsArrived).toContain("tg-premium");
    expect(s.scoreLog.some((e) => e.delta === -300)).toBe(true);
  });

  test("mirar quién fabrica TortillaGuard completa el opcional y Paco pregunta", () => {
    const s = state(["INSPECT_PROGRAM", "tortillaguard"], ["CHAT_REPLY", "tell-paco-ok"]);
    expect(s.objectivesDone).toContain("programs");
    expect(s.signalsFound).toContain("sig-vendor");
    expect(s.prompts["tell-paco"]!.done).toBe(true);
  });
});
