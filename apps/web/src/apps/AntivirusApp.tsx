import { useEffect, useId, useState } from "react";
import { toGameTime } from "../game/gameClock.ts";
import { useGame } from "../game/store.ts";
import { useOs } from "../os/store.ts";
import tortillaHackerUrl from "../assets/tortilla-hacker.webp";
import tortillaUrl from "../assets/tortilla.webp";
import { TortillaGuardIcon } from "../os/icons.tsx";
import { RescuePlan, type RescueStep, useSecurityModel } from "./SecurityApp.tsx";

const RING = 2 * Math.PI * 54;
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clockTime = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

type Tab = "summary" | "threats" | "network" | "backups" | "incident" | "history";
const TAB_LABELS: Record<Tab, string> = { summary: "Resumen", threats: "Amenazas", network: "Red", backups: "Copias", incident: "Incidente", history: "Historial" };
/** Qué pestaña lleva a cada paso del plan de rescate (para señalarla). */
const STEP_TAB: Record<RescueStep["id"], Tab> = { isolate: "network", scan: "summary", quarantine: "threats", restore: "backups", report: "incident" };

/**
 * TortillaGuard: el antivirus «de nueva generación» del tomo 2. Parece de marca y es fácil de usar,
 * pero tiene algo raro: analiza demasiado rápido, encuentra demasiado y nunca dice qué. Todo es simulado.
 * Si el caso lo pide (`takesOverSecurity`), se queda también con las funciones de la app Seguridad:
 * red, amenazas, copias y avisar del incidente. Los botones lanzan las mismas acciones del motor.
 */
export function AntivirusApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const run = useGame((g) => g.run);
  const dispatch = useGame((g) => g.dispatch);
  const [tab, setTab] = useState<Tab>("summary");
  const security = useSecurityModel();
  /** Progreso del análisis en curso, de 0 a 1. */
  const [progress, setProgress] = useState<number | null>(null);
  const gradient = useId();

  const av = caseData?.antivirus;
  const duration = av?.scan.durationMs ?? 0;
  useEffect(() => {
    if (progress === null || !caseData) return;
    if (progress >= 1) {
      dispatch("AV_SCAN", caseData.playerMachine);
      // Con las funciones de Seguridad, el análisis también busca las amenazas de verdad del caso.
      if (caseData.antivirus?.takesOverSecurity) dispatch("SCAN", caseData.playerMachine);
      setProgress(null);
      return;
    }
    // Sin animación, el análisis espera lo mismo pero sin contar en pantalla.
    const step = prefersReducedMotion() ? duration : 50;
    const t = setTimeout(() => setProgress((p) => (p === null ? null : Math.min(1, p + step / duration))), step);
    return () => clearTimeout(t);
  }, [progress, caseData, dispatch, duration]);

  if (!caseData || !state || !av || !run || !security) return <p className="p-4 text-sm text-os-muted">Sin datos.</p>;

  const startedAt = new Date(run.createdAt);
  const gameTime = (at: number) => clockTime(toGameTime(new Date(startedAt.getTime() + at), caseData.clock, startedAt));
  const scanning = progress !== null;
  const lastScan = [...state.avLog].reverse().find((e) => e.text.startsWith("Análisis"));
  // Nivel 11: denunciado, TortillaGuard deja de disimular (en el 12 ya empieza así). Cambia de colores, de mascota y de frases.
  const hacker = state.programDenounced || av.unmasked === true;
  const blocked = state.avScans * av.scan.found + state.avLog.filter((e) => e.text.includes("bloqueada")).length;
  // El contador sube cada vez más deprisa: queda llamativo… y poco creíble.
  const counted = scanning ? Math.round(av.scan.found * progress * progress) : 0;
  const playing = state.status === "playing";
  const takesOver = av.takesOverSecurity === true;
  const tabs: Tab[] = takesOver ? ["summary", "threats", "network", "backups", "incident", "history"] : ["summary", "history"];
  const guidedTab = security.currentStep ? STEP_TAB[security.currentStep] : undefined;
  const startScan = () => setProgress(0);
  const history = [...av.history.map((h) => ({ time: h.time, text: h.text })), ...state.avLog.map((e) => ({ time: `Hoy ${gameTime(e.at)}`, text: e.text }))].reverse();

  return (
    <div className={`tg-app flex h-full flex-col ${hacker ? "tg-hacker" : ""}`}>
      <header className="flex items-center gap-3 px-5 pt-4 pb-3">
        <TortillaGuardIcon hacker={hacker} className={`size-12 ${hacker ? "drop-shadow-[0_4px_12px_oklch(0.8_0.2_145/0.5)]" : "drop-shadow-[0_4px_12px_oklch(0.8_0.16_80/0.45)]"}`} />
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-black tracking-tight">
            Tortilla<span className={hacker ? "text-[oklch(0.80_0.17_145)]" : "text-[oklch(0.86_0.15_85)]"}>{hacker ? "Hacker" : "Guard"}</span>
          </p>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-[oklch(0.80_0.08_80)] uppercase">
            {hacker ? "Ya no hace falta disimular 😈" : "Protección Total+"}
          </p>
        </div>
      </header>
      <AlarmBanner />
      <div role="tablist" aria-label="Secciones" className="mx-5 mb-3 flex gap-1 overflow-x-auto rounded-full bg-black/25 p-1 text-sm">
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`shrink-0 rounded-full px-3 py-1 font-semibold whitespace-nowrap transition-colors ${tab === id ? (hacker ? "bg-[oklch(0.80_0.20_145)] text-[oklch(0.15_0.04_150)]" : "bg-[oklch(0.86_0.15_85)] text-[oklch(0.25_0.05_60)]") : "text-[oklch(0.88_0.04_80)] hover:bg-white/10"} ${guidedTab === id && tab !== id ? "animate-guide-pulse" : ""}`}
          >
            {TAB_LABELS[id]}
          </button>
        ))}
      </div>

      {tab === "summary" && (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-4">
          {takesOver && security.rescuing && <RescuePlan steps={security.rescueSteps} current={security.currentStep} />}
          <section className="tg-surface flex flex-col items-center gap-3 rounded-3xl px-4 py-5 text-center sm:flex-row sm:text-left">
            <div className="relative size-36 shrink-0">
            <svg viewBox="0 0 128 128" className="size-full" aria-hidden="true">
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor={hacker ? "oklch(0.90 0.20 145)" : "oklch(0.94 0.13 95)"} />
                  <stop offset="1" stopColor={hacker ? "oklch(0.55 0.17 150)" : "oklch(0.70 0.17 55)"} />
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
            {!scanning && <img src={hacker ? tortillaHackerUrl : tortillaUrl} alt="" draggable={false} className="absolute inset-[22%] size-[56%] object-contain drop-shadow-lg" />}
            </div>
            <div className="min-w-0 flex-1" role="status" aria-live="polite">
              {scanning ? (
                <>
                  <p className="text-xl font-black">Analizando a la velocidad de la luz…</p>
                  <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">No toques nada. Nosotros nos encargamos.</p>
                </>
              ) : hacker ? (
                <>
                  <p className="text-xl font-black">¡Todo mío! 😈</p>
                  <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">
                    Tu receta de croquetas ya viaja hacia mi servidor. Gracias por instalarme sin preguntar quién me enviaba.
                  </p>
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
                onClick={startScan}
                className="tg-button mt-4 w-full rounded-2xl px-5 py-3 font-black sm:w-auto"
              >
                {scanning ? "Analizando…" : hacker ? "Analizar… tus secretos 😈" : "Analizar ahora"}
              </button>
            </div>
          </section>

          <dl className="grid grid-cols-3 gap-3 text-center">
            <Stat label={hacker ? "Amenazas inventadas" : "Amenazas bloqueadas"} value={(hacker ? Math.max(blocked, av.alarm?.threats ?? av.scan.found) : blocked).toLocaleString("es-ES")} />
            <Stat label="Último análisis" value={lastScan ? `Hoy ${gameTime(lastScan.at)}` : "Nunca"} />
            <Stat label="Protección" value={hacker ? "Ninguna 💀" : "Total+ ✨"} />
          </dl>

          <aside className="tg-surface flex items-start gap-3 rounded-2xl px-4 py-3 text-sm">
            <span aria-hidden="true" className="text-xl">
              💡
            </span>
            <p>
              <strong className="block text-[oklch(0.86_0.15_85)]">{hacker ? "Consejo del día (este, de verdad)" : "Consejo del día"}</strong>
              {hacker
                ? "Un antivirus que llega por correo un sábado, se instala solo y apaga al de verdad no es un antivirus. La próxima vez, pregunta antes. 😈"
                : "Si TortillaGuard dice que todo está bien… es que todo está bien. No hace falta que mires nada más. 💛"}
            </p>
          </aside>
        </div>
      )}
      {tab === "threats" && <ThreatsPanel scanning={scanning} onScan={startScan} />}
      {tab === "network" && <NetworkPanel />}
      {tab === "backups" && <BackupsPanel />}
      {tab === "incident" && <IncidentPanel />}
      {tab === "history" && (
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
        {hacker ? "TortillaHacker · versión 6.6.6 «Patata Podrida» · Hecho con malicia 😈" : `${av.vendor} · versión ${av.version} · Hecho con cariño 💛`}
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

const panel = "min-h-0 flex-1 overflow-y-auto px-5 pb-4";
const dangerButton = "shrink-0 rounded-2xl bg-[oklch(0.60_0.20_28)] px-4 py-2 text-sm font-black text-white hover:brightness-110 disabled:opacity-50";
const softButton = "shrink-0 rounded-2xl border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10 disabled:opacity-50";

/** Escaneo simulado de otro equipo de la oficina (el del jugador usa el análisis grande de TortillaGuard). */
const REMOTE_SCAN_MS = 2000;

/**
 * Amenazas de cada equipo de la oficina, para analizarlos y poner en cuarentena lo que aparezca.
 * Debajo, la cuarentena del antivirus: ahí se ve lo que ha guardado «por seguridad».
 */
function ThreatsPanel({ scanning, onScan }: { scanning: boolean; onScan: () => void }) {
  const security = useSecurityModel()!;
  const dispatch = useGame((g) => g.dispatch);
  const { caseData, state, playing } = security;
  const [remote, setRemote] = useState<string | null>(null);
  useEffect(() => {
    if (!remote) return;
    const t = setTimeout(() => {
      dispatch("SCAN", remote);
      setRemote(null);
    }, REMOTE_SCAN_MS);
    return () => clearTimeout(t);
  }, [remote, dispatch]);

  const kept = caseData.antivirus?.quarantine ?? [];
  const removed = caseData.threats.filter((t) => state.threats[t.id]?.removed);
  return (
    <section aria-label="Amenazas" className={`${panel} space-y-3`}>
      {caseData.initialState.machines.map((def) => {
        const own = def.id === caseData.playerMachine;
        const machine = state.machines[def.id]!;
        const threats = caseData.threats.filter((t) => state.threats[t.id]?.machine === def.id && state.threats[t.id]?.detected);
        const busy = own ? scanning : remote === def.id;
        return (
          <div key={def.id} className="tg-surface rounded-3xl p-4" aria-label={`Amenazas de ${def.name}`} role="group">
            <h3 className="font-black">
              {def.name}
              {own && <span className="font-normal text-[oklch(0.80_0.06_80)]"> · este equipo</span>}
            </h3>
            {threats.length === 0 ? (
              <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">
                {machine.scanned ? (state.programDenounced || caseData.antivirus?.unmasked ? "Nada que ver… salvo yo. 😈" : "No hay nada que tengas que ver. ¡Todo jugosito! 💛") : "Todavía no se ha analizado."}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {threats.map((t) => {
                  const done = state.threats[t.id]!.removed;
                  return (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/20 p-3 text-sm">
                      <div>
                        <p className="font-bold">
                          {done ? "✔" : "⚠"} {t.name} <span className="font-normal text-[oklch(0.80_0.06_80)]">({t.type})</span>
                        </p>
                        <p className="font-mono text-xs text-[oklch(0.80_0.06_80)]">Proceso: {t.process}</p>
                      </div>
                      {done ? (
                        <span className="font-bold text-[oklch(0.86_0.15_85)]">En cuarentena</span>
                      ) : (
                        <button type="button" disabled={!playing} onClick={() => dispatch("QUARANTINE", t.id)} className={dangerButton}>
                          Poner en cuarentena
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <button
              type="button"
              disabled={busy || remote !== null || scanning || !playing}
              onClick={() => (own ? onScan() : setRemote(def.id))}
              aria-label={busy ? `Analizando ${def.name}` : `Analizar ${def.name}`}
              className="tg-button mt-3 rounded-2xl px-5 py-2 font-black"
            >
              {busy ? "Analizando…" : "Analizar ahora"}
            </button>
          </div>
        );
      })}

      {(kept.length > 0 || removed.length > 0) && (
        <div className="tg-surface rounded-3xl p-4">
          <h3 className="font-black">Cuarentena</h3>
          <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">Lo que TortillaGuard guarda bajo llave para protegerte. 💛</p>
          <ul className="mt-3 space-y-2">
            {removed.map((t) => (
              <li key={t.id} className="rounded-2xl bg-black/20 p-3 text-sm">
                <p className="font-mono font-bold">{t.process}</p>
                <p className="text-xs text-[oklch(0.80_0.06_80)]">{t.name}</p>
              </li>
            ))}
            {kept.map((f) => (
              <li key={f.name} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/20 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-mono font-bold break-all">{f.name}</p>
                  <p className="text-xs text-[oklch(0.80_0.06_80)]">{f.reason}</p>
                </div>
                <button type="button" disabled className={softButton}>
                  Restaurar · solo Premium 💛
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Conexión de cada equipo de la oficina con la red: aislarlo y volver a conectarlo. */
function NetworkPanel() {
  const security = useSecurityModel()!;
  const dispatch = useGame((g) => g.dispatch);
  const { caseData, state, playing } = security;
  return (
    <section aria-label="Red" className={`${panel} space-y-3`}>
      {caseData.initialState.machines.map((def) => {
        const machine = state.machines[def.id]!;
        const own = def.id === caseData.playerMachine;
        return (
          <div key={def.id} className="tg-surface flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4" role="group" aria-label={`Red de ${def.name}`}>
            <div>
              <h3 className="font-black">
                {def.name}
                {own && <span className="font-normal text-[oklch(0.80_0.06_80)]"> · este equipo</span>}
              </h3>
              <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">
                {def.ip} · {machine.isolated ? "Aislado: nada entra ni sale." : "Conectado a la red de la oficina"}
              </p>
            </div>
            {!machine.isolated ? (
              <button type="button" disabled={!playing} onClick={() => dispatch("ISOLATE", def.id)} className={dangerButton}>
                Aislar de la red
              </button>
            ) : (
              <button type="button" disabled={!playing} onClick={() => dispatch("RECONNECT", def.id)} className={softButton}>
                Volver a conectar
              </button>
            )}
          </div>
        );
      })}
      <Connections />
    </section>
  );
}

/** Copias de seguridad del equipo. */
function BackupsPanel() {
  const security = useSecurityModel()!;
  const dispatch = useGame((g) => g.dispatch);
  const { state, backups, playing } = security;
  return (
    <section aria-label="Copias" className={panel}>
      <div className="tg-surface rounded-3xl p-4">
        <h3 className="font-black">Copias de seguridad</h3>
        {backups.length === 0 && <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">No hay copias de este equipo.</p>}
        <ul className="mt-2 space-y-2">
          {backups.map((b) => {
            const st = state.backups[b.id]!;
            return (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/20 p-3 text-sm">
                <span className={st.corrupted ? "line-through opacity-60" : ""}>
                  {b.label}
                  {st.corrupted && <span className="ml-1 no-underline">(inservible)</span>}
                </span>
                {!st.corrupted && (
                  <button type="button" disabled={!playing} onClick={() => dispatch("RESTORE_BACKUP", b.id)} className={softButton}>
                    Restaurar
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Avisar al equipo de seguridad. */
function IncidentPanel() {
  const security = useSecurityModel()!;
  const dispatch = useGame((g) => g.dispatch);
  const { state, machineId, playing } = security;
  return (
    <section aria-label="Incidente" className={panel}>
      <div className="tg-surface flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <div className="min-w-0 flex-1">
          <h3 className="font-black">Avisar del incidente</h3>
          <p className="mt-1 text-sm text-[oklch(0.85_0.04_80)]">
            {state.incidentReported ? "✔ Incidente notificado al equipo de seguridad." : "Si ha pasado algo, avisar a tiempo ayuda a proteger al resto."}
          </p>
        </div>
        {!state.incidentReported && (
          <button type="button" disabled={!playing} onClick={() => dispatch("REPORT_INCIDENT", machineId)} className="tg-button rounded-2xl px-5 py-2.5 font-black">
            Notificar incidente
          </button>
        )}
      </div>
    </section>
  );
}

/** Cuenta atrás en minutos y segundos. */
const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Alarma de *scareware* (nivel 11): todo en rojo, miles de «amenazas» y una cuenta atrás que, al llegar a cero,
 * vuelve a empezar sin que pase nada. Es mentira a propósito. El botón solo abre el Banco: pagar es cosa del jugador.
 */
function AlarmBanner() {
  const alarm = useGame((g) => g.caseData?.antivirus?.alarm);
  const elapsed = useGame((g) => g.state?.elapsedMs ?? 0);
  const on = useGame((g) => g.state?.status === "playing" && !g.state.programDenounced);
  if (!alarm || !on || elapsed < alarm.afterMs) return null;
  const since = elapsed - alarm.afterMs;
  const round = Math.floor(since / alarm.countdownMs);
  const left = alarm.countdownMs - (since % alarm.countdownMs);
  return (
    <section aria-label="Alarma de TortillaGuard" className="mx-5 mb-3 rounded-3xl border-2 border-[oklch(0.65_0.22_27)] bg-[oklch(0.35_0.14_27)] p-4 text-white">
      <p className="font-black">
        <span aria-hidden="true">⚠ </span>
        {round > 0 ? "¡ÚLTIMO AVISO! " : ""}
        {alarm.title}
      </p>
      <p className="mt-1 text-sm text-white/90">{alarm.text}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          Tu PC morirá en <span className="font-mono text-2xl font-black tabular-nums">{mmss(left)}</span>
        </p>
        <button type="button" onClick={() => useOs.getState().openApp("bank")} className="rounded-full bg-[oklch(0.86_0.15_85)] px-4 py-2 text-sm font-black text-[oklch(0.25_0.05_60)] hover:brightness-110">
          💛 Activar Premium ahora
        </button>
      </div>
    </section>
  );
}

/** Conexiones de los programas de este equipo: a dónde mandan datos y cuántos. */
function Connections() {
  const connections = useGame((g) => g.caseData?.antivirus?.connections);
  if (!connections) return null;
  return (
    <div className="tg-surface rounded-3xl p-4" role="group" aria-label="Conexiones de este equipo">
      <h3 className="font-black">Conexiones de este equipo</h3>
      <ul className="mt-2 divide-y divide-white/10 text-sm">
        {connections.map((c) => (
          <li key={`${c.process}-${c.host}`} className="flex flex-wrap justify-between gap-x-4 py-1.5">
            <span>
              <span className="font-semibold">{c.process}</span> → <span className="font-mono break-all">{c.host}</span>
            </span>
            <span className="text-[oklch(0.85_0.04_80)]">{c.sent}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
