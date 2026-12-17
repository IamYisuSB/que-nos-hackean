import { computeScore } from "@hle/engine";
import type { CaseSummary } from "@hle/shared";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../account/api.ts";
import { Finale } from "../game/Finale.tsx";
import { useGame } from "../game/store.ts";
import { useOs } from "../os/store.ts";

const formatDuration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)} min ${s % 60} s`;
};

/** Informe final: resultado, puntos, señales que había y qué se debería haber hecho. */
export function ReportApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const { restart, leave, playNext } = useGame.getState();
  const restarting = useGame((g) => g.restarting);
  const official = useGame((g) => g.official);
  const [replayFinale, setReplayFinale] = useState(false);
  const next = useNextCase(caseData?.slug, state?.status === "won");
  if (!caseData || !state) return null;
  if (state.status === "playing") return <p className="p-6 text-sm text-os-muted">El caso sigue en curso.</p>;

  const machine = state.machines[caseData.playerMachine]!;
  const won = state.status === "won";
  const headline = !won
    ? machine.status === "lost"
      ? "Caso perdido: los archivos no se pudieron recuperar"
      : "Caso sin resolver"
    : caseData.payments
      ? state.everScammed
        ? "Caso resuelto: el banco paró el pago a tiempo"
        : "¡Caso resuelto: no se ha llevado ni un euro!"
    : caseData.worm
      ? state.wormJumps.includes("server")
        ? "Caso resuelto, pero el gusano llegó al servidor"
        : state.wormJumps.length > 0
          ? "Caso resuelto: gusano eliminado"
          : "¡Caso resuelto: el gusano no llegó a saltar!"
    : caseData.access
      ? state.dataStolen
        ? "Caso resuelto, pero se llevaron datos"
        : "¡Caso resuelto: el intruso está fuera!"
    : !state.everInfected
      ? "¡Caso resuelto sin infecciones!"
      : machine.status === "recovered"
        ? "Caso resuelto: archivos recuperados"
        : "Caso resuelto: amenaza contenida a tiempo";
  // Manda la puntuación del servidor; la del navegador solo se enseña mientras llega.
  const score = official?.score ?? computeScore(caseData, state);

  return (
    <div className="space-y-5 p-5">
      <header className={`rounded-xl p-5 ${won ? "bg-os-accent/15" : "border border-os-danger/60 bg-os-danger/15"}`}>
        <p className="text-sm text-os-muted">{caseData.title}</p>
        <h3 className="mt-1 text-xl font-bold">
          <span aria-hidden="true">{won ? "🏆 " : "✖ "}</span>
          {headline}
        </h3>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <span>
            <span className="text-4xl font-black tabular-nums">{score}</span> <span className="text-os-muted">puntos</span>
          </span>
          <span className="text-sm text-os-muted">Tiempo: {formatDuration(state.elapsedMs)}</span>
        </p>
        <OfficialStatus />
        {next && (
          <button
            type="button"
            onClick={() => void playNext(next.slug)}
            disabled={restarting}
            className="mt-4 w-full rounded-lg bg-os-accent px-4 py-3 font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-60"
          >
            Pasar al nivel {next.difficulty}: {next.title} ▸
          </button>
        )}
        {next === null && <p className="mt-4 font-semibold">🎉 ¡Has completado el último nivel!</p>}
        {won && caseData.finale && (
          <button type="button" onClick={() => setReplayFinale(true)} className="mt-3 rounded-lg border border-os-border px-4 py-2 text-sm hover:bg-os-text/10">
            🎬 Ver el final otra vez
          </button>
        )}
        {replayFinale && createPortal(<Finale closeLabel="Volver al informe" onClose={() => setReplayFinale(false)} />, document.body)}
      </header>

      <section>
        <h4 className="mb-2 font-semibold">Cómo se calcula</h4>
        <ul className="space-y-1 text-sm">
          <ScoreRow reason="Puntuación inicial" delta={caseData.scoring.start} neutral />
          {state.scoreLog.map((e, i) => (
            <ScoreRow key={i} reason={e.reason} delta={e.delta} />
          ))}
        </ul>
      </section>

      <section>
        <h4 className="mb-2 font-semibold">Señales y pistas que había</h4>
        <ul className="space-y-1.5 text-sm">
          {caseData.signals.map((s) => {
            const found = state.signalsFound.includes(s.id);
            return (
              <li key={s.id} className="flex gap-2">
                <span aria-hidden="true" className={found ? "text-os-accent" : "text-os-danger"}>
                  {found ? "✔" : "✖"}
                </span>
                <span>
                  {s.text}
                  <span className={`ml-1 text-xs ${found ? "text-os-accent" : "text-os-muted"}`}>{found ? "(la viste)" : "(no la comprobaste)"}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h4 className="mb-2 font-semibold">Qué deberías hacer en un caso así</h4>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          {caseData.debrief.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>
      </section>

      {won && caseData.hackerTrace && (
        <section className="rounded-xl border border-os-border bg-os-surface-2 p-4 text-sm">
          <h4 className="mb-1 font-semibold">🕵️ Una pista del hacker</h4>
          <p>{caseData.hackerTrace}</p>
        </section>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-os-border pt-4">
        <button type="button" onClick={() => useOs.getState().closeAllWindows()} className="rounded-lg border border-os-border px-4 py-2 text-sm hover:bg-os-text/10">
          Cerrar
        </button>
        <button type="button" onClick={leave} className="rounded-lg border border-os-border px-4 py-2 text-sm hover:bg-os-text/10">
          Casos y ranking
        </button>
        <button type="button" onClick={() => void restart()} disabled={restarting} className={`rounded-lg px-4 py-2 text-sm disabled:opacity-60 ${next ? "border border-os-border hover:bg-os-text/10" : "bg-os-accent font-semibold text-os-accent-fg hover:brightness-110"}`}>
          ↻ Jugar otra vez
        </button>
      </div>
    </div>
  );
}

/** Caso siguiente: undefined si no se sabe (sin ganar o sin conexión) y null si este era el último. */
function useNextCase(slug: string | undefined, won: boolean): CaseSummary | null | undefined {
  const [next, setNext] = useState<CaseSummary | null>();
  useEffect(() => {
    setNext(undefined);
    if (!slug || !won) return;
    let cancelled = false;
    api
      .cases()
      .then((cases) => {
        const index = cases.findIndex((c) => c.slug === slug);
        if (!cancelled && index >= 0) setNext(cases[index + 1] ?? null);
      })
      .catch(() => {}); // Sin conexión queda el botón «Casos y ranking».
    return () => {
      cancelled = true;
    };
  }, [slug, won]);
  return next;
}

/** Dice si el servidor ya ha comprobado la partida (solo entonces cuenta para el ranking). */
function OfficialStatus() {
  const official = useGame((g) => g.official);
  const sync = useGame((g) => g.sync);
  const message = useGame((g) => g.syncMessage);
  const guest = useGame((g) => g.guestRun !== null);
  if (guest) return <p className="mt-2 text-sm text-os-muted">Juegas sin cuenta: esta puntuación no sale en el ranking.</p>;
  const text = official
    ? "✔ Puntuación comprobada por el servidor: cuenta para el ranking."
    : sync === "blocked"
      ? `⚠ No cuenta para el ranking: ${message ?? "el servidor no la ha aceptado."}`
      : sync === "offline"
        ? "⚠ Sin conexión. Se volverá a intentar sola; no cierres la pestaña."
        : "Comprobando la puntuación en el servidor…";
  return (
    <p role="status" className={`mt-2 text-sm ${!official && (sync === "blocked" || sync === "offline") ? "font-medium text-os-danger" : "text-os-muted"}`}>
      {text}
    </p>
  );
}

function ScoreRow({ reason, delta, neutral }: { reason: string; delta: number; neutral?: boolean }) {
  const color = neutral ? "" : delta >= 0 ? "text-os-accent" : "text-os-danger";
  return (
    <li className="flex justify-between gap-4 border-b border-os-border/60 py-1">
      <span>{reason}</span>
      <span className={`font-semibold tabular-nums ${color}`}>{neutral ? delta : delta > 0 ? `+${delta}` : delta}</span>
    </li>
  );
}
