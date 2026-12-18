import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction } from "@hle/shared";
import rawCase from "../../../cases/el-gusano.json" with { type: "json" };
import { computeScore, nextWormTarget, replay, verifyRun } from "./index.ts";

const caseData: CaseData = caseSchema.parse(rawCase);
const a = (type: ActionType, target: string | undefined, at: number): GameAction => (target ? { type, target, at } : { type, at });
const tick = (at: number) => a("TICK", undefined, at);
const play = (...actions: GameAction[]) => replay(caseData, actions);
const score = (...actions: GameAction[]) => computeScore(caseData, play(...actions).state);
const report = (at: number) => a("REPORT_INCIDENT", "pc-1", at);

const isolateBoth = [a("ISOLATE", "pc-marta", 8000), a("ISOLATE", "pc-diego", 15_000)];
/** Analizar, limpiar, actualizar y volver a conectar un equipo aislado. */
const repair = (id: string, at: number) => [a("SCAN", id, at), a("CLEAN_MACHINE", id, at + 1), a("PATCH_MACHINE", id, at + 2), a("RECONNECT", id, at + 3)];
const patchHealthy = (at: number) => ["server", "pc-lucia", "pc-paco"].map((id, i) => a("PATCH_MACHINE", id, at + i));

describe("caso 5: el gusano", () => {
  test("ruta correcta: aislar, proteger a los sanos, limpiar, actualizar y avisar", () => {
    const run = [...isolateBoth, ...patchHealthy(30_000), ...repair("pc-marta", 60_000), ...repair("pc-diego", 70_000), report(80_000)];
    const { state } = play(...run);
    expect(state.status).toBe("won");
    expect(state.wormJumps).toEqual([]);
    const verified = verifyRun(caseData, run, { wallClockMs: 90_000, requireFinished: true });
    expect(verified.ok && verified.score).toBe(1100);
  });

  test("sin hacer nada, salta a Lucía, al servidor y a Paco", () => {
    expect(play(tick(59_999)).state.wormJumps).toEqual([]);
    expect(play(tick(60_000)).state.wormJumps).toEqual(["pc-lucia"]);
    // Da igual que el tiempo llegue poco a poco o de golpe.
    expect(play(tick(60_000), tick(105_000), tick(150_000), tick(195_000)).state.wormJumps).toEqual(["pc-lucia", "server", "pc-paco"]);
    expect(play(tick(195_000)).state.wormJumps).toEqual(["pc-lucia", "server", "pc-paco"]);
    expect(score(tick(195_000))).toBe(1000 - 75 - 250 - 75);
  });

  test("un equipo actualizado no se contagia: salta al siguiente", () => {
    expect(play(a("PATCH_MACHINE", "pc-lucia", 1000), a("PATCH_MACHINE", "server", 2000), tick(60_000)).state.wormJumps).toEqual(["pc-paco"]);
  });

  test("con todos los infectados aislados, no salta", () => {
    const { state } = play(...isolateBoth, tick(300_000));
    expect(state.wormJumps).toEqual([]);
    expect(nextWormTarget(caseData, state)).toBeUndefined();
  });

  test("limpiar sin actualizar no basta: vuelve a entrar y el objetivo se desmarca", () => {
    const steps = [...["pc-lucia", "server", "pc-paco"].map((id) => a("PATCH_MACHINE", id, 1000)), a("SCAN", "pc-marta", 2000), a("CLEAN_MACHINE", "pc-marta", 3000)];
    expect(play(...steps).state.machines["pc-marta"]!.status).toBe("contained");
    expect(play(...steps, tick(60_000)).state.machines["pc-marta"]!.status).toBe("infected");

    const bothClean = play(...steps, a("SCAN", "pc-diego", 4000), a("CLEAN_MACHINE", "pc-diego", 5000));
    expect(bothClean.state.objectivesDone).toContain("clean");
    expect(play(...steps, tick(60_000)).state.objectivesDone).not.toContain("clean");
  });

  test("acciones que no se permiten", () => {
    const rejected = (...actions: GameAction[]) => play(...actions).effects.at(-1)!.type === "REJECTED";
    expect(rejected(a("CLEAN_MACHINE", "pc-marta", 1000))).toBe(true); // sin analizar
    expect(rejected(a("PATCH_MACHINE", "pc-marta", 1000))).toBe(true); // infectado
    expect(rejected(a("ISOLATE", "pc-marta", 1000), a("RECONNECT", "pc-marta", 2000))).toBe(true); // infectado
    expect(rejected(a("ISOLATE", "pc-1", 1000), a("ISOLATE", "pc-marta", 2000))).toBe(true); // tu PC no tiene red
  });

  test("parar el servidor sano resta; si está infectado, no", () => {
    expect(score(a("ISOLATE", "server", 1000))).toBe(1000 - 150);
    expect(score(tick(105_000), a("ISOLATE", "server", 106_000))).toBe(1000 - 75 - 250);
  });

  test("no se gana si queda un equipo sin conectar", () => {
    const fix = [...isolateBoth, ...patchHealthy(30_000), ...repair("pc-marta", 40_000), ...repair("pc-diego", 41_000).slice(0, 3), report(50_000)];
    expect(play(...fix).state.status).toBe("playing");
    const won = play(...fix, a("RECONNECT", "pc-diego", 51_000)).state;
    expect(won.status).toBe("won");
    // Las guías de cada paso también llegan al grupo.
    expect(won.messages.some((m) => m.group && m.text.startsWith("¡Ni rastro del gusano!"))).toBe(true);
    expect(won.messages.filter((m) => !m.group)).toEqual([]);
  });

  test("todo pasa en el grupo: también las pistas, las guías y los avisos de Paco", () => {
    const { state } = play(tick(50_000), a("USE_HINT", undefined, 51_000));
    const group = state.messages.filter((m) => m.group);
    expect(group).toHaveLength(7);
    expect(group.at(-2)!.sticker).toBe("not-me");
    expect(group.at(-1)!).toMatchObject({ from: "paco", text: rawCase.hints[0]!.text });
    expect(state.messages.filter((m) => !m.group)).toEqual([]);
  });
});

test("un caso con gusano necesita el chat de grupo abierto", () => {
  expect(caseSchema.safeParse({ ...rawCase, groupChat: { name: "Oficina", locked: "Cerrado" } }).success).toBe(false);
});
