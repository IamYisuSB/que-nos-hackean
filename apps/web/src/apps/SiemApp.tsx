import { clockLabel, type GameState, isAddressBlocked, type SiemEntry, siemEvents } from "@hle/engine";
import type { CaseData, CaseSiemAddress, SiemEventKind } from "@hle/shared";
import { useId, useState } from "react";
import { useGame } from "../game/store.ts";

/**
 * Vigía (tomo 3): el centro de seguridad de la oficina. Junta los eventos de todos los equipos, deja filtrarlos,
 * agrupa los intentos por dirección y maneja el cortafuegos. No dice qué es un ataque: lo deduce el jugador.
 */

type Tab = "events" | "firewall";
type KindFilter = "all" | "fail" | "ok" | "changes";

const KIND: Record<SiemEventKind, { label: string; icon: string; className: string }> = {
  "login-fail": { label: "Fallo de acceso", icon: "✖", className: "text-os-danger" },
  "login-ok": { label: "Acceso correcto", icon: "✔", className: "text-os-accent" },
  lockout: { label: "Cuenta bloqueada", icon: "⛔", className: "text-os-danger" },
  permission: { label: "Cambio de permisos", icon: "🔑", className: "text-amber-300" },
  mfa: { label: "Verificación", icon: "📱", className: "text-sky-300" },
  config: { label: "Configuración", icon: "⚙", className: "text-os-muted" },
};

const FILTERS: { id: KindFilter; label: string; kinds: SiemEventKind[] }[] = [
  { id: "all", label: "Todo", kinds: [] },
  { id: "fail", label: "Fallos", kinds: ["login-fail", "lockout"] },
  { id: "ok", label: "Accesos correctos", kinds: ["login-ok"] },
  { id: "changes", label: "Cambios", kinds: ["permission", "mfa", "config"] },
];

/** Cuántas filas se pintan como mucho: el ataque genera muchas. */
const MAX_ROWS = 250;
const MINUTE = 60_000;

export function SiemApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const [tab, setTab] = useState<Tab>("events");
  const [search, setSearch] = useState("");
  /** IP cuya ficha se está viendo. */
  const [addressId, setAddressId] = useState<string | null>(null);

  if (!caseData?.siem || !state) return <p className="p-4 text-sm text-os-muted">El visor no tiene datos.</p>;
  const events = siemEvents(caseData, state);
  const blocked = caseData.siem.addresses.filter((a) => isAddressBlocked(state, a.id));

  return (
    <div className="flex h-full min-h-0 flex-col bg-[oklch(0.15_0.02_240)] text-os-text">
      <header className="flex shrink-0 items-center gap-2 border-b border-sky-300/15 px-3 py-2">
        <span className="font-black tracking-wide text-sky-300">{caseData.siem.name.toUpperCase()}</span>
        <span className="text-xs text-os-muted">centro de seguridad</span>
        <span className="ml-auto flex items-center gap-1.5 text-xs text-os-muted">
          <span className="siem-live size-2 rounded-full bg-os-accent" aria-hidden="true" />
          En directo · {clockLabel(caseData, state.elapsedMs).slice(0, 5)}
        </span>
      </header>

      <Overview caseData={caseData} state={state} events={events} blocked={blocked.length} />

      <div role="tablist" aria-label="Secciones de Vigía" className="flex shrink-0 gap-1 border-b border-sky-300/15 px-2 pt-2">
        <TabButton active={tab === "events"} onClick={() => { setTab("events"); setAddressId(null); }}>
          Registro
        </TabButton>
        <TabButton active={tab === "firewall"} onClick={() => { setTab("firewall"); setAddressId(null); }}>
          Cortafuegos{blocked.length > 0 && ` (${blocked.length})`}
        </TabButton>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {addressId ? (
          <AddressDetail caseData={caseData} state={state} events={events} addressId={addressId} onBack={() => setAddressId(null)} />
        ) : tab === "events" ? (
          <Events caseData={caseData} state={state} events={events} search={search} setSearch={setSearch} onOpenAddress={setAddressId} />
        ) : (
          <Firewall caseData={caseData} state={state} onOpenAddress={setAddressId} />
        )}
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`-mb-px rounded-t-lg border border-b-0 px-3 py-1.5 text-sm font-semibold ${active ? "border-sky-300/25 bg-[oklch(0.19_0.025_240)] text-os-text" : "border-transparent text-os-muted hover:text-os-text"}`}
    >
      {children}
    </button>
  );
}

/** Indicadores y gráfica de fallos por minuto (los últimos 20). */
function Overview({ caseData, state, events, blocked }: { caseData: CaseData; state: GameState; events: SiemEntry[]; blocked: number }) {
  const now = state.elapsedMs;
  const fails = events.filter((e) => e.kind === "login-fail" || e.kind === "lockout");
  const recent = fails.filter((e) => e.atMs > now - 15 * MINUTE);
  const accounts = new Set(recent.map((e) => e.account).filter(Boolean)).size;
  const buckets = Array.from({ length: 20 }, (_, i) => {
    const from = now - (20 - i) * MINUTE;
    return fails.filter((e) => e.atMs > from && e.atMs <= from + MINUTE).length;
  });
  const max = Math.max(4, ...buckets);
  const total = buckets.reduce((a, b) => a + b, 0);

  return (
    <div className="grid shrink-0 gap-2 border-b border-sky-300/15 p-2.5 sm:grid-cols-[auto_1fr]">
      <dl className="grid grid-cols-3 gap-2 sm:w-72">
        <Tile label="Fallos (15 min)" value={recent.length} alert={recent.length > 20} />
        <Tile label="Cuentas probadas" value={accounts} alert={accounts > 4} />
        <Tile label="Bloqueadas" value={blocked} />
      </dl>
      <figure className="flex min-w-0 flex-col rounded-lg bg-black/25 px-2.5 pt-1.5 pb-1">
        <figcaption className="text-[11px] text-os-muted">Fallos de acceso por minuto · últimos 20 min</figcaption>
        <div className="flex h-12 items-end gap-[3px]" role="img" aria-label={`${total} fallos de acceso en los últimos 20 minutos`}>
          {buckets.map((n, i) => (
            <span key={i} className={`flex-1 rounded-t-sm ${n > 6 ? "bg-os-danger" : n > 0 ? "bg-amber-400/80" : "bg-os-text/10"}`} style={{ height: `${Math.max(6, (n / max) * 100)}%` }} />
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-os-muted">
          <span>{clockLabel(caseData, now - 20 * MINUTE).slice(0, 5)}</span>
          <span>ahora</span>
        </div>
      </figure>
    </div>
  );
}

function Tile({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className={`rounded-lg px-2 py-1.5 ${alert ? "bg-os-danger/15 ring-1 ring-os-danger/50" : "bg-black/25"}`}>
      <dt className="text-[10px] leading-tight text-os-muted">{label}</dt>
      <dd className={`text-xl font-black tabular-nums ${alert ? "text-os-danger" : ""}`}>
        {alert && <span className="sr-only">Alerta: </span>}
        {value}
      </dd>
    </div>
  );
}

function Events({ caseData, state, events, search, setSearch, onOpenAddress }: { caseData: CaseData; state: GameState; events: SiemEntry[]; search: string; setSearch: (s: string) => void; onOpenAddress: (id: string) => void }) {
  const [filter, setFilter] = useState<KindFilter>("all");
  const inputId = useId();
  const ipOf = (id?: string) => caseData.siem!.addresses.find((a) => a.id === id)?.ip ?? "";
  const kinds = FILTERS.find((f) => f.id === filter)!.kinds;
  const wanted = search.trim().toLowerCase();
  const shown = events.filter((e) => (kinds.length === 0 || kinds.includes(e.kind)) && (!wanted || (e.account ?? "").includes(wanted) || ipOf(e.address).includes(wanted)));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-2.5 py-2">
        <div role="group" aria-label="Tipo de evento" className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${filter === f.id ? "bg-sky-300 text-neutral-900" : "bg-black/25 text-os-muted hover:text-os-text"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label htmlFor={inputId} className="sr-only">
          Buscar por cuenta o dirección
        </label>
        <input
          id={inputId}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cuenta o IP"
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 basis-full rounded-lg border border-sky-300/20 bg-black/30 px-2.5 py-1 font-mono text-base sm:flex-1 sm:basis-auto sm:text-xs"
        />
      </div>
      <p className="shrink-0 px-2.5 pb-1.5 text-[11px] text-os-muted">Pulsa una IP para ver todo lo que ha hecho y bloquearla.</p>
      <EventTable caseData={caseData} state={state} events={shown} onOpenAddress={onOpenAddress} />
    </div>
  );
}

/** Tabla de eventos, del más reciente al más antiguo. Cada IP abre su ficha. */
function EventTable({ caseData, state, events, onOpenAddress, hideAddress }: { caseData: CaseData; state: GameState; events: SiemEntry[]; onOpenAddress?: (id: string) => void; hideAddress?: boolean }) {
  const dispatch = useGame((g) => g.dispatch);
  const ipOf = (id?: string) => caseData.siem!.addresses.find((a) => a.id === id)?.ip ?? "";
  const playing = state.status === "playing";
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <table className="w-full text-left text-xs">
        <caption className="sr-only">Eventos, del más reciente al más antiguo</caption>
        <thead className="sticky top-0 bg-[oklch(0.19_0.025_240)] text-[11px] text-os-muted">
          <tr>
            <th className="px-2.5 py-1.5 font-medium">Hora</th>
            <th className="px-2 py-1.5 font-medium">Evento</th>
            <th className="px-2 py-1.5 font-medium">Cuenta</th>
            {!hideAddress && <th className="px-2 py-1.5 font-medium">IP</th>}
            <th className="px-2 py-1.5 font-medium">
              <span className="sr-only">Marcar</span>
            </th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {events.slice(0, MAX_ROWS).map((e) => {
            const kind = KIND[e.kind];
            const flagged = e.id !== undefined && state.eventsFlagged.includes(e.id);
            return (
              <tr key={e.key} className={`border-t border-white/5 ${flagged ? "bg-amber-400/10" : ""}`}>
                <td className="px-2.5 py-1.5 whitespace-nowrap text-os-muted">{e.time}</td>
                <td className="px-2 py-1.5 font-sans">
                  <span className={`font-semibold ${kind.className}`}>
                    <span aria-hidden="true">{kind.icon} </span>
                    {kind.label}
                  </span>
                  <span className="block text-[11px] text-os-muted">{e.detail}</span>
                </td>
                <td className="px-2 py-1.5">{e.account ?? "—"}</td>
                {!hideAddress && (
                  <td className="px-2 py-1.5">
                    {e.address && onOpenAddress ? (
                      <button
                        type="button"
                        onClick={() => onOpenAddress(e.address!)}
                        aria-label={`Ver la ficha de ${ipOf(e.address)}`}
                        className="rounded px-1 font-semibold text-sky-300 underline decoration-dotted underline-offset-4 hover:bg-sky-300/10"
                      >
                        {ipOf(e.address)}
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td className="px-2 py-1.5 text-right">
                  {e.id !== undefined &&
                    (flagged ? (
                      <span className="font-sans text-[11px] font-semibold text-amber-300">⚑ Marcado</span>
                    ) : (
                      <button
                        type="button"
                        disabled={!playing}
                        onClick={() => dispatch("FLAG_EVENT", e.id)}
                        aria-label={`Marcar como sospechoso: ${kind.label}, ${e.detail}`}
                        title="Marcar como sospechoso"
                        className="rounded px-1.5 py-0.5 font-sans text-[11px] text-os-muted hover:bg-amber-400/15 hover:text-amber-300 disabled:opacity-50"
                      >
                        ⚑
                      </button>
                    ))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {events.length === 0 && <p className="p-4 text-sm text-os-muted">No hay eventos con ese filtro.</p>}
      {events.length > MAX_ROWS && <p className="p-3 text-center text-xs text-os-muted">Y {events.length - MAX_ROWS} eventos más antiguos. Filtra para verlos.</p>}
    </div>
  );
}

/** Ficha de una IP: de quién es, qué ha hecho (todo su historial) y el botón para bloquearla. */
function AddressDetail({ caseData, state, events, addressId, onBack }: { caseData: CaseData; state: GameState; events: SiemEntry[]; addressId: string; onBack: () => void }) {
  const address = caseData.siem!.addresses.find((a) => a.id === addressId)!;
  const mine = events.filter((e) => e.address === address.id);
  const fails = mine.filter((e) => e.kind === "login-fail" || e.kind === "lockout").length;
  const oks = mine.filter((e) => e.kind === "login-ok").length;
  const accounts = new Set(mine.map((e) => e.account).filter(Boolean)).size;
  const blocked = isAddressBlocked(state, address.id);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-sky-300/15 p-2.5">
        <button type="button" autoFocus onClick={onBack} className="mb-2 rounded px-1 text-xs font-semibold text-sky-300 hover:bg-sky-300/10">
          ← Volver al registro
        </button>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="font-mono text-lg font-black">{address.ip}</h3>
          <span className="text-xs text-os-muted">
            {address.owner} · {address.place}
          </span>
          {blocked && <span className="rounded-full bg-os-danger/20 px-2 py-0.5 text-xs font-semibold text-os-danger">⛔ Bloqueada</span>}
        </div>
        <dl className="mt-2 grid grid-cols-4 gap-1.5 text-center">
          {/* Muchas cuentas con muchos fallos: eso es probar contraseñas. Muchas cuentas sin fallos es solo la oficina. */}
          <Mini label="Fallos" value={fails} danger={fails > 10} />
          <Mini label="Correctos" value={oks} />
          <Mini label="Cuentas" value={accounts} danger={accounts > 3 && fails > 10} />
          <Mini label="Desde" value={mine.at(-1)?.time.slice(0, 5) ?? "—"} />
        </dl>
        <BlockButton caseData={caseData} state={state} address={address} />
      </div>
      <p className="shrink-0 px-2.5 pt-2 pb-1 text-[11px] font-semibold text-os-muted">Historial de esta IP ({mine.length})</p>
      <EventTable caseData={caseData} state={state} events={mine} hideAddress />
    </div>
  );
}

function Mini({ label, value, danger }: { label: string; value: number | string; danger?: boolean }) {
  return (
    <div className={`rounded-md px-1 py-1 ${danger ? "bg-os-danger/15 text-os-danger" : "bg-black/25"}`}>
      <dt className="text-[10px] text-os-muted">{label}</dt>
      <dd className="font-mono text-xs font-bold">{value}</dd>
    </div>
  );
}

function BlockButton({ caseData, state, address }: { caseData: CaseData; state: GameState; address: CaseSiemAddress }) {
  const dispatch = useGame((g) => g.dispatch);
  const [confirming, setConfirming] = useState(false);
  const blocked = isAddressBlocked(state, address.id);
  const playing = state.status === "playing";
  if (blocked) {
    return (
      <div className="mt-2 text-right">
        <button type="button" disabled={!playing} onClick={() => dispatch("UNBLOCK_ADDRESS", address.id)} className="rounded-lg border border-white/15 px-2.5 py-1 text-xs hover:bg-white/10 disabled:opacity-50">
          Desbloquear
        </button>
      </div>
    );
  }
  return confirming ? (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-2 text-xs">
      <p className="flex-1">¿Bloquear {address.ip}? Nadie podrá entrar desde ahí ({caseData.siem!.name}).</p>
      <button type="button" onClick={() => setConfirming(false)} className="rounded-lg border border-white/15 px-2.5 py-1 hover:bg-white/10">
        Cancelar
      </button>
      <button
        type="button"
        autoFocus
        onClick={() => {
          setConfirming(false);
          dispatch("BLOCK_ADDRESS", address.id);
        }}
        className="rounded-lg bg-os-danger px-2.5 py-1 font-semibold text-white hover:brightness-110"
      >
        Sí, bloquear
      </button>
    </div>
  ) : (
    <div className="mt-2 text-right">
      <button type="button" disabled={!playing} onClick={() => setConfirming(true)} className="rounded-lg bg-os-danger/90 px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50">
        ⛔ Bloquear esta IP en el cortafuegos
      </button>
    </div>
  );
}

function Firewall({ caseData, state, onOpenAddress }: { caseData: CaseData; state: GameState; onOpenAddress: (id: string) => void }) {
  const dispatch = useGame((g) => g.dispatch);
  const blocked = caseData.siem!.addresses.filter((a) => isAddressBlocked(state, a.id));
  return (
    <div className="h-full overflow-y-auto p-2.5 text-sm">
      <p className="mb-2 text-xs text-os-muted">IP que no pueden entrar. Para bloquear una, púlsala en el registro; si te equivocas, desbloquéala aquí.</p>
      {blocked.length === 0 ? (
        <p className="rounded-lg bg-black/20 p-3 text-os-muted">No hay ninguna IP bloqueada.</p>
      ) : (
        <ul className="space-y-1.5">
          {blocked.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-black/20 px-3 py-2">
              <button type="button" onClick={() => onOpenAddress(a.id)} className="font-mono font-bold text-sky-300 underline decoration-dotted underline-offset-4">
                {a.ip}
              </button>
              <span className="text-xs text-os-muted">
                {a.owner} · desde las {clockLabel(caseData, state.addressesBlocked[a.id]!).slice(0, 5)}
              </span>
              <button type="button" disabled={state.status !== "playing"} onClick={() => dispatch("UNBLOCK_ADDRESS", a.id)} className="ml-auto rounded-lg border border-white/15 px-2.5 py-1 text-xs hover:bg-white/10 disabled:opacity-50">
                Desbloquear
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
