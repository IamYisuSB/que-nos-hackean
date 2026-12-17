import { useEffect, useState } from "react";
import { AccountScreen } from "./account/AccountScreen.tsx";
import { authClient } from "./account/auth.ts";
import { LobbyScreen } from "./account/LobbyScreen.tsx";
import { useGame, usePcInfo } from "./game/store.ts";
import { OS } from "./os/OS.tsx";
import { useSettings, useWallpaper, WALLPAPERS } from "./os/settings.ts";

/** Elección de caso -> PC simulado. Se juega sin cuenta; la cuenta es opcional, para el ranking y para seguir en otro dispositivo. */
export function App() {
  useTheme();
  const hasRun = useGame((g) => g.runId !== null);
  const { data: session, isPending } = authClient.useSession();

  const [accountOpen, setAccountOpen] = useState(false);

  // La sesión se vuelve a comprobar al enfocar la ventana. "Cargando" solo sale la primera vez:
  // si no, cambiar de pestaña desmontaría el formulario y borraría lo escrito.
  const [checked, setChecked] = useState(false);
  if (!checked && !isPending) setChecked(true);
  // Al entrar en la cuenta se vuelve a los casos, y al salir de ella también.
  if (session && accountOpen) setAccountOpen(false);

  // Con una partida abierta, un fallo de red al comprobar la sesión no saca al jugador del PC.
  if (hasRun) return <OS />;
  if (accountOpen && !session) return <AccountScreen onBack={() => setAccountOpen(false)} />;
  if (!checked) return <Loading />;
  return <LobbyScreen key={session?.user.id ?? "guest"} alias={session?.user.name ?? null} onAccount={() => setAccountOpen(true)} />;
}

function Loading() {
  return (
    <div role="status" className="fixed inset-0 grid place-items-center bg-background text-foreground">
      Cargando…
    </div>
  );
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
