/**
 * El gusano: salta solo de un equipo infectado a otro que esté conectado y sin actualizar.
 * No se propaga nada de verdad: son reglas sobre los datos del caso.
 */
import type { CaseData } from "@hle/shared";
import type { GameState, MachineState } from "./state.ts";

const spreads = (m: MachineState) => m.status === "infected" && !m.isolated;
const vulnerable = (m: MachineState | undefined) => m !== undefined && m.status !== "infected" && !m.patched && !m.isolated;

/** Siguiente equipo que se contagiaría ahora mismo, o undefined si el gusano no puede saltar. */
export function nextWormTarget(c: CaseData, s: GameState) {
  if (!c.worm || !Object.values(s.machines).some(spreads)) return undefined;
  return c.worm.targets.find((t) => vulnerable(s.machines[t.machine]));
}
