import { type Health, healthSchema } from "@hle/shared";
import { useEffect, useState } from "react";

type HealthState = { kind: "loading" } | { kind: "ready"; health: Health } | { kind: "error" };

/** Página provisional de la Fase 0: comprueba que la web habla con la API y la API con la base de datos. */
export function App() {
  const [state, setState] = useState<HealthState>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal })
      .then((res) => res.json())
      .then((json) => setState({ kind: "ready", health: healthSchema.parse(json) }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: "error" });
      });
    return () => controller.abort();
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center bg-brand-900 p-6 text-brand-50">
      <div className="w-full max-w-md rounded-2xl border border-brand-500/40 bg-black/30 p-8 shadow-xl">
        <p className="text-sm tracking-widest text-brand-400 uppercase">Croquetas Digitales OS</p>
        <h1 className="mt-2 text-3xl font-bold">Hackea la empresa</h1>
        <p className="mt-1 text-brand-50/70">Fase 0: comprobación del sistema</p>
        <ul className="mt-6 space-y-2">
          <StatusRow label="API" state={state.kind === "loading" ? "loading" : state.kind === "error" ? "down" : "up"} />
          <StatusRow
            label="Base de datos"
            state={state.kind === "loading" ? "loading" : state.kind === "ready" ? state.health.database : "down"}
          />
        </ul>
        {state.kind === "ready" && <p className="mt-6 text-xs text-brand-50/50">Versión {state.health.version}</p>}
      </div>
    </main>
  );
}

function StatusRow({ label, state }: { label: string; state: "loading" | "up" | "down" }) {
  // Nunca solo color: cada estado lleva icono y texto.
  const view = {
    loading: { icon: "…", text: "Comprobando", className: "text-brand-50/70" },
    up: { icon: "✔", text: "Funciona", className: "text-brand-400" },
    down: { icon: "✖", text: "Sin conexión", className: "text-danger-500" },
  }[state];

  return (
    <li className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-3">
      <span>{label}</span>
      <span className={`font-medium ${view.className}`}>
        <span aria-hidden="true">{view.icon}</span> {view.text}
      </span>
    </li>
  );
}
