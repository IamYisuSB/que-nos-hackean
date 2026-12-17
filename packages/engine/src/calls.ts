/** Llamadas dentro de la partida: conversaciones escritas en el caso, algunas con respuestas para elegir. */
import type { CaseCall, CaseCallLine, CaseData } from "@hle/shared";
import type { CallState, GameState } from "./state.ts";

/** Quien juega siempre es Alex. */
export const PLAYER_CHARACTER = "alex";

export const findCall = (c: CaseData, id: string): CaseCall | undefined => c.calls?.find((call) => call.id === id);

/** Respuestas entre las que hay que elegir ahora. Vacío si la conversación ya ha terminado. */
export const pendingReplies = (c: CaseData, call: CallState) => findCall(c, call.id)?.steps[call.step]?.replies ?? [];

/** Todo lo que se ha dicho hasta ahora, incluidas las respuestas equivocadas. */
export function callTranscript(c: CaseData, call: CallState): CaseCallLine[] {
  const steps = findCall(c, call.id)?.steps ?? [];
  return steps.slice(0, call.step + 1).flatMap((step) => [
    ...step.lines,
    ...call.replies
      .map((id) => step.replies?.find((r) => r.id === id))
      .filter((r) => r !== undefined)
      .flatMap((r) => [{ from: PLAYER_CHARACTER, text: r.text }, ...r.lines]),
  ]);
}

/** Dinero en camino a un estafador: hay que llamar al banco para pararlo. */
export const hasFraudInTransit = (c: CaseData, s: GameState) => (c.payments ?? []).some((p) => p.fraud && s.payments[p.id] === "approved");
