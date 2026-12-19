/**
 * El jugador: todo vive en este navegador (localStorage). Con cuenta (account.ts), el nombre, el código y el progreso
 * vienen de ella y el progreso se sube al servidor.
 *
 * - `name`: nombre opcional para el ranking. Se pregunta una vez, al empezar a jugar.
 * - `id`: código al azar que separa en el ranking a dos jugadores con el mismo nombre. No dice nada de la persona.
 * - `progress`: niveles superados y la mejor puntuación de cada uno, para marcarlos en la portada.
 */
import type { FinishRunResult } from "@hle/shared";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "./api.ts";

export interface LevelResult {
  /** Mejor puntuación oficial (la que da el servidor). */
  best: number;
  /** Lo ha superado alguna vez. */
  won: boolean;
}

interface PlayerState {
  id: string;
  name: string;
  /** Ya se le ha preguntado el nombre: no se vuelve a preguntar solo. */
  asked: boolean;
  progress: Record<string, LevelResult>;
  setName: (name: string) => void;
  playWithoutName: () => void;
  /** Apunta el resultado oficial de un nivel. */
  record: (caseSlug: string, result: FinishRunResult) => void;
  /** Borra las marcas de niveles superados. El ranking del servidor no cambia. */
  resetProgress: () => void;
}

/** 16 bytes al azar en base64url: 22 caracteres, imposibles de adivinar. */
export function newPlayerId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Antes, el nombre se guardaba en los ajustes del PC: se recupera para no pedirlo otra vez. */
function oldName(): string {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("hle-settings") ?? "null");
    const name = (saved as { state?: { playerName?: unknown } } | null)?.state?.playerName;
    return typeof name === "string" ? name : "";
  } catch {
    return "";
  }
}

export const usePlayer = create<PlayerState>()(
  persist(
    (set) => {
      const name = oldName();
      return {
        id: newPlayerId(),
        name,
        asked: name !== "",
        progress: {},
        setName: (name) => set({ name: name.trim().slice(0, 20), asked: true }),
        playWithoutName: () => set({ name: "", asked: true }),
        record: (caseSlug, { status, score }) =>
          set((s) => {
            const before = s.progress[caseSlug];
            const result = { best: Math.max(before?.best ?? 0, score), won: (before?.won ?? false) || status === "won" };
            return { progress: { ...s.progress, [caseSlug]: result } };
          }),
        resetProgress: () => set({ progress: {} }),
      };
    },
    { name: "hle-player", version: 1, partialize: ({ id, name, asked, progress }) => ({ id, name, asked, progress }) },
  ),
);

/**
 * Al terminar un nivel: apunta el resultado y, si el jugador tiene nombre, lo pone en el ranking.
 * Devuelve el nombre con el que ha quedado, o null si juega sin nombre.
 */
export async function saveResult(run: { id: string; token: string; caseSlug: string }, result: FinishRunResult): Promise<string | null> {
  const { name, id, record } = usePlayer.getState();
  record(run.caseSlug, result);
  if (!name) return null;
  await api.setAlias(run.id, run.token, name, id);
  return name;
}
