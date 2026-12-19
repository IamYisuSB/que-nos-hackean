import { type CaseSummary, type RankingOverview, type Run, volumeOf } from "@hle/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearSavedRun, readSavedRun } from "../game/savedRun.ts";
import { flushSync, useGame } from "../game/store.ts";
import { useSettings } from "../os/settings.ts";
import { useOs } from "../os/store.ts";
import { loadAccount, useAccount } from "./account.ts";
import { AccountDialog, type AccountMode } from "./AccountDialog.tsx";
import { ApiError, api } from "./api.ts";
import { FeedbackDialog, useFeedbackEnabled } from "./FeedbackDialog.tsx";
import { NameDialog, RankingDialog, ResetDialog, RestartLevelDialog } from "./PlayerDialogs.tsx";
import { usePlayer } from "./player.ts";
import { WelcomeDialog } from "./WelcomeDialog.tsx";

/**
 * Lógica de la portada, sin aspecto: carga los niveles, decide qué tomos están abiertos y cuál es el siguiente nivel,
 * y empieza o continúa partidas. La usan las dos portadas (la clásica y la limpia), así solo cambia cómo se ve.
 */

export interface LobbyData {
  cases: CaseSummary[];
  active: Run | null;
  /** Si el ranking no carga, los niveles se pueden jugar igual. */
  overview: RankingOverview | null;
}

/** Tomos de la portada. */
export const TOMES = [
  { name: "Tomo 1", title: "La croqueta hacker" },
  { name: "Tomo 2", title: "El antivirus tortilla" },
  { name: "Tomo 3", title: "Paco se va de vacaciones" },
] as const;

const message = (err: unknown) => (err instanceof ApiError ? err.message : "Algo ha fallado. Inténtalo de nuevo.");

/** Solo en desarrollo: abre todos los tomos para probar sin superar los anteriores. Se guarda en el navegador. */
const DEV_UNLOCK_KEY = "hle-dev-unlock-all";
const readDevUnlock = () => import.meta.env.DEV && localStorage.getItem(DEV_UNLOCK_KEY) === "1";

export function useLobby() {
  const [data, setData] = useState<LobbyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { name, asked, progress, resetProgress } = usePlayer();
  /** Ventana abierta. En «name», `pendingSlug` es el nivel que se empieza al cerrarla (si se pidió al jugar). */
  const [dialog, setDialog] = useState<"name" | "ranking" | "reset" | "feedback" | "account" | "welcome" | null>(null);
  const [accountMode, setAccountMode] = useState<AccountMode>("signup");
  /** Nivel que se enseña al abrir el ranking desde su tarjeta (null: el ranking general). */
  const [rankingFocus, setRankingFocus] = useState<string | null>(null);
  const account = useAccount();
  /** Las cuentas existen en este servidor (si no, se juega solo sin cuenta, como siempre). */
  const accountsEnabled = account.status === "guest" || account.status === "user";
  useEffect(() => {
    if (useAccount.getState().status === "unknown") void loadAccount();
  }, []);
  const feedbackEnabled = useFeedbackEnabled();
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  /** Nivel a medias que el jugador quiere empezar de cero: antes se le pregunta. */
  const [restartSlug, setRestartSlug] = useState<string | null>(null);
  /** Tomo que se ve en la portada (0 = tomo 1). */
  const [tome, setTome] = useState(0);
  const [devUnlock, setDevUnlock] = useState(readDevUnlock);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      // Si venimos de una partida, primero termina de guardarse.
      await flushSync();
      const [cases, overview] = await Promise.all([api.cases(), api.rankingOverview().catch(() => null)]);
      setData({ cases, active: readSavedRun(), overview });
    } catch (err) {
      setError(message(err));
    }
  }, []);
  useEffect(() => void refresh(), [refresh]);

  const play = (run: Run) => {
    useGame.getState().load(run);
    useOs.getState().boot();
  };
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };
  const startNew = (slug: string) => run(async () => play(await api.startRun(slug)));
  /** La primera vez se pregunta el nombre (opcional) antes de empezar. */
  const requestPlay = (slug: string) => {
    if (asked) return void startNew(slug);
    setPendingSlug(slug);
    setDialog("name");
  };
  const openRanking = (slug?: string) => {
    setRankingFocus(slug ?? null);
    setDialog("ranking");
  };
  const openAccount = (mode: AccountMode) => {
    setAccountMode(mode);
    setDialog("account");
  };
  // Si se creó la cuenta (o se entró) al ir a empezar un nivel, el nivel empieza solo.
  useEffect(() => {
    if (account.status !== "user" || dialog !== "account" || !pendingSlug) return;
    const slug = pendingSlug;
    setPendingSlug(null);
    setDialog(null);
    void startNew(slug);
  }, [account.status]);
  const resume = () =>
    void run(async () => {
      const active = readSavedRun();
      if (active) return play(active);
      await refresh();
      setBusy(false);
    });
  const resetAll = () => {
    resetProgress();
    clearSavedRun();
    setDialog(null);
    void refresh();
  };
  const toggleDevUnlock = () => {
    localStorage.setItem(DEV_UNLOCK_KEY, devUnlock ? "0" : "1");
    setDevUnlock(!devUnlock);
  };

  const active = data?.active ?? null;
  // Cada tomo tiene sus niveles. Un tomo se abre al superar el último nivel del anterior.
  const byVolume = (v: number) => (data?.cases ?? []).filter((c) => volumeOf(c.difficulty) === v);
  const unlocked = (v: number) => {
    const lastBefore = byVolume(v - 1).at(-1);
    return v === 1 || devUnlock || !lastBefore || progress[lastBefore.slug]?.won === true;
  };
  // Los niveles van en orden: cada uno se abre al superar el anterior. Uno ya superado sigue abierto siempre.
  const ordered = [...(data?.cases ?? [])].sort((a, b) => a.difficulty - b.difficulty);
  const levelOpen = (c: CaseSummary) => {
    const i = ordered.findIndex((o) => o.slug === c.slug);
    const before = ordered[i - 1];
    return devUnlock || !before || progress[c.slug]?.won === true || progress[before.slug]?.won === true;
  };
  /** Nivel que hay que superar para abrir este (para explicarlo en la tarjeta). */
  const levelBefore = (c: CaseSummary) => ordered[ordered.findIndex((o) => o.slug === c.slug) - 1] ?? null;
  const playable = ordered.filter((c) => unlocked(volumeOf(c.difficulty)) && levelOpen(c));
  // El botón grande lleva al primer nivel sin superar.
  const next = playable.find((c) => !progress[c.slug]?.won) ?? playable[0];
  const anyProgress = Object.keys(progress).length > 0;
  /** El nivel del botón grande: el que está a medias o, si no hay, el siguiente. */
  const focus = active?.case ?? next ?? null;
  const allWon = !!next && progress[next.slug]?.won === true;
  const levels = new Map((data?.overview?.levels ?? []).map((l) => [l.caseSlug, l]));
  const wonCount = (data?.cases ?? []).filter((c) => progress[c.slug]?.won).length;

  // La primera visita (sin nada jugado) empieza con la bienvenida. Al cerrarla, no vuelve a salir sola.
  const welcomed = useRef(false);
  useEffect(() => {
    if (welcomed.current || !data) return;
    welcomed.current = true;
    if (!useSettings.getState().welcomeSeen && !anyProgress && !data.active) setDialog("welcome");
  }, [data, anyProgress]);
  const closeWelcome = () => {
    useSettings.getState().setWelcomeSeen();
    setDialog(null);
  };

  // Al entrar, la portada enseña el tomo del nivel que toca.
  const placed = useRef(false);
  useEffect(() => {
    if (placed.current || !data) return;
    placed.current = true;
    if (focus) setTome(Math.min(TOMES.length, volumeOf(focus.difficulty)) - 1);
  }, [data, focus]);

  /** Final y ventanas de la portada (nombre, ranking, empezar de cero). Cada portada los pinta tal cual. */
  const overlays = (
    <>
      <NameDialog
        open={dialog === "name"}
        starting={pendingSlug !== null}
        {...(account.status === "guest" ? { onCreateAccount: () => openAccount("signup") } : {})}
        onClose={() => {
          setDialog(null);
          setPendingSlug(null);
        }}
        onDone={() => {
          setDialog(null);
          if (pendingSlug) void startNew(pendingSlug);
          setPendingSlug(null);
        }}
      />
      <RankingDialog
        open={dialog === "ranking"}
        onClose={() => setDialog(null)}
        overview={data?.overview ?? null}
        cases={data?.cases ?? []}
        focus={rankingFocus}
        me={name}
        progress={progress}
      />
      <WelcomeDialog
        open={dialog === "welcome"}
        onClose={() => dialog === "welcome" && closeWelcome()}
        canCreateAccount={account.status === "guest"}
        onCreateAccount={() => {
          useSettings.getState().setWelcomeSeen();
          openAccount("signup");
        }}
        playLabel={next ? `Empezar el nivel ${next.difficulty}` : "Empezar a jugar"}
        onPlay={() => {
          closeWelcome();
          if (next) requestPlay(next.slug);
        }}
      />
      <ResetDialog open={dialog === "reset"} onClose={() => setDialog(null)} onConfirm={resetAll} />
      <FeedbackDialog open={dialog === "feedback"} onClose={() => setDialog(null)} />
      <AccountDialog
        open={dialog === "account"}
        mode={accountMode}
        onClose={() => {
          // Si iba a empezar un nivel y no ha creado la cuenta, vuelve a la pregunta de antes.
          setDialog(pendingSlug && useAccount.getState().status !== "user" ? "name" : null);
        }}
      />
      <RestartLevelDialog
        title={data?.cases.find((c) => c.slug === restartSlug)?.title ?? null}
        onClose={() => setRestartSlug(null)}
        onConfirm={() => {
          const slug = restartSlug;
          setRestartSlug(null);
          if (slug) requestPlay(slug);
        }}
      />
    </>
  );

  return {
    data,
    error,
    busy,
    name,
    progress,
    active,
    next,
    focus,
    allWon,
    anyProgress,
    levels,
    wonCount,
    byVolume,
    unlocked,
    levelOpen,
    levelBefore,
    requestRestart: setRestartSlug,
    tome,
    setTome,
    devUnlock,
    toggleDevUnlock,
    openDialog: setDialog,
    openRanking,
    feedbackEnabled,
    account,
    accountsEnabled,
    openAccount,
    requestPlay,
    resume,
    refresh: () => void refresh(),
    overlays,
  };
}
