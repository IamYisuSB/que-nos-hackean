import { timelineState, unplacedCards } from "@hle/engine";
import type { CaseTimelineCard } from "@hle/shared";
import { useState } from "react";
import { useGame } from "../game/store.ts";

/**
 * Investigación (tomo 3): ordenar lo que pasó. Las tarjetas no llevan hora: hay que buscarlas en el registro de Vigía.
 * Se arrastran a la línea o a descartadas, o se mueven con sus botones (teclado y móvil). Comprobar una línea mal hecha
 * resta y solo dice cuántas tarjetas están fuera de sitio.
 */

type Drop = { kind: "line"; before?: string } | { kind: "discard" } | { kind: "pool" };

export function TimelineApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const dispatch = useGame((g) => g.dispatch);
  const [over, setOver] = useState<string | null>(null);
  if (!caseData?.timeline || !state) return <p className="p-4 text-sm text-os-muted">No hay nada que investigar.</p>;
  const t = timelineState(state);
  const byId = (id: string) => caseData.timeline!.cards.find((c) => c.id === id)!;
  const pool = unplacedCards(caseData, state);
  const playing = state.status === "playing" && !t.solved;

  /** Suelta una tarjeta: a la línea (al final o antes de otra), a descartadas o de vuelta sin colocar. */
  const drop = (id: string, where: Drop) => {
    setOver(null);
    if (!playing || !byId(id)) return;
    if (where.kind === "discard") return t.discarded.includes(id) ? undefined : dispatch("TIMELINE_DISCARD", id);
    if (where.kind === "pool") return t.order.includes(id) || t.discarded.includes(id) ? dispatch("TIMELINE_REMOVE", id) : undefined;
    const from = t.order.indexOf(id);
    if (from < 0) dispatch("TIMELINE_ADD", id);
    if (where.before === id) return;
    const order = useGame.getState().state?.timeline?.order ?? [];
    const now = order.indexOf(id);
    // Encima de otra tarjeta: se pone delante. En el hueco libre de la línea: al final.
    const target = where.before ? order.indexOf(where.before) : order.length;
    const to = now < target ? target - 1 : target;
    for (let i = now; i > to; i--) dispatch("TIMELINE_UP", id);
    for (let i = now; i < to; i++) dispatch("TIMELINE_DOWN", id);
  };
  const zone = (key: string, where: Drop) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setOver(key);
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      drop(e.dataTransfer.getData("text/plain"), where);
    },
  });
  const ring = (key: string) => (over === key ? "ring-2 ring-sky-300" : "");

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-os-surface text-os-text">
      <div className="mx-3 mt-3 shrink-0 rounded-xl bg-os-accent/10 p-3 ring-1 ring-os-accent/40">
        <h2 className="text-base font-bold">🕵 Ordena solo lo que hizo el intruso</h2>
        <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm leading-snug">
          <li>
            En la <strong>línea</strong> van <strong>solo los pasos del intruso</strong>: desde que entra hasta que se va.
          </li>
          <li>
            Lo que hizo gente de la casa o el propio sistema (la copia de seguridad, alguien que guarda o inicia sesión…), a <strong>Descartadas</strong>.
          </li>
          <li>
            Las tarjetas no llevan hora: búscalas en el <strong>Registro de Vigía</strong> y ordénalas de lo primero a lo último.
          </li>
        </ol>
      </div>

      {t.solved && (
        <p role="status" className="mx-3 mt-2 shrink-0 rounded-lg bg-os-accent/15 px-3 py-2 text-sm font-semibold text-os-accent ring-1 ring-os-accent/50">
          ✔ Cronología resuelta. {caseData.timeline.solvedText}
        </p>
      )}

      {pool.length > 0 && (
        <section aria-label="Tarjetas sin colocar" {...zone("pool", { kind: "pool" })} className={`m-3 mb-0 shrink-0 rounded-xl bg-black/20 p-2.5 ${ring("pool")}`}>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-os-muted uppercase">Sin colocar ({pool.length})</h3>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {pool.map((c) => (
              <li key={c.id}>
                <Card card={c} draggable={playing}>
                  <Btn disabled={!playing} onClick={() => dispatch("TIMELINE_ADD", c.id)} label={`Poner en la línea: ${c.text}`}>
                    ＋ A la línea
                  </Btn>
                  <Btn disabled={!playing} onClick={() => dispatch("TIMELINE_DISCARD", c.id)} label={`Descartar: ${c.text}`}>
                    Descartar
                  </Btn>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Línea de tiempo" {...zone("line", { kind: "line" })} className={`m-3 mb-0 shrink-0 rounded-xl border-2 border-dashed border-sky-300/30 p-2.5 ${ring("line")}`}>
        <h3 className="mb-2 text-xs font-semibold tracking-wide text-sky-300 uppercase">Línea de tiempo · de lo primero a lo último</h3>
        {t.order.length === 0 ? (
          <p className="py-4 text-center text-xs text-os-muted">Arrastra aquí las tarjetas, o usa «＋ A la línea».</p>
        ) : (
          <ol className="relative grid gap-1.5 before:absolute before:top-2 before:bottom-2 before:left-[0.95rem] before:w-0.5 before:bg-sky-300/30">
            {t.order.map((id, i) => {
              const c = byId(id);
              return (
                <li key={id} {...zone(`at-${id}`, { kind: "line", before: id })} className={`relative flex items-start gap-2 rounded-lg ${ring(`at-${id}`)}`}>
                  <span className="z-10 grid size-8 shrink-0 place-items-center rounded-full bg-sky-400 text-sm font-black text-neutral-950">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Card card={c} draggable={playing}>
                      <Btn disabled={!playing || i === 0} onClick={() => dispatch("TIMELINE_UP", id)} label={`Subir: ${c.text}`}>
                        ↑
                      </Btn>
                      <Btn disabled={!playing || i === t.order.length - 1} onClick={() => dispatch("TIMELINE_DOWN", id)} label={`Bajar: ${c.text}`}>
                        ↓
                      </Btn>
                      <Btn disabled={!playing} onClick={() => dispatch("TIMELINE_REMOVE", id)} label={`Quitar de la línea: ${c.text}`}>
                        Quitar
                      </Btn>
                    </Card>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-label="Descartadas" {...zone("discard", { kind: "discard" })} className={`m-3 mb-0 shrink-0 rounded-xl bg-black/15 p-2.5 ${ring("discard")}`}>
        <h3 className="mb-2 text-xs font-semibold tracking-wide text-os-muted uppercase">Descartadas · no lo hizo el intruso</h3>
        {t.discarded.length === 0 ? (
          <p className="py-2 text-center text-xs text-os-muted">Ninguna.</p>
        ) : (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {t.discarded.map((id) => {
              const c = byId(id);
              return (
                <li key={id} className="opacity-75">
                  <Card card={c} draggable={playing}>
                    <Btn disabled={!playing} onClick={() => dispatch("TIMELINE_REMOVE", id)} label={`Devolver: ${c.text}`}>
                      Devolver
                    </Btn>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {!t.solved && (
        <div className="sticky bottom-0 mt-3 flex shrink-0 items-center justify-end gap-3 border-t border-os-border bg-os-surface px-3 py-2">
          <span className="text-xs text-os-muted">{pool.length > 0 ? `Faltan ${pool.length} por colocar` : "Todo colocado"}</span>
          <button type="button" disabled={state.status !== "playing"} onClick={() => dispatch("TIMELINE_CHECK")} className="rounded-lg bg-os-accent px-3 py-1.5 text-sm font-semibold text-neutral-900 hover:brightness-110 disabled:opacity-50">
            Comprobar cronología
          </button>
        </div>
      )}
    </div>
  );
}

function Card({ card, draggable, children }: { card: CaseTimelineCard; draggable: boolean; children: React.ReactNode }) {
  return (
    <div
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", card.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`rounded-lg bg-black/30 px-2.5 py-2 text-sm ring-1 ring-white/10 ${draggable ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <p>{card.text}</p>
      <div className="mt-1.5 flex flex-wrap justify-end gap-1.5">{children}</div>
    </div>
  );
}

function Btn({ onClick, disabled, label, children }: { onClick: () => void; disabled: boolean; label: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className="rounded-md border border-white/15 px-2 py-0.5 text-xs hover:bg-white/10 disabled:opacity-40">
      {children}
    </button>
  );
}
