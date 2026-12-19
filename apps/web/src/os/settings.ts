import type { FinaleId } from "@hle/shared";
import { create } from "zustand";
import luciaWallpaperUrl from "../assets/fondo-lucia.webp";
import { persist } from "zustand/middleware";

export type Theme = "dark" | "light";
export type WallpaperId = "bosque" | "croqueta" | "circuito" | "fiesta";

export const WALLPAPERS: Record<WallpaperId, { name: string; css: string; busy?: boolean; owner?: string }> = {
  bosque: {
    name: "Bosque",
    css: "radial-gradient(circle at 20% 20%, oklch(0.55 0.14 150) 0%, transparent 45%), radial-gradient(circle at 80% 70%, oklch(0.45 0.12 170) 0%, transparent 50%), linear-gradient(160deg, oklch(0.30 0.07 155), oklch(0.18 0.04 160))",
  },
  croqueta: {
    name: "Croqueta",
    css: "radial-gradient(ellipse at 30% 30%, oklch(0.80 0.13 75) 0%, transparent 40%), radial-gradient(ellipse at 70% 80%, oklch(0.60 0.15 50) 0%, transparent 50%), linear-gradient(140deg, oklch(0.42 0.09 60), oklch(0.25 0.05 45))",
  },
  circuito: {
    name: "Circuito",
    css: "repeating-linear-gradient(0deg, oklch(0.70 0.17 150 / 0.08) 0 1px, transparent 1px 32px), repeating-linear-gradient(90deg, oklch(0.70 0.17 150 / 0.08) 0 1px, transparent 1px 32px), linear-gradient(180deg, oklch(0.20 0.03 160), oklch(0.13 0.02 160))",
  },
  fiesta: {
    name: "Fiesta",
    // Dibujo muy cargado: lleva un velo oscuro y los nombres de los iconos, una etiqueta.
    busy: true,
    // Solo existe en el PC de Lucía («Lunes negro»).
    owner: "lucia",
    css: `linear-gradient(oklch(0.18 0.03 60 / 0.25), oklch(0.18 0.03 60 / 0.25)), url("${luciaWallpaperUrl}") center / cover`,
  },
};

const DEFAULT_NOTE = `Cosas pendientes:
- Cambiar el PIN que está en el pósit (algún día)
- No abrir adjuntos raros
- Comprar croquetas para la reunión del viernes`;

/** Notas de los tomos siguientes: Alex va aprendiendo (y la oficina, no tanto). La del tomo 1 es `notes`. */
const TOME_NOTES: Record<string, string> = {
  "2": `Cosas pendientes:
- PIN nuevo: 4321. Paco dice que «así nadie lo adivina» 🙄
- TortillaGuard: el cuñado de Paco dice que es lo mejor. Vigilarlo igual.
- No pagar nada que llegue por SMS, aunque sea 1,99 €
- USB encontrados → NO se enchufan
- Croquetas para el viernes (otra vez me toca)`,
  "3": `Semana sin Paco 🏖️
- Mirar los tickets nada más llegar
- Contraseña débil → forzar cambio + dos pasos
- Antes de bloquear una IP, mirar de quién es
- Palabra clave de Paco: en su nota del escritorio (¡no copiarla aquí!)
- ¿Por qué Diego es administrador? Preguntárselo 🤔
- Croquetas: esta semana pago yo`,
};

interface SettingsState {
  theme: Theme;
  wallpaper: WallpaperId;
  /** Fondo propio de los PC que no son de Alex, por id de su dueño. */
  ownerWallpapers: Record<string, WallpaperId>;
  notes: string;
  /** Notas de cada tomo a partir del 2 (el 1 usa `notes`). */
  tomeNotes: Record<string, string>;
  setTomeNote: (tome: number, text: string) => void;
  /** Como en un PC real, por defecto se ocultan las extensiones de archivo (y por eso engaña «factura.pdf.exe»). */
  showExtensions: boolean;
  /** Ya ha visto el final del tomo 1 (o el del tomo 2): la portada deja repetirlo. */
  finaleSeen: boolean;
  finale2Seen: boolean;
  /** Ya ha visto (o saltado) la bienvenida de la primera visita. */
  welcomeSeen: boolean;
  setWelcomeSeen: () => void;
  setFinaleSeen: (id: FinaleId) => void;
  /** Sonidos del juego: tono de las llamadas y vídeo final. */
  sound: boolean;
  setSound: (sound: boolean) => void;
  /** Objetivos plegados en el chat, para dejar sitio a la conversación. Vale para todos los niveles. */
  objectivesFolded: boolean;
  setObjectivesFolded: (folded: boolean) => void;
  setTheme: (theme: Theme) => void;
  /** Cambia el fondo del PC de `owner`. */
  setWallpaper: (wallpaper: WallpaperId, owner: string) => void;
  setNotes: (notes: string) => void;
  setShowExtensions: (show: boolean) => void;
}

/** Fondo del PC de `owner`: el suyo si lo tiene; si no, el de Alex. */
export const useWallpaper = (owner: string) => useSettings((s) => s.ownerWallpapers[owner] ?? s.wallpaper);

/** Preferencias que se guardan en el navegador (localStorage) entre visitas. */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "dark",
      wallpaper: "bosque",
      ownerWallpapers: { lucia: "fiesta" },
      notes: DEFAULT_NOTE,
      tomeNotes: TOME_NOTES,
      setTomeNote: (tome, text) => set((s) => ({ tomeNotes: { ...s.tomeNotes, [tome]: text.slice(0, 20_000) } })),
      showExtensions: false,
      sound: true,
      objectivesFolded: false,
      finaleSeen: false,
      finale2Seen: false,
      welcomeSeen: false,
      setWelcomeSeen: () => set({ welcomeSeen: true }),
      setFinaleSeen: (id) => set(id === "croqueta-boletus" ? { finale2Seen: true } : { finaleSeen: true }),
      setSound: (sound) => set({ sound }),
      setObjectivesFolded: (objectivesFolded) => set({ objectivesFolded }),
      setTheme: (theme) => set({ theme }),
      setWallpaper: (wallpaper, owner) =>
        set((s) => (owner in s.ownerWallpapers ? { ownerWallpapers: { ...s.ownerWallpapers, [owner]: wallpaper } } : { wallpaper })),
      setNotes: (notes) => set({ notes: notes.slice(0, 20_000) }),
      setShowExtensions: (showExtensions) => set({ showExtensions }),
    }),
    {
      name: "hle-settings",
      version: 1,
      partialize: (s) => ({ theme: s.theme, wallpaper: s.wallpaper, ownerWallpapers: s.ownerWallpapers, notes: s.notes, tomeNotes: s.tomeNotes, showExtensions: s.showExtensions, sound: s.sound, objectivesFolded: s.objectivesFolded, finaleSeen: s.finaleSeen, finale2Seen: s.finale2Seen, welcomeSeen: s.welcomeSeen }),
    },
  ),
);
