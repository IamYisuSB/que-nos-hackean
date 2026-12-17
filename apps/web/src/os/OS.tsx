import { BootScreen } from "./BootScreen.tsx";
import { Desktop } from "./Desktop.tsx";
import { LoginScreen } from "./LoginScreen.tsx";
import { PowerOffScreen } from "./PowerOffScreen.tsx";
import { useOs } from "./store.ts";

/** Raíz del PC simulado: muestra la pantalla según la fase de la sesión. */
export function OS() {
  const session = useOs((s) => s.session);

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
