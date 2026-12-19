import { useEffect, useRef, useState } from "react";
import boletusUrl from "../assets/croqueta-tomo2.mp4";
import { useMediaQuery } from "../os/hooks.ts";
import { useSettings } from "../os/settings.ts";

/** Ko-fi del autor: se abre en otra pestaña. */
const KOFI_URL = "https://ko-fi.com/jesusgs";
/** Cuándo sale el «¡HE VUELTO!» encima del vídeo (s): cuando la croqueta mira a cámara. */
const BACK_AT_S = 2.4;

type Phase = "party" | "blackout" | "ask" | "playing" | "end";

/**
 * Final del tomo 2: Paco lo celebra… se va la luz… y vuelve la croqueta, ahora de boletus: «¡HE VUELTO!».
 * Después, el agradecimiento, el Ko-fi y un «¿continuará?». Se puede saltar siempre (botón o Escape),
 * no fuerza la pantalla completa y, con «reducir movimiento», el vídeo no empieza solo.
 */
export function FinaleBoletus({ closeLabel, onClose }: { closeLabel: string; onClose: () => void }) {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const sound = useSettings((s) => s.sound);
  const [phase, setPhase] = useState<Phase>("party");
  const [back, setBack] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => useSettings.getState().setFinaleSeen("croqueta-boletus"), []);

  // La fiesta dura un momento; luego se va la luz (un fundido lento, sin destellos) y empieza el vídeo.
  useEffect(() => {
    if (phase === "party") {
      const t = setTimeout(() => setPhase("blackout"), 3000);
      return () => clearTimeout(t);
    }
    if (phase === "blackout") {
      const t = setTimeout(() => setPhase(reducedMotion ? "ask" : "playing"), 2200);
      return () => clearTimeout(t);
    }
  }, [phase, reducedMotion]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || phase !== "playing") return;
    setBack(false);
    video.currentTime = 0;
    video.play().catch(() => {
      // El navegador no deja sonar sin permiso: se ve sin sonido. Si tampoco, se pasa al final.
      video.muted = true;
      video.play().catch(() => setPhase("end"));
    });
  }, [phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPhase("end");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const dark = phase !== "party";
  return (
    <div role="dialog" aria-modal="true" aria-label="Final del tomo 2" className="fixed inset-0 z-[9600] grid place-items-center overflow-hidden text-white">
      {/* Se va la luz: el PC se oscurece poco a poco. */}
      <div aria-hidden="true" className={`absolute inset-0 bg-black transition-opacity duration-[2000ms] ${dark ? "opacity-100" : "opacity-40"}`} />

      {phase === "party" && (
        <div className="animate-pop-in relative max-w-sm rounded-2xl border border-white/20 bg-os-surface p-5 text-os-text shadow-2xl">
          <p className="text-sm font-semibold text-os-muted">Paco Gómez · Jefe</p>
          <p className="mt-1 text-lg font-black">¡LO HEMOS CONSEGUIDO, ALEX! 🎉</p>
          <p className="mt-1">Ni tortilla, ni rescate, ni receta en internet. ¡Croquetas para todos el lunes! 🥐🥐🥐</p>
        </div>
      )}

      {phase === "blackout" && (
        <p className="relative animate-[fade-in_1.5s_ease-out_0.6s_both] text-lg text-white/70 italic">…¿Y la luz? ¿Quién ha apagado la luz?</p>
      )}

      <video
        ref={videoRef}
        src={boletusUrl}
        muted={!sound}
        playsInline
        preload="auto"
        onTimeUpdate={(e) => e.currentTarget.currentTime >= BACK_AT_S && setBack(true)}
        onEnded={() => setPhase("end")}
        onError={() => setPhase("end")}
        aria-label="En un sótano lleno de pantallas, una croqueta de boletus con capucha y gafas teclea. Se gira, mira a cámara y sonríe con malicia."
        className={`absolute inset-0 size-full object-contain transition-opacity duration-700 ${phase === "playing" ? "" : phase === "end" ? "opacity-25" : "opacity-0"}`}
      />

      {(phase === "playing" && back) || phase === "end" ? (
        <p
          aria-hidden={phase === "end"}
          className={`pointer-events-none absolute inset-x-0 text-center font-black tracking-tight [text-shadow:0_4px_24px_black] ${
            phase === "end" ? "top-6 text-3xl text-white/40 sm:text-4xl" : "bottom-[12%] animate-pop-in text-5xl sm:text-7xl"
          }`}
        >
          ¡HE VUELTO!
          <span className={`block font-bold tracking-normal ${phase === "end" ? "text-base" : "mt-2 text-xl sm:text-3xl"}`}>— la Croqueta de Boletus 🍄</span>
        </p>
      ) : null}

      {phase !== "end" && (
        <button type="button" onClick={() => setPhase("end")} className={`absolute right-4 bottom-4 ${plainButton}`}>
          Saltar ▸
        </button>
      )}

      {phase === "ask" && (
        <div className="relative space-y-4 p-6 text-center">
          <h2 className="text-2xl font-black">Alguien ha vuelto…</h2>
          <p className="text-white/80">Es un vídeo de 4 segundos con sonido, sin destellos.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" autoFocus onClick={() => setPhase("playing")} className="play-button">
              ▶ Ver el vídeo
            </button>
            <button type="button" onClick={() => setPhase("end")} className={plainButton}>
              Saltar ▸
            </button>
          </div>
        </div>
      )}

      {phase === "end" && (
        <div className="animate-pop-in relative max-h-full w-full max-w-lg space-y-4 overflow-y-auto p-6 pt-28 text-center [text-shadow:0_2px_10px_black]">
          <p className="text-sm font-bold tracking-[0.35em] text-primary uppercase">Fin del tomo 2</p>
          <h2 className="text-3xl leading-tight font-black text-balance sm:text-4xl">La tortilla ha caído… pero la croqueta ha vuelto, ahora de boletus 🍄</h2>
          <p className="text-balance text-white/85">
            Has echado a la tortilla, recuperado la receta sin pagar ni un euro y avisado de la fuga. Paco aún no se lo cree.
          </p>
          <p className="text-balance">
            <strong>Gracias de corazón por jugar hasta aquí.</strong> Este juego empezó como un proyecto de clase y ha ido creciendo croqueta a croqueta. Que hayas
            llegado al final es lo mejor que le podía pasar. 💛
          </p>
          <div className="rounded-2xl border border-white/20 bg-black/40 p-4 [text-shadow:none]">
            <p className="text-sm text-white/85">Si te ha gustado, puedes invitarme a una croqueta:</p>
            <a
              href={KOFI_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-[oklch(0.72_0.15_25)] px-5 py-2.5 font-bold text-white hover:brightness-110"
            >
              ☕ Invítame en Ko-fi <span className="sr-only">(se abre en otra pestaña)</span>
            </a>
          </div>
          <p className="text-lg font-semibold italic">¿Continuará…? Puede que sí… o puede que no. 🍄</p>
          <p className="text-sm text-balance text-white/70">Proyecto realizado al 100 % con el apoyo de la IA; la parte creativa (historia, personajes e ideas) es mía.</p>
          <div className="flex flex-col items-center gap-3 pt-2">
            <button type="button" autoFocus onClick={onClose} className="play-button">
              {closeLabel}
            </button>
            <button type="button" onClick={() => setPhase("playing")} className={plainButton}>
              ↻ Ver otra vez
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const plainButton = "rounded-full border border-white/40 bg-black/50 px-5 py-2.5 text-sm font-semibold hover:bg-white/15";
