import { useState } from "react";
import { LobbyClean } from "./LobbyClean.tsx";
import { LobbyScreen } from "./LobbyScreen.tsx";

/**
 * Qué portada se ve. Hay dos con la misma lógica (useLobby): la clásica (LobbyScreen) y la limpia (LobbyClean).
 * - LOBBY_VARIANT es la que sale en la web publicada.
 * - En desarrollo, el botón «🎨 Portada» cambia de una a otra y se recuerda en el navegador.
 * Para quitar la limpia: borra LobbyClean.tsx y lobby-clean.css, y deja aquí solo <LobbyScreen />.
 */
type LobbyVariant = "classic" | "clean";
const LOBBY_VARIANT: LobbyVariant = "classic";
const DEV_KEY = "hle-dev-lobby";

const readVariant = (): LobbyVariant => {
  if (!import.meta.env.DEV) return LOBBY_VARIANT;
  const saved = localStorage.getItem(DEV_KEY);
  return saved === "clean" || saved === "classic" ? saved : LOBBY_VARIANT;
};

export function Lobby() {
  const [variant, setVariant] = useState(readVariant);
  const switchVariant = () => {
    const other = variant === "clean" ? "classic" : "clean";
    localStorage.setItem(DEV_KEY, other);
    setVariant(other);
  };
  return variant === "clean" ? <LobbyClean onSwitchVariant={switchVariant} /> : <LobbyScreen onSwitchVariant={switchVariant} />;
}
