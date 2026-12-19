/**
 * La cuenta del jugador (opcional). Sin cuenta, todo sigue viviendo en este navegador (player.ts).
 * Con cuenta:
 * - el nombre de usuario es el nombre del ranking,
 * - el código de jugador es el de la cuenta (así el ranking no se parte entre dispositivos),
 * - el progreso se junta con el del servidor al entrar y se sube cada vez que cambia.
 */
import { mergeProgress } from "@hle/shared";
import { create } from "zustand";
import { ApiError, api } from "./api.ts";
import { authClient } from "./auth.ts";
import { newPlayerId, usePlayer } from "./player.ts";

export interface AccountUser {
  username: string;
  email: string;
}

interface AccountState {
  /** unknown: aún no se sabe · disabled: el servidor no tiene cuentas · guest: sin cuenta · user: con cuenta */
  status: "unknown" | "disabled" | "guest" | "user";
  user: AccountUser | null;
}

export const useAccount = create<AccountState>(() => ({ status: "unknown", user: null }));

/** Pregunta al servidor con qué cuenta se está (la cookie de sesión) y deja el progreso al día. */
export async function loadAccount(): Promise<void> {
  try {
    const { user } = await api.me();
    if (!user) return useAccount.setState({ status: "guest", user: null });
    const player = usePlayer.getState();
    // Lo jugado en este navegador se suma a la cuenta; el servidor devuelve lo mejor de los dos.
    const progress = await api.saveProgress(mergeProgress(user.progress, player.progress));
    usePlayer.setState({ name: user.username, asked: true, progress, ...(user.playerId ? { id: user.playerId } : {}) });
    useAccount.setState({ status: "user", user: { username: user.username, email: user.email } });
  } catch (err) {
    // 404: este servidor no tiene cuentas. Sin conexión: se juega como invitado hasta volver a preguntar.
    useAccount.setState({ status: err instanceof ApiError && err.status === 404 ? "disabled" : "guest", user: null });
  }
}

/** Al salir, este navegador se olvida de la cuenta (por si es un ordenador compartido). Lo jugado sigue en la cuenta. */
function forgetAccount() {
  useAccount.setState({ status: "guest", user: null });
  usePlayer.setState({ id: newPlayerId(), name: "", asked: false, progress: {} });
}

export async function signOut(): Promise<void> {
  await authClient.signOut();
  forgetAccount();
}

export async function deleteAccount(): Promise<void> {
  await api.deleteAccount();
  await authClient.signOut().catch(() => undefined);
  forgetAccount();
}

// Cada vez que cambia el progreso (al superar un nivel), se sube a la cuenta.
usePlayer.subscribe((state, before) => {
  if (state.progress === before.progress || useAccount.getState().status !== "user") return;
  void api.saveProgress(state.progress).catch(() => undefined);
});
