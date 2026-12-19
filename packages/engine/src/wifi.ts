/**
 * Wifi y VPN (tomo 3): las redes que ve el portátil, cuál es la falsa y si la conexión va protegida.
 * Todo es simulado: no hay redes de verdad ni se escribe ninguna contraseña.
 */
import type { CaseData, CaseWifiNetwork } from "@hle/shared";
import type { GameState } from "./state.ts";

export const wifiState = (s: GameState) => s.wifi ?? { on: null, vpn: false, inspected: [], reported: [], joined: [], portalLogins: [], leakUsed: false };

/** Red a la que está conectado el portátil, si hay alguna. */
export function connectedNetwork(c: CaseData, s: GameState): CaseWifiNetwork | undefined {
  const on = wifiState(s).on;
  return on ? c.wifi?.networks.find((n) => n.id === on) : undefined;
}

/** La red pide iniciar sesión en su portal y aún no se ha hecho: hasta entonces no deja salir a Internet. */
export function portalPending(c: CaseData, s: GameState): boolean {
  const net = connectedNetwork(c, s);
  return !!net?.portal && !wifiState(s).portalLogins.includes(net.id);
}
