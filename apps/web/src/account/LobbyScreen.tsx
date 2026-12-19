import { type CaseSummary, volumeOf } from "@hle/shared";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AccountsIcon, ChatIcon, CroquetaLogo, KeyIcon, LanIcon, LockIcon, MailIcon, MaskIcon, MfaIcon, PhoneIcon, PrinterIcon, QrIcon, SmsIcon, TicketIcon, TimelineIcon, UsbIcon, WifiIcon, WormIcon } from "../os/icons.tsx";
import { GITHUB_URL, KOFI_URL, PORTFOLIO_URL } from "../lib/links.ts";
import { BugIcon, GithubIcon, KofiIcon, PortfolioIcon, CheckIcon, LockSmallIcon, PlayIcon, RepeatIcon, TrophyIcon, UserIcon, WrenchIcon } from "./lobbyIcons.tsx";
import type { LevelResult } from "./player.ts";
import { TOMES, useLobby } from "./useLobby.tsx";
import { GameLogo, WebFrame } from "./WebFrame.tsx";

/** Portada: logo, botón principal y progreso; niveles por tomo; barra de opciones (derecha en PC, abajo en el móvil) y pie. */
export function LobbyScreen() {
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
    wonCount,
    byVolume,
    unlocked,
    levelOpen,
    levelBefore,
    requestRestart,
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
    refresh,
    overlays,
  } = useLobby();
  const nextLabel = !anyProgress ? "Empezar a jugar" : next && !allWon ? `Seguir: nivel ${next.difficulty}` : "Volver a jugar";

  return (
    <WebFrame>
      {overlays}

      {/* Ko-fi: botón flotante abajo a la derecha, fuera de la barra de opciones. Enlace normal del autor, en otra pestaña. */}
      <a href={KOFI_URL} target="_blank" rel="noopener noreferrer" className="kofi-float" aria-label="Invítame a un café en Ko-fi (se abre en otra pestaña)">
        <KofiIcon className="size-7 shrink-0" />
        <span className="kofi-float-text">Invítame a un café</span>
      </a>

      <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-6 p-4 pb-28 sm:p-5 sm:pb-28 lg:px-8 lg:pr-28 lg:pb-5">
        {/* Barra de opciones, como la de una app: a la derecha en PC y abajo en el móvil. */}
        <nav aria-label="Opciones" className="lobby-rail">
          {account.status === "user" && account.user ? (
            <button type="button" className="lobby-rail-item" onClick={() => openAccount("signin")} aria-label={`Mi cuenta: ${account.user.username}`}>
              <UserIcon />
              <span>{account.user.username}</span>
            </button>
          ) : (
            <>
              {accountsEnabled && (
                <button type="button" className="lobby-rail-item lobby-rail-highlight" onClick={() => openAccount("signup")}>
                  <UserIcon />
                  <span>Crear cuenta</span>
                </button>
              )}
              <button type="button" className="lobby-rail-item" onClick={() => setDialog("name")} aria-label={name ? `Jugador: ${name}. Cambiar nombre` : "Ponerte un nombre"}>
                <UserIcon />
                <span>{name || "Tu nombre"}</span>
              </button>
            </>
          )}
          <button type="button" className="lobby-rail-item" onClick={() => openRanking()} disabled={!data}>
            <TrophyIcon />
            <span>Ranking</span>
          </button>
          {feedbackEnabled && (
            <button type="button" className="lobby-rail-item" onClick={() => setDialog("feedback")} aria-label="Avisar de un fallo o mandar una sugerencia">
              <BugIcon />
              <span>Fallos e ideas</span>
            </button>
          )}
          {import.meta.env.DEV && (
            <button
              type="button"
              className="lobby-rail-item lobby-rail-dev"
              title="Solo en desarrollo: no sale en la web publicada"
              aria-label={`Tomos: ${devUnlock ? "todos abiertos" : "normal"}`}
              onClick={toggleDevUnlock}
            >
              <WrenchIcon />
              <span>{devUnlock ? "Cerrar tomos" : "Abrir tomos"}</span>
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
              {account.status === "guest" && (
                <div className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-left text-sm">
                  <p>
                    <strong>💾 Crea una cuenta (recomendado).</strong> Sin ella, tu progreso solo está en este navegador.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="rounded-md bg-primary px-3 py-1.5 font-bold text-primary-foreground hover:brightness-110" onClick={() => openAccount("signup")}>
                      Crear cuenta
                    </button>
                    <button type="button" className="rounded-md px-3 py-1.5 font-semibold text-primary hover:bg-primary/10" onClick={() => openAccount("signin")}>
                      Ya tengo cuenta
                    </button>
                  </div>
                </div>
              )}
              {data && data.cases.length > 0 && <ProgressCard cases={data.cases} progress={progress} nextSlug={active?.case.slug ?? next?.slug} won={wonCount} />}
            </div>
          </header>

          <section aria-labelledby="levels-title" className="grid min-w-0 gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="levels-title" className="min-w-0 text-sm font-bold tracking-[0.15em] whitespace-nowrap text-primary uppercase sm:tracking-[0.25em]">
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
                                result={progress[c.slug] ?? null}
                                inProgress={active?.case.slug === c.slug}
                                recommended={!active && next?.slug === c.slug}
                                locked={(locked || !levelOpen(c)) && active?.case.slug !== c.slug}
                                unlockAfter={locked ? null : (levelBefore(c)?.difficulty ?? null)}
                                busy={busy}
                                onPlay={() => requestPlay(c.slug)}
                                onResume={resume}
                                onRestart={() => requestRestart(c.slug)}
                                onRanking={() => openRanking(c.slug)}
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
          )}{" "}
          <button type="button" onClick={() => setDialog("welcome")} className="font-semibold underline underline-offset-4 hover:text-foreground">
            Ver la bienvenida
          </button>
          <div className="mt-3 flex items-center justify-center gap-2">
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="footer-link" aria-label="GitHub del autor (se abre en otra pestaña)" title="GitHub">
              <GithubIcon className="size-5" />
            </a>
            <a href={PORTFOLIO_URL} target="_blank" rel="noopener noreferrer" className="footer-link" aria-label="Porfolio del autor, jesusgs.es (se abre en otra pestaña)" title="Porfolio · jesusgs.es">
              <PortfolioIcon className="size-5" />
            </a>
          </div>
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

/** Cuadro de progreso: cuántos niveles lleva y una barra con un tramo por nivel (superado, el que toca, pendiente). */
function ProgressCard({ cases, progress, nextSlug, won }: { cases: CaseSummary[]; progress: Record<string, LevelResult>; nextSlug: string | undefined; won: number }) {
  const total = cases.length;
  const percent = Math.round((won / total) * 100);
  const sorted = [...cases].sort((a, b) => a.difficulty - b.difficulty);
  return (
    <section aria-label="Tu progreso" className="progress-card mt-2 text-left">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-bold tracking-[0.2em] text-primary uppercase">Tu progreso</p>
        <p className="text-sm font-bold text-foreground/80 tabular-nums">{percent}%</p>
      </div>
      <p className="mt-1 flex items-baseline gap-2">
        <strong className="text-4xl leading-none font-black tabular-nums">
          {won}
          <span className="text-2xl text-foreground/45">/{total}</span>
        </strong>
        <span className="text-sm text-foreground/70">niveles superados</span>
      </p>
      <div className="progress-segments mt-3" role="progressbar" aria-label={`Niveles superados: ${won} de ${total}`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={won}>
        {sorted.map((c, i) => {
          const state = progress[c.slug]?.won ? "won" : c.slug === nextSlug ? "next" : "todo";
          // Un hueco más ancho separa los tomos.
          const newTome = i > 0 && volumeOf(c.difficulty) !== volumeOf(sorted[i - 1]!.difficulty);
          return <span key={c.slug} className={`progress-segment progress-${state} ${newTome ? "ml-2" : ""}`} title={`Nivel ${c.difficulty}: ${c.title}`} />;
        })}
      </div>
      <p className="mt-2 text-xs text-foreground/65">
        {TOMES.map((t, i) => {
          const inTome = sorted.filter((c) => volumeOf(c.difficulty) === i + 1);
          if (inTome.length === 0) return null;
          const done = inTome.filter((c) => progress[c.slug]?.won).length;
          return (
            <span key={t.name} className="mr-3 inline-block">
              {t.name}: <strong className="text-foreground tabular-nums">{done}/{inTome.length}</strong>
            </span>
          );
        })}
      </p>
    </section>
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
  "usb-aparcamiento": { background: "radial-gradient(circle at 50% 40%, oklch(0.45 0.03 250), oklch(0.22 0.02 250))", Icon: UsbIcon },
  "qr-cafeteria": { background: "radial-gradient(circle at 50% 40%, oklch(0.50 0.08 55), oklch(0.25 0.04 40))", Icon: QrIcon },
  "licencia-premium": { background: "repeating-linear-gradient(-45deg, oklch(0.40 0.16 27) 0 16px, oklch(0.30 0.12 27) 16px 32px)", Icon: KeyIcon },
  // Nivel 12: un antifaz sobre verde de terminal. Sin enseñar quién hay detrás, para no destripar el final.
  "tortilla-al-descubierto": {
    background: "repeating-linear-gradient(0deg, oklch(0.8 0.2 145 / 0.08) 0 2px, transparent 2px 6px), radial-gradient(circle at 50% 40%, oklch(0.40 0.14 148), oklch(0.14 0.04 150))",
    Icon: MaskIcon,
  },
  // Nivel 13: arena y mar de Benidorm, con el ticket que le llega a Alex.
  "paco-en-la-playa": { background: "linear-gradient(180deg, oklch(0.62 0.12 225) 0 55%, oklch(0.80 0.10 85) 55%)", Icon: TicketIcon },
  // Nivel 17: atardecer en la playa y una burbuja de chat (la nota de voz).
  "desde-el-chiringuito": { background: "linear-gradient(180deg, oklch(0.68 0.14 50) 0 50%, oklch(0.55 0.11 230) 50%)", Icon: ChatIcon },
  "registros-no-mienten": { background: "linear-gradient(160deg, oklch(0.42 0.1 300), oklch(0.25 0.05 270))", Icon: TimelineIcon },
  "freidora-conectada": { background: "linear-gradient(160deg, oklch(0.55 0.15 60), oklch(0.32 0.08 30))", Icon: LanIcon },
  "wifi-del-bar": { background: "radial-gradient(circle at 50% 110%, oklch(0.55 0.14 250), oklch(0.32 0.07 40) 70%)", Icon: WifiIcon },
  "eres-tu": { background: "radial-gradient(circle at 50% 40%, oklch(0.45 0.10 20), oklch(0.22 0.05 15))", Icon: MfaIcon },
};
const DEFAULT_ART = { background: "radial-gradient(circle, oklch(0.50 0.10 70), oklch(0.28 0.06 60))", Icon: CroquetaLogo };

function LevelCard({
  level,
  result,
  inProgress,
  recommended,
  locked,
  unlockAfter,
  busy,
  onPlay,
  onResume,
  onRestart,
  onRanking,
}: {
  level: CaseSummary;
  result: LevelResult | null;
  inProgress: boolean;
  /** Es el siguiente nivel por jugar: su botón destaca. */
  recommended: boolean;
  locked: boolean;
  /** Si está cerrado por ir en orden: el nivel que hay que superar antes. */
  unlockAfter: number | null;
  busy: boolean;
  onPlay: () => void;
  onResume: () => void;
  /** Empezar de cero un nivel a medias: pregunta antes. */
  onRestart: () => void;
  /** Abre el ranking de este nivel. */
  onRanking: () => void;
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
    <article className={`level-card lg:flex-col lg:last:odd:col-span-2 ${recommended ? "level-card-next" : ""} ${result?.won && !inProgress ? "level-card-won" : ""}`}>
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
              <LockSmallIcon /> {unlockAfter ? `Supera el nivel ${unlockAfter}` : "Bloqueado"}
            </Button>
          ) : inProgress ? (
            <div className="flex flex-1 flex-wrap gap-2">
              <Button className="h-9 flex-1 px-5 font-bold lg:h-8" aria-label={`Continuar ${name}`} onClick={onResume} disabled={busy}>
                <PlayIcon /> Continuar
              </Button>
              <Button
                variant="destructive"
                size="icon"
                className="size-9 lg:size-8"
                aria-label={`Empezar de cero ${name}`}
                title="Empezar de cero"
                onClick={onRestart}
                disabled={busy}
              >
                <RepeatIcon />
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
          <Button
            variant="outline"
            size="icon"
            className="level-trophy size-9 lg:size-8"
            aria-label={`Ranking de ${name}`}
            title="Ranking de este nivel"
            onClick={onRanking}
          >
            <TrophyIcon />
          </Button>
        </div>
        {result && (
          <p className="text-xs text-muted-foreground">
            Tu mejor: <strong className="text-foreground tabular-nums">{result.best}</strong>
          </p>
        )}
      </div>
    </article>
  );
}

