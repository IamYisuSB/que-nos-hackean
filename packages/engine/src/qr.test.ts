import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/qr-cafeteria.json" with { type: "json" };
import { visibleAccessLog } from "./access.ts";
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

const PHOTO_ARRIVES = 30_000;
const LUCIA_ASKS = 100_000;
const DEADLINE = LUCIA_ASKS + 90_000;
const checkAndReport: Step[] = [
  ["TICK", undefined, PHOTO_ARRIVES],
  ["INSPECT_LINK", "qr-real"],
  ["INSPECT_LINK", "qr-fake"],
  ["REPORT_LINK", "qr-fake"],
];
const luciaWarned: Step[] = [["TICK", undefined, LUCIA_ASKS], ["CHAT_REPLY", "warn-lucia-ok"]];

describe("caso 8: el QR de la cafetería", () => {
  test("es el segundo nivel del tomo 2", () => {
    expect(volumeOf(caseData.difficulty)).toBe(2);
  });

  test("ruta correcta: mirar los QR, reportar el falso, avisar a Lucía y notificar", () => {
    const actions = run(...checkAndReport, ...luciaWarned, ["REPORT_INCIDENT", "pc-1"]);
    const result = verifyRun(caseData, actions, { wallClockMs: 180_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    // 1000 + avisar del incidente (100) + sin infección (100).
    expect(result.ok && result.score).toBe(1200);
  });

  test("la foto llega al grupo a su hora y sus QR no se pueden tocar antes", () => {
    const { effects } = play(["INSPECT_LINK", "qr-fake"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: "El enlace no existe." });
    expect(play(["TICK", undefined, PHOTO_ARRIVES - 1]).effects).not.toContainEqual(expect.objectContaining({ photo: "cartel-cafeteria" }));
    // Lucía la manda al grupo: el mensaje lleva la foto.
    const arrived = play(["TICK", undefined, PHOTO_ARRIVES]);
    expect(arrived.state.messages.at(-1)).toMatchObject({ from: "lucia", group: true, photo: "cartel-cafeteria" });
    expect(play(["TICK", undefined, PHOTO_ARRIVES], ["INSPECT_LINK", "qr-fake"]).effects).not.toContainEqual(expect.objectContaining({ type: "REJECTED" }));
  });

  test("mirar el QR de la pegatina cumple el objetivo y encuentra la señal", () => {
    const s = state(["TICK", undefined, PHOTO_ARRIVES], ["INSPECT_LINK", "qr-fake"]);
    expect(s.objectivesDone).toContain("check-qr");
    expect(s.signalsFound).toContain("sig-sticker");
  });

  test("TortillaGuard da el QR trampa por bueno, lo apunta y Paco pregunta", () => {
    const s = state(["TICK", undefined, PHOTO_ARRIVES], ["AV_CHECK_LINK", "qr-fake"]);
    expect(s.linksAvChecked).toEqual(["qr-fake"]);
    expect(s.avLog.at(-1)!.text).toBe("Analizado wifi-labaguette.cafeteria-login.example: ✔ QR seguro");
    expect(s.prompts["tell-paco"]).toBeDefined();
    expect(s.signalsFound).toContain("sig-av");
  });

  test("reportar el QR auténtico resta puntos y no se puede reportar dos veces", () => {
    const s = state(["TICK", undefined, PHOTO_ARRIVES], ["REPORT_LINK", "qr-real"]);
    expect(s.scoreLog.at(-1)).toMatchObject({ reason: "Reportaste el QR auténtico de la cafetería", delta: -150 });
    const { effects } = play(["TICK", undefined, PHOTO_ARRIVES], ["REPORT_LINK", "qr-fake"], ["REPORT_LINK", "qr-fake"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: "Ya lo has reportado." });
  });

  test("abrir la página del QR trampa es peligroso, y el antivirus la da por segura", () => {
    const s = state(["TICK", undefined, PHOTO_ARRIVES], ["CLICK_LINK", "qr-fake"]);
    expect(s.scoreLog.at(-1)).toMatchObject({ delta: -150 });
    expect(s.avLog.at(-1)!.text).toContain("✔ segura");
  });

  test("si nadie avisa a Lucía, da su contraseña: aparece el acceso raro y hay que proteger su cuenta", () => {
    const s = state(...checkAndReport, ["TICK", undefined, LUCIA_ASKS], ["TICK", undefined, DEADLINE]);
    expect(s.status).toBe("playing");
    // «Avisa a Lucía» ya no se puede hacer: se cambia por «protege su cuenta».
    expect(s.objectivesHidden).toContain("warn-lucia");
    expect(s.accounts.lucia!.compromisedAt).toBe(DEADLINE);
    expect(s.scoreLog.at(-1)).toMatchObject({ reason: "Dieron la contraseña de Lucía Pérez", delta: -200 });
    expect(s.objectivesShown).toContain("protect-lucia");
    // Paco avisa en cuanto pasa, pero no dice dónde hay que tocar.
    expect(s.messages.some((m) => m.from === "paco" && m.text.includes("rápido"))).toBe(true);
    expect(s.messages.some((m) => m.from === "paco" && m.text.includes("Cuentas"))).toBe(false);
    // El acceso del intruso sale un poco después.
    expect(visibleAccessLog(caseData, s).some((e) => e.ip === "203.0.113.58")).toBe(false);
    const later = state(...checkAndReport, ["TICK", undefined, LUCIA_ASKS], ["TICK", undefined, DEADLINE], ["TICK", undefined, DEADLINE + 15_000]);
    expect(visibleAccessLog(caseData, later).some((e) => e.ip === "203.0.113.58")).toBe(true);
  });

  test("si su cuenta sigue abierta 90 segundos después, el intruso se lleva los datos y se pierde", () => {
    const steps: Step[] = [...checkAndReport, ["TICK", undefined, LUCIA_ASKS], ["TICK", undefined, DEADLINE]];
    const lost = state(...steps, ["TICK", undefined, DEADLINE + 90_000]);
    expect(lost.status).toBe("lost");
    expect(lost.failReason).toContain("Lucía");
    // Bloqueada a tiempo, no pasa nada.
    const saved = state(...steps, ["BLOCK_ACCOUNT", "lucia"], ["TICK", undefined, DEADLINE + 90_000]);
    expect(saved.status).toBe("playing");
  });

  test("con la contraseña dada, no se gana hasta bloquear y proteger su cuenta", () => {
    const base: Step[] = [...checkAndReport, ["TICK", undefined, LUCIA_ASKS], ["TICK", undefined, DEADLINE], ["REPORT_INCIDENT", "pc-1"]];
    expect(state(...base).status).toBe("playing");
    const fixed = state(...base, ["BLOCK_ACCOUNT", "lucia"], ["SECURE_ACCOUNT", "lucia"]);
    expect(fixed.status).toBe("won");
  });

  test("decirle que la ponga porque el antivirus dice que es seguro también le roba la cuenta", () => {
    const s = state(["TICK", undefined, LUCIA_ASKS], ["CHAT_REPLY", "warn-lucia-av"]);
    expect(s.accounts.lucia!.compromisedAt).toBe(LUCIA_ASKS + 1000);
    // Ya no hay vuelta atrás: la pregunta se cierra y el plazo no vuelve a robar la cuenta (ni a restar).
    expect(s.prompts["warn-lucia"]!.expired).toBe(true);
    const after = state(["TICK", undefined, LUCIA_ASKS], ["CHAT_REPLY", "warn-lucia-av"], ["TICK", undefined, DEADLINE]);
    expect(after.scoreLog.filter((e) => e.delta === -200)).toHaveLength(1);
  });

  test("no se puede ganar antes de que Lucía pregunte", () => {
    expect(state(...checkAndReport, ["REPORT_INCIDENT", "pc-1"]).status).toBe("playing");
  });

  test("las cuentas que nadie ha dado no hace falta tocarlas", () => {
    const s = state(...checkAndReport, ...luciaWarned);
    expect(s.objectivesShown).not.toContain("protect-lucia");
    expect(s.accounts.lucia!.compromisedAt).toBeNull();
  });

  test("los casos mal escritos no cargan", () => {
    const badEffect = { effect: "COMPROMISE_ACCOUNT", account: "nadie", cost: -10 };
    const prompts = rawCase.chatPrompts.map((p, i) => (i === 0 ? { ...p, deadline: { ...p.deadline!, effects: [badEffect] } } : p));
    expect(caseSchema.safeParse({ ...rawCase, chatPrompts: prompts }).success).toBe(false);
    const rules = [...rawCase.rules, { when: { action: "AV_CHECK_LINK", target: "qr-fake" }, then: [{ effect: "NOTIFY", title: "x", text: "y" }] }];
    expect(caseSchema.safeParse({ ...rawCase, rules, antivirus: undefined }).success).toBe(false);
    const script = rawCase.groupChat.script.map((m) => ("photo" in m ? { ...m, photo: { ...m.photo, image: "foto-de-internet" } } : m));
    expect(caseSchema.safeParse({ ...rawCase, groupChat: { ...rawCase.groupChat, script } }).success).toBe(false);
  });
});
