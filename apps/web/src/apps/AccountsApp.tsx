import { type GameState, visibleAccessLog } from "@hle/engine";
import type { AccountStatus, CaseAccount, CaseData } from "@hle/shared";
import { useId, useRef, useState } from "react";
import { useGame } from "../game/store.ts";

type View = "log" | "accounts";

const STATUS: Record<AccountStatus, { text: string; icon: string; color: string }> = {
  active: { text: "Activa", icon: "●", color: "text-os-muted" },
  blocked: { text: "Bloqueada", icon: "⛔", color: "text-os-danger" },
  secured: { text: "Protegida", icon: "🛡", color: "text-os-accent" },
};

/** Cuentas de la empresa y quién ha entrado con ellas. No dice cuál es sospechosa: eso lo averigua el jugador. */
export function AccountsApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const [view, setView] = useState<View>("log");

  if (!caseData?.access || !state) return <p className="p-4 text-sm text-os-muted">Sin información de cuentas.</p>;

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 gap-1 border-b border-os-border p-2" role="group" aria-label="Qué quieres ver">
        <ViewButton active={view === "log"} onClick={() => setView("log")}>
          Registro de accesos
        </ViewButton>
        <ViewButton active={view === "accounts"} onClick={() => setView("accounts")}>
          Cuentas
        </ViewButton>
      </div>
      {view === "log" ? <AccessLog caseData={caseData} state={state} /> : <AccountList accounts={caseData.access.accounts} state={state} />}
    </div>
  );
}

function ViewButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-lg px-3 py-2 text-sm font-semibold ${active ? "bg-os-accent text-os-accent-fg" : "hover:bg-os-text/10"}`}
    >
      {children}
    </button>
  );
}

function AccessLog({ caseData, state }: { caseData: CaseData; state: GameState }) {
  const [filter, setFilter] = useState("");
  const inputId = useId();
  // Lo más reciente, arriba: así se ve llegar cada acceso nuevo.
  const entries = visibleAccessLog(caseData, state).reverse();
  const wanted = filter.trim().toLowerCase();
  const shown = entries.filter((e) => e.ip.includes(wanted) || e.account.includes(wanted));
  const newest = entries.find(isLive);

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-os-border px-3 py-2 text-sm">
        <label htmlFor={inputId} className="font-medium">
          Buscar
        </label>
        <input
          id={inputId}
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="IP o cuenta"
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-os-border bg-os-bg px-3 py-1.5 font-mono text-base sm:text-sm"
        />
        {filter && (
          <button type="button" onClick={() => setFilter("")} className={secondaryButton}>
            Ver todo
          </button>
        )}
      </div>
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Accesos, del más reciente al más antiguo</caption>
          <thead className="sticky top-0 bg-os-surface text-xs text-os-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Hora</th>
              <th className="px-2 py-2 font-medium">Cuenta</th>
              <th className="px-2 py-2 font-medium">Desde</th>
              <th className="px-3 py-2 font-medium">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((e) => (
              <tr key={`${e.time}-${e.account}-${e.ip}-${e.ok}`} className={`border-t border-os-border/60 ${isLive(e) ? "bg-os-accent/15" : ""}`}>
                <td className="px-3 py-2 whitespace-nowrap">{isLive(e) ? <strong>● {e.time}</strong> : e.time}</td>
                <td className="px-2 py-2 font-mono">{e.account}</td>
                <td className="px-2 py-2">
                  <button type="button" onClick={() => setFilter(e.ip)} title="Buscar esta IP" className="font-mono underline decoration-dotted underline-offset-4 hover:text-os-accent">
                    {e.ip}
                  </button>
                  <span className="block text-xs text-os-muted">{e.place}</span>
                </td>
                <td className={`px-3 py-2 whitespace-nowrap ${e.ok ? "" : "text-os-danger"}`}>{e.ok ? "✔ Entra" : "✖ Falla"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-4 text-sm text-os-muted">No hay accesos con «{filter.trim()}».</p>}
        <p role="status" className="sr-only">
          {newest && `Acceso nuevo: ${newest.account} desde ${newest.ip}, ${newest.ok ? "entra" : "falla"}.`}
        </p>
      </div>
    </>
  );
}

/** Líneas que llegan durante la partida. */
const isLive = (e: { afterMs?: number | undefined; afterBlocked?: string | undefined }) => e.afterMs !== undefined || e.afterBlocked !== undefined;

function AccountList({ accounts, state }: { accounts: CaseAccount[]; state: GameState }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      <p className="mb-3 text-sm text-os-muted">Bloquear cierra la sesión y nadie puede entrar. Proteger pone una contraseña nueva y un código en el móvil.</p>
      <ul className="space-y-2">
        {accounts.map((a) => (
          <AccountRow key={a.id} account={a} status={state.accounts[a.id]!.status} playing={state.status === "playing"} />
        ))}
      </ul>
    </div>
  );
}

function AccountRow({ account, status, playing }: { account: CaseAccount; status: AccountStatus; playing: boolean }) {
  const dispatch = useGame((g) => g.dispatch);
  const [confirming, setConfirming] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const info = STATUS[status];

  // El botón pulsado desaparece: el foco se queda en la fila para quien usa teclado.
  const finish = (action?: "BLOCK_ACCOUNT" | "SECURE_ACCOUNT") => {
    setConfirming(false);
    row.current?.focus();
    if (action) dispatch(action, account.id);
  };

  return (
    <li
      ref={row}
      tabIndex={-1}
      aria-label={account.name}
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border p-3 text-sm ${status === "blocked" ? "border-os-danger/60" : "border-os-border"}`}
    >
      <div className="min-w-36 flex-1">
        <p className="font-semibold">
          {account.name} <span className="font-mono text-xs font-normal text-os-muted">{account.id}</span>
        </p>
        <p className="text-xs text-os-muted">{account.role}</p>
      </div>
      <p className={`font-medium ${info.color}`}>
        <span aria-hidden="true">{info.icon} </span>
        {info.text}
      </p>
      {confirming ? (
        <div className="flex w-full flex-wrap items-center justify-end gap-2 border-t border-os-border pt-2">
          <p className="w-full sm:w-auto sm:flex-1">¿Seguro? Se quedará sin acceso.</p>
          <button type="button" onClick={() => finish()} className={secondaryButton}>
            Cancelar
          </button>
          <button type="button" autoFocus onClick={() => finish("BLOCK_ACCOUNT")} className="rounded-lg bg-os-danger px-3 py-1.5 font-semibold text-white hover:brightness-110">
            Sí, bloquear
          </button>
        </div>
      ) : status === "blocked" ? (
        <button type="button" disabled={!playing} onClick={() => finish("SECURE_ACCOUNT")} className={primaryButton}>
          Proteger y devolver
        </button>
      ) : (
        <button type="button" disabled={!playing} onClick={() => setConfirming(true)} className={secondaryButton}>
          Bloquear
        </button>
      )}
    </li>
  );
}

const primaryButton = "rounded-lg bg-os-accent px-3 py-1.5 text-sm font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50";
const secondaryButton = "rounded-lg border border-os-border px-3 py-1.5 text-sm hover:bg-os-text/10 disabled:opacity-50";
