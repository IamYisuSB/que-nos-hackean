/**
 * Visor de registros (tomo 3): eventos de la oficina, el ataque que prueba contraseñas y el cortafuegos.
 * Todo sale de los datos del caso y del estado: nada es real.
 */
import type { CaseData, SiemEventKind } from "@hle/shared";
import type { GameState } from "./state.ts";

export interface SiemEntry {
  /** Clave única para la lista. */
  key: string;
  /** Solo los eventos escritos en el caso tienen id (se pueden marcar como sospechosos). */
  id?: string;
  atMs: number;
  /** Hora como sale en el visor: «08:24:12», o «dom 03:12» si es de otro día. */
  time: string;
  kind: SiemEventKind;
  account?: string;
  address?: string;
  detail: string;
}

const WEEKDAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"] as const;
const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, "0");

/** Hora del reloj del caso `ms` después de empezar (o antes, si es negativo). */
export function clockLabel(c: CaseData, ms: number): string {
  const [h = 8, m = 0] = (c.clock?.time ?? "08:00").split(":").map(Number);
  const startOfDay = (h * 60 + m) * 60_000;
  const total = startOfDay + ms;
  const dayOffset = Math.floor(total / DAY_MS);
  const inDay = total - dayOffset * DAY_MS;
  const hh = Math.floor(inDay / 3_600_000);
  const mm = Math.floor((inDay % 3_600_000) / 60_000);
  const ss = Math.floor((inDay % 60_000) / 1000);
  if (dayOffset === 0) return `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
  const start = WEEKDAYS.indexOf(c.clock?.weekday ?? "lunes");
  const day = WEEKDAYS[(((start + dayOffset) % 7) + 7) % 7]!;
  return `${day.slice(0, 3)} ${pad(hh)}:${pad(mm)}`;
}

export const isAddressBlocked = (s: GameState, address: string) => s.addressesBlocked?.[address] !== undefined;

/** Eventos que ya se ven, del más reciente al más antiguo. */
export function siemEvents(c: CaseData, s: GameState): SiemEntry[] {
  const siem = c.siem;
  if (!siem) return [];
  const now = s.elapsedMs;
  const entries: SiemEntry[] = siem.events
    .filter((e) => e.atMs <= now)
    .map((e) => ({ key: e.id, id: e.id, atMs: e.atMs, time: clockLabel(c, e.atMs), kind: e.kind, ...(e.account ? { account: e.account } : {}), ...(e.address ? { address: e.address } : {}), detail: e.detail }));

  // El ataque: un intento cada `everyMs`, cuenta tras cuenta, hasta que se bloquea su dirección.
  const spray = siem.spray;
  if (spray) {
    const blockedAt = s.addressesBlocked?.[spray.address];
    for (let i = 0; ; i++) {
      const at = spray.startMs + i * spray.everyMs;
      if (at > now || (blockedAt !== undefined && at >= blockedAt)) break;
      const account = spray.accounts[i % spray.accounts.length]!;
      entries.push({ key: `spray-${i}`, atMs: at, time: clockLabel(c, at), kind: "login-fail", account, address: spray.address, detail: spray.detail });
    }
    if (blockedAt !== undefined && blockedAt <= now) {
      entries.push({ key: "block-spray", atMs: blockedAt, time: clockLabel(c, blockedAt), kind: "config", address: spray.address, detail: "Cortafuegos: dirección bloqueada" });
    }
  }
  for (const b of s.breaches ?? []) {
    entries.push({ key: `breach-${b.account}`, atMs: b.at, time: clockLabel(c, b.at), kind: "login-ok", account: b.account, ...(spray ? { address: spray.address } : {}), detail: "Inicio de sesión correcto desde una dirección nueva" });
  }
  // Los bloqueos de las demás direcciones también se apuntan.
  for (const [address, at] of Object.entries(s.addressesBlocked ?? {})) {
    if (address === spray?.address || at > now) continue;
    entries.push({ key: `blocked-${address}`, atMs: at, time: clockLabel(c, at), kind: "config", address, detail: "Cortafuegos: dirección bloqueada" });
  }
  return entries.sort((a, b) => b.atMs - a.atMs || a.key.localeCompare(b.key));
}

/** La contraseña de la cuenta es débil y no se ha cambiado. */
export function hasWeakPassword(c: CaseData, s: GameState, account: string): boolean {
  const def = c.access?.accounts.find((a) => a.id === account);
  return def?.password === "weak" && !(s.passwordsReset ?? []).includes(account);
}

export const hasMfa = (s: GameState, account: string) => (s.mfaOn ?? []).includes(account);

/** Cuentas que aún tienen la contraseña débil. Las falsas no cuentan: esas se bloquean. */
export const weakAccounts = (c: CaseData, s: GameState) => (c.access?.accounts ?? []).filter((a) => a.kind !== "fake" && hasWeakPassword(c, s, a.id));

/** Cuentas que aún no tienen la verificación en dos pasos (solo en los casos que la usan). */
export const accountsWithoutMfa = (c: CaseData, s: GameState) =>
  (c.access?.accounts ?? []).filter((a) => a.kind !== "fake" && a.mfa !== undefined && !hasMfa(s, a.id));

export interface AccountLock {
  account: string;
  /** Desde cuándo está bloqueada. */
  since: number;
  /** Hasta cuándo, si nadie la desbloquea: cada intento del ataque lo alarga. */
  until: number;
  /** El ataque sigue probando con esta cuenta, así que el bloqueo se renueva. */
  renewing: boolean;
}

/** Último intento del ataque contra la cuenta (hasta ahora o hasta que se bloqueó su dirección). */
function lastSprayAttempt(c: CaseData, s: GameState, account: string): number | undefined {
  const spray = c.siem?.spray;
  const index = spray?.accounts.indexOf(account) ?? -1;
  if (!spray || index < 0) return undefined;
  const blockedAt = s.addressesBlocked?.[spray.address];
  const limit = blockedAt === undefined ? s.elapsedMs : Math.min(s.elapsedMs, blockedAt - 1);
  const first = spray.startMs + index * spray.everyMs;
  if (limit < first) return undefined;
  const round = spray.accounts.length * spray.everyMs;
  return first + Math.floor((limit - first) / round) * round;
}

/** Bloqueo por intentos de una cuenta, o `undefined` si puede entrar (nunca lo tuvo, se lo quitaron o caducó). */
export function accountLock(c: CaseData, s: GameState, account: string): AccountLock | undefined {
  const def = c.siem?.lockouts?.find((l) => l.account === account);
  if (!def || s.accountsUnlocked?.[account] !== undefined || def.atMs > s.elapsedMs) return undefined;
  const last = Math.max(def.atMs, lastSprayAttempt(c, s, account) ?? def.atMs);
  const until = last + def.lockMs;
  if (until <= s.elapsedMs) return undefined;
  const spray = c.siem!.spray!;
  return { account, since: def.atMs, until, renewing: !isAddressBlocked(s, spray.address) };
}

/** Cuentas que siguen bloqueadas por intentos fallidos. */
export const lockedAccounts = (c: CaseData, s: GameState): AccountLock[] =>
  (c.siem?.lockouts ?? []).map((l) => accountLock(c, s, l.account)).filter((l): l is AccountLock => l !== undefined);
