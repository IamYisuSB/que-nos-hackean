import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/usb-aparcamiento.json" with { type: "json" };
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

const MARTA_ASKS = 75_000;
const DEADLINE = MARTA_ASKS + 90_000;
const asked: Step = ["TICK", undefined, MARTA_ASKS];
const infected: Step[] = [asked, ["CHAT_REPLY", "usb-marta-av"]];
const cleanMarta: Step[] = [["ISOLATE", "pc-marta"], ["SCAN", "pc-marta"], ["QUARANTINE", "usb-trojan"]];

describe("caso 9: el USB del aparcamiento", () => {
  test("es el tercer nivel del tomo 2", () => {
    expect(volumeOf(caseData.difficulty)).toBe(2);
  });

  test("ruta correcta: que Marta no enchufe el USB y notificar", () => {
    const actions = run(asked, ["CHAT_REPLY", "usb-marta-ok"], ["REPORT_INCIDENT", "pc-1"]);
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    // 1000 + avisar del incidente (100) + sin infección (100).
    expect(result.ok && result.score).toBe(1200);
  });

  test("no se puede ganar antes de que Marta pregunte", () => {
    expect(state(["REPORT_INCIDENT", "pc-1"]).status).toBe("playing");
  });

  test("Marta manda la foto del USB al grupo", () => {
    const s = state(["TICK", undefined, 15_000]);
    expect(s.messages.find((m) => m.photo)).toMatchObject({ from: "marta", group: true, photo: "usb-aparcamiento" });
  });

  test("fiarse de TortillaGuard infecta el PC de Marta y el objetivo cambia", () => {
    const s = state(...infected);
    expect(s.machines["pc-marta"]!.status).toBe("infected");
    expect(s.prompts["usb-marta"]!.expired).toBe(true);
    expect(s.avLog.at(-1)!.text).toContain("limpio ✔");
    expect(s.objectivesHidden).toContain("stop-usb");
    expect(s.objectivesShown).toContain("clean-marta");
    expect(s.scoreLog.at(-1)).toMatchObject({ reason: "Te fiaste del análisis del antivirus", delta: -100 });
  });

  test("si nadie contesta, Marta lo enchufa igual", () => {
    const s = state(asked, ["TICK", undefined, DEADLINE]);
    expect(s.machines["pc-marta"]!.status).toBe("infected");
    expect(s.status).toBe("playing");
  });

  test("con el PC de Marta infectado: aislar, analizar, cuarentena y notificar para ganar", () => {
    const actions = run(...infected, ...cleanMarta, ["REPORT_INCIDENT", "pc-1"]);
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    // 1000 − 100 (mala respuesta) + 100 (aviso). Sin el extra de «sin infección».
    expect(result.ok && result.score).toBe(1000);
  });

  test("sin analizar no se puede poner en cuarentena", () => {
    const { effects } = play(...infected, ["QUARANTINE", "usb-trojan"]);
    expect(effects).toContainEqual({ type: "REJECTED", reason: "Primero analiza el equipo para encontrar la amenaza." });
  });

  test("si el PC de Marta sigue conectado, el virus salta, se lleva las nóminas y se pierde", () => {
    const at = MARTA_ASKS + 1000;
    const s = state(...infected, ["TICK", undefined, at + 75_000]);
    expect(s.threats["usb-trojan"]!.spread).toBe(true);
    expect(s.scoreLog.some((e) => e.delta === -200)).toBe(true);
    expect(s.status).toBe("lost");
    expect(s.failReason).toContain("nóminas");
    // Aislado a tiempo, no salta.
    const isolated = state(...infected, ["ISOLATE", "pc-marta"], ["TICK", undefined, at + 75_000]);
    expect(isolated.threats["usb-trojan"]!.spread).toBe(false);
  });

  test("Paco pregunta por la cuarentena de TortillaGuard y tira del cuñado", () => {
    const s = state(["TICK", undefined, 45_000], ["CHAT_REPLY", "tell-paco-ok"]);
    expect(s.prompts["tell-paco"]!.done).toBe(true);
    expect(s.signalsFound).toContain("sig-quarantine");
    expect(s.messages.at(-1)!.text).toContain("cuñado");
  });

  test("la cuarentena del antivirus solo admite nombres de archivo normales", () => {
    const antivirus = { ...rawCase.antivirus, quarantine: [{ name: "<img src=x>", reason: "x" }] };
    expect(caseSchema.safeParse({ ...rawCase, antivirus }).success).toBe(false);
  });
});
