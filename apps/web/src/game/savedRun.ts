/**
 * Partida a medias guardada en este navegador (localStorage), con su código secreto.
 * Sirve para seguir jugando al volver. Las acciones también se guardan en el servidor, que es quien da los puntos.
 */
import { type GameAction, type Run, runSchema } from "@hle/shared";

const KEY = "hle-run";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Partida a medias, o null si no hay o los datos están estropeados (o son de una versión vieja del juego). */
export function readSavedRun(storage: Store = localStorage): Run | null {
  try {
    const parsed = runSchema.safeParse(JSON.parse(storage.getItem(KEY) ?? "null"));
    return parsed.success && parsed.data.status === "playing" ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Guarda la partida. Devuelve false si el navegador no deja (almacenamiento lleno o bloqueado). */
export function writeSavedRun(run: Run, actions: GameAction[], storage: Store = localStorage): boolean {
  try {
    storage.setItem(KEY, JSON.stringify({ ...run, actions }));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedRun(storage: Store = localStorage) {
  try {
    storage.removeItem(KEY);
    // Partidas de cuando se podía jugar sin servidor: ya no sirven.
    storage.removeItem("hle-guest-run");
  } catch {
    // Sin acceso al almacenamiento no hay nada que borrar.
  }
}
