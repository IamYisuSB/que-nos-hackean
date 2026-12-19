import { connectedNetwork, type GameState, portalPending, wifiState } from "@hle/engine";
import type { CaseData, CaseWifiNetwork } from "@hle/shared";
import { useState } from "react";
import { useGame } from "../game/store.ts";

/**
 * Wi‑Fi y VPN (tomo 3): las redes que ve el portátil y la VPN de la empresa. Enseña lo que enseñaría un portátil de
 * verdad (nombre, señal, seguridad y aparato que la emite): decidir cuál es la buena es cosa del jugador.
 * El portal de la red falsa es de mentira: los campos vienen rellenos y no se escribe nada.
 */

export function WifiApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  if (!caseData?.wifi || !state) return <p className="p-4 text-sm text-os-muted">No hay wifi en este nivel.</p>;
  const net = connectedNetwork(caseData, state);
  // Las de más señal primero, como en cualquier portátil.
  const networks = [...caseData.wifi.networks].sort((a, b) => b.signal - a.signal);
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-os-surface text-os-text">
      <Status caseData={caseData} state={state} net={net} />
      {net && portalPending(caseData, state) && <Portal caseData={caseData} state={state} net={net} />}
      <section className="shrink-0 p-3">
        <h3 className="mb-2 text-xs font-semibold tracking-wide text-os-muted uppercase">Redes cercanas</h3>
        <ul className="space-y-1.5">
          {networks.map((n) => (
            <NetworkRow key={n.id} state={state} n={n} connected={net?.id === n.id} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function Status({ caseData, state, net }: { caseData: CaseData; state: GameState; net: CaseWifiNetwork | undefined }) {
  const dispatch = useGame((g) => g.dispatch);
  const w = wifiState(state);
  const playing = state.status === "playing";
  return (
    <section className="grid shrink-0 gap-2 border-b border-os-border p-3 sm:grid-cols-2">
      <div className="rounded-xl bg-black/20 p-3">
        <p className="text-[11px] text-os-muted">Conexión</p>
        {net ? (
          <>
            <p className="mt-0.5 flex items-center gap-2 font-semibold">
              <Bars signal={net.signal} />
              {net.ssid}
            </p>
            <p className={`mt-1 text-xs ${portalPending(caseData, state) ? "text-amber-300" : "text-os-muted"}`}>
              {portalPending(caseData, state) ? "⚠ Sin Internet: la red pide iniciar sesión" : net.security === "open" ? "Abierta: lo que envíes viaja sin cifrar" : "Protegida con clave (WPA2)"}
            </p>
          </>
        ) : (
          <p className="mt-0.5 font-semibold text-os-muted">Sin conexión</p>
        )}
      </div>
      <div className={`rounded-xl p-3 ${w.vpn ? "bg-os-accent/15 ring-1 ring-os-accent/50" : "bg-black/20"}`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] text-os-muted">{caseData.wifi!.vpnName}</p>
            <p className={`mt-0.5 font-semibold ${w.vpn ? "text-os-accent" : ""}`}>{w.vpn ? "🛡 VPN activa" : "VPN desactivada"}</p>
          </div>
          <button
            type="button"
            disabled={!playing}
            onClick={() => dispatch(w.vpn ? "VPN_OFF" : "VPN_ON")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${w.vpn ? "border border-os-border hover:bg-white/10" : "bg-os-accent text-neutral-900 hover:brightness-110"}`}
          >
            {w.vpn ? "Desactivar" : "Activar"}
          </button>
        </div>
        <p className="mt-1 text-xs text-os-muted">{w.vpn ? "Todo lo que envías va cifrado hasta la oficina, aunque la red sea de otros." : "En una red que no es de la empresa, actívala siempre."}</p>
      </div>
    </section>
  );
}

/** La página que abre la red al conectarse. Si es la falsa, pide la cuenta del trabajo: es lo que busca el atacante. */
function Portal({ caseData, state, net }: { caseData: CaseData; state: GameState; net: CaseWifiNetwork }) {
  const dispatch = useGame((g) => g.dispatch);
  const portal = net.portal!;
  const user = caseData.access?.accounts.find((a) => a.id === portal.account);
  return (
    <section className="m-3 mb-0 shrink-0 overflow-hidden rounded-xl border border-amber-400/40 bg-white text-neutral-800">
      <div className="flex items-center gap-2 bg-neutral-200 px-3 py-1.5 font-mono text-[11px]">
        <span className="rounded bg-os-danger/90 px-1.5 py-0.5 font-sans font-semibold text-white">⚠ No seguro</span>
        <span className="truncate">http://portal.wifi-gratis.test/login</span>
      </div>
      <div className="space-y-2 p-4">
        <p className="text-lg font-black">{portal.title}</p>
        <p className="text-sm">{portal.text}</p>
        <div className="grid gap-1.5 text-sm">
          <span className="rounded border border-neutral-300 bg-neutral-50 px-2 py-1 font-mono">{user ? `${user.id}@croquetas.example` : portal.account}</span>
          <span className="rounded border border-neutral-300 bg-neutral-50 px-2 py-1 font-mono" aria-label="Contraseña, ya rellenada por el navegador">
            ••••••••••
          </span>
          {user?.mfa && <span className="rounded border border-neutral-300 bg-neutral-50 px-2 py-1 font-mono">Código del móvil: 482 913</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" disabled={state.status !== "playing"} onClick={() => dispatch("PORTAL_LOGIN", net.id)} className="rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50">
            Iniciar sesión y navegar
          </button>
          <span className="text-[11px] text-neutral-500">El navegador ha rellenado tu cuenta del trabajo.</span>
        </div>
      </div>
    </section>
  );
}

function NetworkRow({ state, n, connected }: { state: GameState; n: CaseWifiNetwork; connected: boolean }) {
  const dispatch = useGame((g) => g.dispatch);
  const [open, setOpen] = useState(false);
  const w = wifiState(state);
  const playing = state.status === "playing";
  const reported = w.reported.includes(n.id);
  const toggle = () => {
    if (!open && !w.inspected.includes(n.id) && playing) dispatch("INSPECT_NETWORK", n.id);
    setOpen(!open);
  };
  return (
    <li className={`rounded-xl px-3 py-2 ${connected ? "bg-sky-400/10 ring-1 ring-sky-400/40" : "bg-black/20"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Bars signal={n.signal} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-all">{n.ssid}</p>
          <p className="text-xs text-os-muted">
            {n.security === "wpa2" ? "🔒 Protegida" : "🔓 Abierta"}
            {connected && " · Conectado"}
            {reported && " · ⚑ Avisada"}
          </p>
        </div>
        <button type="button" aria-expanded={open} onClick={toggle} className="rounded-lg border border-os-border px-2.5 py-1 text-xs hover:bg-white/10">
          {open ? "Ocultar" : "Detalles"}
        </button>
        {connected ? (
          <button type="button" disabled={!playing} onClick={() => dispatch("WIFI_DISCONNECT")} className="rounded-lg border border-os-border px-2.5 py-1 text-xs hover:bg-white/10 disabled:opacity-50">
            Desconectar
          </button>
        ) : (
          <button type="button" disabled={!playing} onClick={() => dispatch("WIFI_CONNECT", n.id)} className="rounded-lg bg-sky-500 px-2.5 py-1 text-xs font-semibold text-neutral-950 hover:brightness-110 disabled:opacity-50">
            Conectar
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 border-t border-white/10 pt-2 text-xs">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-os-muted">Seguridad</dt>
            <dd>{n.security === "wpa2" ? "WPA2: pide clave y cifra lo que envías" : "Ninguna: cualquiera cerca puede ver lo que envías"}</dd>
            <dt className="text-os-muted">Emitida por</dt>
            <dd className="font-mono">{n.emitter}</dd>
            <dt className="text-os-muted">Señal</dt>
            <dd>{["", "Débil", "Regular", "Buena", "Excelente"][n.signal]}</dd>
          </dl>
          <p className="mt-2 text-os-muted">{n.detail}</p>
          <div className="mt-2 text-right">
            {reported ? (
              <span className="font-semibold text-amber-300">⚑ Ya has avisado al bar de esta red</span>
            ) : (
              <button type="button" disabled={!playing} onClick={() => dispatch("REPORT_NETWORK", n.id)} className="rounded-lg border border-amber-400/50 px-2.5 py-1 text-amber-300 hover:bg-amber-400/10 disabled:opacity-50">
                ⚑ Avisar al bar: esta red es falsa
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** Barras de señal, de 1 a 4. */
function Bars({ signal }: { signal: number }) {
  return (
    <span className="flex h-4 items-end gap-0.5" role="img" aria-label={`Señal ${signal} de 4`}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={`w-1 rounded-sm ${i <= signal ? "bg-sky-300" : "bg-white/15"}`} style={{ height: `${i * 25}%` }} />
      ))}
    </span>
  );
}
