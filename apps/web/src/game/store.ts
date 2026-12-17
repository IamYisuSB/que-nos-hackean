/**
 * Estado de la partida en el navegador. Conecta el motor (puro) con el escritorio:
 * envía las acciones del jugador al motor y convierte sus efectos en avisos, mensajes y ventanas.
 */
import { createInitialState, type GameEffect, type GameState, reduce, replay } from "@hle/engine";
import type { ActionType, CaseData, FinishRunResult, GameAction, Run } from "@hle/shared";
import { create } from "zustand";
import { ApiError, api } from "../account/api.ts";
import type { AppId } from "../os/appMeta.ts";
import { useOs } from "../os/store.ts";
import { clearGuestRun, newGuestRun, writeGuestRun } from "./guest.ts";
import { createSync, type SyncStatus } from "./sync.ts";

const REPORT_DELAY_MS = 2500;
const CHAT_OPEN_DELAY_MS = 700;

interface GameStore {
  /** Partida elegida en la pantalla de casos. Sin partida no hay PC. */
  runId: string | null;
  /** Partida sin cuenta: se guarda en el navegador en vez de en el servidor. */
  guestRun: Run | null;
  caseData: CaseData | null;
  state: GameState | null;
  /** Acciones de la partida. Los TICK solo se guardan si cambian algo (síntomas, cifrado) o al hacer una pausa. */
  actions: GameAction[];
  startedAt: number;
  /** false mientras el escritorio no está en pantalla: el tiempo del juego se para. */
  running: boolean;
  sync: SyncStatus;
  syncMessage: string | null;
  /** Resultado oficial, calculado por el servidor. */
  official: FinishRunResult | null;
  restarting: boolean;
  /** Paso de la introducción del jefe que se está mostrando. */
  briefingStep: number;
  briefingDone: boolean;
  /** App del escritorio que el jefe está señalando. */
  highlight: AppId | null;
  unreadMessages: number;

  /** Prepara una partida nueva o a medias: repite sus acciones para volver al mismo punto. */
  load: (run: Run, guest: boolean) => void;
  /** El escritorio está en pantalla: el reloj sigue donde se quedó. */
  resume: () => void;
  /** Para el reloj y guarda por dónde vamos. */
  pause: () => void;
  /** Vuelve a la pantalla de casos. La partida queda guardada. */
  leave: () => void;
  restart: () => Promise<void>;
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
  runId: null,
  guestRun: null,
  caseData: null,
  state: null,
  actions: [],
  startedAt: 0,
  running: false,
  sync: "saved" as SyncStatus,
  syncMessage: null,
  official: null,
  restarting: false,
  briefingStep: 0,
  briefingDone: false,
  highlight: null,
  unreadMessages: 0,
};

const sync = createSync({
  api,
  onStatus: (runId, status, message) => {
    if (useGame.getState().runId !== runId) return;
    useGame.setState({ sync: status, syncMessage: message ?? null });
    if (status === "blocked") useOs.getState().notify("⚠ La partida no se está guardando", message ?? "Vuelve a la pantalla de casos.");
  },
  onFinished: (runId, official) => {
    if (useGame.getState().runId === runId) useGame.setState({ official });
  },
});

/** Espera a que se envíe lo pendiente. La pantalla de casos la usa antes de pedir la partida a medias. */
export const flushSync = () => sync.flush();

export const useGame = create<GameStore>()((set, get) => ({
  ...emptyGame,

  load: (run, guest) => {
    clearTimers();
    const played = run.actions.some((a) => a.type !== "TICK");
    set({
      ...emptyGame,
      runId: run.id,
      guestRun: guest ? run : null,
      caseData: run.case,
      state: run.actions.length > 0 ? replay(run.case, run.actions).state : createInitialState(run.case),
      actions: run.actions,
      briefingStep: played ? run.case.briefing.length - 1 : 0,
      briefingDone: played,
    });
  },

  resume: () => {
    const { runId, caseData, state, actions, official } = get();
    if (!runId || !caseData || !state) return;
    clearTimers();
    set({ running: true, startedAt: performance.now() - state.elapsedMs });
    if (state.status !== "playing") {
      // Se cerró la pestaña justo al acabar: falta validar el resultado.
      if (!official) persist(runId, actions, true);
      later(() => useOs.getState().openApp("report"), CHAT_OPEN_DELAY_MS);
      return;
    }
    // El jefe escribe nada más llegar al escritorio.
    later(() => useOs.getState().openApp("chat"), CHAT_OPEN_DELAY_MS);
    if (state.machines[caseData.playerMachine]?.status === "encrypted") later(() => useOs.getState().openApp("ransom"), CHAT_OPEN_DELAY_MS * 2);
  },

  pause: () => {
    const { runId, state, running } = get();
    if (!runId || !state || !running) return;
    clearTimers();
    // Un último TICK: recargar la página no devuelve tiempo de la cuenta atrás.
    if (state.status === "playing") advance("TICK", undefined, true);
    set({ running: false });
    void sync.flush();
  },

  leave: () => {
    get().pause();
    clearTimers();
    set(emptyGame);
  },

  restart: async () => {
    const { caseData, restarting, guestRun } = get();
    if (!caseData || restarting) return;
    set({ restarting: true });
    try {
      await sync.flush();
      const run = guestRun ? newGuestRun(caseData, guestRun.caseVersion) : await api.startRun(caseData.slug);
      useOs.getState().closeAllWindows();
      useOs.getState().clearNotifications();
      get().load(run, guestRun !== null);
      get().resume();
    } catch (err) {
      set({ restarting: false });
      useOs.getState().notify("No se puede empezar otra partida", err instanceof ApiError ? err.message : "Inténtalo de nuevo.");
    }
  },

  dispatch: (type, target) => (get().running ? advance(type, target) : []),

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

/** Guarda la partida donde toque: en el servidor (con cuenta) o en el navegador (sin cuenta). */
function persist(runId: string, actions: GameAction[], finished: boolean) {
  const { guestRun, sync: status } = useGame.getState();
  if (!guestRun) {
    if (finished) void sync.finish(runId, actions);
    else sync.save(runId, actions);
    return;
  }
  if (finished) return clearGuestRun();
  const ok = writeGuestRun(guestRun, actions);
  if (!ok && status !== "blocked") {
    useGame.setState({ sync: "blocked" });
    useOs.getState().notify("⚠ La partida no se está guardando", "Tu navegador no deja guardar datos. Puedes seguir jugando, pero no cierres la pestaña.");
  }
}

/** Pasa una acción por el motor, la apunta si hace falta y la deja lista para guardar. */
function advance(type: ActionType, target?: string, checkpoint = false): GameEffect[] {
  const { runId, caseData, state, actions, startedAt } = useGame.getState();
  if (!runId || !caseData || !state || state.status !== "playing") return [];
  const at = Math.max(state.elapsedMs, Math.round(performance.now() - startedAt));
  const action: GameAction = target === undefined ? { type, at } : { type, target, at };
  const result = reduce(caseData, state, action);
  const keep = type !== "TICK" || checkpoint || result.effects.length > 0;
  const next = keep ? [...actions, action] : actions;
  useGame.setState({ state: result.state, actions: next });
  if (result.state.status !== "playing") persist(runId, next, true);
  else if (keep) persist(runId, next, false);
  handleEffects(caseData, result.effects);
  return result.effects;
}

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
        os.notify(`💬 ${who?.name ?? "Mensaje"}`, effect.text, effect.sticker);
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
        useGame.setState({ highlight: "security" }); // ahí está el plan de rescate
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

/** Al ocultar o cerrar la pestaña se guarda el punto exacto. */
document.addEventListener("visibilitychange", () => {
  const { running, state } = useGame.getState();
  if (document.visibilityState !== "hidden" || !running || state?.status !== "playing") return;
  advance("TICK", undefined, true);
  void sync.flush();
});

/** Atajos para los componentes. */
export const usePlayerMachine = () =>
  useGame((g) => (g.state && g.caseData ? g.state.machines[g.caseData.playerMachine] : undefined));
