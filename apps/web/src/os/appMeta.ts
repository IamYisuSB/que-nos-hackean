import type { Size } from "./windowManager.ts";

/** Identificadores de las apps del PC simulado. */
export type AppId = "notes" | "trash" | "settings";

export interface AppMeta {
  title: string;
  description: string;
  /** Tamaño inicial de la ventana en escritorio. */
  size: Size;
}

/** Datos de cada app sin React, para que el estado del sistema no dependa de los componentes. */
export const APP_META: Record<AppId, AppMeta> = {
  notes: { title: "Notas", description: "Apuntes rápidos", size: { width: 520, height: 420 } },
  trash: { title: "Papelera", description: "Archivos eliminados", size: { width: 680, height: 380 } },
  settings: { title: "Ajustes", description: "Fondo, tema y equipo", size: { width: 520, height: 480 } },
};

/** Orden de los iconos en el escritorio y en el menú de inicio. */
export const DESKTOP_APPS: AppId[] = ["notes", "trash", "settings"];
