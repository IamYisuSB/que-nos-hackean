import type { CaseSummary, RankingEntry, Run } from "@hle/shared";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { newGuestRun, readGuestRun } from "../game/guest.ts";
import { flushSync, useGame } from "../game/store.ts";
import { Finale } from "../game/Finale.tsx";
import { AccountsIcon, CroquetaLogo, LockIcon, MailIcon, PhoneIcon, PrinterIcon, WormIcon } from "../os/icons.tsx";
import { useSettings } from "../os/settings.ts";
import { useOs } from "../os/store.ts";
import { ApiError, api } from "./api.ts";
import { authClient } from "./auth.ts";
import { GameLogo, WebFrame } from "./WebFrame.tsx";

interface LobbyData {
  cases: CaseSummary[];
  active: Run | null;
  rankings: Record<string, RankingEntry[]>;
}

const message = (err: unknown) => (err instanceof ApiError ? err.message : "Algo ha fallado. Inténtalo de nuevo.");

/** Portada de la web: logo, elección de nivel, partida a medias y ranking. `alias` es null si se juega sin cuenta. */
export function LobbyScreen({ alias, onAccount }: { alias: string | null; onAccount: () => void }) {
  const guest = alias === null;
  const [data, setData] = useState<LobbyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const finaleSeen = useSettings((s) => s.finaleSeen);
  const [finale, setFinale] = useState(false);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      // Si venimos de una partida, primero termina de guardarse.
      await flushSync();
      const [cases, active] = await Promise.all([api.cases(), guest ? readGuestRun() : api.activeRun()]);
      const rankings = await Promise.all(cases.map((c) => api.ranking(c.slug)));
      setData({ cases, active, rankings: Object.fromEntries(rankings.map((r) => [r.caseSlug, r.entries])) });
    } catch (err) {
      setError(message(err));
    }
  }, [guest]);
  useEffect(() => void refresh(), [refresh]);

  const play = (run: Run) => {
    useGame.getState().load(run, guest);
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
  const startNew = (slug: string) => run(async () => {
      if (!guest) return play(await api.startRun(slug));
      const { version, content } = await api.case(slug);
      play(newGuestRun(content, version));
    });
  // Se vuelve a pedir: puede que haya avanzado en otro dispositivo con esta pantalla abierta.
  const resume = () =>
    run(async () => {
      const active = guest ? readGuestRun() : await api.activeRun();
      if (active) return play(active);
      await refresh();
      setBusy(false);
    });
  const signOut = () =>
    run(async () => {
      const { error: failed } = await authClient.signOut();
      if (failed) throw new ApiError(0, "No se ha podido cerrar la sesión.");
    });

  const active = data?.active ?? null;
  const first = data?.cases[0];

  return (
    <WebFrame>
      {finale && <Finale closeLabel="Volver a la portada" onClose={() => setFinale(false)} />}
      <div className="mx-auto grid min-h-dvh w-full max-w-6xl content-center items-center gap-8 p-5 py-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-10 lg:px-8 lg:py-5">
        <header className="flex flex-col items-center gap-5 text-center">
          <GameLogo className="w-60 sm:w-72 lg:w-[min(25rem,52vh)]" />
          <p className="max-w-sm text-balance text-muted-foreground">
            {guest ? "Hay un virus suelto en la oficina. Descubre la trampa antes de que cifre la receta secreta." : `Hola, ${alias}. La oficina te necesita.`}
          </p>
          <div className="flex w-full max-w-xs flex-col gap-2">
            {active ? (
              <button type="button" className="play-button" onClick={() => void resume()} disabled={busy}>
                ▶ Continuar partida
              </button>
            ) : (
              <button type="button" className="play-button" onClick={() => first && void startNew(first.slug)} disabled={busy || !first}>
                ▶ Empezar a jugar
              </button>
            )}
            {finaleSeen && (
              <Button variant="outline" className="mt-2 h-10" onClick={() => setFinale(true)}>
                🎬 Ver el final
              </Button>
            )}
            <Button variant="ghost" className="h-10 text-muted-foreground" onClick={guest ? onAccount : () => void signOut()} disabled={busy}>
              {guest ? "Cuenta (opcional)" : "Salir de la cuenta"}
            </Button>
          </div>
        </header>

        <section aria-labelledby="levels-title" className="grid gap-4">
          <h2 id="levels-title" className="text-center text-sm font-bold tracking-[0.25em] text-primary uppercase lg:text-left">
            Elige tu nivel
          </h2>

          {error && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/60 bg-destructive/15 px-4 py-3 text-sm">
              <span>✖ {error}</span>
              <Button variant="outline" onClick={() => void refresh()}>
                Reintentar
              </Button>
            </div>
          )}
          {!data && !error && <p role="status">Cargando los niveles…</p>}

          {data && (
            <div className="grid gap-4 lg:grid-cols-2 lg:gap-3">
              {data.cases.map((c) => (
                <LevelCard
                  key={c.slug}
                  level={c}
                  ranking={data.rankings[c.slug] ?? []}
                  inProgress={active?.case.slug === c.slug}
                  busy={busy}
                  onPlay={() => void startNew(c.slug)}
                />
              ))}
            </div>
          )}

          <p className="text-center text-xs text-muted-foreground lg:text-left">
            {active
              ? "Tienes una partida a medias. Si empiezas otra, se pierde."
              : guest
                ? "Juegas sin cuenta: la partida se guarda en este navegador y no sale en el ranking."
                : "Tus mejores puntuaciones salen en el ranking."}{" "}
            Todo es una simulación: aquí no hay virus de verdad.
          </p>
        </section>
      </div>
    </WebFrame>
  );
}

/** Dibujo de cada nivel. Un caso sin dibujo propio usa el de la croqueta. */
const LEVEL_ART: Record<string, { background: string; Icon: (props: { className?: string }) => ReactNode }> = {
  "correo-sospechoso": { background: "radial-gradient(circle at 50% 40%, oklch(0.50 0.12 235), oklch(0.24 0.06 250))", Icon: MailIcon },
  "lunes-negro": { background: "repeating-linear-gradient(45deg, oklch(0.34 0.13 27) 0 14px, oklch(0.28 0.11 27) 14px 28px)", Icon: LockIcon },
  "impresora-desaparecida": { background: "radial-gradient(circle at 50% 40%, oklch(0.52 0.11 75), oklch(0.27 0.06 60))", Icon: PrinterIcon },
  "alguien-ha-entrado": { background: "radial-gradient(circle at 50% 40%, oklch(0.42 0.13 300), oklch(0.22 0.07 290))", Icon: AccountsIcon },
  "el-gusano": { background: "radial-gradient(circle at 50% 40%, oklch(0.38 0.10 150), oklch(0.20 0.05 160))", Icon: WormIcon },
  "la-voz-del-jefe": { background: "linear-gradient(120deg, oklch(0.20 0.02 60), oklch(0.40 0.14 45) 50%, oklch(0.20 0.02 60))", Icon: PhoneIcon },
};
const DEFAULT_ART = { background: "radial-gradient(circle, oklch(0.50 0.10 70), oklch(0.28 0.06 60))", Icon: CroquetaLogo };

function LevelCard({
  level,
  ranking,
  inProgress,
  busy,
  onPlay,
}: {
  level: CaseSummary;
  ranking: RankingEntry[];
  inProgress: boolean;
  busy: boolean;
  onPlay: () => void;
}) {
  const { background, Icon } = LEVEL_ART[level.slug] ?? DEFAULT_ART;
  return (
    <article className="level-card lg:flex-col lg:last:odd:col-span-2">
      <div className="relative grid w-24 shrink-0 place-items-center overflow-hidden sm:w-36 lg:h-13 lg:w-full" style={{ background }} aria-hidden="true">
        <Icon className="level-icon size-14 drop-shadow-lg sm:size-18 lg:size-10" />
        <span className="absolute top-1.5 left-2.5 text-2xl font-black text-white/90 italic [text-shadow:0_2px_4px_rgb(0_0_0/0.6)]">{level.difficulty}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-4 py-3 lg:gap-1 lg:py-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-xl leading-tight lg:text-lg font-black tracking-tight">
            <span className="sr-only">Nivel {level.difficulty}: </span>
            {level.title}
          </h3>
          {inProgress && <span className="rounded-full bg-yellow-300 px-2 py-0.5 text-xs font-bold text-neutral-900">A medias</span>}
        </div>
        <p className="text-sm text-muted-foreground lg:text-xs lg:leading-snug">{level.summary}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button
            variant={inProgress ? "outline" : "default"}
            className="h-9 px-5 font-bold lg:h-8"
            aria-label={`${inProgress ? "Empezar de cero" : "Jugar"} el nivel ${level.difficulty}: ${level.title}`}
            onClick={onPlay}
            disabled={busy}
          >
            {inProgress ? "Empezar de cero" : "Jugar"}
          </Button>
          {ranking.length === 0 && <span className="text-xs text-muted-foreground">🏆 Nadie en el ranking todavía</span>}
        </div>
        {ranking.length > 0 && <RankingList entries={ranking} />}
      </div>
    </article>
  );
}

const MEDALS = ["🥇", "🥈", "🥉"];

/** El mejor jugador siempre a la vista; el resto, al desplegar. */
function RankingList({ entries }: { entries: RankingEntry[] }) {
  const best = entries[0]!;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer rounded text-muted-foreground hover:text-foreground">
        🏆 Récord: <strong className="text-foreground tabular-nums">{best.score}</strong> de {best.alias}
      </summary>
      <ol className="mt-2">
        {entries.map((e, i) => (
          <li key={`${e.finishedAt}-${e.alias}`} className="flex gap-3 border-t border-border py-1.5">
            <span className="w-6 text-right text-muted-foreground tabular-nums">{MEDALS[i] ?? `${i + 1}.`}</span>
            <span className="min-w-0 flex-1 truncate">{e.alias}</span>
            <span className="font-semibold tabular-nums">{e.score}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
