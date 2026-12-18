import type { PhotoId, StickerId } from "@hle/shared";
import { create } from "zustand";
import { APP_META, type AppId } from "./appMeta.ts";
import * as wm from "./windowManager.ts";

/** Fases del PC: apagado, arrancando, pantalla de inicio de sesión y escritorio. */
export type Session = "off" | "boot" | "login" | "desktop";

export interface OsNotification {
  id: number;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  /** Sticker que acompaña a un mensaje del chat: sale en pequeño en el aviso. */
  sticker?: StickerId;
  /** Quién manda el mensaje: su foto sale en redondo en el aviso. */
  from?: { id: string; name: string };
  /** Foto que manda en el mensaje: sale en miniatura en el aviso. */
  photo?: PhotoId;
}

export interface TrashItem {
  id: string;
  name: string;
  from: string;
  deletedAt: string;
}

const INITIAL_TRASH: TrashItem[] = [
  { id: "t1", name: "cadena_buena_suerte_REENVIAR_A_10.txt", from: "Escritorio", deletedAt: "lunes 09:02" },
  { id: "t2", name: "presupuesto_croquetas_FINAL_final_v3.xlsx", from: "Documentos", deletedAt: "martes 17:45" },
  { id: "t3", name: "foto_cena_navidad.jpg", from: "Descargas", deletedAt: "miércoles 08:30" },
  { id: "t4", name: "excusas_para_el_lunes.txt", from: "Documentos", deletedAt: "viernes 18:59" },
];

interface OsState {
  session: Session;
  /** Área del escritorio sin la barra de tareas; la mide el componente Desktop. */
  viewport: wm.Size;
  wm: wm.WindowManagerState;
  startMenuOpen: boolean;
  notificationPanelOpen: boolean;
  notifications: OsNotification[];
  /** Notificaciones que se están mostrando como aviso emergente. */
  toasts: number[];
  trash: TrashItem[];

  boot: () => void;
  finishBoot: () => void;
  login: () => void;
  logout: () => void;
  shutdown: () => void;

  setViewport: (viewport: wm.Size) => void;
  openApp: (appId: AppId) => void;
  focusWindow: (id: string) => void;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximize: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  taskbarClick: (id: string) => void;
  showDesktop: () => void;
  closeAllWindows: () => void;

  setStartMenuOpen: (open: boolean) => void;
  setNotificationPanelOpen: (open: boolean) => void;
  notify: (title: string, body: string, extra?: { sticker?: StickerId | undefined; from?: { id: string; name: string }; photo?: PhotoId | undefined }) => void;
  dismissToast: (id: number) => void;
  clearNotifications: () => void;

  restoreFromTrash: (id: string) => void;
  emptyTrash: () => void;
}

let notificationSeq = 1;
let pendingTimers: ReturnType<typeof setTimeout>[] = [];

/** Estado limpio de una sesión: sin ventanas, menús ni avisos. */
const freshSession = () => ({
  wm: wm.initialWindowManager,
  startMenuOpen: false,
  notificationPanelOpen: false,
  notifications: [],
  toasts: [],
  trash: INITIAL_TRASH,
});

function clearPendingTimers() {
  for (const t of pendingTimers) clearTimeout(t);
  pendingTimers = [];
}

export const useOs = create<OsState>()((set, get) => ({
  session: "boot",
  viewport: { width: 1280, height: 720 },
  ...freshSession(),

  boot: () => set({ session: "boot" }),
  finishBoot: () => set({ session: "login" }),

  // La bienvenida la da el jefe en la app Mensajes (ver game/store.ts).
  login: () => {
    clearPendingTimers();
    set({ session: "desktop", ...freshSession() });
  },
  logout: () => {
    clearPendingTimers();
    set({ session: "login", ...freshSession() });
  },
  shutdown: () => {
    clearPendingTimers();
    set({ session: "off", ...freshSession() });
  },

  setViewport: (viewport) => set((s) => ({ viewport, wm: wm.fitToViewport(s.wm, viewport) })),
  openApp: (appId) =>
    set((s) => ({ wm: wm.openWindow(s.wm, appId, APP_META[appId].size, s.viewport), startMenuOpen: false })),
  focusWindow: (id) => set((s) => ({ wm: wm.focusWindow(s.wm, id) })),
  closeWindow: (id) => set((s) => ({ wm: wm.closeWindow(s.wm, id) })),
  minimizeWindow: (id) => set((s) => ({ wm: wm.minimizeWindow(s.wm, id) })),
  toggleMaximize: (id) => set((s) => ({ wm: wm.toggleMaximize(s.wm, id) })),
  moveWindow: (id, x, y) => set((s) => ({ wm: wm.moveWindow(s.wm, id, x, y, s.viewport) })),
  taskbarClick: (id) => set((s) => ({ wm: wm.taskbarClick(s.wm, id), startMenuOpen: false })),
  showDesktop: () => set((s) => ({ wm: wm.minimizeAll(s.wm), startMenuOpen: false })),
  closeAllWindows: () => set({ wm: wm.initialWindowManager, startMenuOpen: false, notificationPanelOpen: false }),

  setStartMenuOpen: (open) => set({ startMenuOpen: open, notificationPanelOpen: false }),
  setNotificationPanelOpen: (open) =>
    set((s) => ({
      notificationPanelOpen: open,
      startMenuOpen: false,
      // Al abrir el panel, las notificaciones se dan por leídas.
      notifications: open ? s.notifications.map((n) => ({ ...n, read: true })) : s.notifications,
    })),
  notify: (title, body, extra) => {
    const id = notificationSeq++;
    const sticker = extra?.sticker;
    const from = extra?.from;
    const photo = extra?.photo;
    set((s) => ({
      notifications: [
        { id, title, body, createdAt: Date.now(), read: false, ...(sticker ? { sticker } : {}), ...(from ? { from } : {}), ...(photo ? { photo } : {}) },
        ...s.notifications,
      ],
      toasts: [...s.toasts, id],
    }));
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t !== id) })),
  clearNotifications: () => set({ notifications: [], toasts: [] }),

  restoreFromTrash: (id) => {
    const item = get().trash.find((t) => t.id === id);
    if (!item) return;
    set((s) => ({ trash: s.trash.filter((t) => t.id !== id) }));
    get().notify("Archivo restaurado", `«${item.name}» ha vuelto a ${item.from}.`);
  },
  emptyTrash: () => {
    const count = get().trash.length;
    set({ trash: [] });
    get().notify("Papelera vaciada", `Se han eliminado ${count} elementos para siempre.`);
  },
}));
