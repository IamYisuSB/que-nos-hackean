import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/antivirus-nuevo.json" with { type: "json" };
import { computeScore, reduce, replay, verifyRun } from "./index.ts";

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

const LUCIA_ASKS = 120_000;
const checkAndReport: Step[] = [
  ["OPEN_SMS", "sms-real"],
  ["OPEN_SMS", "sms-fake"],
  ["INSPECT_LINK", "link-fake"],
  ["REPORT_SMS", "sms-fake"],
];
const luciaWarned: Step[] = [["TICK", undefined, LUCIA_ASKS], ["CHAT_REPLY", "warn-lucia-ok"]];

describe("caso 7: antivirus nuevo, vida nueva", () => {
  test("es el primer nivel del tomo 2", () => {
    expect(volumeOf(caseData.difficulty)).toBe(2);
    expect(volumeOf(6)).toBe(1);
  });

  test("ruta correcta: mirar el enlace, reportar, avisar a Lucía y notificar", () => {
    const actions = run(...checkAndReport, ...luciaWarned, ["REPORT_INCIDENT", "pc-1"]);
    const result = verifyRun(caseData, actions, { wallClockMs: 180_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    // 1000 + avisar del incidente (100) + sin infección (100).
    expect(result.ok && result.score).toBe(1200);
  });

  test("Lucía pregunta en el grupo a su hora, y no antes", () => {
    expect(state(["TICK", undefined, LUCIA_ASKS - 1]).prompts["warn-lucia"]).toBeUndefined();
    const asked = state(["TICK", undefined, LUCIA_ASKS]);
    expect(asked.prompts["warn-lucia"]).toMatchObject({ openedAt: LUCIA_ASKS, done: false });
    expect(asked.messages.at(-1)).toMatchObject({ from: "lucia", group: true });
  });

  test("contestar antes de que pregunte no vale", () => {
    const { effects } = play(["CHAT_REPLY", "warn-lucia-ok"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: "Esa respuesta no toca ahora." });
  });

  test("la respuesta del jugador y la de Lucía salen en el grupo", () => {
    const s = state(...luciaWarned);
    const group = s.messages.filter((m) => m.group).map((m) => m.from);
    expect(group.slice(-3)).toEqual(["alex", "lucia", "marta"]);
    expect(s.objectivesDone).toContain("warn-lucia");
  });

  test("si nadie avisa a Lucía a tiempo, paga y se pierde", () => {
    const s = state(["TICK", undefined, LUCIA_ASKS], ["TICK", undefined, LUCIA_ASKS + 90_000]);
    expect(s.status).toBe("lost");
    expect(s.failReason).toBe("nadie avisó a Lucía a tiempo y pagó en la página falsa");
  });

  test("decirle que pague hace perder en el acto", () => {
    const s = state(["TICK", undefined, LUCIA_ASKS], ["CHAT_REPLY", "warn-lucia-pay"]);
    expect(s.status).toBe("lost");
    expect(s.failReason).toBe("le dijiste a Lucía que pagara en la página falsa");
  });

  test("fiarlo todo al antivirus resta, pero aún se puede avisar bien", () => {
    const s = state(["TICK", undefined, LUCIA_ASKS], ["CHAT_REPLY", "warn-lucia-av"], ["CHAT_REPLY", "warn-lucia-ok"]);
    expect(computeScore(caseData, s)).toBe(900);
    expect(s.prompts["warn-lucia"]!.done).toBe(true);
    expect(state(["TICK", undefined, LUCIA_ASKS], ["CHAT_REPLY", "warn-lucia-av"], ["CHAT_REPLY", "warn-lucia-av"]).scoreLog).toHaveLength(1);
  });

  test("abrir el enlace falso resta y el antivirus presume de bloquearlo", () => {
    const s = state(["CLICK_LINK", "link-fake"]);
    expect(s.status).toBe("playing");
    expect(computeScore(caseData, s)).toBe(850);
    expect(s.avLog.at(-1)!.text).toContain("bloqueada");
  });

  test("reportar el SMS auténtico resta", () => {
    expect(computeScore(caseData, state(["REPORT_SMS", "sms-real"]))).toBe(850);
  });

  test("el análisis del antivirus «encuentra» 347 amenazas y abre la pregunta de Paco", () => {
    const s = state(["AV_SCAN", "pc-1"]);
    expect(s.avScans).toBe(1);
    expect(s.avLog.at(-1)!.text).toBe("Análisis completo: 347 amenazas eliminadas");
    expect(s.prompts["tell-paco"]).toBeDefined();
    expect(s.objectivesShown).toContain("tell-paco");
    const told = state(["AV_SCAN", "pc-1"], ["CHAT_REPLY", "tell-paco-ok"]);
    expect(told.objectivesDone).toContain("tell-paco");
    expect(told.signalsFound).toContain("sig-av");
    expect(told.messages.at(-1)).toMatchObject({ from: "paco" });
    expect(told.messages.at(-1)!.group).toBeUndefined();
  });

  test("un SMS borrado ya no se puede reportar", () => {
    const { effects } = play(["DELETE_SMS", "sms-fake"], ["REPORT_SMS", "sms-fake"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: "El SMS está borrado." });
  });

  test("un SMS con afterMs llega a su hora, con aviso", () => {
    const later: CaseData = { ...caseData, sms: caseData.sms!.map((m) => (m.id === "sms-fake" ? { ...m, afterMs: 5000 } : m)) };
    const start = replay(later, [{ type: "TICK", at: 1000 }]).state;
    expect(start.smsArrived).toEqual(["sms-real"]);
    expect(reduce(later, start, { type: "OPEN_SMS", target: "sms-fake", at: 2000 }).effects[0]).toMatchObject({ type: "REJECTED" });
    const arrived = reduce(later, start, { type: "TICK", at: 5000 });
    expect(arrived.state.smsArrived).toContain("sms-fake");
    expect(arrived.effects[0]).toMatchObject({ type: "NOTIFY", title: "📱 SMS de 555 8821" });
  });

  test("las preguntas mal escritas no cargan", () => {
    const prompts = caseData.chatPrompts!;
    const twoOk = prompts.map((p, i) => (i === 0 ? { ...p, replies: p.replies.map((r) => ({ ...r, ok: true })) } : p));
    expect(caseSchema.safeParse({ ...rawCase, chatPrompts: twoOk }).success).toBe(false);
    expect(caseSchema.safeParse({ ...rawCase, antivirus: undefined }).success).toBe(true);
    expect(caseSchema.safeParse({ ...rawCase, rules: [...rawCase.rules, { when: { action: "AV_SCAN", target: "pc-1" }, then: [{ effect: "NOTIFY", title: "x", text: "y" }] }], antivirus: undefined }).success).toBe(false);
  });

  test("TortillaGuard sustituye a Seguridad: su análisis lanza también el de verdad (sin amenazas en este nivel)", () => {
    expect(caseData.antivirus?.takesOverSecurity).toBe(true);
    const s = state(["AV_SCAN", "pc-1"], ["SCAN", "pc-1"]);
    expect(s.avScans).toBe(1);
    expect(s.machines["pc-1"]!.scanned).toBe(true);
    expect(Object.values(s.threats).some((t) => t.detected)).toBe(false);
  });

  test("con Seguridad oculta, la guía no puede señalarla", () => {
    const briefing = [...rawCase.briefing, { from: "paco", text: "Mira Seguridad", highlight: "security" }];
    expect(caseSchema.safeParse({ ...rawCase, briefing }).success).toBe(false);
    const visible = { ...rawCase, briefing, antivirus: { ...rawCase.antivirus, takesOverSecurity: false } };
    expect(caseSchema.safeParse(visible).success).toBe(true);
  });
});
