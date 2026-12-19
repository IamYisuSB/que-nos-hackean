import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "../os/hooks.ts";
import { useSettings } from "../os/settings.ts";
import { SCARE_MEDIA, SCARE_VOLUME, useActiveScare, useScareWarningPending } from "./scares.ts";
import { useGame } from "./store.ts";

/** El sonido de cierre trae medio segundo de silencio al principio: se lo salta. */
const CLOSE_SOUND_SKIP_S = 0.5;
/** Y arranca un poco antes de que se cierre la ventana, lo que tarda el navegador en empezar a sonar. */
const CLOSE_SOUND_LEAD_MS = 120;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Lo que contesta el reproductor si intentas cerrarlo o pararlo. */
const STUCK = ["CroqPlayer no responde.", "No se puede cerrar: el vídeo es «Premium» 💛", "El botón de pausa está de adorno 😼", "Sigue intentándolo… o no."];

/**
 * Susto del nivel 11: un reproductor se abre solo y no se puede cerrar ni parar durante `durationMs`.
 * Luego se cierra de golpe y el virus sigue. No fuerza pantalla completa ni bloquea la pestaña, y dice «Simulación».
 * Sin vídeo (elegido en el aviso o con «reducir movimiento») solo se oye; sin sonido, solo se ve.
 */
export function ScareOverlay() {
  const scare = useActiveScare();
  const elapsed = useGame((g) => g.state?.elapsedMs ?? 0);
  const mode = useGame((g) => g.scareMode);
  const soundOn = useSettings((s) => s.sound) && mode !== "muted";
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const showVideo = mode !== "novideo" && !reducedMotion;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stuck, setStuck] = useState(0);

  // Empieza solo; si se recarga a mitad, sigue desde donde iba. Si algo lo pausa, vuelve a sonar.
  const startedAt = scare?.afterMs;
  const endsAt = scare ? scare.afterMs + scare.durationMs : undefined;
  const closeSound = scare ? SCARE_MEDIA[scare.scare].closeSound : undefined;
  useEffect(() => {
    const video = videoRef.current;
    if (startedAt === undefined || !video) return;
    video.volume = SCARE_VOLUME;
    const offset = Math.max(0, (useGame.getState().state!.elapsedMs - startedAt) / 1000);
    if (offset > 1) video.currentTime = offset;
    video.play().catch(() => {
      // Si el navegador no deja sonar sin un clic antes, se ve sin sonido.
      video.muted = true;
      void video.play().catch(() => {});
    });
    const keepPlaying = () => void video.play().catch(() => {});
    video.addEventListener("pause", keepPlaying);

    // Se cierra de golpe… con un ruidito, sincronizado con el cierre. El reloj del juego avanza a saltos de un segundo,
    // así que el cierre y el sonido van con su propio temporizador: el sonido se carga antes, se salta su silencio
    // inicial y arranca un poquito antes, y justo al acabar se adelanta el reloj para que la ventana se cierre ya.
    const timers: number[] = [];
    if (endsAt !== undefined && closeSound) {
      const audio = new Audio(closeSound);
      audio.preload = "auto";
      audio.volume = SCARE_VOLUME;
      audio.load();
      const g = useGame.getState();
      const remaining = endsAt - (performance.now() - g.startedAt);
      const stillOn = () => {
        const s = useGame.getState();
        return s.running && s.state?.status === "playing";
      };
      timers.push(
        window.setTimeout(() => {
          const s = useGame.getState();
          if (!stillOn() || s.scareMode === "muted" || !useSettings.getState().sound) return;
          audio.currentTime = CLOSE_SOUND_SKIP_S;
          audio.play().catch(() => {});
        }, Math.max(0, remaining - CLOSE_SOUND_LEAD_MS)),
        window.setTimeout(() => {
          if (stillOn()) useGame.getState().dispatch("TICK");
        }, Math.max(0, remaining + 20)),
      );
    }
    return () => {
      timers.forEach((t) => clearTimeout(t));
      video.removeEventListener("pause", keepPlaying);
      video.pause();
    };
  }, [startedAt, endsAt, closeSound]);

  if (!scare) return null;
  const media = SCARE_MEDIA[scare.scare];
  const played = Math.max(0, (elapsed - scare.afterMs) / 1000);
  const total = scare.durationMs / 1000;
  const nope = () => setStuck((n) => n + 1);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={`Simulación: ${media.player} se ha abierto solo y no se puede cerrar`}
      className="scare-layer fixed inset-0 z-[9500] grid cursor-wait place-items-center bg-black/30 p-3"
    >
      <p className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 text-xs font-semibold tracking-wider whitespace-nowrap text-white uppercase">
        Simulación · el virus no te deja tocar nada
      </p>
      <div className="animate-pop-in w-[min(94vw,760px)] cursor-default overflow-hidden rounded-xl border border-os-border bg-os-surface text-os-text shadow-2xl">
        <div className="flex items-center gap-2 border-b border-os-border bg-os-surface-2 px-3 py-1.5 text-sm">
          <span aria-hidden="true">▶</span>
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">{media.player}</span> — {media.file}
          </span>
          <button type="button" onClick={nope} aria-label={`Minimizar ${media.player}`} className="rounded px-2 hover:bg-os-text/10">
            ─
          </button>
          <button type="button" onClick={nope} aria-label={`Cerrar ${media.player}`} className="rounded px-2 hover:bg-os-danger hover:text-white">
            ✕
          </button>
        </div>
        <div className="relative aspect-video bg-black">
          <video
            ref={videoRef}
            src={media.video}
            muted={!soundOn}
            playsInline
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            aria-label={media.description}
            className={`pointer-events-none size-full object-contain ${showVideo ? "" : "invisible"}`}
          />
          {!showVideo && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/85">
              <p>
                <span aria-hidden="true" className="block text-3xl">
                  🚫
                </span>
                Vídeo oculto para evitar destellos.{soundOn ? " Solo se oye." : ""}
              </p>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3 px-3 py-2 text-xs">
          <button type="button" onClick={nope} aria-label="Pausa" className="rounded px-1.5 text-base hover:bg-os-text/10">
            ⏸
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-os-text/15" aria-hidden="true">
            <div className="h-full bg-os-accent" style={{ width: `${Math.min(100, (played / total) * 100)}%` }} />
          </div>
          <span className="text-os-muted tabular-nums">
            {mmss(played)} / {mmss(total)}
          </span>
          <span aria-hidden="true">{soundOn ? "🔊" : "🔇"}</span>
        </div>
        <p className="truncate border-t border-os-border px-3 py-1 text-[11px] text-os-muted">{media.credit}</p>
        <p role="status" className="min-h-7 border-t border-os-border px-3 py-1.5 text-xs font-semibold text-os-danger">
          {stuck > 0 && (
            <>
              <span aria-hidden="true">✖ </span>
              {STUCK[(stuck - 1) % STUCK.length]}
            </>
          )}
        </p>
      </div>
    </div>
  );
}

/**
 * Aviso al entrar en un caso con sustos, cada vez que se entra: fotosensibilidad y sonido fuerte.
 * Se puede jugar entero (recomendado), sin sonido o sin vídeo. Mientras se lee, el reloj del caso no corre.
 */
export function ScareWarning() {
  const pending = useScareWarningPending();
  const setScareMode = useGame((g) => g.setScareMode);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    if (!pending) return;
    // Se para después de que el escritorio ponga el reloj en marcha.
    const t = setTimeout(() => useGame.getState().pause(), 0);
    return () => {
      clearTimeout(t);
      // Solo se reanuda si se ha elegido; si se sale del escritorio sin elegir, se queda en pausa.
      if (useGame.getState().scareMode !== null) useGame.getState().resume();
    };
  }, [pending]);

  if (!pending) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="scare-warning-title" className="fixed inset-0 z-[9500] grid place-items-center overflow-y-auto bg-black/75 p-4">
      <div className="w-full max-w-lg space-y-4 rounded-2xl border border-os-border bg-os-surface p-5 text-os-text shadow-2xl sm:p-6">
        <h2 id="scare-warning-title" className="text-xl font-black">
          Antes de empezar: este nivel trae sorpresa
        </h2>

        <div role="alert" className="flex gap-3 rounded-xl border-2 border-[oklch(0.78_0.16_80)] bg-[oklch(0.78_0.16_80/0.14)] p-3">
          <span aria-hidden="true" className="text-2xl leading-none">
            ⚠️
          </span>
          <div className="text-sm">
            <p className="font-bold">Aviso de fotosensibilidad</p>
            <p className="mt-1">
              Durante medio minuto se reproduce un vídeo con <strong>luces que cambian rápido y colores muy vivos</strong>. Hemos suavizado los destellos, pero aun así puede
              afectar a personas con epilepsia fotosensible. Si es tu caso, elige <strong>«Jugar sin vídeo»</strong>.
            </p>
          </div>
        </div>

        <div className="flex gap-3 rounded-xl border-2 border-os-danger/70 bg-os-danger/10 p-3">
          <span aria-hidden="true" className="text-2xl leading-none">
            🔊
          </span>
          <div className="text-sm">
            <p className="font-bold">Sonido fuerte y pantalla bloqueada</p>
            <p className="mt-1">El vídeo suena, no se puede parar ni cerrar, y mientras dura no puedes tocar nada. Es parte del susto: así trabajan los antivirus falsos.</p>
          </div>
        </div>

        <p className="text-xs text-os-muted">Sin sonido o sin vídeo pierde un poco la gracia y no es la forma recomendada de jugarlo, pero lo primero es que estés bien.</p>

        <div className="grid gap-2">
          <button
            type="button"
            autoFocus={!reducedMotion}
            onClick={() => setScareMode("full")}
            className="rounded-lg bg-os-accent px-4 py-2.5 font-semibold text-os-accent-fg hover:brightness-110"
          >
            <span aria-hidden="true">▶ </span>Jugar con sonido y vídeo (recomendado)
          </button>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => setScareMode("muted")} className="rounded-lg border border-os-border px-4 py-2 hover:bg-os-text/10">
              <span aria-hidden="true">🔇 </span>Jugar sin sonido
            </button>
            <button type="button" autoFocus={reducedMotion} onClick={() => setScareMode("novideo")} className="rounded-lg border border-os-border px-4 py-2 hover:bg-os-text/10">
              <span aria-hidden="true">🚫 </span>Jugar sin vídeo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Cuentas atrás falsas repartidas por el fondo: cada una con su ritmo y, al llegar a cero, vuelven a empezar. */
const COUNTDOWNS = [
  { text: "Tu PC morirá en", period: 1, place: "top-[7%] left-[34%]", mobile: true },
  { text: "Borrando la receta de las croquetas en", period: 0.75, place: "top-[12%] right-[4%]", mobile: false },
  { text: "Tarjeta de la empresa bloqueada en", period: 0.5, place: "top-[52%] left-[26%]", mobile: false },
  { text: "Último día de garantía en", period: 1.5, place: "top-[60%] right-[8%]", mobile: true },
];

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Nivel 11: con la alarma sonando, el fondo se pone rojo y salen cuentas atrás que no llevan a nada.
 * Están detrás de iconos y ventanas, no se pueden tocar y solo laten despacio (nada de destellos).
 */
export function AlarmCountdowns() {
  const alarm = useGame((g) => g.caseData?.antivirus?.alarm);
  const elapsed = useGame((g) => g.state?.elapsedMs ?? 0);
  if (!alarm) return null;
  const since = Math.max(0, elapsed - alarm.afterMs);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bottom-12">
      {COUNTDOWNS.map((c) => {
        const period = alarm.countdownMs * c.period;
        const left = period - (since % period);
        return (
          <div
            key={c.text}
            className={`alarm-throb absolute w-44 rounded-xl border-2 border-[oklch(0.65_0.22_27)] bg-[oklch(0.18_0.08_27/0.85)] px-3 py-2 text-white shadow-xl sm:w-56 ${c.place} ${c.mobile ? "" : "hidden sm:block"}`}
          >
            <p className="text-xs font-bold">
              <span className="text-[oklch(0.80_0.16_85)]">⚠ </span>
              {c.text}
            </p>
            <p className="font-mono text-2xl font-black tabular-nums sm:text-3xl">{clock(left)}</p>
            <p className="text-[10px] text-white/60">TortillaGuard · simulación</p>
          </div>
        );
      })}
    </div>
  );
}
