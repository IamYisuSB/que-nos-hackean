import { useEffect, useState } from "react";
import { useSecurityDisguise } from "../game/programs.ts";
import { useGame } from "../game/store.ts";

const SCAN_MS = 3000;

/** Centro de seguridad: estado del equipo, aislar de la red, analizar, cuarentena, copias y avisar. */
export function SecurityApp() {
  const caseData = useGame((g) => g.caseData);
  const dispatch = useGame((g) => g.dispatch);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(false);

  // Análisis simulado: una barra de progreso y, al terminar, la acción SCAN al motor.
  useEffect(() => {
    if (!scanning || !caseData) return;
    const t = setTimeout(() => {
      dispatch("SCAN", caseData.playerMachine);
      setScanning(false);
      setScanned(true);
    }, SCAN_MS);
    return () => clearTimeout(t);
  }, [scanning, caseData, dispatch]);

  const model = useSecurityModel();
  const disguise = useSecurityDisguise();
  if (!model) return <p className="p-4 text-sm text-os-muted">Sin datos.</p>;
  if (disguise) return <DisguisedSecurity name={disguise} />;
  const { state, machineId, machineDef, machine, threats, activeDetected, backups, playing, rescueSteps, rescuing, currentStep } = model;

  const status = (() => {
    if (machine.status === "lost") return { ok: false, icon: "✖", text: "Archivos perdidos: no queda ninguna copia válida" };
    if (machine.status === "encrypted") return { ok: false, icon: "✖", text: "Archivos cifrados por ransomware" };
    if (activeDetected) return { ok: false, icon: "⚠", text: "Amenaza detectada en el equipo" };
    if (machine.status === "recovered") return { ok: true, icon: "✔", text: "Archivos restaurados desde una copia" };
    if (machine.status === "contained") return { ok: true, icon: "✔", text: "Amenaza en cuarentena" };
    return { ok: true, icon: "✔", text: scanned ? "No se han encontrado amenazas" : "Sin amenazas conocidas (no se ha analizado todavía)" };
  })();

  return (
    <div className="space-y-4 p-4">
      <div
        role="status"
        className={`flex items-center gap-3 rounded-xl p-4 ${status.ok ? "bg-os-accent/15" : "border border-os-danger/60 bg-os-danger/15"}`}
      >
        <span aria-hidden="true" className={`text-3xl ${status.ok ? "text-os-accent" : "text-os-danger"}`}>
          {status.icon}
        </span>
        <div>
          <p className="font-semibold">{status.text}</p>
          <p className="text-sm text-os-muted">
            {machineDef.name} · {machineDef.ip}
          </p>
        </div>
      </div>

      {rescuing && <RescuePlan steps={rescueSteps} current={currentStep} />}

      <Card title="Red" guided={currentStep === "isolate"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">
            {machine.isolated ? (
              <>
                <span aria-hidden="true">🔌 </span>Equipo <strong>aislado</strong>: sin conexión con la red de la oficina.
              </>
            ) : (
              <>
                <span aria-hidden="true">🌐 </span>Conectado a la red de la oficina.
              </>
            )}
          </p>
          {!machine.isolated && (
            <button type="button" disabled={!playing} onClick={() => dispatch("ISOLATE", machineId)} className={dangerButton}>
              Aislar de la red
            </button>
          )}
          {machine.isolated && model.caseData.network && (
            <button type="button" disabled={!playing} onClick={() => dispatch("RECONNECT", machineId)} className={secondaryButton}>
              Volver a conectar
            </button>
          )}
        </div>
      </Card>

      <Card title="Análisis antivirus" guided={currentStep === "scan" || currentStep === "quarantine"}>
        {scanning ? (
          <div>
            <p className="text-sm">Analizando el equipo…</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-os-surface-2" role="progressbar" aria-label="Progreso del análisis">
              <div className="h-full animate-[boot-progress_3s_linear_forwards] rounded-full bg-os-accent" />
            </div>
          </div>
        ) : (
          <button type="button" disabled={!playing} onClick={() => setScanning(true)} className={primaryButton}>
            Analizar equipo
          </button>
        )}
        {threats.length > 0 && (
          <ul className="mt-3 space-y-2">
            {threats.map((t) => {
              const removed = state.threats[t.id]!.removed;
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-os-surface-2 p-3 text-sm">
                  <div>
                    <p className="font-semibold">
                      {removed ? "✔" : "⚠"} {t.name} <span className="font-normal text-os-muted">({t.type})</span>
                    </p>
                    <p className="font-mono text-xs text-os-muted">Proceso: {t.process}</p>
                  </div>
                  {removed ? (
                    <span className="text-os-accent">En cuarentena</span>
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
      </Card>

      <Card title="Copias de seguridad" guided={currentStep === "restore"}>
        {backups.length === 0 && <p className="text-sm text-os-muted">No hay copias de este equipo.</p>}
        <ul className="space-y-2">
          {backups.map((b) => {
            const st = state.backups[b.id]!;
            return (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className={st.corrupted ? "text-os-muted line-through" : ""}>
                  💾 {b.label}
                  {st.corrupted && <span className="ml-1 no-underline">(inservible)</span>}
                </span>
                {!st.corrupted && (
                  <button type="button" disabled={!playing} onClick={() => dispatch("RESTORE_BACKUP", b.id)} className={secondaryButton}>
                    Restaurar
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {model.caseData.ransomNote?.leak && (
        <Card title="Avisar de la fuga de datos">
          {state.leakReported ? (
            <p className="text-sm text-os-accent">✔ Fuga de datos notificada: ya saben que se han llevado información.</p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="max-w-sm text-sm text-os-muted">Si se han llevado datos, las copias no lo arreglan: hay que avisar de la fuga, aunque los archivos ya estén recuperados.</p>
              <button type="button" disabled={!playing} onClick={() => dispatch("REPORT_DATA_LEAK", machineId)} className={secondaryButton}>
                Notificar fuga de datos
              </button>
            </div>
          )}
        </Card>
      )}

      <Card title="Avisar del incidente" guided={currentStep === "report"}>
        {state.incidentReported ? (
          <p className="text-sm text-os-accent">✔ Incidente notificado al equipo de seguridad.</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-os-muted">Si ha pasado algo, avisar a tiempo ayuda a proteger al resto.</p>
            <button type="button" disabled={!playing} onClick={() => dispatch("REPORT_INCIDENT", machineId)} className={secondaryButton}>
              Notificar incidente
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}

/**
 * La app Seguridad escondida por la tortilla (nivel 12): otro nombre, otra cara y ninguna función.
 * La pista está en el pie: el servicio está detenido. Se vuelve a activar desde Ajustes → Programas instalados.
 */
function DisguisedSecurity({ name }: { name: string }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 bg-[linear-gradient(160deg,oklch(0.45_0.2_330),oklch(0.3_0.15_300))] p-6 text-center text-white">
      <p className="text-5xl" aria-hidden="true">
        ⚡
      </p>
      <h3 className="text-2xl font-black">{name}</h3>
      <p className="max-w-xs text-sm text-white/85">¡Tu PC va un 300 % más rápido! No hace falta que toques nada: nosotros nos encargamos de todo. 😈</p>
      <div className="h-2 w-48 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
        <div className="h-full w-full bg-[oklch(0.9_0.17_95)]" />
      </div>
      <p className="mt-4 rounded-md bg-black/30 px-3 py-1 font-mono text-xs text-white/70">Estado del servicio: detenido</p>
    </div>
  );
}

/**
 * Lo que necesita una app de seguridad: el equipo del jugador, sus amenazas detectadas, sus copias y el plan de rescate.
 * La usan Seguridad y, en el tomo 2, TortillaGuard, que se queda con sus funciones.
 */
export function useSecurityModel() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  if (!caseData || !state) return null;
  const machineId = caseData.playerMachine;
  const machineDef = caseData.initialState.machines.find((m) => m.id === machineId)!;
  const machine = state.machines[machineId]!;
  const threats = caseData.threats.filter((t) => state.threats[t.id]?.machine === machineId && state.threats[t.id]?.detected);
  const activeDetected = threats.some((t) => !state.threats[t.id]!.removed);
  const backups = caseData.initialState.backups.filter((b) => b.machine === machineId);
  const playing = state.status === "playing";

  // Plan de rescate: cada paso se marca solo, mirando el estado real de la partida.
  const threatRemoved = caseData.threats.some((t) => state.threats[t.id]?.machine === machineId && state.threats[t.id]?.removed);
  const rescueSteps: RescueStep[] = [
    { id: "isolate", done: machine.isolated || threatRemoved, title: "Aísla el equipo", why: "Sin red, el virus no puede saltar a otros ordenadores." },
    { id: "scan", done: threats.length > 0, title: "Analiza el equipo", why: "Hay que saber qué programa está haciendo el daño." },
    { id: "quarantine", done: threatRemoved, title: "Pon la amenaza en cuarentena", why: "Si restauras con el virus activo, cifrará también la copia." },
    { id: "restore", done: machine.status === "recovered", title: "Restaura una copia de seguridad", why: "Elige una hecha ANTES de la infección: mira bien la fecha y la hora." },
    { id: "report", done: state.incidentReported, title: "Notifica el incidente", why: "Así el equipo de seguridad puede proteger al resto." },
  ];
  const rescuing = state.everEncrypted && playing && machine.status !== "lost";
  const currentStep = rescuing ? rescueSteps.find((s) => !s.done)?.id : undefined;
  return { caseData, state, machineId, machineDef, machine, threats, activeDetected, backups, playing, rescueSteps, rescuing, currentStep };
}

const primaryButton = "rounded-lg bg-os-accent px-4 py-2 text-sm font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50";
const secondaryButton = "rounded-lg border border-os-border px-3 py-1.5 text-sm hover:bg-os-text/10 disabled:opacity-50";
const dangerButton = "rounded-lg bg-os-danger px-3 py-1.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50";

export interface RescueStep {
  id: "isolate" | "scan" | "quarantine" | "restore" | "report";
  done: boolean;
  title: string;
  why: string;
}

/** Lista de pasos que aparece cuando el ransomware ya ha cifrado los archivos. */
export function RescuePlan({ steps, current }: { steps: RescueStep[]; current: RescueStep["id"] | undefined }) {
  return (
    <section aria-label="Plan de rescate" className="rounded-xl border border-os-accent/60 bg-os-accent/10 p-4">
      <h3 className="font-semibold">🛟 Plan de rescate</h3>
      <p className="mb-3 text-sm text-os-muted">No pagues. Sigue estos pasos en orden:</p>
      <ol className="space-y-2">
        {steps.map((step, i) => {
          const isCurrent = step.id === current;
          return (
            <li key={step.id} aria-current={isCurrent ? "step" : undefined} className="flex gap-3 text-sm">
              <span
                aria-hidden="true"
                className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  step.done || isCurrent ? "bg-os-accent text-os-accent-fg" : "bg-os-surface-2 text-os-muted"
                }`}
              >
                {step.done ? "✔" : i + 1}
              </span>
              <div>
                <p className={isCurrent ? "font-semibold" : "text-os-muted"}>
                  {step.title}
                  {step.done && <span className="sr-only"> (hecho)</span>}
                </p>
                {isCurrent && <p>{step.why}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Card({ title, guided = false, children }: { title: string; guided?: boolean; children: React.ReactNode }) {
  return (
    <section className={`rounded-xl border border-os-border p-4 ${guided ? "animate-guide-pulse" : ""}`}>
      <h3 className="mb-3 font-semibold">{title}</h3>
      {children}
    </section>
  );
}
