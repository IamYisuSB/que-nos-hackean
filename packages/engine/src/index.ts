/**
 * Motor del juego. TypeScript puro: sin React, sin red, sin base de datos y sin reloj.
 */
import type { CaseData, GameAction } from "@hle/shared";
import { type GameEffect, reduce } from "./reduce.ts";
import { createInitialState, type GameState } from "./state.ts";

export const ENGINE_VERSION = 1;

export { type GameEffect, reduce, type ReduceResult, visibleObjectives } from "./reduce.ts";
export * from "./safety.ts";
export * from "./siem.ts";
export * from "./wifi.ts";
export * from "./lan.ts";
export * from "./timeline.ts";
export * from "./access.ts";
export * from "./calls.ts";
export * from "./network.ts";
export * from "./worm.ts";
export * from "./state.ts";
export * from "./terminal.ts";
export * from "./verify.ts";

/**
 * Repite una partida completa desde el principio. Lo usará el servidor para calcular la puntuación oficial:
 * no se fía del estado que envía el cliente, solo de la lista de acciones.
 */
export function replay(caseData: CaseData, actions: GameAction[]): { state: GameState; effects: GameEffect[] } {
  let state = createInitialState(caseData);
  const effects: GameEffect[] = [];
  for (const action of actions) {
    const result = reduce(caseData, state, action);
    state = result.state;
    effects.push(...result.effects);
  }
  return { state, effects };
}
