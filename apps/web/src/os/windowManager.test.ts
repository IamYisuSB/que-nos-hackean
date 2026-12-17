import { describe, expect, test } from "bun:test";
import {
  closeWindow,
  fitToViewport,
  focusWindow,
  initialWindowManager,
  MIN_VISIBLE,
  minimizeAll,
  minimizeWindow,
  moveWindow,
  openWindow,
  taskbarClick,
  TITLEBAR_HEIGHT,
  toggleMaximize,
} from "./windowManager.ts";

const viewport = { width: 1280, height: 720 };
const size = { width: 500, height: 400 };

function twoWindows() {
  let s = openWindow(initialWindowManager, "notes", size, viewport);
  s = openWindow(s, "settings", size, viewport);
  return s;
}

test("una ventana nueva deja libre el sitio de los avisos", () => {
  const { windows } = openWindow(initialWindowManager, "network", { width: 690, height: 520 }, { width: 1280, height: 672 });
  expect(windows[0]!.rect.x + 690).toBeLessThanOrEqual(1280 - 376);
});

describe("abrir ventanas", () => {
  test("una ventana nueva queda enfocada y dentro de la pantalla", () => {
    const s = openWindow(initialWindowManager, "notes", size, viewport);
    const [win] = s.windows;
    expect(s.focusedId).toBe(win!.id);
    expect(win!.rect.x).toBeGreaterThanOrEqual(0);
    expect(win!.rect.x + win!.rect.width).toBeLessThanOrEqual(viewport.width);
  });

  test("abrir una app ya abierta no la duplica: la trae al frente", () => {
    let s = twoWindows();
    s = openWindow(s, "notes", size, viewport);
    expect(s.windows).toHaveLength(2);
    expect(s.windows.find((w) => w.appId === "notes")!.id).toBe(s.focusedId!);
  });

  test("una ventana más grande que la pantalla se ajusta", () => {
    const s = openWindow(initialWindowManager, "notes", { width: 3000, height: 3000 }, { width: 400, height: 600 });
    expect(s.windows[0]!.rect.width).toBeLessThanOrEqual(400);
    expect(s.windows[0]!.rect.height).toBeLessThanOrEqual(600);
  });
});

describe("foco y capas", () => {
  test("enfocar una ventana la pone por encima de las demás", () => {
    let s = twoWindows();
    const notes = s.windows.find((w) => w.appId === "notes")!;
    s = focusWindow(s, notes.id);
    const zs = s.windows.map((w) => w.z);
    expect(s.windows.find((w) => w.id === notes.id)!.z).toBe(Math.max(...zs));
    expect(s.focusedId).toBe(notes.id);
  });

  test("cerrar la ventana activa pasa el foco a la siguiente de arriba", () => {
    let s = twoWindows();
    const [notes, settings] = s.windows;
    s = closeWindow(s, settings!.id);
    expect(s.windows).toHaveLength(1);
    expect(s.focusedId).toBe(notes!.id);
  });

  test("cerrar la última ventana deja el foco vacío", () => {
    let s = openWindow(initialWindowManager, "notes", size, viewport);
    s = closeWindow(s, s.windows[0]!.id);
    expect(s.focusedId).toBeNull();
  });
});

describe("minimizar y maximizar", () => {
  test("minimizar quita el foco y lo pasa a otra ventana visible", () => {
    let s = twoWindows();
    const [notes, settings] = s.windows;
    s = minimizeWindow(s, settings!.id);
    expect(s.windows.find((w) => w.id === settings!.id)!.minimized).toBe(true);
    expect(s.focusedId).toBe(notes!.id);
  });

  test("el botón de la barra de tareas minimiza la activa y restaura la minimizada", () => {
    let s = openWindow(initialWindowManager, "notes", size, viewport);
    const id = s.windows[0]!.id;
    s = taskbarClick(s, id);
    expect(s.windows[0]!.minimized).toBe(true);
    s = taskbarClick(s, id);
    expect(s.windows[0]!.minimized).toBe(false);
    expect(s.focusedId).toBe(id);
  });

  test("mostrar escritorio minimiza todas", () => {
    const s = minimizeAll(twoWindows());
    expect(s.windows.every((w) => w.minimized)).toBe(true);
    expect(s.focusedId).toBeNull();
  });

  test("maximizar dos veces vuelve al estado original", () => {
    let s = openWindow(initialWindowManager, "notes", size, viewport);
    const id = s.windows[0]!.id;
    s = toggleMaximize(s, id);
    expect(s.windows[0]!.maximized).toBe(true);
    s = toggleMaximize(s, id);
    expect(s.windows[0]!.maximized).toBe(false);
  });
});

describe("mover", () => {
  test("mueve la ventana a la posición indicada", () => {
    let s = openWindow(initialWindowManager, "notes", size, viewport);
    s = moveWindow(s, s.windows[0]!.id, 100, 50, viewport);
    expect(s.windows[0]!.rect).toMatchObject({ x: 100, y: 50 });
  });

  test("no deja que la barra de título salga de la pantalla", () => {
    let s = openWindow(initialWindowManager, "notes", size, viewport);
    const id = s.windows[0]!.id;
    s = moveWindow(s, id, 99999, 99999, viewport);
    expect(s.windows[0]!.rect.x).toBe(viewport.width - MIN_VISIBLE);
    expect(s.windows[0]!.rect.y).toBe(viewport.height - TITLEBAR_HEIGHT);
    s = moveWindow(s, id, -99999, -99999, viewport);
    expect(s.windows[0]!.rect.x).toBe(MIN_VISIBLE - size.width);
    expect(s.windows[0]!.rect.y).toBe(0);
  });

  test("una ventana maximizada no se mueve", () => {
    let s = openWindow(initialWindowManager, "notes", size, viewport);
    const id = s.windows[0]!.id;
    s = toggleMaximize(s, id);
    const before = s.windows[0]!.rect;
    s = moveWindow(s, id, 5, 5, viewport);
    expect(s.windows[0]!.rect).toEqual(before);
  });

  test("al encoger la pantalla las ventanas siguen alcanzables", () => {
    let s = openWindow(initialWindowManager, "notes", size, viewport);
    s = moveWindow(s, s.windows[0]!.id, 1100, 600, viewport);
    const small = { width: 360, height: 640 };
    s = fitToViewport(s, small);
    const r = s.windows[0]!.rect;
    expect(r.width).toBeLessThanOrEqual(small.width);
    expect(r.x).toBeLessThanOrEqual(small.width - MIN_VISIBLE);
    expect(r.y).toBeLessThanOrEqual(small.height - TITLEBAR_HEIGHT);
  });
});
