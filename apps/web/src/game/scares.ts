import type { ScareId } from "@hle/shared";
import fartUrl from "../assets/fart-echo.mp3";
import oiiaUrl from "../assets/oiia.webm";
import { useGame } from "./store.ts";

/**
 * Los sustos que puede traer un caso. El caso solo dice cuál: nunca trae la dirección de un vídeo.
 * El vídeo se recortó a 31 segundos (justo cuando acaba el gato del tocadiscos) y se suavizaron sus destellos al recodificarlo (ver docs/TOMO2.md).
 */
export const SCARE_MEDIA: Record<ScareId, { video: string; file: string; player: string; description: string; credit: string; closeSound: string }> = {
  oiia: {
    video: oiiaUrl,
    file: "OIIAOIIA.mp4",
    player: "CroqPlayer",
    description: "Vídeo de un gato que gira sin parar entre luces de colores, al ritmo de una canción repetitiva.",
    credit: "Vídeo: «OIIAOIIA (EXTENDED) Reupload*», de Handsome Pol (YouTube)",
    closeSound: fartUrl,
  },
};

/** Volumen de los sustos: se oyen, pero sin llegar al máximo. */
export const SCARE_VOLUME = 0.4;

/** El susto que está en pantalla ahora mismo, si lo hay. Depende solo del tiempo de la partida. */
export function useActiveScare() {
  return useGame((g) => {
    if (g.state?.status !== "playing") return undefined;
    const at = g.state.elapsedMs;
    return g.caseData?.scares?.find((s) => at >= s.afterMs && at < s.afterMs + s.durationMs);
  });
}

/** El caso trae sustos y aún no se ha elegido cómo verlos: hay que avisar antes de jugar (cada vez que se entra). */
export function useScareWarningPending() {
  return useGame((g) => g.caseData?.scares !== undefined && g.state?.status === "playing" && g.scareMode === null);
}

/** La alarma del antivirus falso está sonando: desde `afterMs` hasta que se denuncia el programa o acaba el caso. */
export function useAlarmOn() {
  return useGame((g) => {
    const alarm = g.caseData?.antivirus?.alarm;
    return alarm !== undefined && g.state?.status === "playing" && !g.state.programDenounced && g.state.elapsedMs >= alarm.afterMs;
  });
}
