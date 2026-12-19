import { type GameState, gadgetZone, hasDefaultPassword, intrusionStatus, isOutdated } from "@hle/engine";
import type { CaseData, CaseGadget } from "@hle/shared";
import { useEffect, useRef, useState } from "react";
import { useGame } from "../game/store.ts";

/**
 * Mapa de red (tomo 3): los aparatos de la oficina repartidos en dos redes. Se arrastran de una a otra con el ratón;
 * con el teclado o en el móvil, desde su ficha. La ficha enseña lo que diría el panel del router: quién es, quién lo dio
 * de alta, su versión, si tiene la contraseña de fábrica y con qué habla. Qué hacer con cada uno lo decide el jugador.
 */

type Zone = "office" | "guest";

const ICON: Record<CaseGadget["kind"], string> = { router: "📡", server: "🗄️", pc: "🖥️", printer: "🖨️", fryer: "🍟", tv: "📺", camera: "📷", coffee: "☕" };

export function LanApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const dispatch = useGame((g) => g.dispatch);
  const [selected, setSelected] = useState<string | null>(null);
  const [over, setOver] = useState<Zone | null>(null);
  if (!caseData?.lan || !state) return <p className="p-4 text-sm text-os-muted">No hay mapa de red en este nivel.</p>;
  const lan = caseData.lan;
  const router = lan.gadgets.find((g) => g.kind === "router");
  const inZone = (z: Zone) => lan.gadgets.filter((g) => g.kind !== "router" && gadgetZone(state, g) === z);
  const open = (id: string) => {
    setSelected(id);
    if (!state.lan?.inspected.includes(id) && state.status === "playing") dispatch("INSPECT_DEVICE", id);
  };
  const drop = (zone: Zone, id: string) => {
    setOver(null);
    const g = lan.gadgets.find((x) => x.id === id);
    if (!g || gadgetZone(state, g) === zone) return;
    dispatch(zone === "guest" ? "MOVE_TO_GUEST" : "MOVE_TO_OFFICE", id);
  };
  const gadget = lan.gadgets.find((g) => g.id === selected);
  const { warned, breachedAt } = intrusionStatus(caseData, state);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-os-surface text-os-text">
      {router && (
        <button type="button" onClick={() => open(router.id)} className="mx-3 mt-3 flex shrink-0 items-center gap-2 rounded-xl bg-black/25 px-3 py-2 text-left text-sm hover:bg-black/35">
          <span aria-hidden="true">{ICON.router}</span>
          <span className="font-semibold">{router.name}</span>
          <span className="text-xs text-os-muted">crea las dos redes · pulsa para ver su ficha</span>
        </button>
      )}
      {warned && (
        <p role="status" className="mx-3 mt-2 shrink-0 rounded-lg bg-os-danger/15 px-3 py-2 text-xs font-semibold text-os-danger ring-1 ring-os-danger/40">
          ⚠ {breachedAt !== null ? "Un aparato de la red de la oficina ha entrado en el servidor." : "Hay un aparato de la red de la oficina haciendo cosas raras."}
        </p>
      )}
      <p className="mx-3 mt-2 shrink-0 text-xs text-os-muted">Arrastra un aparato de una red a otra, o ábrelo para ver su ficha y moverlo desde ahí.</p>
      <div className="grid shrink-0 gap-3 p-3 sm:grid-cols-2">
        {(["office", "guest"] as const).map((zone) => (
          <section
            key={zone}
            aria-label={zone === "office" ? lan.officeLabel : lan.guestLabel}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(zone);
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => drop(zone, e.dataTransfer.getData("text/plain"))}
            className={`min-h-40 rounded-xl border-2 border-dashed p-2.5 transition-colors ${over === zone ? "border-sky-300 bg-sky-300/10" : zone === "office" ? "border-emerald-400/30 bg-emerald-400/5" : "border-amber-300/30 bg-amber-300/5"}`}
          >
            <h3 className={`mb-2 text-sm font-bold ${zone === "office" ? "text-emerald-300" : "text-amber-200"}`}>{zone === "office" ? lan.officeLabel : lan.guestLabel}</h3>
            <p className="mb-2 text-[11px] text-os-muted">{zone === "office" ? "Se ven entre ellos: ordenadores, servidor e impresora." : "Solo salen a Internet: no ven nada de la oficina."}</p>
            <ul className="grid gap-1.5">
              {inZone(zone).map((g) => (
                <li key={g.id}>
                  <GadgetCard state={state} g={g} active={selected === g.id} onOpen={() => open(g.id)} />
                </li>
              ))}
              {inZone(zone).length === 0 && <li className="py-3 text-center text-xs text-os-muted">Ningún aparato</li>}
            </ul>
          </section>
        ))}
      </div>
      {gadget && <Detail caseData={caseData} state={state} g={gadget} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Warnings({ state, g }: { state: GameState; g: CaseGadget }) {
  return (
    <>
      {hasDefaultPassword(state, g) && <span className="rounded-full bg-os-danger/20 px-1.5 py-0.5 text-[10px] font-semibold text-os-danger">⚠ Contraseña de fábrica</span>}
      {isOutdated(state, g) && <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">⬆ Actualización pendiente</span>}
    </>
  );
}

function GadgetCard({ state, g, active, onOpen }: { state: GameState; g: CaseGadget; active: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      draggable={state.status === "playing"}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", g.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onOpen}
      aria-label={`${g.name}: ver ficha`}
      className={`flex w-full cursor-grab items-start gap-2 rounded-lg px-2.5 py-2 text-left active:cursor-grabbing ${active ? "bg-sky-400/15 ring-1 ring-sky-400/50" : "bg-black/25 hover:bg-black/35"}`}
    >
      <span aria-hidden="true" className="text-xl leading-none">
        {ICON[g.kind]}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{g.name}</span>
        <span className="mt-1 flex flex-wrap gap-1">
          <Warnings state={state} g={g} />
        </span>
      </span>
    </button>
  );
}

function Detail({ caseData, state, g, onClose }: { caseData: CaseData; state: GameState; g: CaseGadget; onClose: () => void }) {
  const dispatch = useGame((x) => x.dispatch);
  const playing = state.status === "playing";
  const zone = gadgetZone(state, g);
  const lan = caseData.lan!;
  const btn = "rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50";
  const ref = useRef<HTMLElement>(null);
  // Al abrir una ficha, que se vea aunque quede por debajo de las redes.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [g.id]);
  return (
    <section ref={ref} aria-label={`Ficha de ${g.name}`} className="mx-3 mb-3 shrink-0 rounded-xl bg-black/30 p-3 ring-1 ring-white/10">
      <div className="flex items-start gap-2">
        <span aria-hidden="true" className="text-2xl leading-none">
          {ICON[g.kind]}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">{g.name}</h3>
          <p className="text-xs text-os-muted">En la {zone === "office" ? lan.officeLabel : lan.guestLabel}</p>
        </div>
        <button type="button" onClick={onClose} className="rounded px-2 text-xs text-os-muted hover:bg-white/10" aria-label="Cerrar la ficha">
          ✕
        </button>
      </div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-os-muted">Fabricante</dt>
        <dd>{g.vendor}</dd>
        <dt className="text-os-muted">Dado de alta por</dt>
        <dd className="font-mono">{g.addedBy}</dd>
        <dt className="text-os-muted">Versión</dt>
        <dd>
          {g.firmware}
          {isOutdated(state, g) ? <span className="text-amber-300"> · hay una nueva: {g.latest}</span> : g.latest && <span className="text-os-accent"> · actualizado a {g.latest}</span>}
        </dd>
        <dt className="text-os-muted">Contraseña</dt>
        <dd className={hasDefaultPassword(state, g) ? "font-semibold text-os-danger" : ""}>{hasDefaultPassword(state, g) ? "⚠ La de fábrica (admin / admin)" : g.defaultPassword ? "✔ Cambiada por una nueva" : "Propia"}</dd>
        <dt className="text-os-muted">Conexiones</dt>
        <dd>{g.traffic}</dd>
      </dl>
      {g.kind !== "router" && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {hasDefaultPassword(state, g) && (
            <button type="button" disabled={!playing} onClick={() => dispatch("CHANGE_DEVICE_PASSWORD", g.id)} className={`${btn} bg-os-danger/90 text-white hover:brightness-110`}>
              🔑 Poner contraseña nueva
            </button>
          )}
          {isOutdated(state, g) && (
            <button type="button" disabled={!playing} onClick={() => dispatch("UPDATE_DEVICE", g.id)} className={`${btn} bg-amber-400 text-neutral-900 hover:brightness-110`}>
              ⬆ Actualizar a {g.latest}
            </button>
          )}
          <button
            type="button"
            disabled={!playing}
            onClick={() => dispatch(zone === "office" ? "MOVE_TO_GUEST" : "MOVE_TO_OFFICE", g.id)}
            className={`${btn} border border-white/20 hover:bg-white/10`}
          >
            {zone === "office" ? "→ Mover a la red de invitados" : "← Mover a la red de la oficina"}
          </button>
        </div>
      )}
    </section>
  );
}
