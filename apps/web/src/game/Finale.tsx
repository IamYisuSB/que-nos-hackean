import type { FinaleId } from "@hle/shared";
import { useEffect, useRef, useState } from "react";
import finaleUrl from "../assets/final-croqueta.mp4";
import { useMediaQuery } from "../os/hooks.ts";
import { useSettings } from "../os/settings.ts";
import { FinaleBoletus } from "./FinaleBoletus.tsx";

type Phase = "ask" | "playing" | "end";

/**
 * Final del juego: el vídeo de la croqueta y los créditos. Se puede saltar siempre (botón o Escape).
 * Con «reducir movimiento», el vídeo no empieza solo.
 */
export function Finale({ id = "croqueta-quemada", closeLabel, onClose }: { id?: FinaleId | undefined; closeLabel: string; onClose: () => void }) {
  return id === "croqueta-boletus" ? <FinaleBoletus closeLabel={closeLabel} onClose={onClose} /> : <FinaleQuemada closeLabel={closeLabel} onClose={onClose} />;
}

/** Final del tomo 1: Croqueta Quemada explota. */
function FinaleQuemada({ closeLabel, onClose }: { closeLabel: string; onClose: () => void }) {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const sound = useSettings((s) => s.sound);
  const [phase, setPhase] = useState<Phase>(reducedMotion ? "ask" : "playing");
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => useSettings.getState().setFinaleSeen("croqueta-quemada"), []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || phase !== "playing") return;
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

  return (
    <div role="dialog" aria-modal="true" aria-label="Final del juego" className="fixed inset-0 z-[9600] grid place-items-center overflow-hidden bg-black text-white">
      <video
        ref={videoRef}
        src={finaleUrl}
        muted={!sound}
        playsInline
        preload="auto"
        onEnded={() => setPhase("end")}
        onError={() => setPhase("end")}
        aria-label="La croqueta hacker, negra por su relleno de tinta de calamar, ve un error en su portátil, se llena de chispas y explota. Solo queda una mancha con los ojos en cruz."
        className={`absolute inset-0 size-full object-contain transition-opacity duration-700 ${phase === "playing" ? "" : "opacity-30"}`}
      />

      {phase === "playing" && (
        <button type="button" onClick={() => setPhase("end")} className={`absolute right-4 bottom-4 ${plainButton}`}>
          Saltar ▸
        </button>
      )}

      {phase === "ask" && (
        <div className="relative space-y-4 p-6 text-center">
          <h2 className="text-2xl font-black">El final de Croqueta Quemada</h2>
          <p className="text-white/80">Es un vídeo de 4 segundos con una explosión de dibujos.</p>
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
        <div className="animate-pop-in relative max-h-full max-w-lg space-y-4 overflow-y-auto p-6 text-center [text-shadow:0_2px_10px_black]">
          <p className="text-sm font-bold tracking-[0.35em] text-primary uppercase">Fin</p>
          <h2 className="text-3xl leading-tight font-black text-balance sm:text-4xl">Croqueta Quemada está fuera de servicio</h2>
          <p className="text-balance text-white/85">
            No la ha vencido un superordenador. La has vencido tú: mirando bien los correos, guardando copias, actualizando los equipos y llamando antes de pagar.
          </p>
          <p className="text-balance text-white/85">Era una croqueta de tinta de calamar: por eso era negra y todos la llamaban «Croqueta Quemada». Ahora sí que lo está. 🦑🔥</p>
          <p className="font-semibold">La receta secreta está a salvo. 🥐</p>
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
