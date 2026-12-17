/**
 * Partida sin cuenta: se guarda solo en este navegador (localStorage) y no cuenta para el ranking.
 * Guarda el caso completo, así que la partida sigue igual aunque el caso cambie en el servidor.
 */
import { type CaseData, type GameAction, type Run, runSchema } from "@hle/shared";

const KEY = "hle-guest-run";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function newGuestRun(caseData: CaseData, caseVersion: number): Run {
  return { id: `guest-${Date.now()}`, status: "playing", actions: [], score: null, caseVersion, case: caseData, createdAt: new Date().toISOString() };
}

/** Partida a medias, o null si no hay o los datos están estropeados. */
export function readGuestRun(storage: Store = localStorage): Run | null {
  try {
    const parsed = runSchema.safeParse(JSON.parse(storage.getItem(KEY) ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Guarda la partida. Devuelve false si el navegador no deja (almacenamiento lleno o bloqueado). */
export function writeGuestRun(run: Run, actions: GameAction[], storage: Store = localStorage): boolean {
  try {
    storage.setItem(KEY, JSON.stringify({ ...run, actions }));
    return true;
  } catch {
    return false;
  }
}

export function clearGuestRun(storage: Store = localStorage) {
  try {
    storage.removeItem(KEY);
  } catch {
    // Sin acceso al almacenamiento no hay nada que borrar.
  }
}
