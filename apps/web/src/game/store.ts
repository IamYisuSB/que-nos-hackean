/**
 * Estado de la partida en el navegador. Conecta el motor (puro) con el escritorio:
 * envía las acciones del jugador al motor y convierte sus efectos en avisos, mensajes y ventanas.
 */
import { type GameEffect, type GameState, reduce, createInitialState } from "@hle/engine";
import { type ActionType, type CaseData, caseSchema, type GameAction } from "@hle/shared";
import { create } from "zustand";
import rawCase from "../../../../cases/correo-sospechoso.json" with { type: "json" };
import type { AppId } from "../os/appMeta.ts";
import { useOs } from "../os/store.ts";

/** Caso 1, validado al cargar. Si el JSON tuviera un error, la app fallaría aquí y no en mitad de la partida. */
export const CASE_1: CaseData = caseSchema.parse(rawCase);

const REPORT_DELAY_MS = 2500;
const CHAT_OPEN_DELAY_MS = 700;

interface GameStore {
  caseData: CaseData | null;
  state: GameState | null;
  /** Acciones de la partida. Los TICK solo se guardan si cambian algo (síntomas, cifrado): así el servidor puede repetirla igual. */
  actions: GameAction[];
  startedAt: number;
  /** Paso de la introducción del jefe que se está mostrando. */
  briefingStep: number;
  briefingDone: boolean;
  /** App del escritorio que el jefe está señalando. */
  highlight: AppId | null;
  unreadMessages: number;

  start: (caseData: CaseData) => void;
  restart: () => void;
  reset: () => void;
  dispatch: (type: ActionType, target?: string) => GameEffect[];
  nextBriefingStep: () => void;
  skipBriefing: () => void;
  clearHighlight: (app: AppId) => void;
  markMessagesRead: () => void;
}

let timers: ReturnType<typeof setTimeout>[] = [];
const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
const clearTimers = () => {
  for (const t of timers) clearTimeout(t);
  timers = [];
};

const emptyGame = {
  caseData: null,
  state: null,
  actions: [],
  startedAt: 0,
  briefingStep: 0,
  briefingDone: false,
  highlight: null,
  unreadMessages: 0,
};

export const useGame = create<GameStore>()((set, get) => ({
  ...emptyGame,

  start: (caseData) => {
    clearTimers();
    set({ ...emptyGame, caseData, state: createInitialState(caseData), startedAt: performance.now() });
    // El jefe escribe nada más llegar al escritorio.
    later(() => useOs.getState().openApp("chat"), CHAT_OPEN_DELAY_MS);
  },

  restart: () => {
    const { caseData } = get();
    if (!caseData) return;
    useOs.getState().closeAllWindows();
    useOs.getState().clearNotifications();
    get().start(caseData);
  },

  reset: () => {
    clearTimers();
    set(emptyGame);
  },

  dispatch: (type, target) => {
    const { caseData, state, actions, startedAt } = get();
    if (!caseData || !state) return [];
    const at = Math.max(state.elapsedMs, Math.round(performance.now() - startedAt));
    const action: GameAction = target === undefined ? { type, at } : { type, target, at };
    const result = reduce(caseData, state, action);
    const keep = type !== "TICK" || result.effects.length > 0;
    set({ state: result.state, actions: keep ? [...actions, action] : actions });
    handleEffects(caseData, result.effects);
    return result.effects;
  },

  nextBriefingStep: () => {
    const { caseData, briefingStep } = get();
    if (!caseData) return;
    const last = caseData.briefing.length - 1;
    if (briefingStep >= last) {
      set({ briefingDone: true, highlight: caseData.briefing[last]?.highlight ?? null });
      return;
    }
    const step = briefingStep + 1;
    set({ briefingStep: step, highlight: caseData.briefing[step]?.highlight ?? get().highlight });
  },

  skipBriefing: () => {
    const { caseData } = get();
    if (!caseData) return;
    const last = caseData.briefing.length - 1;
    set({ briefingStep: last, briefingDone: true, highlight: caseData.briefing[last]?.highlight ?? null });
  },

  clearHighlight: (app) => {
    if (get().highlight === app) set({ highlight: null });
  },

  markMessagesRead: () => {
    if (get().unreadMessages > 0) set({ unreadMessages: 0 });
  },
}));

/** Convierte los efectos del motor en cosas visibles en el PC. */
function handleEffects(caseData: CaseData, effects: GameEffect[]) {
  const os = useOs.getState();
  const chatFocused = () => {
    const { windows, focusedId } = useOs.getState().wm;
    return windows.some((w) => w.id === focusedId && w.appId === "chat" && !w.minimized);
  };

  for (const effect of effects) {
    switch (effect.type) {
      case "NOTIFY":
        os.notify(effect.title, effect.text);
        break;
      case "MESSAGE": {
        if (chatFocused()) break;
        const who = caseData.characters.find((c) => c.id === effect.from);
        useGame.setState((g) => ({ unreadMessages: g.unreadMessages + 1 }));
        os.notify(`💬 ${who?.name ?? "Mensaje"}`, effect.text);
        break;
      }
      case "SCAN_RESULT":
        os.notify(
          "Análisis completado",
          effect.threats.length > 0 ? `⚠ Se han encontrado ${effect.threats.length} amenaza(s).` : "✔ No se han encontrado amenazas.",
        );
        break;
      case "ENCRYPTED":
        os.openApp("ransom");
        break;
      case "RECOVERED":
        os.notify("Copia restaurada", "Los archivos vuelven a estar disponibles.");
        break;
      case "REJECTED":
        os.notify("No se puede hacer", effect.reason);
        break;
      case "CASE_ENDED":
        later(() => useOs.getState().openApp("report"), REPORT_DELAY_MS);
        break;
      case "INFECTED":
        // A propósito no se avisa: el jugador tiene que notar los síntomas.
        break;
    }
  }
}

/** Atajos para los componentes. */
export const usePlayerMachine = () =>
  useGame((g) => (g.state && g.caseData ? g.state.machines[g.caseData.playerMachine] : undefined));
