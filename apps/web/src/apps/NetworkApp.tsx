import { type GameState, ipStatus, isPlayerOnline, respondersAt } from "@hle/engine";
import { type CaseData, type CaseDevice, fictionalIpSchema } from "@hle/shared";
import { type FormEvent, useEffect, useId, useState } from "react";
import { useGame } from "../game/store.ts";
import { MachineControls, machineInfo, useRemoteTask } from "./MachineControls.tsx";

const SCAN_MS = 1800;
const KIND_ICON: Record<CaseDevice["kind"], string> = { router: "📡", server: "🗄️", pc: "🖥️", printer: "🖨️", coffee: "☕" };
const HUB = { x: 50, y: 50 };

/** Mapa de la red de la oficina: todo sale de los datos del caso, no se toca ninguna red de verdad. */
export function NetworkApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const dispatch = useGame((g) => g.dispatch);
  const [scanning, setScanning] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [task, setTask] = useRemoteTask();

  useEffect(() => {
    if (!scanning || !caseData) return;
    const t = setTimeout(() => {
      dispatch("NET_SCAN", caseData.playerMachine);
      setScanning(false);
    }, SCAN_MS);
    return () => clearTimeout(t);
  }, [scanning, caseData, dispatch]);

  if (!caseData?.network || !state) return <p className="p-4 text-sm text-os-muted">Sin información de red.</p>;

  if (!isPlayerOnline(caseData, state)) {
    return <Message icon="🔌" title="Este equipo está aislado de la red" text="Vuelve a conectarlo en Seguridad cuando esté limpio." />;
  }
  if (!state.networkScanned) {
    return (
      <Message icon="📡" title="Mapa de la red" text={`Busca todos los aparatos conectados en la red ${caseData.network.prefix}X.`}>
        {scanning ? (
          <div className="h-2 w-56 overflow-hidden rounded-full bg-os-surface-2" role="progressbar" aria-label="Buscando aparatos">
            <div className="h-full animate-[boot-progress_1.8s_linear_forwards] rounded-full bg-os-accent" />
          </div>
        ) : (
          <button type="button" onClick={() => setScanning(true)} disabled={state.status !== "playing"} className={primaryButton}>
            Analizar la red
          </button>
        )}
      </Message>
    );
  }

  const { devices } = caseData.network;
  const selected = devices.find((d) => d.id === selectedId);
  return (
    <div className="flex h-full flex-col sm:flex-row">
      <NetworkMap caseData={caseData} state={state} selectedId={selectedId} onSelect={setSelectedId} />
      <aside className="max-h-1/2 shrink-0 overflow-y-auto border-t border-os-border p-4 sm:max-h-none sm:w-64 sm:border-t-0 sm:border-l" aria-label="Aparato seleccionado">
        {selected ? (
          <DeviceDetails key={selected.id} caseData={caseData} state={state} device={selected}>
            {caseData.worm && <MachineControls caseData={caseData} state={state} device={selected} task={task} onTask={setTask} />}
          </DeviceDetails>
        ) : (
          <p className="text-sm text-os-muted">{caseData.worm ? "Elige un equipo del mapa para analizarlo o arreglarlo." : "Elige un aparato del mapa para ver su dirección."}</p>
        )}
      </aside>
    </div>
  );
}

/** Lo que el mapa enseña de cada aparato. No dice de quién es la culpa: eso lo averigua el jugador. */
function describe(caseData: CaseData, state: GameState, device: CaseDevice) {
  const machine = machineInfo(caseData, state, device.id);
  if (machine) return { ...machine.label, bad: machine.infected, cut: machine.isolated };
  const status = ipStatus(caseData, state, device.id);
  if (status === "outside") return { text: "Fuera de la red", icon: "✖", bad: true, cut: true };
  if (status === "conflict") return { text: "Dirección repetida", icon: "⚠", bad: true, cut: true };
  return { text: "Conectado", icon: "✔", bad: false, cut: false };
}

function NetworkMap({
  caseData,
  state,
  selectedId,
  onSelect,
}: {
  caseData: CaseData;
  state: GameState;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const devices = caseData.network!.devices;
  const hub = devices.find((d) => d.kind === "router") ?? devices[0]!;
  const others = devices.filter((d) => d !== hub);
  // Posiciones en % del mapa: el router en el centro y los demás repartidos arriba y abajo. Así ninguna línea pasa por detrás de otro aparato.
  const top = Math.ceil(others.length / 2);
  const position = (i: number) => (i < top ? { x: ((i + 0.5) * 100) / top, y: 16 } : { x: ((i - top + 0.5) * 100) / (others.length - top), y: 84 });

  return (
    <div className="relative min-h-72 flex-1">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        {others.map((d, i) => {
          const { bad, cut } = describe(caseData, state, d);
          const { x, y } = position(i);
          return (
            <line
              key={d.id}
              x1={HUB.x}
              y1={HUB.y}
              x2={x}
              y2={y}
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              strokeDasharray={cut ? "6 6" : undefined}
              stroke={bad ? "var(--os-danger)" : "var(--os-accent)"}
              strokeOpacity={bad ? 0.9 : 0.45}
            />
          );
        })}
      </svg>
      <ul aria-label="Aparatos de la red">
        {[hub, ...others].map((d, i) => {
          const info = describe(caseData, state, d);
          const { x, y } = i === 0 ? HUB : position(i - 1);
          // Con gusano importa el estado del equipo, no su dirección.
          const showState = caseData.worm !== undefined && state.machines[d.id] !== undefined;
          return (
            <li key={d.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
              <button
                type="button"
                aria-pressed={d.id === selectedId}
                onClick={() => onSelect(d.id)}
                className={`flex w-28 flex-col items-center rounded-xl border bg-os-surface p-1.5 text-xs shadow-md hover:bg-os-surface-2 ${
                  d.id === selectedId ? "border-os-accent ring-2 ring-os-accent" : info.bad ? "border-os-danger" : "border-os-border"
                }`}
              >
                <span aria-hidden="true" className="text-2xl leading-tight">
                  {KIND_ICON[d.kind]}
                </span>
                <span className="font-semibold">{d.name}</span>
                <span className={`text-[11px] ${showState ? "" : "font-mono"} ${info.bad ? "font-semibold text-os-danger" : "text-os-muted"}`}>
                  {(info.bad || showState) && `${info.icon} `}
                  {showState ? info.text : state.deviceIps[d.id]}
                </span>
                {info.bad && !showState && <span className="sr-only">{info.text}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Datos del aparato elegido. Si llegan `children`, sustituyen a los controles de dirección. */
function DeviceDetails({ caseData, state, device, children }: { caseData: CaseData; state: GameState; device: CaseDevice; children?: React.ReactNode }) {
  const dispatch = useGame((g) => g.dispatch);
  const playing = state.status === "playing";
  const ip = state.deviceIps[device.id]!;
  const info = describe(caseData, state, device);
  const [draft, setDraft] = useState(ip);
  const [error, setError] = useState<string | null>(null);
  const [pingResult, setPingResult] = useState<string | null>(null);
  const inputId = useId();
  const errorId = useId();

  const ping = () => {
    const answers = respondersAt(caseData, state, ip).length > 0;
    setPingResult(answers ? `✔ Responde desde ${ip}` : "✖ No responde: está en otra red");
    if (answers) dispatch("PING", device.id);
  };
  const changeIp = (e: FormEvent) => {
    e.preventDefault();
    const value = draft.trim();
    if (!fictionalIpSchema.safeParse(value).success) return setError(`Escribe una dirección como ${caseData.network!.prefix}25.`);
    setError(null);
    setPingResult(null);
    dispatch("SET_IP", device.id, value);
  };

  return (
    <div className="space-y-4 text-sm">
      <div>
        <h3 className="text-base font-semibold">
          <span aria-hidden="true">{KIND_ICON[device.kind]} </span>
          {device.name}
        </h3>
        {children ? (
          <p className="font-mono text-xs text-os-muted">{ip}</p>
        ) : (
          <p className={info.bad ? "font-medium text-os-danger" : "text-os-accent"}>
            {info.icon} {info.text}
          </p>
        )}
      </div>
      {children ?? (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-os-muted">IP</dt>
            <dd className="font-mono">{ip}</dd>
            <dt className="text-os-muted">Nombre</dt>
            <dd className="font-mono break-all">{device.host}</dd>
          </dl>

          <div>
            <button type="button" onClick={ping} disabled={!playing} className={secondaryButton}>
              Hacer ping
            </button>
            <p role="status" className="mt-1.5 min-h-5 text-xs">
              {pingResult}
            </p>
          </div>

          {device.ipRange ? (
            <form onSubmit={changeIp} className="space-y-2 border-t border-os-border pt-4">
              <label htmlFor={inputId} className="font-semibold">
                Dirección nueva
              </label>
              <input
                id={inputId}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError(null);
                }}
                maxLength={15}
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={error !== null}
                aria-describedby={error ? errorId : undefined}
                className="w-full rounded-lg border border-os-border bg-os-bg px-3 py-2 font-mono text-base sm:text-sm"
              />
              {error && (
                <p id={errorId} role="alert" className="text-xs font-medium text-os-danger">
                  ✖ {error}
                </p>
              )}
              <button type="submit" disabled={!playing || draft.trim() === ip} className={`${primaryButton} w-full`}>
                Cambiar dirección
              </button>
            </form>
          ) : (
            <p className="border-t border-os-border pt-4 text-xs text-os-muted">🔒 Desde aquí no puedes cambiar su dirección.</p>
          )}
        </>
      )}
    </div>
  );
}

function Message({ icon, title, text, children }: { icon: string; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="grid h-full place-content-center justify-items-center gap-3 p-6 text-center">
      <span aria-hidden="true" className="text-5xl">
        {icon}
      </span>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="max-w-xs text-sm text-os-muted">{text}</p>
      {children}
    </div>
  );
}

const primaryButton = "rounded-lg bg-os-accent px-4 py-2 text-sm font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50";
const secondaryButton = "rounded-lg border border-os-border px-3 py-1.5 text-sm hover:bg-os-text/10 disabled:opacity-50";
