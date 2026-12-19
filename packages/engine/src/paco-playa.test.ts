import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/paco-en-la-playa.json" with { type: "json" };
import { accountLock, lockedAccounts, replay, safetyIssues, siemEvents, verifyRun } from "./index.ts";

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

const LUCIA = 30_000;
const DIEGO = 60_000;
const PACO_BREACH = 180_000;
const harden: Step[] = [
  ["FORCE_PASSWORD_RESET", "mruiz"],
  ["FORCE_PASSWORD_RESET", "pgomez"],
  ["FORCE_PASSWORD_RESET", "cocina"],
  ["FORCE_PASSWORD_RESET", "jlopez"],
  ["ENABLE_MFA", "pgomez"],
  ["ENABLE_MFA", "mruiz"],
  ["ENABLE_MFA", "cocina"],
  ["ENABLE_MFA", "jlopez"],
  ["ENABLE_MFA", "recepcion"],
];

describe("caso 13: Paco en la playa", () => {
  test("es el primer nivel del tomo 3", () => {
    expect(volumeOf(caseData.difficulty)).toBe(3);
  });

  test("ruta correcta: bloquear la dirección, endurecer cuentas, recuperar la de Lucía, decir que no a Diego y avisar", () => {
    const actions = run(
      ["BLOCK_ADDRESS", "atk"],
      ["UNLOCK_ACCOUNT", "mruiz"],
      ["UNLOCK_ACCOUNT", "jlopez"],
      ["UNLOCK_ACCOUNT", "recepcion"],
      ...harden,
      ["CLOSE_TICKET", "marta-bloqueada"],
      ["TICK", undefined, LUCIA],
      ["BLOCK_ACCOUNT", "lperez"],
      ["SECURE_ACCOUNT", "lperez"],
      ["CLOSE_TICKET", "revision-paco"],
      ["CLOSE_TICKET", "lucia-sesion"],
      ["TICK", undefined, DIEGO],
      ["TICKET_REPLY", "croquebot-no"],
      ["REPORT_INCIDENT", "pc-alex"],
    );
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.score).toBe(1200);
  });

  test("los tickets llegan con el tiempo y avisan; los del principio ya están", () => {
    const start = state(["TICK"]);
    expect(Object.keys(start.tickets).sort()).toEqual(["marta-bloqueada", "revision-paco"]);
    const { state: later, effects } = play(["TICK"], ["TICK", undefined, LUCIA]);
    expect(later.tickets["lucia-sesion"]).toBeDefined();
    expect(effects).toContainEqual({ type: "NOTIFY", title: "🎫 Ticket nuevo · Lucía Pérez", text: "Un inicio de sesión que no es mío" });
  });

  test("un ticket no se cierra hasta que está arreglado: quien lo abrió lo dice", () => {
    const { state: s, effects } = play(["CLOSE_TICKET", "marta-bloqueada"]);
    expect(s.tickets["marta-bloqueada"]!.closed).toBe(false);
    expect(effects).toContainEqual({ type: "REJECTED", reason: caseData.tickets![0]!.pending! });
  });

  test("Vigía ya muestra el ataque al empezar, y deja de crecer al bloquear la dirección", () => {
    const before = siemEvents(caseData, state(["TICK"])).filter((e) => e.key.startsWith("spray-"));
    expect(before.length).toBeGreaterThan(100);
    // El ataque nunca prueba la cuenta de Diego: es una de sus pistas.
    expect(before.some((e) => e.account === "dsanz")).toBe(false);
    const blocked = state(["BLOCK_ADDRESS", "atk", 10_000], ["TICK", undefined, 60_000]);
    const after = siemEvents(caseData, blocked).filter((e) => e.key.startsWith("spray-"));
    expect(after.every((e) => e.atMs < 10_000)).toBe(true);
    expect(siemEvents(caseData, blocked).some((e) => e.key === "block-spray")).toBe(true);
  });

  test("el ataque bloquea cuentas y renueva el bloqueo con cada intento: no se quitan hasta cortarlo", () => {
    const start = state(["TICK"]);
    expect(lockedAccounts(caseData, start).map((l) => l.account).sort()).toEqual(["jlopez", "mruiz", "recepcion"]);
    const lock = accountLock(caseData, start, "mruiz")!;
    expect(lock.renewing).toBe(true);
    // Cada intento del ataque alarga el bloqueo: más tarde, acaba más tarde.
    expect(accountLock(caseData, state(["TICK", undefined, 60_000]), "mruiz")!.until).toBeGreaterThan(lock.until);
    const { state: early, effects } = play(["UNLOCK_ACCOUNT", "mruiz"]);
    expect(effects.some((e) => e.type === "REJECTED" && e.reason.includes("203.0.113.66"))).toBe(true);
    expect(accountLock(caseData, early, "mruiz")).toBeDefined();
    const fixed = state(["BLOCK_ADDRESS", "atk"], ["UNLOCK_ACCOUNT", "mruiz"]);
    expect(accountLock(caseData, fixed, "mruiz")).toBeUndefined();
    expect(safetyIssues(caseData, fixed).some((i) => i.includes("Marta Ruiz"))).toBe(false);
    expect(safetyIssues(caseData, fixed).some((i) => i.includes("Javi López"))).toBe(true);
  });

  test("las cuentas que nadie ataca no se pueden desbloquear", () => {
    const { effects } = play(["UNLOCK_ACCOUNT", "dsanz"]);
    expect(effects.some((e) => e.type === "REJECTED")).toBe(true);
  });

  test("al bloquear la dirección, la Croqueta de Boletus se cuela en el grupo", () => {
    const s = state(["BLOCK_ADDRESS", "atk"]);
    expect(s.messages.find((m) => m.from === "boletus")).toMatchObject({ group: true });
  });

  test("si el ataque sigue, abre la cuenta de Paco; si no se protege a tiempo, se pierde", () => {
    const { state: s, effects } = play(["TICK", undefined, PACO_BREACH]);
    expect(s.accounts.pgomez!.compromisedAt).toBe(PACO_BREACH);
    expect(effects.some((e) => e.type === "NOTIFY" && e.title.includes("acceso sospechoso"))).toBe(true);
    expect(state(["TICK", undefined, PACO_BREACH], ["TICK", undefined, PACO_BREACH + 150_000]).status).toBe("lost");
  });

  test("con la verificación en dos pasos, el ataque no abre la cuenta de Paco aunque la contraseña sea débil", () => {
    const s = state(["ENABLE_MFA", "pgomez"], ["TICK", undefined, PACO_BREACH + 1000]);
    expect(s.accounts.pgomez!.compromisedAt).toBeNull();
  });

  test("cambiar la contraseña no echa a quien ya está dentro: hay que bloquear antes", () => {
    const { effects } = play(["FORCE_PASSWORD_RESET", "lperez"]);
    expect(effects.some((e) => e.type === "REJECTED" && e.reason.includes("Bloquéala primero"))).toBe(true);
    const secured = state(["BLOCK_ACCOUNT", "lperez"], ["SECURE_ACCOUNT", "lperez"]);
    expect(secured.passwordsReset).toContain("lperez");
    expect(secured.mfaOn).toContain("lperez");
  });

  test("bloquear una dirección legítima resta y queda pendiente hasta desbloquearla", () => {
    const s = state(["BLOCK_ADDRESS", "casa-lucia"]);
    expect(s.scoreLog.at(-1)).toMatchObject({ delta: -100 });
    expect(safetyIssues(caseData, s).some((i) => i.includes("198.51.100.23"))).toBe(true);
    const fixed = state(["BLOCK_ADDRESS", "casa-lucia"], ["UNBLOCK_ADDRESS", "casa-lucia"]);
    expect(safetyIssues(caseData, fixed).some((i) => i.includes("198.51.100.23"))).toBe(false);
  });

  test("marcar el cambio de permisos de dsanz es una pista sin coste; marcar uno normal resta", () => {
    const good = state(["FLAG_EVENT", "e-diego-admin"]);
    expect(good.signalsFound).toContain("sig-diego");
    expect(good.scoreLog).toHaveLength(0);
    expect(state(["FLAG_EVENT", "e-copia"]).scoreLog.at(-1)).toMatchObject({ delta: -50 });
  });

  test("las respuestas malas a Diego restan y el ticket sigue abierto", () => {
    const s = state(["TICK", undefined, DIEGO], ["TICKET_REPLY", "croquebot-admin"]);
    expect(s.tickets["diego-croquebot"]!.closed).toBe(false);
    expect(s.scoreLog.at(-1)).toMatchObject({ delta: -150 });
    expect(state(["TICK", undefined, DIEGO], ["TICKET_REPLY", "croquebot-no"]).tickets["diego-croquebot"]!.closed).toBe(true);
  });

  test("un ticket se cierra con doneWhen o con respuestas, nunca con las dos cosas", () => {
    const broken = structuredClone(rawCase) as { tickets: Record<string, unknown>[] };
    broken.tickets[0]!.replies = (rawCase.tickets[3] as { replies: unknown }).replies;
    expect(caseSchema.safeParse(broken).success).toBe(false);
  });
});
