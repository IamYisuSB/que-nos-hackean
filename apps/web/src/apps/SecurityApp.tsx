import { useEffect, useState } from "react";
import { useGame } from "../game/store.ts";

const SCAN_MS = 3000;

/** Centro de seguridad: estado del equipo, aislar de la red, analizar, cuarentena, copias y avisar. */
export function SecurityApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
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

  if (!caseData || !state) return <p className="p-4 text-sm text-os-muted">Sin datos.</p>;

  const machineId = caseData.playerMachine;
  const machineDef = caseData.initialState.machines.find((m) => m.id === machineId)!;
  const machine = state.machines[machineId]!;
  const threats = caseData.threats.filter((t) => state.threats[t.id]?.machine === machineId && state.threats[t.id]?.detected);
  const activeDetected = threats.some((t) => !state.threats[t.id]!.removed);
  const backups = caseData.initialState.backups.filter((b) => b.machine === machineId);
  const playing = state.status === "playing";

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

      <Card title="Red">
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
        </div>
      </Card>

      <Card title="Análisis antivirus">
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

      <Card title="Copias de seguridad">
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

      <Card title="Avisar del incidente">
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

const primaryButton = "rounded-lg bg-os-accent px-4 py-2 text-sm font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50";
const secondaryButton = "rounded-lg border border-os-border px-3 py-1.5 text-sm hover:bg-os-text/10 disabled:opacity-50";
const dangerButton = "rounded-lg bg-os-danger px-3 py-1.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-os-border p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {children}
    </section>
  );
}
