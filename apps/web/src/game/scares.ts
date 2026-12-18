import type { ScareId } from "@hle/shared";
import gatoStillUrl from "../assets/gato-fijo.webp";
import gatoSoundUrl from "../assets/gato.ogg";
import gatoUrl from "../assets/gato.webp";
import { useSettings } from "../os/settings.ts";
import { useGame } from "./store.ts";

/** Los sustos que puede traer un caso. El caso solo dice cuál: nunca trae la dirección de una imagen o de un sonido. */
export const SCARE_MEDIA: Record<ScareId, { image: string; still: string; sound: string; alt: string; program: string; log: string[] }> = {
  gato: {
    image: gatoUrl,
    still: gatoStillUrl,
    sound: gatoSoundUrl,
    alt: "Un gato atigrado sale de la ventana de gato.exe, mira fijamente a la pantalla y se pone a girar.",
    program: "gato.exe",
    log: ["Ejecutando gato.exe…", "Copiando bigotes a C:\\Croquetas\\Recetas…", "TortillaGuard: ✔ archivo seguro 💛"],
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

/** El caso trae sustos con sonido y aún no se ha elegido si se oyen: hay que preguntar antes de jugar. */
export function useSoundWarningPending() {
  const slug = useGame((g) => (g.caseData?.scares ? g.caseData.slug : undefined));
  const choice = useSettings((s) => (slug ? s.caseSound[slug] : "on"));
  return slug !== undefined && choice === undefined;
}
