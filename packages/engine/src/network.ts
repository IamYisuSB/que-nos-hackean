/** Red simulada de la oficina: solo datos del caso. No se conecta a ninguna red de verdad. */
import type { CaseData, CaseDevice, IpStatus } from "@hle/shared";
import type { GameState } from "./state.ts";

const devicesOf = (c: CaseData): CaseDevice[] => c.network?.devices ?? [];
const inOfficeNetwork = (c: CaseData, ip: string) => c.network !== undefined && ip.startsWith(c.network.prefix);

/** ¿Está bien la dirección actual de un aparato? */
export function ipStatus(c: CaseData, s: GameState, deviceId: string): IpStatus {
  const ip = s.deviceIps[deviceId] ?? "";
  if (!inOfficeNetwork(c, ip)) return "outside";
  if (devicesOf(c).some((d) => d.id !== deviceId && s.deviceIps[d.id] === ip)) return "conflict";
  const range = devicesOf(c).find((d) => d.id === deviceId)?.ipRange;
  const last = Number(ip.split(".").at(-1));
  return range && (last < range.from || last > range.to) ? "unreserved" : "ok";
}

/** El PC del jugador está conectado (no se ha aislado). */
export const isPlayerOnline = (c: CaseData, s: GameState) => !s.machines[c.playerMachine]?.isolated;

/** Aparatos que contestan en una dirección. Si hay conflicto, contesta más de uno; un equipo aislado no contesta. */
export function respondersAt(c: CaseData, s: GameState, ip: string): CaseDevice[] {
  if (!inOfficeNetwork(c, ip)) return [];
  return devicesOf(c).filter((d) => s.deviceIps[d.id] === ip && !s.machines[d.id]?.isolated);
}

/** Dirección apuntada para un nombre (el DNS de la oficina), o undefined si nadie se llama así. */
export function resolveHost(c: CaseData, s: GameState, host: string): string | undefined {
  const device = devicesOf(c).find((d) => d.host === host);
  return device && (device.dnsIp ?? s.deviceIps[device.id]);
}
