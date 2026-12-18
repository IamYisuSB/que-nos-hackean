import { useEffect } from "react";
import { LobbyScreen } from "./account/LobbyScreen.tsx";
import { useGame, usePcInfo } from "./game/store.ts";
import { OS } from "./os/OS.tsx";
import { useSettings, useWallpaper, WALLPAPERS } from "./os/settings.ts";

/** Elección de nivel -> PC simulado. No hay cuentas: para el ranking basta un nombre al acabar cada nivel. */
export function App() {
  useTheme();
  const hasRun = useGame((g) => g.runId !== null);
  return hasRun ? <OS /> : <LobbyScreen />;
}

/** Aplica el tema y el fondo elegidos en Ajustes. */
function useTheme() {
  const theme = useSettings((s) => s.theme);
  const wallpaper = useWallpaper(usePcInfo().userId);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("theme-light", theme === "light");
    root.style.colorScheme = theme;
    root.style.setProperty("--wallpaper", WALLPAPERS[wallpaper].css);
  }, [theme, wallpaper]);
}
