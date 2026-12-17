/** Cuentas de la empresa y registro de accesos. Todo son datos del caso. */
import type { AccessEntry, CaseAccount, CaseData } from "@hle/shared";
import type { GameState } from "./state.ts";

const accountsOf = (c: CaseData): CaseAccount[] => c.access?.accounts ?? [];

/** ¿La cuenta ha quedado como debe? La robada, protegida; la falsa, bloqueada; las demás, sin bloquear. */
export function isAccountOk(s: GameState, account: CaseAccount): boolean {
  const status = s.accounts[account.id]?.status;
  if (account.kind === "stolen") return status === "secured";
  if (account.kind === "fake") return status === "blocked";
  return status !== "blocked";
}

export const allAccountsOk = (c: CaseData, s: GameState) => accountsOf(c).every((a) => isAccountOk(s, a));

/** El intruso sigue dentro si le queda alguna cuenta con la que entrar. */
export function isIntruderInside(c: CaseData, s: GameState): boolean {
  return accountsOf(c).some((a) => {
    const status = s.accounts[a.id]?.status;
    return (a.kind === "stolen" && status === "active") || (a.kind === "fake" && status !== "blocked");
  });
}

/**
 * Líneas del registro que ya se ven. Algunas aparecen durante la partida, con el paso del tiempo
 * o un rato después de bloquear una cuenta: así el registro se mueve en directo.
 */
export function visibleAccessLog(c: CaseData, s: GameState): AccessEntry[] {
  return (c.access?.log ?? []).filter((entry) => {
    let appearsAt = entry.afterMs ?? 0;
    if (entry.afterBlocked) {
      const blockedAt = s.accounts[entry.afterBlocked]?.firstBlockedAt;
      if (blockedAt == null) return false;
      appearsAt += blockedAt;
    }
    if (appearsAt > s.elapsedMs) return false;
    // Con la cuenta ya bloqueada, el intruso no llega a entrar.
    const ownBlock = s.accounts[entry.account]?.firstBlockedAt;
    return !(entry.ok && appearsAt > 0 && ownBlock != null && ownBlock <= appearsAt);
  });
}
