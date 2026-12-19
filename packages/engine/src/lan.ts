/**
 * Mapa de red (tomo 3): los aparatos de la oficina, en qué red está cada uno y si son un peligro.
 * Los aparatos «conectados» (IoT) van en la red de invitados, con contraseña propia y actualizados.
 */
import type { CaseData, CaseGadget } from "@hle/shared";
import type { GameState } from "./state.ts";

const lanState = (s: GameState) => s.lan ?? { zones: {}, passwords: [], updated: [], inspected: [], warned: false, breachedAt: null };

export const gadgetZone = (s: GameState, g: CaseGadget) => lanState(s).zones[g.id] ?? g.zone;
export const hasDefaultPassword = (s: GameState, g: CaseGadget) => g.defaultPassword && !lanState(s).passwords.includes(g.id);
export const isOutdated = (s: GameState, g: CaseGadget) => g.latest !== undefined && !lanState(s).updated.includes(g.id);
export const isInspected = (s: GameState, id: string) => lanState(s).inspected.includes(id);

/** Aparatos con la contraseña de fábrica, sin actualizar, conectados en la red de la oficina, u de oficina en invitados. */
export const gadgetsWithDefaultPassword = (c: CaseData, s: GameState) => (c.lan?.gadgets ?? []).filter((g) => hasDefaultPassword(s, g));
export const outdatedGadgets = (c: CaseData, s: GameState) => (c.lan?.gadgets ?? []).filter((g) => isOutdated(s, g));
export const iotInOffice = (c: CaseData, s: GameState) => (c.lan?.gadgets ?? []).filter((g) => g.iot && gadgetZone(s, g) === "office");
export const officeInGuest = (c: CaseData, s: GameState) => (c.lan?.gadgets ?? []).filter((g) => !g.iot && gadgetZone(s, g) === "guest");

/** El aparato del atacante: ya avisó de tráfico raro y si ha entrado en el servidor. */
export function intrusionStatus(c: CaseData, s: GameState): { warned: boolean; breachedAt: number | null } {
  const l = lanState(s);
  return { warned: c.lan?.intrusion !== undefined && l.warned, breachedAt: l.breachedAt };
}
