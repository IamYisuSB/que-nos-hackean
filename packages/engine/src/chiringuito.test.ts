import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/desde-el-chiringuito.json" with { type: "json" };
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
const rejected = (effects: { type: string; reason?: string }[], text: string) => effects.some((e) => e.type === "REJECTED" && (e.reason ?? "").includes(text));

/** Cuando llega el audio del número desconocido. */
const AUDIO = 36_000;
const thread = (s: ReturnType<typeof state>) => s.messages.filter((m) => m.thread === "desconocido");
/** El segundo intento: al bloquear el número llaman de la «operadora». Colgarle bien y comprobarlo en el número oficial. */
const OPERADORA: Step[] = [
  ["TICK"],
  ["REPLY", "sim-no"],
  ["HANG_UP", "call-sim"],
  ["CALL", "contact-menosmovil"],
  ["HANG_UP", "call-tp"],
];

describe("caso 17: desde el chiringuito", () => {
  test("es del tomo 3", () => {
    expect(volumeOf(caseData.difficulty)).toBe(3);
  });

  test("ruta correcta: pedir la clave, no tocar la cuenta, llamar a Paco, bloquear, no picar con la operadora y avisar", () => {
    const actions = run(
      ["TICK", undefined, AUDIO],
      ["CHAT_REPLY", "nota-clave"],
      ["CHAT_REPLY", "nota-no"],
      ["CALL", "contact-paco"],
      ["HANG_UP", "call-paco"],
      ["BLOCK_CHAT", "desconocido"],
      ...OPERADORA,
      ["REPORT_INCIDENT", "pc-alex"],
    );
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.score).toBe(1200);
    expect(result.ok && result.state.signalsFound).toEqual(["sig-clave", "sig-llamada", "sig-numero", "sig-sim", "sig-operadora"]);
    expect(result.ok && result.state.objectivesDone).toContain("obj-clave");
  });

  test("la foto del chiringuito sale en el grupo y el audio llega aparte, desde el número desconocido", () => {
    const s = state(["TICK", undefined, AUDIO]);
    expect(s.messages.find((m) => m.photo === "paco-chiringuito")?.group).toBe(true);
    const audio = thread(s);
    expect(audio).toHaveLength(1);
    expect(audio[0]).toMatchObject({ from: "desconocido", voice: "paco-falsa-1" });
    expect(audio[0]!.group).toBeUndefined();
  });

  test("la palabra clave no la sabe, y pedirla no resta", () => {
    const s = state(["TICK", undefined, AUDIO], ["CHAT_REPLY", "nota-clave"]);
    expect(thread(s).at(-1)).toMatchObject({ from: "desconocido", voice: "paco-falsa-2" });
    expect(thread(s).at(-2)).toMatchObject({ from: "alex" });
    expect(s.scoreLog).toHaveLength(0);
    expect(s.prompts.nota!.done).toBe(false);
  });

  test("si no contestas, insiste una sola vez con otro audio", () => {
    const s = state(["TICK", undefined, AUDIO], ["TICK", undefined, AUDIO + 46_000], ["TICK", undefined, AUDIO + 100_000]);
    expect(thread(s).filter((m) => m.voice === "paco-falsa-3")).toHaveLength(1);
  });

  test("si ya has contestado bien, no insiste", () => {
    const s = state(["TICK", undefined, AUDIO], ["CHAT_REPLY", "nota-no"], ["TICK", undefined, AUDIO + 60_000]);
    expect(thread(s).some((m) => m.voice === "paco-falsa-3")).toBe(false);
  });

  test("hacerle caso entrega la cuenta de Paco; si no se protege a tiempo, se pierde", () => {
    const s = state(["TICK", undefined, AUDIO], ["CHAT_REPLY", "nota-hecho"], ["TICK", undefined, AUDIO + 160_000]);
    expect(s.scoreLog.map((l) => l.delta)).toEqual(expect.arrayContaining([-50, -200]));
    expect(s.status).toBe("lost");
  });

  test("después de hacerle caso aún se arregla: bloquear y proteger la cuenta de Paco", () => {
    const actions = run(
      ["TICK", undefined, AUDIO],
      ["CHAT_REPLY", "nota-hecho"],
      ["CHAT_REPLY", "nota-no"],
      ["BLOCK_ACCOUNT", "pgomez"],
      ["SECURE_ACCOUNT", "pgomez"],
      ["CALL", "contact-paco"],
      ["HANG_UP", "call-paco"],
      ["BLOCK_CHAT", "desconocido"],
      ...OPERADORA,
      ["REPORT_INCIDENT", "pc-alex"],
    );
    // La mala cierra la conversación: la buena ya no se puede elegir.
    expect(rejected(replay(caseData, actions.slice(0, 3)).effects, "no toca ahora")).toBe(true);
    const fixed = actions.filter((a) => a.target !== "nota-no");
    const result = verifyRun(caseData, fixed, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.score).toBe(1200 - 250);
  });

  test("bloquear el número no acaba el caso: llama la falsa operadora y llega el SMS con el código", () => {
    const blocked = state(["TICK", undefined, AUDIO], ["CHAT_REPLY", "nota-no"], ["CALL", "contact-paco"], ["HANG_UP", "call-paco"], ["REPORT_INCIDENT", "pc-alex"], ["BLOCK_CHAT", "desconocido"]);
    expect(blocked.status).toBe("playing");
    const s = state(["TICK", undefined, AUDIO], ["CHAT_REPLY", "nota-no"], ["CALL", "contact-paco"], ["HANG_UP", "call-paco"], ["REPORT_INCIDENT", "pc-alex"], ["BLOCK_CHAT", "desconocido"], ["TICK"]);
    expect(s.call).toMatchObject({ id: "call-sim", incoming: true });
    expect(s.smsArrived).toContain("sms-codigo");
    expect(state(["TICK", undefined, AUDIO]).smsArrived).not.toContain("sms-codigo");
  });

  test("leerle el código a la falsa operadora entrega la cuenta de Paco", () => {
    const s = state(["BLOCK_CHAT", "desconocido"], ["TICK"], ["REPLY", "sim-dar"]);
    expect(s.scoreLog.map((l) => l.delta)).toEqual(expect.arrayContaining([-50, -200]));
    expect(s.accounts.pgomez!.compromisedAt).not.toBeNull();
  });

  test("preguntarle cómo sabe lo de Benidorm no resta, pero tampoco cuelga", () => {
    const s = state(["BLOCK_CHAT", "desconocido"], ["TICK"], ["REPLY", "sim-porque"]);
    expect(s.scoreLog).toHaveLength(0);
    expect(s.call?.step).toBe(0);
  });

  test("al rato de colgar a Paco, manda al grupo su audio de verdad con la foto de la tumbona", () => {
    const hungUp = AUDIO + 2000;
    const now = state(["TICK", undefined, AUDIO], ["CALL", "contact-paco"], ["HANG_UP", "call-paco", hungUp], ["TICK", undefined, hungUp + 9000]);
    expect(now.messages.some((m) => m.voice === "paco-real")).toBe(false);
    const s = state(["TICK", undefined, AUDIO], ["CALL", "contact-paco"], ["HANG_UP", "call-paco", hungUp], ["TICK", undefined, hungUp + 21000]);
    // Paco contesta a los 10 s de colgar; luego Lucía y Diego, cada uno unos 5 s después.
    expect(s.messages.filter((m) => m.group && m.at > hungUp).map((m) => m.from)).toEqual(["paco", "lucia", "diego"]);
    const real = s.messages.find((m) => m.voice === "paco-real");
    expect(real).toMatchObject({ from: "paco", group: true, photo: "paco-tumbona" });
  });

  test("bloquear el número cierra su conversación: ya no puede escribir ni se le puede contestar", () => {
    const { state: s, effects } = play(["TICK", undefined, AUDIO], ["BLOCK_CHAT", "desconocido"], ["CHAT_REPLY", "nota-hecho"]);
    expect(s.prompts.nota!.expired).toBe(true);
    expect(rejected(effects, "no toca ahora")).toBe(true);
    const later = state(["TICK", undefined, AUDIO], ["BLOCK_CHAT", "desconocido"], ["TICK", undefined, AUDIO + 60_000]);
    expect(thread(later)).toHaveLength(1);
  });

  test("si se bloquea antes de que escriba, el audio no llega", () => {
    const s = state(["BLOCK_CHAT", "desconocido"], ["TICK", undefined, AUDIO + 1000]);
    expect(thread(s)).toHaveLength(0);
    expect(s.prompts.nota!.expired).toBe(true);
  });

  test("no se puede bloquear dos veces ni bloquear a alguien de la agenda", () => {
    expect(rejected(play(["BLOCK_CHAT", "desconocido"], ["BLOCK_CHAT", "desconocido"]).effects, "ya está bloqueado")).toBe(true);
    expect(rejected(play(["BLOCK_CHAT", "paco"]).effects, "número")).toBe(true);
  });
});
