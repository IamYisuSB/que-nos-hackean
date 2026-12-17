import { useEffect, useState } from "react";
import { AccountScreen } from "./account/AccountScreen.tsx";
import { authClient } from "./account/auth.ts";
import { LobbyScreen } from "./account/LobbyScreen.tsx";
import { useGame } from "./game/store.ts";
import { OS } from "./os/OS.tsx";
import { useSettings, WALLPAPERS } from "./os/settings.ts";

/** Cuenta real -> elección de caso -> PC simulado. Solo las dos primeras pantallas quedan fuera del PC. */
export function App() {
  useTheme();
  const hasRun = useGame((g) => g.runId !== null);
  const { data: session, isPending, error, refetch } = authClient.useSession();

  // La sesión se vuelve a comprobar al enfocar la ventana. "Cargando" solo sale la primera vez:
  // si no, cambiar de pestaña desmontaría el formulario y borraría lo escrito.
  const [checked, setChecked] = useState(false);
  if (!checked && !isPending && !error) setChecked(true);

  // Con una partida abierta, un fallo de red al comprobar la sesión no saca al jugador del PC.
  if (hasRun) return <OS />;
  if (session) return <LobbyScreen key={session.user.id} alias={session.user.name} />;
  if (checked) return <AccountScreen />;
  if (isPending) return <Message text="Cargando…" />;
  return <Message text="No se puede conectar con el servidor." onRetry={() => void refetch()} />;
}

function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div role="status" className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-background text-foreground">
      <p>{text}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">
          Reintentar
        </button>
      )}
    </div>
  );
}

/** Aplica el tema y el fondo elegidos en Ajustes. */
function useTheme() {
  const theme = useSettings((s) => s.theme);
  const wallpaper = useSettings((s) => s.wallpaper);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("theme-light", theme === "light");
    root.style.colorScheme = theme;
    root.style.setProperty("--wallpaper", WALLPAPERS[wallpaper].css);
  }, [theme, wallpaper]);
}
