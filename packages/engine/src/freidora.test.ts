import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/freidora-conectada.json" with { type: "json" };
import { replay, safetyIssues, verifyRun } from "./index.ts";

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

const DIEGO = 45_000;
const WARN = 90_000;
const BREACH = 180_000;

describe("caso 15: la air fryer conectada", () => {
  test("es del tomo 3", () => {
    expect(volumeOf(caseData.difficulty)).toBe(3);
  });

  test("ruta correcta: air fryer a invitados, contraseñas, actualizaciones, cámara y tele fuera, no a Diego y avisar", () => {
    const actions = run(
      ["INSPECT_DEVICE", "fryer"],
      ["MOVE_TO_GUEST", "fryer"],
      ["CHANGE_DEVICE_PASSWORD", "fryer"],
      ["UPDATE_DEVICE", "fryer"],
      ["CLOSE_TICKET", "freidora-rara"],
      ["MOVE_TO_GUEST", "tv"],
      ["CHANGE_DEVICE_PASSWORD", "tv"],
      ["MOVE_TO_GUEST", "camera"],
      ["UPDATE_DEVICE", "coffee"],
      ["CLOSE_TICKET", "revision-aparatos"],
      ["TICK", undefined, DIEGO],
      ["TICKET_REPLY", "freidora-invitados"],
      ["REPORT_INCIDENT", "pc-alex"],
    );
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.score).toBe(1200);
  });

  test("al pasar la air fryer a invitados, la Croqueta de Boletus se queja en el grupo", () => {
    expect(state(["MOVE_TO_GUEST", "fryer"]).messages.some((m) => m.from === "boletus" && m.group)).toBe(true);
  });

  test("si la air fryer sigue en la red de la oficina: avisa, entra en el servidor y, al final, se pierde", () => {
    const warned = play(["TICK", undefined, WARN]);
    expect(warned.effects.some((e) => e.type === "NOTIFY" && e.title.includes("Tráfico raro"))).toBe(true);
    const breached = state(["TICK", undefined, BREACH]);
    expect(breached.scoreLog.at(-1)).toMatchObject({ delta: -200 });
    expect(state(["TICK", undefined, BREACH], ["TICK", undefined, BREACH + 120_000]).status).toBe("lost");
    // Sacándola a tiempo, nada de eso pasa.
    expect(state(["MOVE_TO_GUEST", "fryer", 60_000], ["TICK", undefined, BREACH + 120_000]).scoreLog).toHaveLength(0);
  });

  test("pasar a invitados lo que necesita la oficina resta y queda pendiente", () => {
    const s = state(["MOVE_TO_GUEST", "printer"]);
    expect(s.scoreLog.at(-1)).toMatchObject({ delta: -100 });
    expect(s.messages.some((m) => m.from === "lucia")).toBe(true);
    expect(safetyIssues(caseData, s).some((i) => i.includes("Impresora"))).toBe(true);
    expect(safetyIssues(caseData, state(["MOVE_TO_GUEST", "printer"], ["MOVE_TO_OFFICE", "printer"])).some((i) => i.includes("Impresora"))).toBe(false);
  });

  test("el router no se mueve, y lo ya hecho no se repite", () => {
    expect(rejected(play(["MOVE_TO_GUEST", "router"]).effects, "router")).toBe(true);
    expect(rejected(play(["UPDATE_DEVICE", "server"]).effects, "última versión")).toBe(true);
    expect(rejected(play(["CHANGE_DEVICE_PASSWORD", "camera"]).effects, "propia")).toBe(true);
  });

  test("el ticket de la air fryer no se cierra a medias", () => {
    const { effects } = play(["MOVE_TO_GUEST", "fryer"], ["CLOSE_TICKET", "freidora-rara"]);
    expect(rejected(effects, "Javi")).toBe(true);
  });

  test("darle a Diego la contraseña del servidor resta y deja el ticket abierto", () => {
    const s = state(["TICK", undefined, DIEGO], ["TICKET_REPLY", "freidora-servidor"]);
    expect(s.scoreLog.at(-1)).toMatchObject({ delta: -150 });
    expect(s.tickets["diego-freidora"]!.closed).toBe(false);
  });

  test("mirar la ficha de la air fryer descubre a quien la dio de alta", () => {
    expect(state(["INSPECT_DEVICE", "fryer"]).signalsFound).toContain("sig-trafico");
  });
});
