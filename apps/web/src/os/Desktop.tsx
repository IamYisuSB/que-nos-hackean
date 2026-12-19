import { useEffect, useRef, useState } from "react";
import { APP_REGISTRY } from "../apps/registry.tsx";
import { CallScreen, GameCallScreen } from "../game/CallScreen.tsx";
import { FakePopups } from "../game/FakePopups.tsx";
import { Finale } from "../game/Finale.tsx";
import { useAppTitle } from "../game/programs.ts";
import { useActiveScare, useAlarmOn, useScareWarningPending } from "../game/scares.ts";
import { AlarmCountdowns, ScareOverlay, ScareWarning } from "../game/Scares.tsx";
import { Unmask } from "../game/Unmask.tsx";
import { useGame, usePcInfo, usePlayerMachine } from "../game/store.ts";
import { type AppId, desktopApps } from "./appMeta.ts";
import { useIsMobile } from "./hooks.ts";
import { NotificationCenter, Toasts } from "./Notifications.tsx";
import { useWallpaper, WALLPAPERS } from "./settings.ts";
import { StartMenu } from "./StartMenu.tsx";
import { useOs } from "./store.ts";
import { Taskbar } from "./Taskbar.tsx";
import { Window } from "./Window.tsx";

export function Desktop() {
  const windows = useOs((s) => s.wm.windows);
  const setViewport = useOs((s) => s.setViewport);
  const isMobile = useIsMobile();
  const areaRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<AppId | null>(null);
  const machineStatus = usePlayerMachine()?.status;
  const caseData = useGame((g) => g.caseData);
  const gameState = useGame((g) => g.state);
  const inCall = useGame((g) => g.inCall);
  const gameCallId = useGame((g) => (g.state?.status === "playing" ? g.state.call?.id : undefined));
  const finale = useGame((g) => g.finale);
  const unmask = useGame((g) => g.unmask);
  const scare = useActiveScare();
  const soundWarning = useScareWarningPending();
  // Con una llamada, el vídeo, un susto o un aviso en pantalla, lo de detrás no se puede usar.
  const covered = inCall || gameCallId !== undefined || finale || unmask || scare !== undefined || soundWarning;
  useAlarmOpensAntivirus();
  useCloseRemovedApps();
  const alarmOn = useAlarmOn();
  const infected = machineStatus === "infected";
  const encrypted = machineStatus === "encrypted" || machineStatus === "lost";

  // El caso avanza mientras el escritorio está en pantalla; al cerrar sesión o apagar, queda en pausa y guardado.
  useEffect(() => {
    useGame.getState().resume();
    return () => useGame.getState().pause();
  }, []);

  // Reloj del juego: un TICK por segundo mientras se juega (para síntomas y cuenta atrás del ransomware).
  useEffect(() => {
    const t = setInterval(() => {
      if (useGame.getState().state?.status === "playing") useGame.getState().dispatch("TICK");
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // Mide el área útil del escritorio (sin la barra de tareas) para colocar las ventanas.
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setViewport({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [setViewport]);

  return (
    <div className={`fixed inset-0 overflow-hidden select-none ${encrypted ? "ransom-wallpaper" : alarmOn ? "alarm-wallpaper" : "wallpaper"} ${infected ? "cursor-progress" : ""}`}>
      {/* Síntoma visible del ransomware: el fondo cambia por un aviso. Siempre indica que es una simulación. */}
      {encrypted && (
        <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/3 text-center font-black tracking-tight text-white/15 select-none">
          <span className="block text-4xl sm:text-6xl">ARCHIVOS CIFRADOS</span>
          <span className="block text-lg sm:text-2xl">CroqLocker · simulación</span>
        </p>
      )}
      {/* Nivel 11: con la alarma del antivirus falso, el fondo se llena de cuentas atrás (detrás de iconos y ventanas). */}
      {alarmOn && <AlarmCountdowns />}
      {inCall && <CallScreen />}
      {gameCallId && <GameCallScreen key={gameCallId} />}
      {finale && <Finale id={caseData?.finale} closeLabel="Ver mi informe" onClose={() => useGame.getState().endFinale()} />}
      {unmask && <Unmask />}
      <ScareOverlay />
      <ScareWarning />
      <div ref={areaRef} inert={covered} className="absolute inset-x-0 top-0 bottom-12" onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}>
        <ul
          aria-label="Escritorio"
          className="flex h-full flex-col flex-wrap content-start gap-2 p-3"
          onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}
        >
          {desktopApps(caseData, gameState).map((appId) => (
            <li key={appId}>
              <DesktopIcon appId={appId} selected={selected === appId} onSelect={() => setSelected(appId)} />
            </li>
          ))}
        </ul>

        {/* Capa propia de ventanas: su z-index nunca supera a la barra de tareas ni a los menús. */}
        <div className="pointer-events-none absolute inset-0 isolate *:pointer-events-auto">
          {windows.map((win) => (
            <Window key={win.id} win={win} isMobile={isMobile} />
          ))}
        </div>

        {/* Síntoma de la infección: ventanas emergentes falsas por encima de todo (menos la barra y los menús). */}
        <FakePopups />
      </div>

      <div inert={covered}>
        <Taskbar isMobile={isMobile} />
      </div>
      <StartMenu />
      <NotificationCenter />
      <Toasts />
    </div>
  );
}

function DesktopIcon({ appId, selected, onSelect }: { appId: AppId; selected: boolean; onSelect: () => void }) {
  const openApp = useOs((s) => s.openApp);
  const highlighted = useGame((g) => g.highlight === appId);
  const busyWallpaper = WALLPAPERS[useWallpaper(usePcInfo().userId)].busy;
  const pointerType = useRef("mouse");
  const { Icon } = APP_REGISTRY[appId];
  const title = useAppTitle(appId);
  const open = () => {
    useGame.getState().clearHighlight(appId);
    openApp(appId);
  };

  return (
    <button
      type="button"
      title={`${title}: doble clic para abrir`}
      onPointerDown={(e) => {
        pointerType.current = e.pointerType;
      }}
      onClick={() => {
        onSelect();
        // En pantallas táctiles basta un toque.
        if (pointerType.current === "touch") open();
      }}
      onDoubleClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          open();
        }
      }}
      className={`relative flex w-22 flex-col items-center gap-1 rounded-lg border p-2 text-center text-xs text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)] ${
        selected ? "border-white/40 bg-white/25" : "border-transparent hover:bg-white/10"
      } ${highlighted ? "animate-guide-pulse" : ""}`}
    >
      {/* El jefe señala esta app: anillo que late y etiqueta «¡Aquí!». */}
      {highlighted && (
        <span className="absolute -top-2 -right-3 rounded-full bg-yellow-300 px-1.5 py-0.5 text-[10px] font-bold text-neutral-900 [text-shadow:none]">
          ¡Aquí!
        </span>
      )}
      <Icon className="size-12 drop-shadow" />
      <span className={`leading-tight ${busyWallpaper ? "rounded bg-black/70 px-1.5 py-0.5" : ""}`}>{title}</span>
    </button>
  );
}

/** Nivel 12: al desinstalar TortillaGuard, su ventana se cierra (y su icono ya no sale); al recuperar los archivos, se va la nota de rescate. */
function useCloseRemovedApps() {
  const visible = useGame((g) => desktopApps(g.caseData, g.state).join(","));
  const recovered = useGame((g) => g.caseData?.ransomNote !== undefined && g.state?.machines[g.caseData.playerMachine]?.status === "recovered");
  useEffect(() => {
    const os = useOs.getState();
    for (const win of os.wm.windows) {
      if (win.appId === "antivirus" && !visible.split(",").includes("antivirus")) os.closeWindow(win.id);
      if (win.appId === "ransom" && recovered) os.closeWindow(win.id);
    }
  }, [visible, recovered]);
}

/** Cuando salta la alarma de TortillaGuard, su ventana se abre sola, como hace el scareware de verdad. */

function useAlarmOpensAntivirus() {
  const alarmOn = useAlarmOn();
  useEffect(() => {
    if (alarmOn) useOs.getState().openApp("antivirus");
  }, [alarmOn]);
}
