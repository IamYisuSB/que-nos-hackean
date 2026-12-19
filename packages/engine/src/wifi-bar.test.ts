import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, volumeOf } from "@hle/shared";
import rawCase from "../../../cases/wifi-del-bar.json" with { type: "json" };
import { replay, safetyIssues, verifyRun, wifiState } from "./index.ts";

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

const LUCIA = 20_000;
const LEAK = 150_000;

describe("caso 14: el wifi del bar", () => {
  test("es del tomo 3", () => {
    expect(volumeOf(caseData.difficulty)).toBe(3);
  });

  test("ruta correcta: red buena, VPN, contestar a Marta, proteger a Lucía, avisar de la red falsa y del incidente", () => {
    const actions = run(
      ["INSPECT_NETWORK", "free"],
      ["WIFI_CONNECT", "manoli"],
      ["VPN_ON"],
      ["TICKET_REPLY", "wifi-buena"],
      ["REPORT_NETWORK", "free"],
      ["TICK", undefined, LUCIA],
      ["FORCE_PASSWORD_RESET", "lperez"],
      ["ENABLE_MFA", "lperez"],
      ["CLOSE_TICKET", "lucia-portal"],
      ["REPORT_INCIDENT", "pc-alex"],
    );
    const result = verifyRun(caseData, actions, { wallClockMs: 120_000, requireFinished: true });
    expect(result.ok && result.state.status).toBe("won");
    expect(result.ok && result.score).toBe(1200);
  });

  test("empieza sin conexión, y sin conexión la VPN no puede conectar", () => {
    const { state: s, effects } = play(["VPN_ON"]);
    expect(wifiState(s).on).toBeNull();
    expect(rejected(effects, "Conéctate antes")).toBe(true);
  });

  test("la red falsa resta, pide iniciar sesión y, mientras tanto, la VPN no conecta", () => {
    const { state: s, effects } = play(["WIFI_CONNECT", "free"], ["VPN_ON"]);
    expect(s.scoreLog.at(-1)).toMatchObject({ delta: -100 });
    expect(rejected(effects, "inicies sesión")).toBe(true);
    // Volver a conectarse no resta otra vez.
    expect(state(["WIFI_CONNECT", "free"], ["WIFI_DISCONNECT"], ["WIFI_CONNECT", "free"]).scoreLog).toHaveLength(1);
  });

  test("iniciar sesión en el portal entrega la cuenta de Alex: hay que recuperarla", () => {
    const s = state(["WIFI_CONNECT", "free"], ["PORTAL_LOGIN", "free"]);
    expect(s.accounts.amartin!.compromisedAt).not.toBeNull();
    expect(s.messages.some((m) => m.from === "boletus")).toBe(true);
    expect(safetyIssues(caseData, s).some((i) => i.includes("Alex Martín"))).toBe(true);
  });

  test("cambiar de red apaga la VPN", () => {
    const s = state(["WIFI_CONNECT", "farmacia"], ["VPN_ON"], ["WIFI_CONNECT", "manoli"]);
    expect(wifiState(s).vpn).toBe(false);
  });

  test("a la red del vecino no se puede: no hay clave", () => {
    expect(rejected(play(["WIFI_CONNECT", "vecino"]).effects, "No tienes la clave")).toBe(true);
  });

  test("si Lucía no cambia la contraseña a tiempo, entran con ella; si la cambia, no", () => {
    const late = state(["TICK", undefined, LEAK]);
    expect(late.accounts.lperez!.compromisedAt).toBe(LEAK);
    const early = state(["FORCE_PASSWORD_RESET", "lperez", LUCIA], ["TICK", undefined, LEAK]);
    expect(early.accounts.lperez!.compromisedAt).toBeNull();
  });

  test("la pista de Lucía cuenta se arregle como se arregle: a tiempo o después de que entren", () => {
    const early = state(["TICK", undefined, LUCIA], ["FORCE_PASSWORD_RESET", "lperez"], ["ENABLE_MFA", "lperez"], ["CLOSE_TICKET", "lucia-portal"]);
    expect(early.signalsFound).toContain("sig-lucia");
    const late = state(["TICK", undefined, LEAK], ["BLOCK_ACCOUNT", "lperez"], ["SECURE_ACCOUNT", "lperez"], ["CLOSE_TICKET", "lucia-portal"]);
    expect(late.signalsFound).toContain("sig-lucia");
  });

  test("avisar de una red buena resta", () => {
    expect(state(["REPORT_NETWORK", "manoli"]).scoreLog.at(-1)).toMatchObject({ delta: -50 });
  });

  test("al acabar en la red falsa o sin VPN, no está a salvo", () => {
    expect(safetyIssues(caseData, state(["WIFI_CONNECT", "free"])).some((i) => i.includes("red falsa"))).toBe(true);
    expect(safetyIssues(caseData, state(["WIFI_CONNECT", "manoli"])).some((i) => i.includes("VPN"))).toBe(true);
    expect(safetyIssues(caseData, state(["WIFI_CONNECT", "manoli"], ["VPN_ON"])).some((i) => i.includes("VPN"))).toBe(false);
  });

  test("una red buena nunca pide la cuenta del trabajo", () => {
    const broken = structuredClone(rawCase) as { wifi: { networks: { legit: boolean }[] } };
    broken.wifi.networks[1]!.legit = true;
    expect(caseSchema.safeParse(broken).success).toBe(false);
  });
});
