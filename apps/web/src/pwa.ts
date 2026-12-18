/**
 * Actualizaciones de la PWA, con la API del navegador (sin dependencias).
 * El service worker nuevo se activa solo (`skipWaiting` y `clientsClaim` en vite.config.ts) y toma el control:
 * entonces la página se recarga para usar la versión nueva, pero nunca a mitad de un nivel.
 * Si se está jugando, espera a que el jugador vuelva a la portada.
 */
import { useGame } from "./game/store.ts";

/** Cada cuánto se mira si hay versión nueva, por si la pestaña se queda abierta mucho tiempo. */
const UPDATE_CHECK_MS = 60 * 60 * 1000;

const playing = () => useGame.getState().runId !== null;

export function setupPwa() {
  // En desarrollo no hay service worker: siempre se ve lo último.
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  // El primer controlador de una página que no tenía es la primera instalación; los siguientes, versiones nuevas.
  let controlled = navigator.serviceWorker.controller !== null;
  let reloadPending = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    if (playing()) reloadPending = true;
    else window.location.reload();
  });
  // Al volver a la portada se aplica la versión que estaba esperando.
  useGame.subscribe((game) => {
    if (reloadPending && game.runId === null) window.location.reload();
  });

  void navigator.serviceWorker
    .register("/sw.js", { scope: "/" })
    .then((registration) => setInterval(() => void registration.update(), UPDATE_CHECK_MS))
    .catch(() => {
      // Sin service worker el juego funciona igual; solo carga algo más lento.
    });
}
