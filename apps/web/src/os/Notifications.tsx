import { useEffect, useRef, useState } from "react";
import { Avatar } from "../game/Avatar.tsx";
import { useGameTime } from "../game/useGameClock.ts";
import { PHOTO_URLS } from "../game/photos.ts";
import { Sticker } from "../game/Sticker.tsx";
import { villainStyle } from "../game/villains.ts";
import { playChime } from "./chime.ts";
import { formatTime, useIsMobile } from "./hooks.ts";
import { BellIcon, CloseIcon } from "./icons.tsx";
import { useSettings } from "./settings.ts";
import { type OsNotification, useOs } from "./store.ts";

/** Tiempo de lectura: 8 s como mínimo, más 70 ms por letra, con un máximo de 20 s. */
export function toastDuration(notification: Pick<OsNotification, "title" | "body">): number {
  const chars = notification.title.length + notification.body.length;
  return Math.min(20_000, Math.max(8_000, 4_000 + chars * 70));
}

/**
 * Avisos emergentes. Se leen en voz alta con lectores de pantalla.
 * Escritorio: arriba a la derecha, hasta 3. Móvil: abajo, encima de la barra, de uno en uno, para no tapar los iconos.
 */
export function Toasts() {
  const isMobile = useIsMobile();
  const toasts = useOs((s) => s.toasts);
  const notifications = useOs((s) => s.notifications);
  const visible = toasts.map((id) => notifications.find((n) => n.id === id)).filter((n): n is OsNotification => n !== undefined);

  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed z-[9002] flex flex-col gap-2 ${
        isMobile ? "inset-x-2 bottom-14" : "top-3 right-3 w-[22rem]"
      }`}
    >
      {visible.slice(isMobile ? -1 : -3).map((n) => (
        <Toast key={n.id} notification={n} />
      ))}
    </div>
  );
}

function Toast({ notification }: { notification: OsNotification }) {
  const dismissToast = useOs((s) => s.dismissToast);
  const duration = toastDuration(notification);
  // Mientras el ratón está encima o el aviso tiene el foco, el tiempo se para.
  const [paused, setPaused] = useState(false);
  const remaining = useRef(duration);

  // Suena al aparecer, si el sonido está activado (altavoz de la barra de tareas o Ajustes).
  useEffect(() => {
    if (useSettings.getState().sound) playChime(notification.from ? "message" : "system");
  }, [notification.from]);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const t = setTimeout(() => dismissToast(notification.id), remaining.current);
    return () => {
      clearTimeout(t);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused, notification.id, dismissToast]);

  return (
    <div
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="animate-toast-in pointer-events-auto relative flex gap-3 overflow-hidden rounded-xl border border-os-border bg-os-surface/95 p-3 text-os-text shadow-xl backdrop-blur-md"
    >
      {notification.from ? (
        <Avatar id={notification.from.id} name={notification.from.name} className="size-11 text-sm" />
      ) : notification.sticker ? (
        <Sticker id={notification.sticker} className="w-18 shrink-0 self-center" />
      ) : (
        <BellIcon className="mt-0.5 size-5 shrink-0 text-os-accent" />
      )}
      <div className="min-w-0 flex-1">
        <p className={`text-sm ${villainStyle(notification.from?.id) ? `font-black uppercase ${villainStyle(notification.from?.id)?.name}` : "font-semibold"}`}>{notification.title}</p>
        <p className="line-clamp-3 text-sm text-os-muted sm:line-clamp-none">{notification.body}</p>
        {notification.from && notification.sticker && <Sticker id={notification.sticker} className="mt-2 w-20" />}
        {notification.photo && <img src={PHOTO_URLS[notification.photo]} alt="Foto adjunta" className="mt-2 h-24 w-auto rounded-lg" draggable={false} />}
      </div>
      <button
        type="button"
        aria-label="Cerrar aviso"
        onClick={() => dismissToast(notification.id)}
        className="grid size-7 shrink-0 place-items-center rounded-md text-os-muted hover:bg-os-text/10 hover:text-os-text"
      >
        <CloseIcon className="size-4" />
      </button>
      {/* Barra que indica cuánto le queda al aviso; se para junto con el temporizador. */}
      <span
        aria-hidden="true"
        className="toast-timer absolute bottom-0 left-0 h-0.5 w-full origin-left bg-os-accent/60"
        style={{ animationDuration: `${duration}ms`, animationPlayState: paused ? "paused" : "running" }}
      />
    </div>
  );
}

/** Panel con el historial de notificaciones, que se abre desde la campana de la barra de tareas. */
export function NotificationCenter() {
  const open = useOs((s) => s.notificationPanelOpen);
  const notifications = useOs((s) => s.notifications);
  const toGameTime = useGameTime();
  const { setNotificationPanelOpen, clearNotifications } = useOs.getState();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNotificationPanelOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setNotificationPanelOpen]);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-[8999]" aria-hidden="true" onPointerDown={() => setNotificationPanelOpen(false)} />
      <section
        id="notification-center"
        aria-label="Notificaciones"
        className="animate-pop-in absolute right-2 bottom-14 z-[9001] flex max-h-[70vh] w-[min(22rem,calc(100vw-1rem))] flex-col rounded-2xl border border-os-border bg-os-surface/95 text-os-text shadow-2xl backdrop-blur-md"
      >
        <header className="flex items-center justify-between border-b border-os-border px-4 py-3">
          <h2 className="font-semibold">Notificaciones</h2>
          {notifications.length > 0 && (
            <button type="button" onClick={clearNotifications} className="rounded-md px-2 py-1 text-xs text-os-muted hover:bg-os-text/10 hover:text-os-text">
              Borrar todas
            </button>
          )}
        </header>
        {notifications.length === 0 ? (
          <p className="p-6 text-center text-sm text-os-muted">No hay notificaciones. Disfruta la calma.</p>
        ) : (
          <ul className="overflow-y-auto p-2">
            {notifications.map((n) => (
              <li key={n.id} className="flex gap-2.5 rounded-lg p-2 hover:bg-os-text/5">
                {n.from && <Avatar id={n.from.id} name={n.from.name} className="size-8 text-xs" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold">{n.title}</p>
                    <time className="shrink-0 text-xs text-os-muted">{formatTime(toGameTime(new Date(n.createdAt)))}</time>
                  </div>
                  <p className="text-sm text-os-muted">{n.body}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
