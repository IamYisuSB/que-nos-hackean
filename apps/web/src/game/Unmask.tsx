import tortillaHackerUrl from "../assets/tortilla-hacker.webp";
import { useGame } from "./store.ts";

/**
 * Final del nivel 11: al denunciarla, la tortilla se quita el disfraz. Aparece poco a poco, sin destellos
 * (con «reducir movimiento», sin animación), dice «Simulación» y se cierra con un botón que lleva al informe.
 */
export function Unmask() {
  const endUnmask = useGame((g) => g.endUnmask);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="unmask-title" className="fixed inset-0 z-[9600] grid place-items-center overflow-y-auto bg-black/90 p-4 text-white">
      <p className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold tracking-wider uppercase">Simulación</p>
      <div className="max-w-lg space-y-4 text-center">
        <img src={tortillaHackerUrl} alt="La tortilla de TortillaGuard, con capucha negra y gafas verdes, teclea en un portátil con una calavera." className="unmask-in mx-auto max-h-[45vh] object-contain" />
        <p className="text-sm font-bold tracking-[0.3em] text-[oklch(0.80_0.17_145)] uppercase">TortillaGuard se quita el disfraz</p>
        <h2 id="unmask-title" className="text-2xl leading-tight font-black text-balance sm:text-3xl">
          ¿De verdad pensabas que una tortilla venía a ayudar? <span aria-hidden="true">😈</span>
        </h2>
        <p className="text-balance text-white/80">El antivirus era el intruso. Y ahora sabe que lo sabes…</p>
        <button type="button" autoFocus onClick={endUnmask} className="play-button">
          Ver mi informe
        </button>
      </div>
    </div>
  );
}
