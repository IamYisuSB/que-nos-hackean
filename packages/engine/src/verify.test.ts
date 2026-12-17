import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction, MAX_RUN_ACTIONS } from "@hle/shared";
import rawCase from "../../../cases/correo-sospechoso.json" with { type: "json" };
import { CLOCK_TOLERANCE_MS, verifyRun } from "./index.ts";

const caseData: CaseData = caseSchema.parse(rawCase);
const a = (type: ActionType, target: string | undefined, at: number): GameAction => (target ? { type, target, at } : { type, at });

const perfect = [a("OPEN_EMAIL", "mail-phish", 1000), a("INSPECT_SENDER", "mail-phish", 2000), a("REPORT_EMAIL", "mail-phish", 4000)];

describe("verifyRun: el servidor repite la partida", () => {
  test("una partida correcta se acepta y la puntuación la calcula el servidor", () => {
    const r = verifyRun(caseData, perfect, { wallClockMs: 60_000, requireFinished: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.score).toBe(1300);
  });

  test("la puntuación no se puede inventar: solo cuentan las acciones", () => {
    // Abrir el adjunto resta, aunque el cliente diga otra cosa: el servidor no recibe ninguna puntuación.
    const r = verifyRun(caseData, [a("OPEN_FILE", "file-invoice", 1000), a("FINISH", undefined, 2000)], { wallClockMs: 60_000 });
    expect(r.ok && r.score).toBe(1000 - 150);
  });

  test("rechaza tiempos que van hacia atrás", () => {
    const r = verifyRun(caseData, [a("OPEN_EMAIL", "mail-phish", 5000), a("REPORT_EMAIL", "mail-phish", 1000)], { wallClockMs: 60_000 });
    expect(r.ok).toBe(false);
  });

  test("rechaza una partida que dice durar más de lo que ha pasado de verdad", () => {
    const actions = [a("REPORT_EMAIL", "mail-phish", 10 * 60_000)];
    expect(verifyRun(caseData, actions, { wallClockMs: 60_000 }).ok).toBe(false);
    expect(verifyRun(caseData, actions, { wallClockMs: 10 * 60_000 - CLOCK_TOLERANCE_MS }).ok).toBe(true);
  });

  test("rechaza acciones después del final", () => {
    const r = verifyRun(caseData, [...perfect, a("OPEN_FILE", "file-invoice", 5000)], { wallClockMs: 60_000 });
    expect(r.ok).toBe(false);
  });

  test("rechaza listas enormes", () => {
    const many = Array.from({ length: MAX_RUN_ACTIONS + 1 }, (_, i) => a("OPEN_EMAIL", "mail-paco", i));
    expect(verifyRun(caseData, many, { wallClockMs: 60 * 60_000 }).ok).toBe(false);
  });

  test("para terminar, la partida tiene que haber acabado", () => {
    const r = verifyRun(caseData, [a("OPEN_EMAIL", "mail-phish", 1000)], { wallClockMs: 60_000, requireFinished: true });
    expect(r.ok).toBe(false);
    expect(verifyRun(caseData, [a("OPEN_EMAIL", "mail-phish", 1000)], { wallClockMs: 60_000 }).ok).toBe(true);
  });

  test("los TICK guardados reproducen el cifrado por tiempo", () => {
    const r = verifyRun(caseData, [a("OPEN_FILE", "file-invoice", 1000), a("TICK", undefined, 46_000)], { wallClockMs: 100_000 });
    expect(r.ok && r.state.machines["pc-1"]!.status).toBe("encrypted");
  });
});
