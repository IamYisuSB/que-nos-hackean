import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction } from "@hle/shared";
import rawCase from "../../../cases/alguien-ha-entrado.json" with { type: "json" };
import { computeScore, isIntruderInside, replay, verifyRun, visibleAccessLog, visibleObjectives } from "./index.ts";

const caseData: CaseData = caseSchema.parse(rawCase);
const a = (type: ActionType, target: string | undefined, at: number): GameAction => (target ? { type, target, at } : { type, at });
const block = (id: string, at: number) => a("BLOCK_ACCOUNT", id, at);
const secure = (id: string, at: number) => a("SECURE_ACCOUNT", id, at);
const report = (at: number) => a("REPORT_INCIDENT", "pc-1", at);
const tick = (at: number) => a("TICK", undefined, at);
const play = (...actions: GameAction[]) => replay(caseData, actions);
const score = (...actions: GameAction[]) => computeScore(caseData, play(...actions).state);
const lastMessage = (...actions: GameAction[]) => play(...actions).state.messages.at(-1)!.text;

describe("caso 3: alguien ha entrado", () => {
  test("proteger la cuenta falsa desmarca su objetivo, y volver a bloquearla gana", () => {
    const base = [block("diego", 60_000), block("soporte2", 70_000), secure("diego", 80_000), report(90_000)];
    // Así se ganaba directamente; con «proteger» la cuenta falsa en medio, no.
    const trap = play(block("diego", 60_000), block("soporte2", 70_000), secure("soporte2", 75_000), secure("diego", 80_000), report(90_000)).state;
    expect(trap.status).toBe("playing");
    expect(trap.objectivesDone).not.toContain("backdoor");
    expect(play(...base).state.status).toBe("won");
    const fixed = play(block("diego", 60_000), block("soporte2", 70_000), secure("soporte2", 75_000), secure("diego", 80_000), report(90_000), block("soporte2", 95_000));
    expect(fixed.state.status).toBe("won");
  });

  test("bloquear a un compañero añade el objetivo de devolverle la cuenta", () => {
    const blocked = play(block("lucia", 30_000), block("diego", 60_000), block("soporte2", 70_000), secure("diego", 80_000), report(90_000)).state;
    expect(visibleObjectives(caseData, blocked).map((o) => o.id)).toContain("unblock-lucia");
    expect(blocked.objectivesDone).not.toContain("unblock-lucia");
    expect(blocked.status).toBe("playing");
    const back = play(block("lucia", 30_000), block("diego", 60_000), block("soporte2", 70_000), secure("diego", 80_000), report(90_000), secure("lucia", 95_000));
    expect(back.state.status).toBe("won");
    // Sin bloquear a nadie, ese objetivo ni se ve.
    expect(visibleObjectives(caseData, play(block("diego", 60_000)).state).map((o) => o.id)).not.toContain("unblock-lucia");
  });

  test("ruta correcta: bloquear las dos cuentas, proteger la robada y avisar", () => {
    const run = [block("diego", 60_000), block("soporte2", 90_000), secure("diego", 100_000), report(110_000)];
    const { state } = play(...run);
    expect(state.status).toBe("won");
    expect(computeScore(caseData, state)).toBe(1000 + 100);
    const verified = verifyRun(caseData, run, { wallClockMs: 120_000, requireFinished: true });
    expect(verified.ok && verified.score).toBe(1100);
  });

  test("ruta incorrecta: si se olvida la segunda cuenta, no se gana y el intruso se lleva los datos", () => {
    const run = [block("diego", 60_000), secure("diego", 70_000), report(80_000), tick(240_000)];
    const { state } = play(...run);
    expect(isIntruderInside(caseData, state)).toBe(true);
    expect(state.status).toBe("playing");
    expect(state.dataStolen).toBe(true);
    expect(score(...run)).toBe(1000 + 100 - 250);
  });

  test("el robo ocurre a los 4 minutos, una sola vez, y nunca si el intruso ya está fuera", () => {
    expect(play(tick(239_999)).state.dataStolen).toBe(false);
    expect(play(tick(240_000), tick(300_000)).state.scoreLog).toHaveLength(1);
    const out = play(block("diego", 1000), block("soporte2", 2000), tick(300_000));
    expect(out.state.dataStolen).toBe(false);
    expect(out.state.intruderWarnings).toBe(0);
  });

  test("bloquear a inocentes resta y hay que devolverles la cuenta para ganar", () => {
    const solve = [block("diego", 2000), block("soporte2", 3000), secure("diego", 4000), report(5000)];
    const wrong = play(block("marta", 1000), ...solve);
    expect(wrong.state.status).toBe("playing");
    const fixed = play(block("marta", 1000), ...solve, secure("marta", 6000));
    expect(fixed.state.status).toBe("won");
    expect(computeScore(caseData, fixed.state)).toBe(1000 - 150 + 100);
  });

  test("no se puede proteger una cuenta sin bloquearla antes", () => {
    expect(play(secure("diego", 1000)).effects[0]!.type).toBe("REJECTED");
  });

  test("devolver la cuenta falsa le abre la puerta otra vez", () => {
    const { state } = play(block("diego", 1000), block("soporte2", 2000), secure("soporte2", 3000));
    expect(isIntruderInside(caseData, state)).toBe(true);
    expect(computeScore(caseData, state)).toBe(1000 - 150);
    expect(play(block("diego", 1000), block("soporte2", 2000), secure("soporte2", 3000), block("soporte2", 4000)).state.accounts.soporte2!.status).toBe("blocked");
  });

  test("el mensaje de Paco depende de si queda otra puerta", () => {
    expect(lastMessage(block("diego", 1000))).toContain("otra puerta");
    expect(lastMessage(block("soporte2", 1000), block("diego", 2000))).toContain("ninguna puerta");
  });

  test("el registro se mueve en directo: al bloquear a Diego, el intruso entra con la otra cuenta", () => {
    const entries = (account: string, ...actions: GameAction[]) => visibleAccessLog(caseData, play(...actions).state).filter((e) => e.account === account);
    expect(entries("soporte2", tick(100_000))).toHaveLength(0);
    expect(entries("soporte2", block("diego", 10_000), tick(17_999))).toHaveLength(0);
    expect(entries("soporte2", block("diego", 10_000), tick(18_000))).toHaveLength(1);
    // Si la segunda cuenta ya estaba bloqueada, solo se ve el intento fallido.
    const failed = entries("soporte2", block("soporte2", 5000), block("diego", 10_000), tick(60_000));
    expect(failed.map((e) => e.ok)).toEqual([false]);
    // Bloqueado antes de su entrada en directo, Diego no aparece entrando «ahora».
    expect(entries("diego", block("diego", 1000), tick(60_000)).filter((e) => e.ok && e.time === "ahora")).toHaveLength(0);
  });

  test("las pistas avanzan con la investigación", () => {
    const hint = (...actions: GameAction[]) => lastMessage(...actions, a("USE_HINT", undefined, 50_000));
    expect(hint()).toContain("registro_carpetas");
    expect(hint(block("diego", 1000))).toContain("directorio_empresa");
    expect(hint(block("diego", 1000), block("soporte2", 2000))).toContain("Diego");
  });
});

test("un caso con cuentas tiene que decir cuánto resta el robo", () => {
  const { theft: _, ...scoring } = rawCase.scoring;
  expect(caseSchema.safeParse({ ...rawCase, scoring }).success).toBe(false);
});
