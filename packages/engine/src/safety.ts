/**
 * Qué falta para que todo acabe a salvo: equipos sin virus, red bien y cuentas como deben.
 * Lo usa el final de la partida y, si algo falla, el jefe lo explica con nombres concretos.
 */
import type { CaseData } from "@hle/shared";
import { isAccountOk, isAccountStolen } from "./access.ts";
import { ipStatus } from "./network.ts";
import { lockedAccounts } from "./siem.ts";
import { connectedNetwork, wifiState } from "./wifi.ts";
import { gadgetsWithDefaultPassword, iotInOffice, officeInGuest, outdatedGadgets } from "./lan.ts";
import { type GameState, SAFE_STATUSES } from "./state.ts";

export function safetyIssues(c: CaseData, s: GameState): string[] {
  const issues: string[] = [];
  const machineName = (id: string) =>
    id === c.playerMachine ? "este equipo" : (c.network?.devices.find((d) => d.id === id)?.name ?? c.initialState.machines.find((m) => m.id === id)?.name ?? id);

  for (const [id, machine] of Object.entries(s.machines)) {
    if (SAFE_STATUSES.includes(machine.status)) continue;
    issues.push(machine.status === "encrypted" ? `${machineName(id)} sigue con los archivos cifrados` : `${machineName(id)} todavía tiene un virus`);
  }
  for (const device of c.network?.devices ?? []) {
    if (device.ipRange && ipStatus(c, s, device.id) !== "ok") issues.push(`${device.name} no tiene una dirección IP correcta`);
  }
  for (const account of c.access?.accounts ?? []) {
    if (isAccountOk(s, account)) continue;
    if (isAccountStolen(s, account)) issues.push(`la cuenta de ${account.name} está sin proteger`);
    else if (account.kind === "fake") issues.push(`la cuenta «${account.name}» es del intruso y no está bloqueada`);
    else issues.push(`${account.name} sigue con la cuenta bloqueada`);
  }
  for (const address of c.siem?.addresses ?? []) {
    const blocked = s.addressesBlocked?.[address.id] !== undefined;
    if (address.malicious && !blocked) issues.push(`la dirección ${address.ip} sigue atacando`);
    if (!address.malicious && blocked) issues.push(`${address.owner} (${address.ip}) sigue bloqueada en el cortafuegos`);
  }
  if (c.lan) {
    for (const g of iotInOffice(c, s)) issues.push(`${g.name} sigue en la red de la oficina`);
    for (const g of officeInGuest(c, s)) issues.push(`${g.name} está en la red de invitados y la oficina no llega a ella`);
    for (const g of gadgetsWithDefaultPassword(c, s)) issues.push(`${g.name} sigue con la contraseña de fábrica`);
    for (const g of outdatedGadgets(c, s)) issues.push(`${g.name} sigue sin actualizar`);
  }
  if (c.wifi) {
    const net = connectedNetwork(c, s);
    if (net && !net.legit) issues.push(`el portátil sigue conectado a la red falsa «${net.ssid}»`);
    else if (!net) issues.push("el portátil está sin conexión");
    else if (!wifiState(s).vpn) issues.push(`la VPN de la empresa está apagada en una red pública`);
  }
  for (const lock of lockedAccounts(c, s)) {
    const name = c.access?.accounts.find((a) => a.id === lock.account)?.name ?? lock.account;
    issues.push(`la cuenta de ${name} sigue bloqueada por los intentos fallidos`);
  }
  return issues;
}

/** Une frases en español: «a», «a y b», «a, b y c». */
export function joinIssues(issues: string[]): string {
  return issues.length <= 1 ? (issues[0] ?? "") : `${issues.slice(0, -1).join(", ")} y ${issues.at(-1)}`;
}
