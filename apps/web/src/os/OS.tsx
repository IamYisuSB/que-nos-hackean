import { useEffect } from "react";
import { BootScreen } from "./BootScreen.tsx";
import { Desktop } from "./Desktop.tsx";
import { LoginScreen } from "./LoginScreen.tsx";
import { PowerOffScreen } from "./PowerOffScreen.tsx";
import { useSettings, WALLPAPERS } from "./settings.ts";
import { useOs } from "./store.ts";

/** Raíz del PC simulado: aplica tema y fondo, y muestra la pantalla según la fase de la sesión. */
export function OS() {
  const session = useOs((s) => s.session);
  const theme = useSettings((s) => s.theme);
  const wallpaper = useSettings((s) => s.wallpaper);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("theme-light", theme === "light");
    root.style.colorScheme = theme;
    root.style.setProperty("--wallpaper", WALLPAPERS[wallpaper].css);
  }, [theme, wallpaper]);

  switch (session) {
    case "off":
      return <PowerOffScreen />;
    case "boot":
      return <BootScreen />;
    case "login":
      return <LoginScreen />;
    case "desktop":
      return <Desktop />;
  }
}
