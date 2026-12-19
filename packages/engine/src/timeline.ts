/**
 * Línea de tiempo (tomo 3): el jugador ordena lo que pasó. Las tarjetas sin colocar son las que no están ni en la
 * línea ni descartadas.
 */
import type { CaseData, CaseTimelineCard } from "@hle/shared";
import type { GameState } from "./state.ts";

export const timelineState = (s: GameState) => s.timeline ?? { order: [], discarded: [], solved: false };

export function unplacedCards(c: CaseData, s: GameState): CaseTimelineCard[] {
  const t = timelineState(s);
  return (c.timeline?.cards ?? []).filter((card) => !t.order.includes(card.id) && !t.discarded.includes(card.id));
}

/** Cuántas tarjetas están fuera de sitio: en la línea en un puesto que no es el suyo, o descartadas o puestas sin deber. */
export function timelineMistakes(c: CaseData, s: GameState): number {
  const t = timelineState(s);
  const cards = c.timeline?.cards ?? [];
  let wrong = 0;
  for (const card of cards) {
    const at = t.order.indexOf(card.id);
    if (card.step === undefined) wrong += at >= 0 ? 1 : 0;
    else if (at + 1 !== card.step) wrong++;
  }
  return wrong;
}
