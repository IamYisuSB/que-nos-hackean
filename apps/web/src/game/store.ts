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
import { saveResult } from "../account/player.ts";
import { clearSavedRun, writeSavedRun } from "./savedRun.ts";
import { createSync, type SyncStatus } from "./sync.ts";

const REPORT_DELAY_MS = 2500;
/** Un momento para leer a Paco antes de que la tortilla se quite el disfraz. */
const UNMASK_DELAY_MS = 1500;
const CHAT_OPEN_DELAY_MS = 700;

/** Conversaciones de Mensajes: el jefe, el grupo de la oficina o el id de un número desconocido (nivel 17). */
export type ChatView = "boss" | "group" | (string & {});

interface GameStore {
  /** Partida elegida en la pantalla de casos. Sin partida no hay PC. */
  runId: string | null;
  /** La partida tal como la dio el servidor, con su código secreto. */
  run: Run | null;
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
  /** Cómo fue a parar al ranking: con qué nombre, sin nombre, o si falló. */
  ranked: { status: "saved"; name: string } | { status: "anonymous" } | { status: "error"; message: string } | null;
  restarting: boolean;
  /** Paso de la introducción del jefe que se está mostrando. */
  briefingStep: number;
  briefingDone: boolean;
  /** App del escritorio que el jefe está señalando. */
  highlight: AppId | null;
  /** La última frase de la introducción todavía se está escribiendo. */
  briefingTyping: boolean;
  /** Conversación abierta en Mensajes. */
  chatView: ChatView;
  unread: Record<string, number>;
  /** Hay una llamada en pantalla: el tiempo del caso no corre. */
  inCall: boolean;
  /** Se está viendo el vídeo final. */
  finale: boolean;
  /** Cierra el vídeo final y abre el informe. */
  endFinale: () => void;
  /** La tortilla se quita el disfraz (nivel 11): se ve antes del informe. */
  unmask: boolean;
  /**
   * Cómo se ve el susto de vídeo del caso (nivel 11): entero, sin sonido o sin vídeo (fotosensibilidad).
   * Se pregunta cada vez que se entra en el caso: `null` es que aún no se ha elegido.
   */
  scareMode: "full" | "muted" | "novideo" | null;
  setScareMode: (mode: "full" | "muted" | "novideo") => void;
  /** Cierra la escena de la tortilla y abre el informe. */
  endUnmask: () => void;

  /** Prepara una partida nueva o a medias: repite sus acciones para volver al mismo punto. */
  load: (run: Run) => void;
  /** El escritorio está en pantalla: el reloj sigue donde se quedó. */
  resume: () => void;
  /** Para el reloj y guarda por dónde vamos. */
  pause: () => void;
  /** Vuelve a la pantalla de casos. La partida queda guardada. */
  leave: () => void;
  restart: () => Promise<void>;
  /** Pasa a otro caso: apaga este PC y arranca el siguiente. */
  playNext: (slug: string) => Promise<void>;
  /** Cuelga la llamada de la introducción y pone el reloj en marcha. */
  endCall: () => void;
  /** `value` es la dirección nueva en SET_IP. */
  dispatch: (type: ActionType, target?: string, value?: string) => GameEffect[];
  nextBriefingStep: () => void;
  skipBriefing: () => void;
  clearHighlight: (app: AppId) => void;
  setBriefingTyping: (typing: boolean) => void;
  openChat: (view: ChatView) => void;
  markMessagesRead: (view: ChatView) => void;
}

let timers: ReturnType<typeof setTimeout>[] = [];
const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
const clearTimers = () => {
  for (const t of timers) clearTimeout(t);
  timers = [];
};

const emptyGame = {
  runId: null,
  run: null,
  caseData: null,
  state: null,
  actions: [],
  startedAt: 0,
  running: false,
  sync: "saved" as SyncStatus,
  syncMessage: null,
  official: null,
  ranked: null,
  restarting: false,
  briefingStep: 0,
  briefingDone: false,
  highlight: null,
  briefingTyping: true,
  chatView: "boss" as ChatView,
  unread: { boss: 0, group: 0 },
  inCall: false,
  finale: false,
  unmask: false,
  scareMode: null as "full" | "muted" | "novideo" | null,
};

const sync = createSync({
  api,
  onStatus: (runId, status, message) => {
    if (useGame.getState().runId !== runId) return;
    useGame.setState({ sync: status, syncMessage: message ?? null });
    if (status === "blocked") useOs.getState().notify("⚠ La partida no se está guardando", message ?? "Vuelve a la pantalla de casos.");
  },
  onFinished: (runId, official) => {
    if (useGame.getState().runId === runId) useGame.setState({ official, ranked: null });
    const run = finishing.get(runId);
    finishing.delete(runId);
    if (!run) return;
    const ranked = (value: GameStore["ranked"]) => useGame.getState().runId === runId && useGame.setState({ ranked: value });
    saveResult(run, official).then(
      (name) => ranked(name ? { status: "saved", name } : { status: "anonymous" }),
      (err: unknown) => ranked({ status: "error", message: err instanceof ApiError ? err.message : "No se ha podido guardar en el ranking." }),
    );
  },
});

/** Espera a que se envíe lo pendiente. La pantalla de casos la usa antes de pedir la partida a medias. */
export const flushSync = () => sync.flush();

export const useGame = create<GameStore>()((set, get) => ({
  ...emptyGame,

  load: (run) => {
    clearTimers();
    // Guardada desde el principio: si se recarga durante la introducción, se puede seguir.
    if (run.status === "playing") writeSavedRun(run, run.actions);
    // Con llamada o grupo, el reloj solo corre después de la introducción: cualquier acción guardada indica que ya se vio.
    const style = run.case.briefingStyle ?? "chat";
    const played = style !== "chat" ? run.actions.length > 0 : run.actions.some((a) => a.type !== "TICK");
    set({
      ...emptyGame,
      runId: run.id,
      run,
      caseData: run.case,
      state: run.actions.length > 0 ? replay(run.case, run.actions).state : createInitialState(run.case),
      actions: run.actions,
      briefingStep: played ? run.case.briefing.length - 1 : 0,
      briefingDone: played,
      chatView: style === "group" ? "group" : "boss",
    });
  },

  resume: () => {
    const { runId, caseData, state, actions, official, briefingDone } = get();
    if (!runId || !caseData || !state) return;
    clearTimers();
    if (caseData.briefingStyle === "call" && !briefingDone) return set({ inCall: true });
    // En el grupo, el reloj espera a que termine la introducción.
    if (waitingForGroup()) {
      later(() => useOs.getState().openApp("chat"), CHAT_OPEN_DELAY_MS);
      return;
    }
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
    if (state.status === "playing") advance("TICK", undefined, undefined, true);
    set({ running: false });
    void sync.flush();
  },

  leave: () => {
    get().pause();
    clearTimers();
    set(emptyGame);
  },

  restart: () =>
    replaceRun(async (caseData) => {
      const run = await api.startRun(caseData.slug);
      useOs.getState().closeAllWindows();
      useOs.getState().clearNotifications();
      get().load(run);
      get().resume();
    }),

  playNext: (slug) =>
    replaceRun(async () => {
      get().load(await api.startRun(slug));
      useOs.getState().boot();
    }),

  endFinale: () => {
    set({ finale: false });
    useOs.getState().openApp("report");
  },

  setScareMode: (scareMode) => set({ scareMode }),

  endUnmask: () => {
    set({ unmask: false });
    useOs.getState().openApp("report");
  },

  endCall: () => {
    const briefing = get().caseData?.briefing ?? [];
    set({ inCall: false, briefingStep: Math.max(0, briefing.length - 1), briefingDone: true, highlight: briefing.at(-1)?.highlight ?? null });
    get().resume();
  },

  dispatch: (type, target, value) => {
    // Quien se pone a trabajar sin acabar la introducción, la da por leída: así los mensajes no se cruzan.
    const { caseData, briefingDone } = get();
    if (type !== "TICK" && !briefingDone && caseData?.briefingStyle !== "call") get().skipBriefing();
    return get().running ? advance(type, target, value) : [];
  },

  nextBriefingStep: () => {
    const { caseData, briefingStep } = get();
    if (!caseData) return;
    if (briefingStep >= caseData.briefing.length - 1) return get().skipBriefing();
    const step = briefingStep + 1;
    set({ briefingStep: step, highlight: caseData.briefing[step]?.highlight ?? get().highlight });
  },

  skipBriefing: () => {
    const { caseData } = get();
    if (!caseData) return;
    const startClock = waitingForGroup();
    const last = caseData.briefing.length - 1;
    set({ briefingStep: last, briefingDone: true, highlight: caseData.briefing[last]?.highlight ?? null });
    if (startClock) set({ running: true, startedAt: performance.now() - (get().state?.elapsedMs ?? 0) });
  },

  clearHighlight: (app) => {
    if (get().highlight === app) set({ highlight: null });
  },

  setBriefingTyping: (briefingTyping) => set({ briefingTyping }),

  openChat: (chatView) => set({ chatView }),

  markMessagesRead: (view) => {
    if ((get().unread[view] ?? 0) > 0) set((g) => ({ unread: { ...g.unread, [view]: 0 } }));
  },
}));

/** La introducción está en el grupo y el jugador todavía no la ha terminado. */
function waitingForGroup() {
  const { caseData, briefingDone, running, state } = useGame.getState();
  return caseData?.briefingStyle === "group" && !briefingDone && !running && state?.status === "playing";
}

/** Cambia la partida actual por otra. Si algo falla, avisa y deja la que había. */
async function replaceRun(start: (caseData: CaseData) => Promise<void>) {
  const { caseData, restarting } = useGame.getState();
  if (!caseData || restarting) return;
  useGame.setState({ restarting: true });
  try {
    await sync.flush();
    await start(caseData);
  } catch (err) {
    useGame.setState({ restarting: false });
    useOs.getState().notify("No se puede empezar otra partida", err instanceof ApiError ? err.message : "Inténtalo de nuevo.");
  }
}

/**
 * Guarda la partida en el servidor, que es quien comprueba los puntos, y en el navegador, para poder seguirla al volver.
 * Al terminar ya no hace falta la copia del navegador.
 */
function persist(runId: string, actions: GameAction[], finished: boolean) {
  const { run } = useGame.getState();
  if (!run) return;
  if (finished) {
    clearSavedRun();
    finishing.set(runId, { id: runId, token: run.token, caseSlug: run.case.slug });
    void sync.finish(runId, run.token, actions);
    return;
  }
  sync.save(runId, run.token, actions);
  if (!writeSavedRun(run, actions) && !storageWarned) {
    storageWarned = true;
    useOs.getState().notify("⚠ Tu navegador no deja guardar datos", "Puedes seguir jugando, pero si cierras la pestaña no podrás seguir la partida.");
  }
}
let storageWarned = false;
/** Partidas terminadas que esperan la puntuación oficial para apuntarla y ponerla en el ranking. */
const finishing = new Map<string, { id: string; token: string; caseSlug: string }>();

/** Pasa una acción por el motor, la apunta si hace falta y la deja lista para guardar. */
function advance(type: ActionType, target?: string, value?: string, checkpoint = false): GameEffect[] {
  const { runId, caseData, state, actions, startedAt } = useGame.getState();
  if (!runId || !caseData || !state || state.status !== "playing") return [];
  const at = Math.max(state.elapsedMs, Math.round(performance.now() - startedAt));
  const action: GameAction = { type, at, ...(target === undefined ? {} : { target }), ...(value === undefined ? {} : { value }) };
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
  const reading = (view: ChatView) => {
    const { windows, focusedId } = useOs.getState().wm;
    return useGame.getState().chatView === view && windows.some((w) => w.id === focusedId && w.appId === "chat" && !w.minimized);
  };

  for (const effect of effects) {
    switch (effect.type) {
      case "NOTIFY":
        os.notify(effect.title, effect.text);
        break;
      case "MESSAGE": {
        const view = effect.thread ?? (effect.group ? "group" : "boss");
        if (reading(view)) break;
        const who = caseData.characters.find((c) => c.id === effect.from);
        useGame.setState((g) => ({ unread: { ...g.unread, [view]: (g.unread[view] ?? 0) + 1 } }));
        os.notify(`${who?.name ?? "Mensaje"}${effect.group ? " · grupo" : ""}`, effect.voice ? "🎤 Nota de voz" : effect.text, {
          sticker: effect.sticker,
          from: { id: effect.from, name: who?.name ?? effect.from },
          photo: effect.photo,
        });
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
        // Ahí está el plan de rescate: en Seguridad o, si la ha sustituido, en el antivirus.
        useGame.setState({ highlight: useGame.getState().caseData?.antivirus?.takesOverSecurity ? "antivirus" : "security" });
        break;
      case "RECOVERED":
        os.notify("Copia restaurada", "Los archivos vuelven a estar disponibles.");
        break;
      case "REJECTED":
        os.notify("No se puede hacer", effect.reason);
        break;
      case "CASE_ENDED":
        if (effect.outcome === "won" && caseData.finale) useGame.setState({ finale: true });
        else if (effect.outcome === "won" && caseData.evidence)
          // Se ganó denunciando: antes del informe, la tortilla se quita el disfraz.
          later(() => useGame.setState({ unmask: true }), UNMASK_DELAY_MS);
        else later(() => useOs.getState().openApp("report"), REPORT_DELAY_MS);
        break;
      case "CALL_IN":
        // La pantalla de llamada sale sola: depende del estado de la partida.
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
  advance("TICK", undefined, undefined, true);
  void sync.flush();
});

const ALEX = { name: "Alex Martín", role: "Técnico/a de sistemas", address: "alex.martin@croquetas-digitales.example" };
/** Dueño del PC simulado y datos del equipo: cambian según el caso. */
export const usePcInfo = () => {
  const caseData = useGame((g) => g.caseData);
  const user = caseData?.user ?? ALEX;
  // Si el dueño del PC es un personaje del caso, sale con su foto.
  const userId = caseData?.characters.find((c) => c.name === user.name)?.id ?? "alex";
  return { user, userId, machine: caseData?.initialState.machines.find((m) => m.id === caseData.playerMachine) };
};

/** Atajos para los componentes. */
export const usePlayerMachine = () =>
  useGame((g) => (g.state && g.caseData ? g.state.machines[g.caseData.playerMachine] : undefined));
