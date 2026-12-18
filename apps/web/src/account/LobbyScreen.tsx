import type { CaseSummary, RankingLevel } from "@hle/shared";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AccountsIcon, CroquetaLogo, LockIcon, MailIcon, PhoneIcon, PrinterIcon, SmsIcon, WormIcon } from "../os/icons.tsx";
import { CheckIcon, FilmIcon, LockSmallIcon, PlayIcon, RepeatIcon, SwapIcon, TrophyIcon, UserIcon, WrenchIcon } from "./lobbyIcons.tsx";
import type { LevelResult } from "./player.ts";
import { TOMES, useLobby } from "./useLobby.tsx";
import { GameLogo, WebFrame } from "./WebFrame.tsx";

/** Portada clásica: cabecera con el jugador, logo y botón principal, niveles por tomo y pie. */
export function LobbyScreen({ onSwitchVariant }: { onSwitchVariant?: () => void }) {
  const {
    data,
    error,
    busy,
    name,
    progress,
    active,
    next,
    allWon,
    anyProgress,
    levels,
    wonCount,
    byVolume,
    unlocked,
    tome,
    setTome,
    devUnlock,
    toggleDevUnlock,
    finaleSeen,
    showFinale,
    openDialog: setDialog,
    requestPlay,
    resume,
    refresh,
    overlays,
  } = useLobby();
  const nextLabel = !anyProgress ? "Empezar a jugar" : next && !allWon ? `Seguir: nivel ${next.difficulty}` : "Volver a jugar";

  return (
    <WebFrame>
      {overlays}

      <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-6 p-4 sm:p-5 lg:px-8">
        {/* Cabecera: quién juega, cuánto lleva y el ranking. */}
        <nav aria-label="Tu partida" className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
          <span className="lobby-chip">
            <UserIcon className="size-4 text-foreground/60" /> {name ? <strong className="text-foreground">{name}</strong> : "Sin nombre"}
            <button type="button" onClick={() => setDialog("name")} className="font-semibold text-primary underline-offset-4 hover:underline">
              {name ? "Cambiar" : "Ponerte uno"}
            </button>
          </span>
          <button type="button" className="lobby-chip lobby-chip-button" onClick={() => setDialog("ranking")} disabled={!data}>
            <TrophyIcon className="size-4 text-foreground/60" /> Ranking
          </button>
          {finaleSeen && (
            <button type="button" className="lobby-chip lobby-chip-button" onClick={showFinale}>
              <FilmIcon className="size-4 text-foreground/60" /> Ver el final
            </button>
          )}
          {import.meta.env.DEV && (
            <button
              type="button"
              className="lobby-chip lobby-chip-button border-dashed"
              title="Solo en desarrollo: no sale en la web publicada"
              onClick={toggleDevUnlock}
            >
              <WrenchIcon className="size-4 text-foreground/60" /> Tomos: {devUnlock ? "todos abiertos" : "normal"}
            </button>
          )}
          {import.meta.env.DEV && onSwitchVariant && (
            <button type="button" className="lobby-chip lobby-chip-button border-dashed" title="Solo en desarrollo: cambia a la otra portada" onClick={onSwitchVariant}>
              <SwapIcon className="size-4 text-foreground/60" /> Portada: clásica
            </button>
          )}
        </nav>

        <div className="grid flex-1 content-center items-center gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-10">
          <header className="flex flex-col items-center gap-5 text-center">
            <GameLogo className="w-56 sm:w-72 lg:w-[min(24rem,48vh)]" />
            <p className="max-w-sm text-balance text-foreground/80">Hay un virus suelto en la oficina. Descubre la trampa antes de que cifre la receta secreta.</p>
            <div className="flex w-full max-w-xs flex-col gap-2">
              {active ? (
                <button type="button" className="play-button" onClick={resume} disabled={busy}>
                  <PlayIcon className="size-5" /> Continuar partida
                </button>
              ) : (
                <button type="button" className="play-button" onClick={() => next && requestPlay(next.slug)} disabled={busy || !next}>
                  <PlayIcon className="size-5" /> {nextLabel}
                </button>
              )}
              {(active?.case ?? next) && (
                <p className="text-sm text-foreground/70">
                  {active ? "A medias" : "Siguiente"}: nivel {(active?.case ?? next)!.difficulty} · {(active?.case ?? next)!.title}
                </p>
              )}
              {data && data.cases.length > 0 && <ProgressBar won={wonCount} total={data.cases.length} />}
            </div>
          </header>

          <section aria-labelledby="levels-title" className="grid min-w-0 gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="levels-title" className="min-w-0 text-sm font-bold tracking-[0.25em] text-primary uppercase">
                Elige tu nivel
              </h2>
              <TomeTabs tome={tome} onChange={setTome} isLocked={(i) => !unlocked(i + 1)} />
            </div>

            {error && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/60 bg-destructive/15 px-4 py-3 text-sm">
                <span>✖ {error}</span>
                <Button variant="outline" onClick={refresh}>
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
                            <LockSmallIcon className="mr-1.5 inline size-4 align-[-3px]" />Supera el {TOMES[i - 1]!.name.toLowerCase()} (nivel {byVolume(volume - 1).at(-1)?.difficulty}) para desbloquear este tomo.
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
                                onResume={resume}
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

/**
 * Panel de un tomo en el carril. El que no se ve no ocupa alto (su contenido se sale y el carril lo recorta),
 * así el carril mide lo que el tomo que se ve, y el tomo 2 no hereda el alto de los seis niveles del tomo 1.
 */
const tomePanel = (shown: boolean) => `w-full shrink-0 ${shown ? "" : "h-0"}`;

/** Pestañas de tomo: se ve cuántos hay y cuál está cerrado. Al cambiar, las tarjetas se deslizan. */
function TomeTabs({ tome, onChange, isLocked }: { tome: number; onChange: (tome: number) => void; isLocked: (tome: number) => boolean }) {
  return (
    <div className="tome-tabs" role="group" aria-label="Elige tomo">
      {TOMES.map((t, i) => (
        <button key={t.name} type="button" aria-pressed={tome === i} aria-label={`Ir al ${t.name}: ${t.title}`} onClick={() => onChange(i)}>
          {isLocked(i) && <LockSmallIcon className="size-3.5" />}
          {t.name}
          {/* Desde el tomo 1, una flechita invita a mirar el siguiente. */}
          {i > tome && (
            <span className="tome-nudge" aria-hidden="true">
              ›
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Cuánto lleva el jugador: barra y texto. */
function ProgressBar({ won, total }: { won: number; total: number }) {
  const percent = Math.round((won / total) * 100);
  return (
    <div className="mt-1 grid gap-1.5">
      <div className="lobby-progress" role="progressbar" aria-label={`Niveles superados: ${won} de ${total}`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={won}>
        <span style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs text-foreground/65">
        <strong className="text-foreground tabular-nums">{won}/{total}</strong> niveles superados · <span className="tabular-nums">{percent}%</span>
      </p>
    </div>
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
    ? { text: "Bloqueado", icon: <LockSmallIcon className="size-3" />, className: "bg-neutral-900/80 text-white/80" }
    : inProgress
      ? { text: "A medias", icon: null, className: "bg-yellow-300 text-neutral-900" }
      : result?.won
        ? { text: "Superado", icon: <CheckIcon className="size-3" />, className: "bg-primary text-primary-foreground" }
        : recommended
          ? { text: "Siguiente", icon: null, className: "bg-sky-300 text-neutral-900" }
          : { text: "Sin jugar", icon: null, className: "bg-neutral-900/75 text-white/90" };
  return (
    <article className={`level-card lg:flex-col lg:last:odd:col-span-2 ${recommended ? "level-card-next" : ""}`}>
      <div className="relative grid w-24 shrink-0 place-items-center overflow-hidden sm:w-36 lg:h-13 lg:w-full" style={{ background }}>
        <Icon className="level-icon size-14 drop-shadow-lg sm:size-18 lg:size-10" aria-hidden="true" />
        <span className="absolute top-1.5 left-2.5 text-2xl font-black text-white/90 italic [text-shadow:0_2px_4px_rgb(0_0_0/0.6)]" aria-hidden="true">{level.difficulty}</span>
        <span className={`absolute right-2 bottom-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap lg:top-2 lg:bottom-auto ${status.className}`}>
          {status.icon}
          {status.text}
        </span>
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
              <LockSmallIcon /> Bloqueado
            </Button>
          ) : inProgress ? (
            <div className="flex flex-1 flex-wrap gap-2">
              <Button className="h-9 flex-1 px-5 font-bold lg:h-8" aria-label={`Continuar ${name}`} onClick={onResume} disabled={busy}>
                <PlayIcon /> Continuar
              </Button>
              <Button variant="ghost" className="h-9 px-3 text-muted-foreground lg:h-8" aria-label={`Empezar de cero ${name}`} onClick={onPlay} disabled={busy}>
                Empezar de cero
              </Button>
            </div>
          ) : result?.won ? (
            <Button variant="outline" className="h-9 flex-1 px-4 font-bold lg:h-8" aria-label={`Repetir ${name}`} onClick={onPlay} disabled={busy}>
              <RepeatIcon /> Repetir
            </Button>
          ) : (
            <Button variant={recommended ? "default" : "outline"} className="h-9 flex-1 px-5 font-bold lg:h-8" aria-label={`Jugar ${name}`} onClick={onPlay} disabled={busy}>
              {recommended && <PlayIcon />} Jugar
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
  if (!ranking || !best) return <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><TrophyIcon className="size-3.5" /> Nadie en el ranking todavía</p>;
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
      <TrophyIcon className="size-3.5" /> Récord: <strong className="text-foreground tabular-nums">{best.score}</strong> de {best.alias} · media <span className="tabular-nums">{ranking.average}</span>
    </p>
  );
}
