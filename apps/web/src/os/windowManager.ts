/**
 * Gestor de ventanas: funciones puras que reciben el estado y devuelven uno nuevo.
 * No conocen React ni el DOM, así que se pueden probar con tests.
 */
import type { AppId } from "./appMeta.ts";

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

export interface WindowState {
  id: string;
  appId: AppId;
  rect: Rect;
  minimized: boolean;
  maximized: boolean;
  /** Orden de capa: la ventana con el valor más alto se pinta encima. */
  z: number;
}

export interface WindowManagerState {
  windows: WindowState[];
  focusedId: string | null;
  nextZ: number;
  nextId: number;
}

/** Píxeles de ventana que siempre deben quedar visibles en horizontal para poder recuperarla. */
export const MIN_VISIBLE = 96;
/** Altura de la barra de título: nunca puede quedar fuera por abajo. */
export const TITLEBAR_HEIGHT = 40;
const CASCADE_STEP = 28;
/** Hueco a la derecha para los avisos: así no tapan el botón de cerrar de las ventanas. */
const TOAST_SPACE = 376;
/** Primera columna de iconos: una ventana nueva no la tapa para dejar sitio a los avisos. */
const ICON_COLUMN = 108;
const MARGIN = 8;

export const initialWindowManager: WindowManagerState = { windows: [], focusedId: null, nextZ: 1, nextId: 1 };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** La ventana visible (no minimizada) que está más arriba, o null si no hay ninguna. */
export function topVisibleWindow(windows: WindowState[]): string | null {
  let top: WindowState | null = null;
  for (const w of windows) {
    if (!w.minimized && (top === null || w.z > top.z)) top = w;
  }
  return top?.id ?? null;
}

/** Trae una ventana al frente y le da el foco. Si estaba minimizada, la restaura. */
export function focusWindow(state: WindowManagerState, id: string): WindowManagerState {
  const target = state.windows.find((w) => w.id === id);
  if (!target) return state;
  const alreadyOnTop = state.focusedId === id && !target.minimized && target.z === state.nextZ - 1;
  if (alreadyOnTop) return state;
  return {
    ...state,
    windows: state.windows.map((w) => (w.id === id ? { ...w, minimized: false, z: state.nextZ } : w)),
    focusedId: id,
    nextZ: state.nextZ + 1,
  };
}

/**
 * Abre una app. Cada app tiene una sola ventana: si ya está abierta, se trae al frente.
 * Las ventanas nuevas aparecen centradas y en cascada para no taparse exactamente.
 */
export function openWindow(state: WindowManagerState, appId: AppId, size: Size, viewport: Size): WindowManagerState {
  const existing = state.windows.find((w) => w.appId === appId);
  if (existing) return focusWindow(state, existing.id);

  const width = Math.min(size.width, viewport.width - MARGIN * 2);
  const height = Math.min(size.height, viewport.height - MARGIN * 2);
  const offset = (state.windows.length % 6) * CASCADE_STEP;
  const centered = Math.round((viewport.width - width) / 2) - CASCADE_STEP * 2 + offset;
  const x = clamp(Math.min(centered, Math.max(viewport.width - TOAST_SPACE - width, ICON_COLUMN)), MARGIN, viewport.width - width);
  const y = clamp(Math.round((viewport.height - height) / 2) - CASCADE_STEP * 2 + offset, MARGIN, viewport.height - height);

  const id = `win-${state.nextId}`;
  const win: WindowState = { id, appId, rect: { x, y, width, height }, minimized: false, maximized: false, z: state.nextZ };
  return { windows: [...state.windows, win], focusedId: id, nextZ: state.nextZ + 1, nextId: state.nextId + 1 };
}

export function closeWindow(state: WindowManagerState, id: string): WindowManagerState {
  const windows = state.windows.filter((w) => w.id !== id);
  if (windows.length === state.windows.length) return state;
  return { ...state, windows, focusedId: state.focusedId === id ? topVisibleWindow(windows) : state.focusedId };
}

export function minimizeWindow(state: WindowManagerState, id: string): WindowManagerState {
  if (!state.windows.some((w) => w.id === id)) return state;
  const windows = state.windows.map((w) => (w.id === id ? { ...w, minimized: true } : w));
  return { ...state, windows, focusedId: state.focusedId === id ? topVisibleWindow(windows) : state.focusedId };
}

export function minimizeAll(state: WindowManagerState): WindowManagerState {
  return { ...state, windows: state.windows.map((w) => ({ ...w, minimized: true })), focusedId: null };
}

export function toggleMaximize(state: WindowManagerState, id: string): WindowManagerState {
  if (!state.windows.some((w) => w.id === id)) return state;
  const toggled = { ...state, windows: state.windows.map((w) => (w.id === id ? { ...w, maximized: !w.maximized } : w)) };
  return focusWindow(toggled, id);
}

/** Limita una posición para que la barra de título siempre se pueda alcanzar. */
export function clampPosition(rect: Rect, viewport: Size): Pick<Rect, "x" | "y"> {
  return {
    x: clamp(rect.x, MIN_VISIBLE - rect.width, viewport.width - MIN_VISIBLE),
    y: clamp(rect.y, 0, viewport.height - TITLEBAR_HEIGHT),
  };
}

export function moveWindow(state: WindowManagerState, id: string, x: number, y: number, viewport: Size): WindowManagerState {
  return {
    ...state,
    windows: state.windows.map((w) => {
      if (w.id !== id || w.maximized) return w;
      return { ...w, rect: { ...w.rect, ...clampPosition({ ...w.rect, x, y }, viewport) } };
    }),
  };
}

/** Al cambiar el tamaño de la pantalla, encoge y recoloca las ventanas para que sigan alcanzables. */
export function fitToViewport(state: WindowManagerState, viewport: Size): WindowManagerState {
  return {
    ...state,
    windows: state.windows.map((w) => {
      const width = Math.min(w.rect.width, Math.max(viewport.width - MARGIN * 2, MIN_VISIBLE));
      const height = Math.min(w.rect.height, Math.max(viewport.height - MARGIN * 2, TITLEBAR_HEIGHT));
      const resized = { ...w.rect, width, height };
      return { ...w, rect: { ...resized, ...clampPosition(resized, viewport) } };
    }),
  };
}

/**
 * Clic en el botón de una app en la barra de tareas:
 * si es la ventana activa, se minimiza; si no, se trae al frente.
 */
export function taskbarClick(state: WindowManagerState, id: string): WindowManagerState {
  const target = state.windows.find((w) => w.id === id);
  if (!target) return state;
  if (state.focusedId === id && !target.minimized) return minimizeWindow(state, id);
  return focusWindow(state, id);
}
