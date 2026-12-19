import { useState } from "react";
import { FeedbackDialog, useFeedbackEnabled } from "../account/FeedbackDialog.tsx";
import { BugIcon } from "../account/lobbyIcons.tsx";
import { APP_REGISTRY } from "../apps/registry.tsx";
import { useGameNow } from "../game/useGameClock.ts";
import { useGame, usePlayerMachine } from "../game/store.ts";
import { appTitle } from "../game/programs.ts";
import { formatDate, formatTime, useNetworkStatus } from "./hooks.ts";
import { BellIcon, CroquetaLogo, HomeIcon, NetworkIcon, SpeakerIcon } from "./icons.tsx";
import { useSettings } from "./settings.ts";
import { useOs } from "./store.ts";
import { focusWindowElement } from "./Window.tsx";

export function Taskbar({ isMobile }: { isMobile: boolean }) {
  const windows = useOs((s) => s.wm.windows);
  const focusedId = useOs((s) => s.wm.focusedId);
  const startMenuOpen = useOs((s) => s.startMenuOpen);
  const panelOpen = useOs((s) => s.notificationPanelOpen);
  const sound = useSettings((s) => s.sound);
  const setSound = useSettings((s) => s.setSound);
  const unread = useOs((s) => s.notifications.filter((n) => !n.read).length);
  const { setStartMenuOpen, setNotificationPanelOpen, taskbarClick, showDesktop } = useOs.getState();
  const serverStatus = useNetworkStatus();
  // Si el jugador aísla el equipo, la red del PC simulado aparece desconectada.
  const isolated = usePlayerMachine()?.isolated ?? false;
  const network = isolated ? "offline" : serverStatus;
  const now = useGameNow();
  const caseData = useGame((g) => g.caseData);
  const gameState = useGame((g) => g.state);
  const feedbackEnabled = useFeedbackEnabled();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <nav
      aria-label="Barra de tareas"
      className="absolute inset-x-0 bottom-0 z-[9000] flex h-12 items-center gap-1 border-t border-os-border bg-os-bg/85 px-2 text-os-text backdrop-blur-md"
    >
      <button
        type="button"
        id="start-button"
        aria-label="Menú de inicio"
        aria-expanded={startMenuOpen}
        aria-controls="start-menu"
        onClick={() => setStartMenuOpen(!startMenuOpen)}
        className={`flex h-9 items-center gap-2 rounded-lg px-2.5 font-semibold hover:bg-os-text/10 ${startMenuOpen ? "bg-os-text/15" : ""}`}
      >
        <CroquetaLogo className="size-6" />
        <span className="hidden text-sm sm:inline">Inicio</span>
      </button>

      {isMobile && (
        <button type="button" aria-label="Ir al escritorio" onClick={showDesktop} className="grid size-9 place-items-center rounded-lg hover:bg-os-text/10">
          <HomeIcon className="size-5" />
        </button>
      )}

      <ul className="flex min-w-0 flex-1 gap-1 overflow-x-auto" aria-label="Aplicaciones abiertas">
        {windows.map((win) => {
          const { Icon } = APP_REGISTRY[win.appId];
          const active = win.id === focusedId && !win.minimized;
          const title = appTitle(win.appId, caseData, gameState);
          return (
            <li key={win.id}>
              <button
                type="button"
                aria-pressed={active}
                aria-label={win.minimized ? `${title} (minimizada)` : title}
                title={title}
                onClick={() => {
                  taskbarClick(win.id);
                  if (!active) focusWindowElement(win.id);
                }}
                className={`relative flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm hover:bg-os-text/10 ${active ? "bg-os-text/15" : ""}`}
              >
                <Icon className="size-5" />
                <span className="hidden max-w-28 truncate md:inline">{title}</span>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0.5 left-1/2 h-1 -translate-x-1/2 rounded-full bg-os-accent ${active ? "w-4" : "w-1.5 opacity-70"}`}
                />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-1 text-xs">
        <span
          className={`grid size-9 place-items-center rounded-lg ${network === "offline" ? "text-os-danger" : ""}`}
          title={isolated ? "Equipo aislado de la red" : network === "online" ? "Conectado a la red de la oficina" : network === "offline" ? "Sin conexión" : "Comprobando red"}
          role="status"
        >
          <NetworkIcon className="size-5" online={network !== "offline"} />
          <span className="sr-only">{isolated ? "Red: equipo aislado" : network === "online" ? "Red: conectado" : network === "offline" ? "Red: sin conexión" : "Red: comprobando"}</span>
        </span>
        {/* Fuera de la historia: avisar al autor de un fallo del juego o mandarle una idea. */}
        {feedbackEnabled && (
          <button
            type="button"
            aria-label="Avisar de un fallo del juego o mandar una sugerencia"
            title="Fallos e ideas (para el autor del juego)"
            onClick={() => setFeedbackOpen(true)}
            className="grid size-9 place-items-center rounded-lg hover:bg-os-text/10"
          >
            <BugIcon className="size-5" />
          </button>
        )}
        <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} level={caseData?.slug} />
        {/* Altavoz: silencia o activa los sonidos (avisos, tono de llamada y vídeo final). Es el mismo ajuste que en Ajustes. */}
        <button
          type="button"
          aria-label="Silenciar sonidos"
          aria-pressed={!sound}
          title={sound ? "Silenciar los sonidos" : "Activar los sonidos"}
          onClick={() => setSound(!sound)}
          className="grid size-9 place-items-center rounded-lg hover:bg-os-text/10"
        >
          <SpeakerIcon className={`size-5 ${sound ? "" : "text-os-danger"}`} muted={!sound} />
        </button>
        <button
          type="button"
          aria-label={unread > 0 ? `Notificaciones, ${unread} sin leer` : "Notificaciones"}
          aria-expanded={panelOpen}
          aria-controls="notification-center"
          onClick={() => setNotificationPanelOpen(!panelOpen)}
          className={`relative grid size-9 place-items-center rounded-lg hover:bg-os-text/10 ${panelOpen ? "bg-os-text/15" : ""}`}
        >
          <BellIcon className="size-5" />
          {unread > 0 && (
            <span aria-hidden="true" className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-os-danger px-1 text-[10px] font-bold text-white">
              {unread}
            </span>
          )}
        </button>
        <time dateTime={now.toISOString()} className="flex flex-col items-end px-1.5 leading-tight tabular-nums">
          <span>{formatTime(now)}</span>
          <span className="hidden text-os-muted sm:inline">{formatDate(now)}</span>
        </time>
      </div>
    </nav>
  );
}
