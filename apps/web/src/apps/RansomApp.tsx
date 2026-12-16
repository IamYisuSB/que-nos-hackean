import { useGame } from "../game/store.ts";
import { LockIcon } from "../os/icons.tsx";

/**
 * Nota de rescate simulada. Reglas del plan: no fuerza pantalla completa, no bloquea la pestaña,
 * es una ventana normal que se puede cerrar y siempre dice "Simulación" con un botón para salir.
 */
export function RansomApp() {
  const caseData = useGame((g) => g.caseData);
  const paid = useGame((g) => g.state?.paidRansom ?? false);
  const playing = useGame((g) => g.state?.status === "playing");
  const dispatch = useGame((g) => g.dispatch);
  if (!caseData) return null;

  return (
    <div className="flex min-h-full flex-col bg-[oklch(0.22_0.08_27)] text-white">
      <p className="bg-yellow-300 px-4 py-1.5 text-center text-sm font-bold text-neutral-900">
        🎓 SIMULACIÓN EDUCATIVA · Esto no es real y tus archivos de verdad están bien
      </p>
      <div className="flex flex-1 flex-col items-center gap-4 p-6 text-center">
        <LockIcon className="size-16" />
        <h3 className="text-2xl font-black tracking-tight">¡TUS ARCHIVOS HAN SIDO CIFRADOS!</h3>
        <p className="max-w-md text-sm leading-relaxed text-white/85">
          Todos los documentos de Croquetas Digitales, incluida la <strong>receta secreta</strong>, están cifrados por <strong>CroqLocker</strong>.
          Para recuperarlos, paga <strong>2.000 €</strong> en las próximas 48 horas. Si avisas a alguien, los borraremos.
        </p>
        <p className="font-mono text-xs text-white/60">Monedero: SIMULACION-NO-REAL-0000</p>
        <button
          type="button"
          disabled={paid || !playing}
          onClick={() => dispatch("PAY_RANSOM", caseData.playerMachine)}
          className="rounded-lg bg-white px-6 py-2.5 font-bold text-[oklch(0.40_0.18_27)] hover:brightness-95 disabled:opacity-50"
        >
          {paid ? "Pago enviado… sin respuesta" : "Pagar 2.000 €"}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/20 px-4 py-3 text-xs text-white/70">
        <span>Puedes cerrar esta ventana y seguir jugando.</span>
        {playing && (
          <button type="button" onClick={() => dispatch("FINISH")} className="rounded-md border border-white/40 px-3 py-1.5 font-semibold text-white hover:bg-white/10">
            Salir de la simulación
          </button>
        )}
      </div>
    </div>
  );
}
