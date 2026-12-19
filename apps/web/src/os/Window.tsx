import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { APP_REGISTRY } from "../apps/registry.tsx";
import { useGame, usePlayerMachine } from "../game/store.ts";
import { useAppTitle } from "../game/programs.ts";
import { CloseIcon, MaximizeIcon, MinimizeIcon } from "./icons.tsx";
import { useOs } from "./store.ts";
import type { WindowState } from "./windowManager.ts";

const KEYBOARD_MOVE_STEP = 24;

/** Lo que contesta la nota de rescate del nivel 12 cuando intentas cerrarla. */
const RANSOM_STUCK = [
  "No puedes cerrarme: tus archivos siguen cifrados. 😈",
  "Cerrar la nota no descifra nada. Si quieres librarte de mí, recupera tus archivos.",
  "Sigue intentándolo… 🥔",
];

/**
 * La nota de rescate del nivel 12 no se deja cerrar mientras el PC siga cifrado (sí minimizar).
 * Es solo la ventana del PC simulado: el botón para salir del juego sigue a la vista.
 */
function useStubbornRansom(appId: string) {
  const status = usePlayerMachine()?.status;
  const hasNote = useGame((g) => g.caseData?.ransomNote !== undefined);
  return appId === "ransom" && hasNote && status === "encrypted";
}

export const windowDomId = (id: string) => `window-${id}`;

/** Lleva el foco del teclado a una ventana (por ejemplo, al elegirla en la barra de tareas). */
export function focusWindowElement(id: string) {
  requestAnimationFrame(() => document.getElementById(windowDomId(id))?.focus());
}

export function Window({ win, isMobile }: { win: WindowState; isMobile: boolean }) {
  const focused = useOs((s) => s.wm.focusedId === win.id);
  const { focusWindow, closeWindow, minimizeWindow, toggleMaximize, moveWindow } = useOs.getState();
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const meta = { title: useAppTitle(win.appId) };
  const { Icon, Component } = APP_REGISTRY[win.appId];
  const fullscreen = isMobile || win.maximized;
  const stubborn = useStubbornRansom(win.appId);
  const [stuck, setStuck] = useState(0);

  // Al abrirse, la ventana recibe el foco del teclado y deja de estar señalada por el jefe.
  useEffect(() => {
    // Si la app ya ha puesto el foco en algo suyo (como la línea de la terminal), se respeta.
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    useGame.getState().clearHighlight(win.appId);
  }, [win.appId]);

  const onTitlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || fullscreen || (e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - win.rect.x, dy: e.clientY - win.rect.y };
  };
  const onTitlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) moveWindow(win.id, e.clientX - drag.current.dx, e.clientY - drag.current.dy);
  };
  const endDrag = () => {
    drag.current = null;
  };

  const hasToast = useOs((s) => s.toasts.length > 0);

  // Teclado: Alt + flechas mueve la ventana.
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!e.altKey || fullscreen) return;
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!delta) return;
    e.preventDefault();
    moveWindow(win.id, win.rect.x + delta[0]! * KEYBOARD_MOVE_STEP, win.rect.y + delta[1]! * KEYBOARD_MOVE_STEP);
  };

  const style = fullscreen
    ? { zIndex: win.z }
    : { zIndex: win.z, left: win.rect.x, top: win.rect.y, width: win.rect.width, height: win.rect.height };

  return (
    <section
      ref={ref}
      id={windowDomId(win.id)}
      tabIndex={-1}
      aria-label={meta.title}
      hidden={win.minimized}
      onPointerDownCapture={() => focusWindow(win.id)}
      onKeyDown={onKeyDown}
      style={style}
      className={`animate-window-in absolute flex flex-col overflow-hidden border bg-os-surface text-os-text shadow-2xl outline-none ${
        fullscreen ? "inset-0 rounded-none border-transparent" : "rounded-xl"
      } ${focused ? "border-os-accent/60 shadow-black/50" : "border-os-border shadow-black/25"}`}
    >
      <div
        className={`flex h-10 shrink-0 touch-none items-center gap-2 border-b border-os-border pr-1 pl-3 select-none ${
          focused ? "bg-os-surface-2" : "bg-os-surface"
        } ${fullscreen ? "" : "cursor-grab active:cursor-grabbing"}`}
        onPointerDown={onTitlePointerDown}
        onPointerMove={onTitlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => !isMobile && toggleMaximize(win.id)}
      >
        <Icon className="size-5 shrink-0" />
        <h2 className={`flex-1 truncate text-sm font-medium ${focused ? "" : "text-os-muted"}`}>{meta.title}</h2>
        <div className="flex">
          <TitleButton label={`Minimizar ${meta.title}`} onClick={() => minimizeWindow(win.id)}>
            <MinimizeIcon className="size-4" />
          </TitleButton>
          {!isMobile && (
            <TitleButton label={win.maximized ? `Restaurar ${meta.title}` : `Maximizar ${meta.title}`} onClick={() => toggleMaximize(win.id)}>
              <MaximizeIcon className="size-4" restore={win.maximized} />
            </TitleButton>
          )}
          <TitleButton label={`Cerrar ${meta.title}`} onClick={() => (stubborn ? setStuck((n) => n + 1) : closeWindow(win.id))} danger>
            <CloseIcon className="size-4" />
          </TitleButton>
        </div>
      </div>
      {stubborn && stuck > 0 && (
        <p key={stuck} role="alert" className="animate-pop-in shrink-0 border-b border-os-danger/40 bg-os-danger/15 px-3 py-2 text-sm font-semibold text-os-danger">
          🔒 {RANSOM_STUCK[(stuck - 1) % RANSOM_STUCK.length]}
        </p>
      )}
      {/* El contenido ocupa exactamente el hueco de la ventana: cada app decide qué parte se desplaza. */}
      <div className="relative min-h-0 flex-1 select-text">
        {/* En móvil el aviso sale abajo: la app se encoge mientras dura, para que no tape ningún botón. */}
        <div className={`absolute inset-x-0 top-0 overflow-auto ${isMobile && hasToast ? "bottom-30" : "bottom-0"}`}>
          <Component />
        </div>
      </div>
    </section>
  );
}

function TitleButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid size-8 place-items-center rounded-md text-os-muted hover:text-os-text ${
        danger ? "hover:bg-os-danger hover:text-white" : "hover:bg-os-text/10"
      }`}
    >
      {children}
    </button>
  );
}
