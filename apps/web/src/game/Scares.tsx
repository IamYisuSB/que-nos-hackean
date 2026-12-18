import { useEffect } from "react";
import { useMediaQuery } from "../os/hooks.ts";
import { useSettings } from "../os/settings.ts";
import { SCARE_MEDIA, SCARE_VOLUME } from "./scares.ts";
import { useGame } from "./store.ts";

/** El susto que está en pantalla ahora mismo, si lo hay. Depende solo del tiempo de la partida. */
export function useActiveScare() {
  return useGame((g) => {
    if (g.state?.status !== "playing") return undefined;
    const at = g.state.elapsedMs;
    return g.caseData?.scares?.find((s) => at >= s.afterMs && at < s.afterMs + s.durationMs);
  });
}

/** El caso trae sustos con sonido y aún no se ha elegido si se oyen: hay que preguntar antes de jugar. */
export function useSoundWarningPending() {
  const slug = useGame((g) => (g.caseData?.scares ? g.caseData.slug : undefined));
  const choice = useSettings((s) => (slug ? s.caseSound[slug] : "on"));
  return slug !== undefined && choice === undefined;
}

/**
 * Susto (nivel 11): una animación con sonido tapa el PC del juego unos segundos y no deja tocar nada.
 * No fuerza pantalla completa ni bloquea la pestaña, dice «Simulación» y enseña cuánto falta.
 * Con «reducir movimiento» sale una imagen fija. El sonido respeta Ajustes y el «Silenciar este caso».
 */
export function ScareOverlay() {
  const scare = useActiveScare();
  const elapsed = useGame((g) => g.state?.elapsedMs ?? 0);
  const slug = useGame((g) => g.caseData?.slug ?? "");
  const sound = useSettings((s) => s.sound && s.caseSound[slug] !== "muted");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  // Suena una vez por susto; si se recarga a mitad, sigue desde donde iba.
  const startedAt = scare?.afterMs;
  useEffect(() => {
    if (startedAt === undefined || !scare || !sound) return;
    const audio = new Audio(SCARE_MEDIA[scare.scare].sound);
    audio.volume = SCARE_VOLUME;
    audio.currentTime = Math.max(0, (useGame.getState().state!.elapsedMs - startedAt) / 1000);
    audio.play().catch(() => {}); // Si el navegador no deja sonar, se ve igual.
    return () => audio.pause();
  }, [startedAt, sound]); // Solo al empezar cada susto (o al cambiar el sonido), no en cada segundo.

  if (!scare) return null;
  const media = SCARE_MEDIA[scare.scare];
  const left = Math.max(0, Math.ceil((scare.afterMs + scare.durationMs - elapsed) / 1000));
  const progress = Math.min(1, (elapsed - scare.afterMs) / scare.durationMs);
  // El gato es un programa más del PC infectado: sale de su propia ventana, por encima del escritorio.
  return (
    <div role="alertdialog" aria-modal="true" aria-label={`Simulación: ${media.program} ha tomado el PC`} className="scare-layer fixed inset-0 z-[9500] cursor-wait overflow-hidden">
      <div className="absolute inset-x-0 bottom-16 flex flex-col items-center px-4">
        <img src={reducedMotion ? media.still : media.image} alt={media.alt} className="scare-cat relative z-10 -mb-24 h-[min(52vh,440px)] max-w-[90vw] object-contain drop-shadow-[0_18px_24px_oklch(0_0_0/0.45)]" />
        <div className="animate-pop-in w-[min(92vw,420px)] overflow-hidden rounded-xl border border-os-border bg-os-surface text-os-text shadow-2xl">
          <div className="flex items-center gap-2 border-b border-os-border bg-os-surface-2 px-3 py-1.5 text-sm">
            <span aria-hidden="true">🐱</span>
            <span className="flex-1 truncate font-semibold">
              {media.program} <span className="font-normal text-os-muted">— No responde</span>
            </span>
            <span aria-hidden="true" className="text-os-muted">
              ─ ☐ ✕
            </span>
          </div>
          <div className="space-y-0.5 bg-black/85 px-3 pt-24 pb-3 font-mono text-xs text-[oklch(0.82_0.17_145)]">
            {media.log.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <div className="h-full bg-[oklch(0.82_0.17_145)]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        </div>
      </div>
      <p className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold tracking-wider whitespace-nowrap text-white uppercase">
        Simulación · {media.program} no te deja tocar nada · {left} s
      </p>
    </div>
  );
}

/** Aviso al entrar en un caso con sustos: se puede silenciar solo ese caso, aunque no es lo recomendado. */
export function SoundWarning() {
  const pending = useSoundWarningPending();
  const slug = useGame((g) => g.caseData?.slug ?? "");
  const setCaseSound = useSettings((s) => s.setCaseSound);

  // Mientras se lee el aviso, el reloj del caso no corre. Se para después de que el escritorio lo ponga en marcha.
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => useGame.getState().pause(), 0);
    return () => {
      clearTimeout(t);
      // Solo se reanuda si se ha elegido; si se sale del escritorio sin elegir, se queda en pausa.
      if (useSettings.getState().caseSound[slug] !== undefined) useGame.getState().resume();
    };
  }, [pending, slug]);

  if (!pending) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="sound-warning-title" className="fixed inset-0 z-[9500] grid place-items-center bg-black/70 p-4">
      <div className="max-w-md space-y-4 rounded-2xl border border-os-border bg-os-surface p-6 text-os-text shadow-2xl">
        <h2 id="sound-warning-title" className="text-xl font-black">
          <span aria-hidden="true">🔊 </span>Este nivel suena
        </h2>
        <p className="text-sm">
          Hay sonidos fuertes y una animación que tapa la pantalla unos segundos, sin dejarte tocar nada. Es parte del susto: así trabajan los antivirus falsos.
        </p>
        <p className="text-sm text-os-muted">
          Si estás en un sitio donde molesta, puedes silenciar solo este caso. Pierde un poco la gracia: no es la forma recomendada de jugarlo.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" autoFocus onClick={() => setCaseSound(slug, "on")} className="flex-1 rounded-lg bg-os-accent px-4 py-2 font-semibold text-os-accent-fg hover:brightness-110">
            Jugar con sonido (recomendado)
          </button>
          <button type="button" onClick={() => setCaseSound(slug, "muted")} className="flex-1 rounded-lg border border-os-border px-4 py-2 hover:bg-os-text/10">
            <span aria-hidden="true">🔇 </span>Silenciar este caso
          </button>
        </div>
      </div>
    </div>
  );
}
