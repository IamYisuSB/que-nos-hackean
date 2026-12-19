import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/registros-no-mienten.json" with { type: "json" };
import { replay, siemEvents, timelineMistakes, verifyRun } from "./index.ts";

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

const DIEGO = 40_000;
const solved: Step[] = [
  ["TIMELINE_ADD", "c-entrada"],
  ["TIMELINE_ADD", "c-cuenta"],
  ["TIMELINE_ADD", "c-carpeta"],
  ["TIMELINE_ADD", "c-zip"],
  ["TIMELINE_ADD", "c-subida"],
  ["TIMELINE_ADD", "c-borrar"],
  ["TIMELINE_DISCARD", "c-copia-noche"],
  ["TIMELINE_DISCARD", "c-lucia"],
  ["TIMELINE_DISCARD", "c-marta"],
];

describe("caso 16: los registros no mienten", () => {
  test("es del tomo 3", () => {
    expect(volumeOf(caseData.difficulty)).toBe(3);
  });

  test("ruta correcta: ordenar la línea, cerrar la puerta, contestar a Diego y avisar", () => {
    const actions = run(
      ...solved,
      ["TIMELINE_CHECK"],
      ["CLOSE_TICKET", "marta-nominas"],
      ["BLOCK_ADDRESS", "hongos"],
      ["BLOCK_ACCOUNT", "soporte2"],
      ["BLOCK_ACCOUNT", "dsanz"],
      ["SECURE_ACCOUNT", "dsanz"],
      ["FLAG_EVENT", "e-mfa"],
      ["TICK", undefined, DIEGO],
      ["TICKET_REPLY", "movil-bien"],
      ["REPORT_INCIDENT", "pc-alex"],
    );
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.score).toBe(1200);
  });

  test("el rastro del móvil cuenta marcando el evento o contestando bien a Diego", () => {
    const flagged = state(["FLAG_EVENT", "e-mfa"], ["TICK"]);
    expect(flagged.objectivesDone).toContain("obj-rastro");
    const chat = state(["TICK", undefined, DIEGO], ["TICKET_REPLY", "movil-bien"], ["TICK"]);
    expect(chat.objectivesDone).toContain("obj-rastro");
    expect(chat.signalsFound).toContain("sig-movil");
    expect(state(["TICK", undefined, DIEGO]).objectivesDone).not.toContain("obj-rastro");
  });

  test("las tarjetas de la intrusión están en el registro en el mismo orden que su paso", () => {
    const events = siemEvents(caseData, state(["TICK"]));
    const at = (id: string) => events.find((e) => e.id === id)!.atMs;
    const order = ["e-vpn", "e-alta", "e-carpeta", "e-zip", "e-subida", "e-borrar"].map(at);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test("no se puede comprobar con tarjetas sin colocar", () => {
    expect(rejected(play(["TIMELINE_ADD", "c-entrada"], ["TIMELINE_CHECK"]).effects, "sin colocar")).toBe(true);
  });

  test("una línea mal ordenada resta y dice cuántas tarjetas fallan, no cuáles", () => {
    const swapped: Step[] = [...solved];
    swapped.push(["TIMELINE_UP", "c-borrar"]);
    const { state: s, effects } = play(...swapped, ["TIMELINE_CHECK"]);
    expect(s.timeline!.solved).toBe(false);
    expect(s.scoreLog.at(-1)).toMatchObject({ delta: -50 });
    expect(effects.some((e) => e.type === "NOTIFY" && e.text.includes("Hay 2 tarjetas"))).toBe(true);
    expect(timelineMistakes(caseData, s)).toBe(2);
  });

  test("meter en la línea algo que no es de la intrusión también cuenta como fallo", () => {
    const s = state(...solved.slice(0, 6), ["TIMELINE_ADD", "c-lucia"], ["TIMELINE_DISCARD", "c-copia-noche"], ["TIMELINE_DISCARD", "c-marta"], ["TIMELINE_CHECK"]);
    expect(s.timeline!.solved).toBe(false);
    expect(timelineMistakes(caseData, s)).toBe(1);
  });

  test("subir y bajar mueven la tarjeta un puesto; los extremos se rechazan", () => {
    const s = state(["TIMELINE_ADD", "c-zip"], ["TIMELINE_ADD", "c-entrada"], ["TIMELINE_UP", "c-entrada"]);
    expect(s.timeline!.order).toEqual(["c-entrada", "c-zip"]);
    expect(rejected(play(["TIMELINE_ADD", "c-zip"], ["TIMELINE_UP", "c-zip"]).effects, "primera")).toBe(true);
  });

  test("resuelta, ya no se toca", () => {
    const { effects } = play(...solved, ["TIMELINE_CHECK"], ["TIMELINE_UP", "c-borrar"]);
    expect(rejected(effects, "ya está resuelta")).toBe(true);
  });

  test("cambiar la contraseña de dsanz sin bloquearla no echa al intruso", () => {
    expect(rejected(play(["FORCE_PASSWORD_RESET", "dsanz"]).effects, "Bloquéala primero")).toBe(true);
  });

  test("bloquear soporte2 hace hablar a la Croqueta de Boletus", () => {
    expect(state(["BLOCK_ACCOUNT", "soporte2"]).messages.some((m) => m.from === "boletus" && m.group)).toBe(true);
  });

  test("las respuestas malas a Diego restan", () => {
    expect(state(["TICK", undefined, DIEGO], ["TICKET_REPLY", "movil-quitar"]).scoreLog.at(-1)).toMatchObject({ delta: -150 });
  });
});
