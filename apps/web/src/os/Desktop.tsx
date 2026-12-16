import { useEffect, useRef, useState } from "react";
import { APP_REGISTRY } from "../apps/registry.tsx";
import { APP_META, type AppId, DESKTOP_APPS } from "./appMeta.ts";
import { useIsMobile } from "./hooks.ts";
import { NotificationCenter, Toasts } from "./Notifications.tsx";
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
    <div className="wallpaper fixed inset-0 overflow-hidden select-none">
      <div ref={areaRef} className="absolute inset-x-0 top-0 bottom-12" onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}>
        <ul
          aria-label="Escritorio"
          className="flex h-full flex-col flex-wrap content-start gap-2 p-3"
          onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}
        >
          {DESKTOP_APPS.map((appId) => (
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
      </div>

      <Taskbar isMobile={isMobile} />
      <StartMenu />
      <NotificationCenter />
      <Toasts />
    </div>
  );
}

function DesktopIcon({ appId, selected, onSelect }: { appId: AppId; selected: boolean; onSelect: () => void }) {
  const openApp = useOs((s) => s.openApp);
  const pointerType = useRef("mouse");
  const { Icon } = APP_REGISTRY[appId];
  const title = APP_META[appId].title;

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
        if (pointerType.current === "touch") openApp(appId);
      }}
      onDoubleClick={() => openApp(appId)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          openApp(appId);
        }
      }}
      className={`flex w-22 flex-col items-center gap-1 rounded-lg border p-2 text-center text-xs text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)] ${
        selected ? "border-white/40 bg-white/25" : "border-transparent hover:bg-white/10"
      }`}
    >
      <Icon className="size-12 drop-shadow" />
      <span className="leading-tight">{title}</span>
    </button>
  );
}
