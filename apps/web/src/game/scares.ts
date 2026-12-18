import type { ScareId } from "@hle/shared";
import gatoStillUrl from "../assets/gato-fijo.webp";
import gatoSoundUrl from "../assets/gato.ogg";
import gatoUrl from "../assets/gato.webp";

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
