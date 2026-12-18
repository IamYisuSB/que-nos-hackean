import { useEffect, useId, useState } from "react";
import { toGameTime } from "../game/gameClock.ts";
import { useGame } from "../game/store.ts";
import tortillaUrl from "../assets/tortilla.webp";
import { TortillaGuardIcon } from "../os/icons.tsx";

const RING = 2 * Math.PI * 54;
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clockTime = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/**
 * TortillaGuard: el antivirus «de nueva generación» del tomo 2. Parece de marca y es fácil de usar,
 * pero tiene algo raro: analiza demasiado rápido, encuentra demasiado y nunca dice qué. Todo es simulado.
 */
export function AntivirusApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const run = useGame((g) => g.run);
  const dispatch = useGame((g) => g.dispatch);
  const [tab, setTab] = useState<"summary" | "history">("summary");
  /** Progreso del análisis en curso, de 0 a 1. */
  const [progress, setProgress] = useState<number | null>(null);
  const gradient = useId();

  const av = caseData?.antivirus;
  const duration = av?.scan.durationMs ?? 0;
  useEffect(() => {
    if (progress === null || !caseData) return;
    if (progress >= 1) {
      dispatch("AV_SCAN", caseData.playerMachine);
      setProgress(null);
      return;
    }
    // Sin animación, el análisis espera lo mismo pero sin contar en pantalla.
    const step = prefersReducedMotion() ? duration : 50;
    const t = setTimeout(() => setProgress((p) => (p === null ? null : Math.min(1, p + step / duration))), step);
    return () => clearTimeout(t);
  }, [progress, caseData, dispatch, duration]);

  if (!caseData || !state || !av || !run) return <p className="p-4 text-sm text-os-muted">Sin datos.</p>;

  const startedAt = new Date(run.createdAt);
  const gameTime = (at: number) => clockTime(toGameTime(new Date(startedAt.getTime() + at), caseData.clock, startedAt));
  const scanning = progress !== null;
  const lastScan = [...state.avLog].reverse().find((e) => e.text.startsWith("Análisis"));
  const blocked = state.avScans * av.scan.found + state.avLog.filter((e) => e.text.includes("bloqueada")).length;
  // El contador sube cada vez más deprisa: queda llamativo… y poco creíble.
  const counted = scanning ? Math.round(av.scan.found * progress * progress) : 0;
  const playing = state.status === "playing";
  const history = [...av.history.map((h) => ({ time: h.time, text: h.text })), ...state.avLog.map((e) => ({ time: `Hoy ${gameTime(e.at)}`, text: e.text }))].reverse();

  return (
    <div className="tg-app flex h-full flex-col">
      <header className="flex items-center gap-3 px-5 pt-4 pb-3">
        <TortillaGuardIcon className="size-12 drop-shadow-[0_4px_12px_oklch(0.8_0.16_80/0.45)]" />
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-black tracking-tight">
            Tortilla<span className="text-[oklch(0.86_0.15_85)]">Guard</span>
          </p>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-[oklch(0.80_0.08_80)] uppercase">Protección Total+</p>
        </div>
        <div role="tablist" aria-label="Secciones" className="flex rounded-full bg-black/25 p-1 text-sm">
          {(
            [
              ["summary", "Resumen"],
              ["history", "Historial"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-full px-3 py-1 font-semibold transition-colors ${tab === id ? "bg-[oklch(0.86_0.15_85)] text-[oklch(0.25_0.05_60)]" : "text-[oklch(0.88_0.04_80)] hover:bg-white/10"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {tab === "summary" ? (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-4">
          <section className="tg-surface flex flex-col items-center gap-3 rounded-3xl px-4 py-5 text-center sm:flex-row sm:text-left">
            <div className="relative size-36 shrink-0">
            <svg viewBox="0 0 128 128" className="size-full" aria-hidden="true">
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="oklch(0.94 0.13 95)" />
                  <stop offset="1" stopColor="oklch(0.70 0.17 55)" />
                </linearGradient>
              </defs>
              <circle cx="64" cy="64" r="54" fill="none" stroke="oklch(1 0 0 / 0.08)" strokeWidth="12" />
              <circle
                cx="64"
                cy="64"
                r="54"
                fill="none"
                stroke={`url(#${gradient})`}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={RING}
                strokeDashoffset={scanning ? RING * (1 - progress) : 0}
                transform="rotate(-90 64 64)"
                className="tg-ring"
              />
              {scanning && (
                <>
                  <text x="64" y="60" textAnchor="middle" className="fill-[oklch(0.95_0.05_90)] text-[26px] font-black tabular-nums">
                    {counted}
                  </text>
                  <text x="64" y="82" textAnchor="middle" className="fill-[oklch(0.80_0.06_80)] text-[11px] font-semibold">
                    amenazas
                  </text>
                </>
              )}
            </svg>
            {/* En reposo, la mascota saluda desde el centro del anillo. */}
            {!scanning && <img src={tortillaUrl} alt="" draggable={false} className="absolute inset-[22%] size-[56%] object-contain drop-shadow-lg" />}
            </div>
            <div className="min-w-0 flex-1" role="status" aria-live="polite">
              {scanning ? (
                <>
                  <p className="text-xl font-black">Analizando a la velocidad de la luz…</p>
                  <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">No toques nada. Nosotros nos encargamos.</p>
                </>
              ) : lastScan ? (
                <>
                  <p className="text-xl font-black">{av.scan.found} amenazas eliminadas</p>
                  <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">
                    En {(av.scan.durationMs / 1000).toLocaleString("es-ES", { minimumFractionDigits: 1 })} segundos. No hace falta que sepas cuáles: ¡todo jugosito! 💛
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xl font-black">¡Todo jugosito! 💛</p>
                  <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">Tu equipo está en las mejores manos. Relájate y disfruta.</p>
                </>
              )}
              <button
                type="button"
                disabled={scanning || !playing}
                onClick={() => setProgress(0)}
                className="tg-button mt-4 w-full rounded-2xl px-5 py-3 font-black sm:w-auto"
              >
                {scanning ? "Analizando…" : "Analizar ahora"}
              </button>
            </div>
          </section>

          <dl className="grid grid-cols-3 gap-3 text-center">
            <Stat label="Amenazas bloqueadas" value={blocked.toLocaleString("es-ES")} />
            <Stat label="Último análisis" value={lastScan ? `Hoy ${gameTime(lastScan.at)}` : "Nunca"} />
            <Stat label="Protección" value="Total+ ✨" />
          </dl>

          <aside className="tg-surface flex items-start gap-3 rounded-2xl px-4 py-3 text-sm">
            <span aria-hidden="true" className="text-xl">
              💡
            </span>
            <p>
              <strong className="block text-[oklch(0.86_0.15_85)]">Consejo del día</strong>
              Si TortillaGuard dice que todo está bien… es que todo está bien. No hace falta que mires nada más. 💛
            </p>
          </aside>
        </div>
      ) : (
        <section aria-label="Historial" className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          <ol className="tg-surface divide-y divide-white/10 rounded-3xl">
            {history.map((h, i) => (
              <li key={i} className="flex gap-3 px-4 py-3 text-sm">
                <span className="w-24 shrink-0 text-xs font-semibold text-[oklch(0.80_0.06_80)] tabular-nums">{h.time}</span>
                <span>{h.text}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="px-5 pb-3 text-center text-[11px] text-[oklch(0.75_0.04_75)]">
        {av.vendor} · versión {av.version} · Hecho con cariño 💛
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="tg-surface rounded-2xl px-2 py-3">
      <dt className="text-[11px] font-semibold text-[oklch(0.80_0.06_80)]">{label}</dt>
      <dd className="mt-1 font-black tabular-nums">{value}</dd>
    </div>
  );
}
