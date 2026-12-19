import { useEffect, useRef } from "react";
import { APP_REGISTRY } from "../apps/registry.tsx";
import { Avatar } from "../game/Avatar.tsx";
import { useGame, usePcInfo } from "../game/store.ts";
import { appTitle } from "../game/programs.ts";
import { APP_META, desktopApps } from "./appMeta.ts";
import { LogoutIcon, PowerIcon } from "./icons.tsx";
import { useOs } from "./store.ts";

export function StartMenu() {
  const open = useOs((s) => s.startMenuOpen);
  const { setStartMenuOpen, openApp, logout, shutdown } = useOs.getState();
  const caseData = useGame((g) => g.caseData);
  const gameState = useGame((g) => g.state);
  const { user, userId } = usePcInfo();
  const menuRef = useRef<HTMLDivElement>(null);

  // Al abrir, el foco va al primer elemento. Escape cierra y devuelve el foco al botón de inicio.
  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setStartMenuOpen(false);
        document.getElementById("start-button")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setStartMenuOpen]);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-[8999]" aria-hidden="true" onPointerDown={() => setStartMenuOpen(false)} />
      <div
        ref={menuRef}
        id="start-menu"
        role="dialog"
        aria-label="Menú de inicio"
        className="animate-pop-in absolute bottom-14 left-2 z-[9001] flex w-[min(20rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-2xl border border-os-border bg-os-surface/95 text-os-text shadow-2xl backdrop-blur-md"
      >
        <div className="flex items-center gap-3 border-b border-os-border p-4">
          <Avatar id={userId} name={user.name} className="size-10" />
          <div>
            <p className="font-semibold">{user.name}</p>
            <p className="text-xs text-os-muted">{user.role}</p>
          </div>
        </div>

        <p className="px-4 pt-3 text-xs font-semibold tracking-wider text-os-muted uppercase">Aplicaciones</p>
        <ul className="p-2">
          {desktopApps(caseData, gameState).map((appId) => {
            const { Icon } = APP_REGISTRY[appId];
            const meta = APP_META[appId];
            return (
              <li key={appId}>
                <button
                  type="button"
                  onClick={() => openApp(appId)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-os-text/10"
                >
                  <Icon className="size-8" />
                  <span>
                    <span className="block text-sm font-medium">{appTitle(appId, caseData, gameState)}</span>
                    <span className="block text-xs text-os-muted">{meta.description}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex justify-end gap-1 border-t border-os-border bg-os-surface-2/60 p-2">
          <button type="button" onClick={logout} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-os-text/10">
            <LogoutIcon className="size-4" /> Cerrar sesión
          </button>
          <button type="button" onClick={shutdown} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-os-danger hover:text-white">
            <PowerIcon className="size-4" /> Apagar
          </button>
        </div>
      </div>
    </>
  );
}
