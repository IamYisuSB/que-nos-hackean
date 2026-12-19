import type { GameState } from "@hle/engine";
import type { CaseData, CaseTicket } from "@hle/shared";
import { useState } from "react";
import { Avatar } from "../game/Avatar.tsx";
import { useGame } from "../game/store.ts";

/**
 * Tickets de soporte (tomo 3): el trabajo de Alex llega aquí, no por el chat. Cada ticket cuenta un síntoma,
 * no la causa: hay que investigar en las demás apps y volver a cerrarlo. Si aún no está resuelto, quien lo abrió lo dice.
 */

const PRIORITY: Record<CaseTicket["priority"], { label: string; className: string }> = {
  alta: { label: "Alta", className: "bg-os-danger/20 text-os-danger ring-os-danger/50" },
  media: { label: "Media", className: "bg-amber-400/15 text-amber-300 ring-amber-400/40" },
  baja: { label: "Baja", className: "bg-os-text/10 text-os-muted ring-os-border" },
};

/** Número de ticket como en una mesa de ayuda de verdad. */
const ticketNumber = (c: CaseData, id: string) => 1040 + (c.tickets?.findIndex((t) => t.id === id) ?? 0);

export function TicketsApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const [openId, setOpenId] = useState<string | null>(null);

  if (!caseData?.tickets || !state) return <p className="p-4 text-sm text-os-muted">No hay tickets.</p>;
  // Los que han llegado, primero los abiertos y, dentro, los más nuevos.
  const arrived = caseData.tickets
    .filter((t) => state.tickets[t.id])
    .sort((a, b) => Number(state.tickets[a.id]!.closed) - Number(state.tickets[b.id]!.closed) || state.tickets[b.id]!.openedAt - state.tickets[a.id]!.openedAt);
  const open = arrived.filter((t) => !state.tickets[t.id]!.closed).length;
  const selected = arrived.find((t) => t.id === openId) ?? null;

  return (
    <div className="flex h-full min-h-0">
      <aside className={`min-h-0 w-full shrink-0 flex-col border-os-border sm:flex sm:w-64 sm:border-r ${selected ? "hidden" : "flex"}`}>
        <div className="flex items-baseline justify-between border-b border-os-border px-3 py-2.5">
          <h2 className="text-sm font-bold">Bandeja de soporte</h2>
          <p className="text-xs text-os-muted">
            {open} abierto{open === 1 ? "" : "s"}
          </p>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {arrived.map((t) => (
            <li key={t.id}>
              <TicketRow caseData={caseData} ticket={t} state={state} active={t.id === selected?.id} onOpen={() => setOpenId(t.id)} />
            </li>
          ))}
        </ul>
      </aside>
      <section className={`min-h-0 min-w-0 flex-1 flex-col ${selected ? "flex" : "hidden sm:flex"}`}>
        {selected ? (
          <TicketDetail caseData={caseData} state={state} ticket={selected} onBack={() => setOpenId(null)} />
        ) : (
          <div className="grid flex-1 place-items-center p-6 text-center text-sm text-os-muted">
            <p>
              Elige un ticket. <br />
              Investiga en las demás apps y vuelve para cerrarlo.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function TicketRow({ caseData, ticket, state, active, onOpen }: { caseData: CaseData; ticket: CaseTicket; state: GameState; active: boolean; onOpen: () => void }) {
  const closed = state.tickets[ticket.id]!.closed;
  const from = caseData.characters.find((ch) => ch.id === ticket.from);
  const priority = PRIORITY[ticket.priority];
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active || undefined}
      className={`mb-1 w-full rounded-lg border-l-4 px-2.5 py-2 text-left transition-colors ${active ? "bg-os-accent/15" : "hover:bg-os-text/5"} ${closed ? "border-transparent opacity-60" : ticket.priority === "alta" ? "border-os-danger" : ticket.priority === "media" ? "border-amber-400" : "border-os-border"}`}
    >
      <div className="flex items-center gap-2 text-[11px] text-os-muted">
        <span className="font-mono">#{ticketNumber(caseData, ticket.id)}</span>
        <span className={`rounded px-1.5 py-px font-semibold ring-1 ${priority.className}`}>{priority.label}</span>
        <span className="ml-auto">{closed ? "✔ Cerrado" : "Abierto"}</span>
      </div>
      <p className={`mt-1 text-sm leading-snug ${closed ? "line-through decoration-os-muted/60" : "font-semibold"}`}>{ticket.subject}</p>
      <p className="mt-0.5 truncate text-xs text-os-muted">{from?.name ?? ticket.from}</p>
    </button>
  );
}

function TicketDetail({ caseData, state, ticket, onBack }: { caseData: CaseData; state: GameState; ticket: CaseTicket; onBack: () => void }) {
  const dispatch = useGame((g) => g.dispatch);
  const ticketState = state.tickets[ticket.id]!;
  const from = caseData.characters.find((ch) => ch.id === ticket.from);
  const name = from?.name ?? ticket.from;
  const priority = PRIORITY[ticket.priority];
  const playing = state.status === "playing";
  const chosen = ticket.replies?.filter((r) => ticketState.replies.includes(r.id)) ?? [];
  const pendingReplies = ticket.replies?.filter((r) => !ticketState.replies.includes(r.id)) ?? [];

  return (
    <>
      <header className="shrink-0 border-b border-os-border px-4 py-3">
        <button type="button" onClick={onBack} className="mb-2 text-xs font-semibold text-os-accent sm:hidden">
          ← Todos los tickets
        </button>
        <div className="flex flex-wrap items-center gap-2 text-xs text-os-muted">
          <span className="font-mono">#{ticketNumber(caseData, ticket.id)}</span>
          <span className={`rounded px-1.5 py-px font-semibold ring-1 ${priority.className}`}>Prioridad {priority.label.toLowerCase()}</span>
          <span>· {ticket.openedAt}</span>
          <span className={`ml-auto rounded-full px-2 py-0.5 font-semibold ${ticketState.closed ? "bg-os-accent/20 text-os-accent" : "bg-os-text/10"}`}>{ticketState.closed ? "✔ Cerrado" : "Abierto"}</span>
        </div>
        <h3 className="mt-1.5 text-base leading-snug font-bold">{ticket.subject}</h3>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        <Post who={ticket.from} name={name} role={from?.role}>
          {ticket.body}
        </Post>
        {chosen.map((r) => (
          <div key={r.id} className="space-y-3">
            <Post who="alex" name="Tú" mine>
              {r.text}
            </Post>
            <Post who={ticket.from} name={name}>
              {r.answer}
            </Post>
          </div>
        ))}
        {ticketState.closed && ticket.thanks && (
          <Post who={ticket.from} name={name}>
            {ticket.thanks}
          </Post>
        )}
      </div>

      {!ticketState.closed && (
        <footer className="shrink-0 border-t border-os-border bg-os-surface-2/50 p-3">
          {ticket.replies ? (
            <>
              <p className="mb-2 text-xs font-semibold text-os-muted">Contestar:</p>
              <div className="grid gap-1.5">
                {pendingReplies.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    disabled={!playing}
                    onClick={() => dispatch("TICKET_REPLY", r.id)}
                    className="rounded-lg border border-os-border bg-os-surface px-3 py-2 text-left text-sm hover:border-os-accent hover:bg-os-accent/10 disabled:opacity-50"
                  >
                    {r.text}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-40 flex-1 text-xs text-os-muted">Cuando esté arreglado de verdad, ciérralo. Si no, {name.split(" ")[0]} te lo dirá.</p>
              <button
                type="button"
                disabled={!playing}
                onClick={() => dispatch("CLOSE_TICKET", ticket.id)}
                className="rounded-lg bg-os-accent px-3 py-2 text-sm font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50"
              >
                Marcar como resuelto
              </button>
            </div>
          )}
        </footer>
      )}
    </>
  );
}

function Post({ who, name, role, mine, children }: { who: string; name: string; role?: string | undefined; mine?: boolean; children: string }) {
  return (
    <article className={`flex gap-2.5 ${mine ? "flex-row-reverse" : ""}`}>
      <Avatar id={who} name={name} className="size-8" />
      <div className={`min-w-0 max-w-[85%] rounded-xl border px-3 py-2 ${mine ? "border-os-accent/40 bg-os-accent/10" : "border-os-border bg-os-surface-2"}`}>
        <p className="text-xs text-os-muted">
          <b className="text-os-text">{name}</b>
          {role && ` · ${role}`}
        </p>
        <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-line">{children}</p>
      </div>
    </article>
  );
}
