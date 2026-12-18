import { type CaseSummary, type RankingLevel, type RankingOverview, type Run, volumeOf } from "@hle/shared";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { clearSavedRun, readSavedRun } from "../game/savedRun.ts";
import { flushSync, useGame } from "../game/store.ts";
import { Finale } from "../game/Finale.tsx";
import { AccountsIcon, CroquetaLogo, LockIcon, MailIcon, PhoneIcon, PrinterIcon, SmsIcon, WormIcon } from "../os/icons.tsx";
import { useSettings } from "../os/settings.ts";
import { useOs } from "../os/store.ts";
import { ApiError, api } from "./api.ts";
import { NameDialog, RankingDialog, ResetDialog } from "./PlayerDialogs.tsx";
import { type LevelResult, usePlayer } from "./player.ts";
import { GameLogo, WebFrame } from "./WebFrame.tsx";

interface LobbyData {
  cases: CaseSummary[];
  active: Run | null;
  /** Si el ranking no carga, los niveles se pueden jugar igual. */
  overview: RankingOverview | null;
}

const message = (err: unknown) => (err instanceof ApiError ? err.message : "Algo ha fallado. Inténtalo de nuevo.");

/** Solo en desarrollo: abre todos los tomos para probar sin superar los anteriores. Se guarda en el navegador. */
const DEV_UNLOCK_KEY = "hle-dev-unlock-all";
const readDevUnlock = () => import.meta.env.DEV && localStorage.getItem(DEV_UNLOCK_KEY) === "1";

/** Portada de la web: cabecera con el jugador, logo y botón principal, niveles por tomo y pie. */
export function LobbyScreen() {
  const [data, setData] = useState<LobbyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const finaleSeen = useSettings((s) => s.finaleSeen);
  const [finale, setFinale] = useState(false);
  const { name, asked, progress, resetProgress } = usePlayer();
  /** Ventana abierta. En «name», `pendingSlug` es el nivel que se empieza al cerrarla (si se pidió al jugar). */
  const [dialog, setDialog] = useState<"name" | "ranking" | "reset" | null>(null);
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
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
  const resume = () =>
    run(async () => {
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

  const active = data?.active ?? null;
  // Cada tomo tiene sus niveles. Un tomo se abre al superar el último nivel del anterior.
  const byVolume = (v: number) => (data?.cases ?? []).filter((c) => volumeOf(c.difficulty) === v);
  const unlocked = (v: number) => {
    const lastBefore = byVolume(v - 1).at(-1);
    return v === 1 || devUnlock || !lastBefore || progress[lastBefore.slug]?.won === true;
  };
  const playable = (data?.cases ?? []).filter((c) => unlocked(volumeOf(c.difficulty)));
  // El botón grande lleva al primer nivel sin superar.
  const next = playable.find((c) => !progress[c.slug]?.won) ?? playable[0];
  const anyProgress = Object.keys(progress).length > 0;
  const nextLabel = !anyProgress ? "▶ Empezar a jugar" : next && !progress[next.slug]?.won ? `▶ Seguir: nivel ${next.difficulty}` : "▶ Volver a jugar";
  const levels = new Map((data?.overview?.levels ?? []).map((l) => [l.caseSlug, l]));
  const wonCount = (data?.cases ?? []).filter((c) => progress[c.slug]?.won).length;

  // Al entrar, la portada enseña el tomo del nivel que toca.
  const placed = useRef(false);
  useEffect(() => {
    if (placed.current || !data) return;
    placed.current = true;
    const focus = active?.case ?? next;
    if (focus) setTome(Math.min(TOMES.length, volumeOf(focus.difficulty)) - 1);
  }, [data, active, next]);

  return (
    <WebFrame>
      {finale && <Finale closeLabel="Volver a la portada" onClose={() => setFinale(false)} />}
      <NameDialog
        open={dialog === "name"}
        starting={pendingSlug !== null}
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
      <RankingDialog open={dialog === "ranking"} onClose={() => setDialog(null)} overview={data?.overview ?? null} cases={data?.cases ?? []} />
      <ResetDialog open={dialog === "reset"} onClose={() => setDialog(null)} onConfirm={resetAll} />

      <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-6 p-4 sm:p-5 lg:px-8">
        {/* Cabecera: quién juega, cuánto lleva y el ranking. */}
        <nav aria-label="Tu partida" className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
          <span className="lobby-chip">
            👤 {name ? <strong className="text-foreground">{name}</strong> : "Sin nombre"}
            <button type="button" onClick={() => setDialog("name")} className="font-semibold text-primary underline-offset-4 hover:underline">
              {name ? "Cambiar" : "Ponerte uno"}
            </button>
          </span>
          {data && (
            <span className="lobby-chip" aria-label={`Niveles superados: ${wonCount} de ${data.cases.length}`}>
              🏁 <strong className="text-foreground tabular-nums">
                {wonCount}/{data.cases.length}
              </strong>{" "}
              superados
            </span>
          )}
          <button type="button" className="lobby-chip lobby-chip-button" onClick={() => setDialog("ranking")} disabled={!data}>
            🏆 Ranking
          </button>
          {finaleSeen && (
            <button type="button" className="lobby-chip lobby-chip-button" onClick={() => setFinale(true)}>
              🎬 Ver el final
            </button>
          )}
          {import.meta.env.DEV && (
            <button
              type="button"
              className="lobby-chip lobby-chip-button border-dashed"
              title="Solo en desarrollo: no sale en la web publicada"
              onClick={() => {
                localStorage.setItem(DEV_UNLOCK_KEY, devUnlock ? "0" : "1");
                setDevUnlock(!devUnlock);
              }}
            >
              🔧 Tomos: {devUnlock ? "todos abiertos" : "normal"}
            </button>
          )}
        </nav>

        <div className="grid flex-1 content-center items-center gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-10">
          <header className="flex flex-col items-center gap-5 text-center">
            <div className="logo-halo">
              <GameLogo className="w-56 sm:w-72 lg:w-[min(24rem,48vh)]" />
            </div>
            <p className="max-w-sm text-balance text-foreground/80">Hay un virus suelto en la oficina. Descubre la trampa antes de que cifre la receta secreta.</p>
            <div className="flex w-full max-w-xs flex-col gap-2">
              {active ? (
                <button type="button" className="play-button" onClick={() => void resume()} disabled={busy}>
                  ▶ Continuar partida
                </button>
              ) : (
                <button type="button" className="play-button" onClick={() => next && requestPlay(next.slug)} disabled={busy || !next}>
                  {nextLabel}
                </button>
              )}
              {(active?.case ?? next) && (
                <p className="text-sm text-foreground/70">
                  {active ? "A medias" : "Siguiente"}: nivel {(active?.case ?? next)!.difficulty} · {(active?.case ?? next)!.title}
                </p>
              )}
            </div>
          </header>

          <section aria-labelledby="levels-title" className="grid min-w-0 gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="levels-title" className="min-w-0 text-sm font-bold tracking-[0.25em] text-primary uppercase">
                Elige tu nivel <span className="whitespace-nowrap text-foreground/60">· {TOMES[tome]!.name}</span>
              </h2>
              <TomeButton tome={tome} onChange={setTome} />
            </div>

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
              // Carril con un panel por tomo: al cambiar de tomo se desliza.
              // Margen interior: al pasar el ratón la tarjeta sube un poco y no debe cortarse.
              <div className="-m-2 overflow-hidden p-2">
                <div className="flex items-start gap-6 transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translateX(calc(${tome} * (-100% - 1.5rem)))` }}>
                  {TOMES.map((_, i) => {
                    const volume = i + 1;
                    const cases = byVolume(volume);
                    const locked = !unlocked(volume);
                    return (
                      <div key={volume} className={`flex flex-col gap-4 ${tomePanel(tome === i)}`} inert={tome !== i}>
                        {locked && cases.length > 0 && (
                          <p className="rounded-lg border border-border bg-card/60 px-4 py-2.5 text-sm text-foreground/75">
                            🔒 Supera el {TOMES[i - 1]!.name.toLowerCase()} (nivel {byVolume(volume - 1).at(-1)?.difficulty}) para desbloquear este tomo.
                          </p>
                        )}
                        {cases.length > 0 && (
                          <div className="grid gap-3 sm:grid-cols-2">
                            {cases.map((c) => (
                              <LevelCard
                                key={c.slug}
                                level={c}
                                ranking={levels.get(c.slug) ?? null}
                                result={progress[c.slug] ?? null}
                                inProgress={active?.case.slug === c.slug}
                                recommended={!active && next?.slug === c.slug}
                                locked={locked}
                                busy={busy}
                                onPlay={() => requestPlay(c.slug)}
                                onResume={() => void resume()}
                              />
                            ))}
                            {/* Un tomo a medio hacer avisa de que vienen más niveles. */}
                            {volume > 1 && cases.length < 6 && <ComingSoonTome more />}
                          </div>
                        )}
                        {cases.length === 0 && <ComingSoonTome />}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {active && <p className="text-xs text-foreground/70">Tienes un nivel a medias. Si empiezas otro, o ese mismo de cero, lo que llevabas se pierde.</p>}
          </section>
        </div>

        <footer className="border-t border-border/60 pt-4 pb-2 text-center text-xs text-foreground/60">
          No hace falta registrarse: tu progreso se guarda en este navegador. Todo es una simulación: aquí no hay virus de verdad.
          {(anyProgress || active) && (
            <>
              {" "}
              <button type="button" onClick={() => setDialog("reset")} className="font-semibold underline underline-offset-4 hover:text-foreground">
                Empezar todo de cero
              </button>
            </>
          )}
        </footer>
      </div>
    </WebFrame>
  );
}

/** Tomos de la portada. */
const TOMES = [
  { name: "Tomo 1", title: "La croqueta hacker" },
  { name: "Tomo 2", title: "Próximamente" },
] as const;

/**
 * Panel de un tomo en el carril. El que no se ve no ocupa alto (su contenido se sale y el carril lo recorta),
 * así el carril mide lo que el tomo que se ve, y el tomo 2 no hereda el alto de los seis niveles del tomo 1.
 */
const tomePanel = (shown: boolean) => `w-full shrink-0 ${shown ? "" : "h-0"}`;

/** Botón para pasar al otro tomo: a la derecha, como una página que se pasa. */
function TomeButton({ tome, onChange }: { tome: number; onChange: (tome: number) => void }) {
  const forward = tome === 0;
  const target = forward ? 1 : 0;
  return (
    <button
      type="button"
      onClick={() => onChange(target)}
      aria-label={`Ir al ${TOMES[target]!.name}: ${TOMES[target]!.title}`}
      className={`tome-button ${forward ? "tome-button-next" : ""}`}
    >
      {forward ? (
        <>
          {TOMES[1].name} <span aria-hidden="true">›</span>
        </>
      ) : (
        <>
          <span aria-hidden="true">‹</span> {TOMES[0].name}
        </>
      )}
    </button>
  );
}

/** El tomo 2 todavía no tiene todos sus niveles: se anuncia sin destripar la historia. */
function ComingSoonTome({ more = false }: { more?: boolean }) {
  if (more)
    return (
      <article className="level-card flex-col items-center justify-center gap-1 border-dashed px-6 py-6 text-center">
        <span className="text-4xl font-black text-foreground/40" aria-hidden="true">
          ?
        </span>
        <h3 className="font-black tracking-tight">Más niveles próximamente</h3>
        <p className="text-xs text-foreground/65">La historia sigue…</p>
      </article>
    );
  return (
    <article className="level-card min-h-72 flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center lg:min-h-96">
      <span className="tome-mascot text-8xl font-black text-foreground/40 lg:text-9xl" aria-hidden="true">
        ?
      </span>
      <div className="grid gap-2">
        <p className="text-xs font-bold tracking-[0.25em] text-primary uppercase">{TOMES[1].name}</p>
        <h3 className="text-2xl font-black tracking-tight">Próximamente</h3>
        <p className="max-w-sm text-balance text-sm text-foreground/70">La croqueta explotó… ¿o no? En la oficina se avecinan novedades.</p>
      </div>
    </article>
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
  "antivirus-nuevo": { background: "radial-gradient(circle at 50% 40%, oklch(0.55 0.13 80), oklch(0.26 0.05 55))", Icon: SmsIcon },
};
const DEFAULT_ART = { background: "radial-gradient(circle, oklch(0.50 0.10 70), oklch(0.28 0.06 60))", Icon: CroquetaLogo };

function LevelCard({
  level,
  ranking,
  result,
  inProgress,
  recommended,
  locked,
  busy,
  onPlay,
  onResume,
}: {
  level: CaseSummary;
  ranking: RankingLevel | null;
  result: LevelResult | null;
  inProgress: boolean;
  /** Es el siguiente nivel por jugar: su botón destaca. */
  recommended: boolean;
  locked: boolean;
  busy: boolean;
  onPlay: () => void;
  onResume: () => void;
}) {
  const { background, Icon } = LEVEL_ART[level.slug] ?? DEFAULT_ART;
  const name = `el nivel ${level.difficulty}: ${level.title}`;
  const status = locked
    ? { text: "🔒 Bloqueado", className: "bg-neutral-900/80 text-white/80" }
    : inProgress
      ? { text: "A medias", className: "bg-yellow-300 text-neutral-900" }
      : result?.won
        ? { text: "✔ Superado", className: "bg-primary text-primary-foreground" }
        : recommended
          ? { text: "Siguiente", className: "bg-sky-300 text-neutral-900" }
          : { text: "Sin jugar", className: "bg-neutral-900/75 text-white/90" };
  return (
    <article className={`level-card lg:flex-col lg:last:odd:col-span-2 ${recommended ? "level-card-next" : ""}`}>
      <div className="relative grid w-24 shrink-0 place-items-center overflow-hidden sm:w-36 lg:h-13 lg:w-full" style={{ background }}>
        <Icon className="level-icon size-14 drop-shadow-lg sm:size-18 lg:size-10" aria-hidden="true" />
        <span className="absolute top-1.5 left-2.5 text-2xl font-black text-white/90 italic [text-shadow:0_2px_4px_rgb(0_0_0/0.6)]" aria-hidden="true">{level.difficulty}</span>
        <span className={`absolute right-2 bottom-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap shadow-md lg:top-2 lg:bottom-auto ${status.className}`}>{status.text}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 px-5 py-3.5 lg:py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-xl leading-tight lg:text-lg font-black tracking-tight">
            <span className="sr-only">Nivel {level.difficulty}: </span>
            {level.title}
          </h3>
        </div>
        <p className="my-1 text-sm leading-relaxed text-muted-foreground lg:text-[0.8rem]">{level.summary}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          {locked ? (
            <Button variant="outline" className="h-9 flex-1 px-4 lg:h-8" aria-label={`${name}: bloqueado`} disabled>
              🔒 Bloqueado
            </Button>
          ) : inProgress ? (
            <div className="flex flex-1 flex-wrap gap-2">
              <Button className="h-9 flex-1 px-5 font-bold lg:h-8" aria-label={`Continuar ${name}`} onClick={onResume} disabled={busy}>
                ▶ Continuar
              </Button>
              <Button variant="ghost" className="h-9 px-3 text-muted-foreground lg:h-8" aria-label={`Empezar de cero ${name}`} onClick={onPlay} disabled={busy}>
                Empezar de cero
              </Button>
            </div>
          ) : result?.won ? (
            <Button variant="outline" className="h-9 flex-1 px-4 font-bold lg:h-8" aria-label={`Repetir ${name}`} onClick={onPlay} disabled={busy}>
              ↻ Repetir
            </Button>
          ) : (
            <Button variant={recommended ? "default" : "outline"} className="h-9 flex-1 px-5 font-bold lg:h-8" aria-label={`Jugar ${name}`} onClick={onPlay} disabled={busy}>
              {recommended ? "▶ Jugar" : "Jugar"}
            </Button>
          )}
          {result && <span className="text-xs text-muted-foreground">Tu mejor: <strong className="text-foreground tabular-nums">{result.best}</strong></span>}
        </div>
        <RankingLine ranking={ranking} />
      </div>
    </article>
  );
}

/** Récord y media del nivel. El ranking completo está en la ventana «Ranking». */
function RankingLine({ ranking }: { ranking: RankingLevel | null }) {
  const best = ranking?.entries[0];
  if (!ranking || !best) return <p className="text-xs text-muted-foreground">🏆 Nadie en el ranking todavía</p>;
  return (
    <p className="text-xs text-muted-foreground">
      🏆 Récord: <strong className="text-foreground tabular-nums">{best.score}</strong> de {best.alias} · media <span className="tabular-nums">{ranking.average}</span>
    </p>
  );
}
