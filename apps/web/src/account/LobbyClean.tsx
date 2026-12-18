import { type CaseSummary, type RankingLevel, volumeOf } from "@hle/shared";
import type { ReactNode } from "react";
import logoUrl from "../assets/logo.webp";
import type { LevelResult } from "./player.ts";
import { TOMES, useLobby } from "./useLobby.tsx";
import "./lobby-clean.css";

/**
 * Portada «limpia»: una cabecera tipo centro de operaciones, el progreso a la vista y misiones en rejilla.
 * Es una alternativa a la clásica (LobbyScreen) con la misma lógica (useLobby). Todo su estilo está en lobby-clean.css,
 * con clases «lc-», así se puede quitar borrando este archivo, su CSS y la opción en lobbyVariant.tsx.
 */
export function LobbyClean({ onSwitchVariant }: { onSwitchVariant?: () => void }) {
  const lobby = useLobby();
  const { data, error, busy, name, progress, active, next, focus, allWon, anyProgress, levels, wonCount, byVolume, unlocked, tome, setTome } = lobby;
  const total = data?.cases.length ?? 0;
  const percent = total ? Math.round((wonCount / total) * 100) : 0;
  const volume = tome + 1;
  const cases = byVolume(volume);
  const locked = !unlocked(volume);
  const cta = active ? "Continuar partida" : !anyProgress ? `Empezar nivel ${next?.difficulty ?? 1}` : next && !allWon ? `Seguir: nivel ${next.difficulty}` : "Volver a jugar";

  return (
    <main className="force-dark lc-page fixed inset-0 overflow-x-hidden overflow-y-auto">
      {lobby.overlays}
      <div className="lc-shell">
        <header className="lc-topbar">
          <span className="lc-brand">
            <img src={logoUrl} alt="" className="lc-brand-mark" draggable={false} />
            <span>
              ¡Que nos <strong>hackean!</strong>
            </span>
          </span>
          <nav className="lc-actions" aria-label="Tu partida">
            {import.meta.env.DEV && (
              <>
                <button type="button" className="lc-ghost lc-dev" title="Solo en desarrollo: no sale en la web publicada" aria-label={`Tomos: ${lobby.devUnlock ? "todos abiertos" : "normal"}`} onClick={lobby.toggleDevUnlock}>
                  🔧 <span>Tomos: {lobby.devUnlock ? "todos abiertos" : "normal"}</span>
                </button>
                {onSwitchVariant && (
                  <button type="button" className="lc-ghost lc-dev" title="Solo en desarrollo: cambia a la otra portada" aria-label="Portada: limpia" onClick={onSwitchVariant}>
                    🎨 <span>Portada: limpia</span>
                  </button>
                )}
              </>
            )}
            {lobby.finaleSeen && (
              <button type="button" className="lc-ghost" aria-label="Ver el final" onClick={lobby.showFinale}>
                <Svg>
                  <path d="M4 5h16v14H4zM10 9l5 3-5 3z" />
                </Svg>
                <span>Ver el final</span>
              </button>
            )}
            <button type="button" className="lc-ghost" aria-label="Ranking" onClick={() => lobby.openDialog("ranking")} disabled={!data}>
              <TrophyIcon />
              <span>Ranking</span>
            </button>
            <button type="button" className="lc-profile" onClick={() => lobby.openDialog("name")} aria-label={name ? `Jugador: ${name}. Cambiar nombre` : "Ponerte un nombre"}>
              <span className="lc-avatar" aria-hidden="true">
                <Svg>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21v-2a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v2" />
                </Svg>
              </span>
              <span className="lc-profile-name">
                {name || "Sin nombre"}
                <small>{name ? "Cambiar nombre" : "Ponerte uno"}</small>
              </span>
            </button>
          </nav>
        </header>

        <section className="lc-hero" aria-labelledby="lc-hero-title">
          <div className="lc-hero-art">
            <img src={logoUrl} width={640} height={653} alt="¡Que nos hackean!: una croqueta hacker con su portátil" draggable={false} />
          </div>
          <div className="lc-hero-copy">
            <p className="lc-eyebrow">
              <span className="lc-signal" aria-hidden="true" /> Centro de operaciones
            </p>
            <h1 id="lc-hero-title">
              La oficina está <br className="lc-desktop-break" />
              bajo ataque.
            </h1>
            <p>Hay un virus suelto. Descubre la trampa antes de que cifre la receta secreta.</p>
            <button type="button" className="lc-primary" onClick={() => (active ? lobby.resume() : next && lobby.requestPlay(next.slug))} disabled={busy || !focus}>
              <Svg>
                <path d="m8 5 12 7-12 7V5Z" fill="currentColor" stroke="none" />
              </Svg>
              {cta}
            </button>
            {focus && (
              <p className="lc-next">
                {active ? "A medias" : "Siguiente"}: nivel {focus.difficulty} · {focus.title}
              </p>
            )}
          </div>
          <div className="lc-progress">
            <p className="lc-progress-heading">
              <ShieldIcon /> Tu progreso
            </p>
            <p className="lc-progress-count">
              <strong>
                {wonCount}
                <span>/{total}</span>
              </strong>
              <span>
                niveles
                <br />
                superados
              </span>
            </p>
            <div className="lc-track" role="progressbar" aria-label="Niveles superados" aria-valuemin={0} aria-valuemax={total} aria-valuenow={wonCount}>
              <span style={{ width: `${percent}%` }} />
            </div>
            <p className="lc-progress-bottom">
              <span>{percent}% completado</span>
              <strong>{TOMES[Math.min(TOMES.length, focus ? volumeOf(focus.difficulty) : 1) - 1]!.name}</strong>
            </p>
          </div>
        </section>

        <section aria-labelledby="lc-missions-title">
          <div className="lc-section-header">
            <div>
              <h2 id="lc-missions-title">Elige tu misión</h2>
              <p>
                {cases.length > 0 ? `${cases.length} ${cases.length === 1 ? "nivel" : "niveles"} en el ${TOMES[tome]!.name}` : `${TOMES[tome]!.name}: próximamente`}
              </p>
            </div>
            <div className="lc-volume-switch" role="group" aria-label="Elige tomo">
              {TOMES.map((t, i) => (
                <button key={t.name} type="button" aria-pressed={tome === i} aria-label={`Ir al ${t.name}: ${t.title}`} onClick={() => setTome(i)}>
                  {!unlocked(i + 1) && <span aria-hidden="true">🔒</span>}
                  {t.name}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div role="alert" className="lc-alert">
              <span>✖ {error}</span>
              <button type="button" className="lc-ghost" onClick={lobby.refresh}>
                Reintentar
              </button>
            </div>
          )}
          {!data && !error && <p role="status">Cargando los niveles…</p>}

          {data && (
            // La «key» rehace la rejilla al cambiar de tomo: así entra con su animación.
            <div key={tome} className="lc-tome">
              {locked && cases.length > 0 && (
                <p className="lc-locked-note">
                  🔒 Supera el {TOMES[tome - 1]!.name.toLowerCase()} (nivel {byVolume(volume - 1).at(-1)?.difficulty}) para desbloquear este tomo.
                </p>
              )}
              <div className="lc-grid">
                {cases.map((c) => (
                  <MissionCard
                    key={c.slug}
                    level={c}
                    ranking={levels.get(c.slug) ?? null}
                    result={progress[c.slug] ?? null}
                    inProgress={active?.case.slug === c.slug}
                    recommended={!active && next?.slug === c.slug}
                    locked={locked}
                    busy={busy}
                    onPlay={() => lobby.requestPlay(c.slug)}
                    onResume={lobby.resume}
                  />
                ))}
                {/* Un tomo a medio hacer avisa de que vienen más niveles, sin destripar nada. */}
                {volume > 1 && cases.length < 6 && (
                  <article className={`lc-card lc-soon ${cases.length === 0 ? "lc-soon-big" : ""}`}>
                    <span aria-hidden="true">?</span>
                    <h3>{cases.length === 0 ? "Próximamente" : "Más niveles próximamente"}</h3>
                    <p>{cases.length === 0 ? "La croqueta explotó… ¿o no? En la oficina se avecinan novedades." : "La historia sigue…"}</p>
                  </article>
                )}
              </div>
            </div>
          )}
          {active && <p className="lc-hint">Tienes un nivel a medias. Si empiezas otro, o ese mismo de cero, lo que llevabas se pierde.</p>}
        </section>

        <footer className="lc-footer">
          <p>
            <ShieldIcon /> No hace falta registrarse: tu progreso se guarda en este navegador. Todo es una simulación: aquí no hay virus de verdad.
          </p>
          {(anyProgress || active) && (
            <button type="button" onClick={() => lobby.openDialog("reset")}>
              Empezar todo de cero
            </button>
          )}
        </footer>
      </div>
    </main>
  );
}

/** Color e icono de cada misión. Un caso sin datos propios usa los del escudo. */
const MISSION_ART: Record<string, { accent: string; threat: string; icon: ReactNode }> = {
  "correo-sospechoso": {
    accent: "blue",
    threat: "Phishing",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </>
    ),
  },
  "lunes-negro": {
    accent: "red",
    threat: "Ransomware",
    icon: (
      <>
        <rect x="5" y="10" width="14" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
      </>
    ),
  },
  "impresora-desaparecida": {
    accent: "amber",
    threat: "Red",
    icon: <path d="M7 8V3h10v5M7 17H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3M7 14h10v7H7zM17 11h2" />,
  },
  "alguien-ha-entrado": {
    accent: "purple",
    threat: "Intrusión",
    icon: (
      <>
        <circle cx="8" cy="8" r="5" />
        <path d="m12 12 9 9m-4-4 3-3m-6 0 3-3" />
      </>
    ),
  },
  "el-gusano": {
    accent: "green",
    threat: "Gusano",
    icon: (
      <>
        <rect x="7" y="8" width="10" height="13" rx="5" />
        <path d="M9 8V7a3 3 0 0 1 6 0v1M9 4 7 2m8 2 2-2M3 9l4 2m-4 6 4-2m10-4 4-2m-4 6 4 2M12 8v13" />
      </>
    ),
  },
  "la-voz-del-jefe": {
    accent: "orange",
    threat: "Vishing",
    icon: <path d="M5 3h4l2 5-3 2c1.4 3 3.2 4.7 6 6l2-3 5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2Z" />,
  },
  "antivirus-nuevo": {
    accent: "gold",
    threat: "Smishing",
    icon: (
      <>
        <rect x="6" y="2" width="12" height="20" rx="2.5" />
        <path d="M10 6h4M9.5 11h5M9.5 14h3" />
      </>
    ),
  },
};
const DEFAULT_ART = { accent: "green", threat: "Caso", icon: <path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Z" /> };

function MissionCard({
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
  recommended: boolean;
  locked: boolean;
  busy: boolean;
  onPlay: () => void;
  onResume: () => void;
}) {
  const art = MISSION_ART[level.slug] ?? DEFAULT_ART;
  const name = `el nivel ${level.difficulty}: ${level.title}`;
  const status = locked
    ? { text: "🔒 Bloqueado", tone: "locked" }
    : inProgress
      ? { text: "A medias", tone: "progress" }
      : result?.won
        ? { text: "✔ Superado", tone: "won" }
        : recommended
          ? { text: "Siguiente", tone: "next" }
          : { text: "Sin jugar", tone: "new" };
  const best = ranking?.entries[0];

  return (
    <article className={`lc-card lc-accent-${art.accent} ${recommended || inProgress ? "lc-card-focus" : ""} ${locked ? "lc-card-locked" : ""}`}>
      <div className="lc-card-top">
        <span className="lc-mission-icon" aria-hidden="true">
          <Svg>{art.icon}</Svg>
        </span>
        <span className="lc-mission-number">
          Nivel {String(level.difficulty).padStart(2, "0")} · {art.threat}
        </span>
        <span className={`lc-badge lc-badge-${status.tone}`}>{status.text}</span>
      </div>
      <h3>
        <span className="sr-only">Nivel {level.difficulty}: </span>
        {level.title}
      </h3>
      <p className="lc-summary">{level.summary}</p>
      <div className="lc-card-footer">
        <span className="lc-rank">
          <TrophyIcon />
          {best ? (
            <span>
              Récord <strong>{best.score}</strong> · {best.alias}
              {result && (
                <>
                  {" "}
                  · Tú <strong>{result.best}</strong>
                </>
              )}
            </span>
          ) : result ? (
            <span>
              Tu mejor: <strong>{result.best}</strong>
            </span>
          ) : (
            <span>Sin récord todavía</span>
          )}
        </span>
        <span className="lc-card-buttons">
          {locked ? (
            <button type="button" className="lc-mission-button" aria-label={`${name}: bloqueado`} disabled>
              Bloqueado
            </button>
          ) : inProgress ? (
            <>
              <button type="button" className="lc-text-button" aria-label={`Empezar de cero ${name}`} onClick={onPlay} disabled={busy}>
                De cero
              </button>
              <button type="button" className="lc-mission-button lc-mission-button-main" aria-label={`Continuar ${name}`} onClick={onResume} disabled={busy}>
                Continuar <ArrowIcon />
              </button>
            </>
          ) : (
            <button
              type="button"
              className={`lc-mission-button ${recommended ? "lc-mission-button-main" : ""}`}
              aria-label={`${result?.won ? "Repetir" : "Jugar"} ${name}`}
              onClick={onPlay}
              disabled={busy}
            >
              {result?.won ? "Repetir" : "Jugar"} <ArrowIcon />
            </button>
          )}
        </span>
      </div>
    </article>
  );
}

/** Iconos de línea: heredan el color del texto. */
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="lc-svg" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}
const TrophyIcon = () => (
  <Svg>
    <path d="M8 3h8v7a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v6m-4 0h8" />
  </Svg>
);
const ShieldIcon = () => (
  <Svg>
    <path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Z" />
    <path d="m9 12 2 2 4-4" />
  </Svg>
);
const ArrowIcon = () => (
  <Svg>
    <path d="M4 12h15m-6-6 6 6-6 6" />
  </Svg>
);
