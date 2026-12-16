/**
 * Validación de una partida en el servidor. El servidor no se fía de la puntuación ni del estado que envía el navegador:
 * solo recibe la lista de acciones, comprueba que sea creíble y la repite con el motor.
 */
import { type CaseData, type GameAction, MAX_RUN_ACTIONS } from "@hle/shared";
import { reduce } from "./reduce.ts";
import { computeScore, createInitialState, type GameState } from "./state.ts";

/** Margen para el reloj: la red y el navegador pueden ir un poco desfasados. */
export const CLOCK_TOLERANCE_MS = 5000;

export type VerifyResult = { ok: true; state: GameState; score: number } | { ok: false; reason: string };

export interface VerifyOptions {
  /** Milisegundos reales desde que el servidor creó la partida. El juego no puede decir que ha pasado más tiempo. */
  wallClockMs: number;
  /** Si es true, la partida tiene que haber terminado (ganada o perdida). */
  requireFinished?: boolean;
}

export function verifyRun(caseData: CaseData, actions: readonly GameAction[], { wallClockMs, requireFinished = false }: VerifyOptions): VerifyResult {
  if (actions.length > MAX_RUN_ACTIONS) return { ok: false, reason: "Demasiadas acciones." };

  let previous = 0;
  for (const action of actions) {
    if (action.at < previous) return { ok: false, reason: "Los tiempos de las acciones van hacia atrás." };
    previous = action.at;
  }
  if (previous > wallClockMs + CLOCK_TOLERANCE_MS) {
    return { ok: false, reason: "La partida dice durar más tiempo del que ha pasado de verdad." };
  }

  let state = createInitialState(caseData);
  for (const action of actions) {
    if (state.status !== "playing") return { ok: false, reason: "Hay acciones después del final de la partida." };
    state = reduce(caseData, state, action).state;
  }

  if (requireFinished && state.status === "playing") return { ok: false, reason: "La partida no ha terminado." };
  return { ok: true, state, score: computeScore(caseData, state) };
}
