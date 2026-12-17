import type { GameState } from "@hle/engine";
import type { ActionType, CaseData, CaseDevice } from "@hle/shared";
import { useEffect, useState } from "react";
import { useGame } from "../game/store.ts";

/** Tareas que tardan. Solo se puede hacer una a la vez: hay que elegir por dónde empezar. */
const TASKS = {
  SCAN: { label: "Analizar", doing: "Analizando", ms: 2000 },
  CLEAN_MACHINE: { label: "Limpiar", doing: "Limpiando", ms: 2500 },
  PATCH_MACHINE: { label: "Actualizar", doing: "Actualizando", ms: 3500 },
} satisfies Partial<Record<ActionType, { label: string; doing: string; ms: number }>>;
type TaskType = keyof typeof TASKS;

export interface RemoteTask {
  type: TaskType;
  machine: string;
}

/** Tarea en curso. Vive en la app Red, así sigue aunque se mire otro equipo. */
export function useRemoteTask() {
  const [task, setTask] = useState<RemoteTask | null>(null);
  useEffect(() => {
    if (!task) return;
    const t = setTimeout(() => {
      useGame.getState().dispatch(task.type, task.machine);
      setTask(null);
    }, TASKS[task.type].ms);
    return () => clearTimeout(t);
  }, [task]);
  return [task, setTask] as const;
}

/** Situación de un equipo en los casos con gusano. Solo se sabe si está infectado después de analizarlo. */
export function machineInfo(caseData: CaseData, state: GameState, id: string) {
  const machine = caseData.worm && state.machines[id];
  if (!machine) return undefined;
  const infected = machine.scanned && machine.status === "infected";
  const health = infected ? { icon: "☣", text: "Infectado" } : machine.scanned ? { icon: "✔", text: "Limpio" } : { icon: "?", text: "Sin analizar" };
  return { ...machine, infected, health, label: machine.isolated ? { icon: "🔌", text: "Aislado" } : health };
}

export function MachineControls({
  caseData,
  state,
  device,
  task,
  onTask,
}: {
  caseData: CaseData;
  state: GameState;
  device: CaseDevice;
  task: RemoteTask | null;
  onTask: (task: RemoteTask) => void;
}) {
  const dispatch = useGame((g) => g.dispatch);
  const info = machineInfo(caseData, state, device.id);
  if (!info) return <p className="text-xs text-os-muted">Aquí no hay nada que arreglar.</p>;

  const playing = state.status === "playing";
  const taskButton = (type: TaskType, enabled: boolean) => (
    <button type="button" disabled={!playing || task !== null || !enabled} onClick={() => onTask({ type, machine: device.id })} className={button}>
      {TASKS[type].label}
    </button>
  );
  const busyWith = task && caseData.network?.devices.find((d) => d.id === task.machine)?.name;

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-os-muted">Virus</dt>
        <dd className={info.infected ? "font-semibold text-os-danger" : ""}>
          {info.health.icon} {info.health.text}
        </dd>
        <dt className="text-os-muted">Sistema</dt>
        <dd className={info.patched ? "text-os-accent" : "font-medium text-os-danger"}>{info.patched ? "✔ Actualizado" : "⚠ Sin actualizar"}</dd>
        <dt className="text-os-muted">Red</dt>
        <dd>{info.isolated ? "🔌 Aislado: solo habla con tu PC" : "🌐 Conectado"}</dd>
      </dl>

      {/* En móvil, los botones van arriba: abajo los taparían los avisos. */}
      <div className="order-first grid grid-cols-2 gap-2 sm:order-none">
        {taskButton("SCAN", !info.scanned)}
        {info.isolated ? (
          <button type="button" disabled={!playing} onClick={() => dispatch("RECONNECT", device.id)} className={button}>
            Conectar
          </button>
        ) : (
          <button type="button" disabled={!playing} onClick={() => dispatch("ISOLATE", device.id)} className={`${button} border-os-danger/60 text-os-danger`}>
            Aislar
          </button>
        )}
        {taskButton("CLEAN_MACHINE", info.infected)}
        {taskButton("PATCH_MACHINE", !info.patched)}
      </div>

      <div role="status" className="min-h-9 text-xs">
        {task && (
          <>
            <p>
              {TASKS[task.type].doing}: {busyWith}…
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-os-surface-2">
              <div
                key={`${task.type}-${task.machine}`}
                className="h-full rounded-full bg-os-accent"
                style={{ animation: `boot-progress ${TASKS[task.type].ms}ms linear forwards` }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const button = "rounded-lg border border-os-border px-2 py-2 text-sm font-medium hover:bg-os-text/10 disabled:opacity-40";
