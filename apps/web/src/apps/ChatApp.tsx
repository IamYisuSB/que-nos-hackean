import { computeScore } from "@hle/engine";
import type { StickerId } from "@hle/shared";
import { useEffect, useRef, useState } from "react";
import pacoUrl from "../assets/paco.webp";
import { Sticker } from "../game/Sticker.tsx";
import { useGame } from "../game/store.ts";
import { useMediaQuery } from "../os/hooks.ts";

const TYPE_SPEED_MS = 22;

/**
 * Chat con el jefe. Al empezar, explica el caso paso a paso (como el tutorial de un juego).
 * Después reacciona a lo que haces, da pistas y muestra los objetivos y los puntos.
 */
export function ChatApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const briefingStep = useGame((g) => g.briefingStep);
  const briefingDone = useGame((g) => g.briefingDone);
  const { nextBriefingStep, skipBriefing, dispatch, markMessagesRead } = useGame.getState();
  const [typing, setTyping] = useState(true);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const messageCount = state?.messages.length ?? 0;
  useEffect(() => {
    markMessagesRead();
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [briefingStep, messageCount, typing, markMessagesRead]);

  if (!caseData || !state) return <p className="p-4 text-sm text-os-muted">No hay ninguna partida en curso.</p>;

  const boss = caseData.characters[0]!;
  const nameOf = (id: string) => caseData.characters.find((c) => c.id === id)?.name ?? id;
  const playing = state.status === "playing";
  const isLastStep = briefingStep === caseData.briefing.length - 1;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-os-border px-4 py-2.5">
        <Avatar id={boss.id} name={boss.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{boss.name}</p>
          <p className="text-xs text-os-muted">{boss.role} · en línea</p>
        </div>
        <p className="rounded-full bg-os-surface-2 px-3 py-1 text-sm font-semibold tabular-nums" aria-label={`Puntos: ${computeScore(caseData, state)}`}>
          🏅 {computeScore(caseData, state)}
        </p>
      </header>

      {/* `relative`: los textos sr-only son absolutos; sin esto se salen de la lista y la ventana se puede bajar de más. */}
      <ol className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4" aria-label="Conversación" aria-live="polite">
        <li className="text-center text-xs text-os-muted">Caso: {caseData.title}</li>
        {caseData.briefing.slice(0, briefingStep + 1).map((line, i) => (
          // El sticker llega cuando el jefe termina de escribir.
          <Bubble key={`b${i}`} from={nameOf(line.from)} sticker={i < briefingStep || briefingDone || !typing ? line.sticker : undefined}>
            {i === briefingStep && !briefingDone ? (
              <TypedText key={i} text={line.text} onDone={() => setTyping(false)} onStart={() => setTyping(true)} />
            ) : (
              line.text
            )}
          </Bubble>
        ))}
        {state.messages.map((m, i) => (
          <Bubble key={`m${i}`} from={nameOf(m.from)} sticker={m.sticker}>
            {m.text}
          </Bubble>
        ))}
        <div ref={bottomRef} />
      </ol>

      <footer className="border-t border-os-border p-3">
        {!briefingDone ? (
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={skipBriefing} className="rounded-md px-2 py-1 text-xs text-os-muted hover:bg-os-text/10 hover:text-os-text">
              Saltar introducción
            </button>
            <span className="text-xs text-os-muted tabular-nums">
              {briefingStep + 1} / {caseData.briefing.length}
            </span>
            <button
              type="button"
              onClick={nextBriefingStep}
              disabled={typing}
              autoFocus
              className="rounded-lg bg-os-accent px-4 py-2 text-sm font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50"
            >
              {isLastStep ? "¡Entendido!" : "Siguiente ▸"}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <section aria-label="Objetivos">
              <p className="mb-1 text-xs font-semibold tracking-wider text-os-muted uppercase">Objetivos</p>
              <ul className="space-y-1 text-sm">
                {caseData.objectives.map((o) => (
                  <Objective key={o.id} done={state.objectivesDone.includes(o.id)} text={o.text} />
                ))}
              </ul>
              <p className="mt-1 text-xs text-os-muted">🛡 Regla de la casa: el equipo tiene que acabar a salvo.</p>
            </section>

            {playing &&
              (confirmFinish ? (
                <div role="alertdialog" aria-label="Confirmar fin del caso" className="rounded-lg border border-os-danger/50 bg-os-danger/10 p-2 text-sm">
                  <p>Si los objetivos no están cumplidos, contará como derrota. ¿Terminar el caso?</p>
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" autoFocus onClick={() => setConfirmFinish(false)} className="rounded-md border border-os-border px-3 py-1 hover:bg-os-text/10">
                      Seguir jugando
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmFinish(false);
                        dispatch("FINISH");
                      }}
                      className="rounded-md bg-os-danger px-3 py-1 font-medium text-white"
                    >
                      Terminar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => dispatch("USE_HINT")}
                    className="flex-1 rounded-lg bg-os-accent px-3 py-2 text-sm font-semibold text-os-accent-fg hover:brightness-110"
                  >
                    💡 Pedir pista ({caseData.scoring.hint})
                  </button>
                  <button type="button" onClick={() => setConfirmFinish(true)} className="rounded-lg border border-os-border px-3 py-2 text-sm hover:bg-os-text/10">
                    Terminar caso
                  </button>
                </div>
              ))}
          </div>
        )}
      </footer>
    </div>
  );
}

/** Fotos de perfil por id de personaje. Quien no tenga foto sale con sus iniciales. */
const PHOTOS: Record<string, string> = { paco: pacoUrl };

function Avatar({ id, name }: { id: string; name: string }) {
  const photo = PHOTOS[id];
  if (photo) return <img src={photo} alt="" draggable={false} className="size-12 shrink-0 rounded-full object-cover ring-2 ring-os-accent/60" />;

  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <div className="grid size-12 shrink-0 place-items-center rounded-full bg-[oklch(0.68_0.16_300)] font-bold text-white" aria-hidden="true">
      {initials}
    </div>
  );
}

function Bubble({ from, sticker, children }: { from: string; sticker?: StickerId | undefined; children: React.ReactNode }) {
  return (
    <li className="max-w-[90%] self-start">
      <div className="animate-pop-in w-fit whitespace-pre-line rounded-2xl rounded-tl-sm bg-os-surface-2 px-3.5 py-2 text-sm leading-relaxed">
        <span className="sr-only">{from}: </span>
        {children}
      </div>
      {sticker && <Sticker id={sticker} className="sticker-in mt-2 w-44" />}
    </li>
  );
}

function Objective({ done, text }: { done: boolean; text: string }) {
  return (
    <li className={`flex gap-2 ${done ? "text-os-muted line-through" : ""}`}>
      <span aria-hidden="true" className={done ? "text-os-accent" : ""}>
        {done ? "✔" : "☐"}
      </span>
      <span>
        {text}
        <span className="sr-only">{done ? " (hecho)" : " (pendiente)"}</span>
      </span>
    </li>
  );
}

/** Texto que se va escribiendo letra a letra. Un clic lo completa. Sin animación si el usuario lo prefiere. */
function TypedText({ text, onStart, onDone }: { text: string; onStart: () => void; onDone: () => void }) {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [shown, setShown] = useState(reducedMotion ? text.length : 0);
  // Guardamos los avisos en refs para llamarlos una sola vez (al empezar y al terminar), aunque cambien entre renders.
  const callbacks = useRef({ onStart, onDone });
  callbacks.current = { onStart, onDone };
  const finished = shown >= text.length;

  useEffect(() => {
    callbacks.current.onStart();
  }, []);

  useEffect(() => {
    if (finished) {
      callbacks.current.onDone();
      return;
    }
    const t = setTimeout(() => setShown((n) => n + 1), TYPE_SPEED_MS);
    return () => clearTimeout(t);
  }, [shown, finished]);

  return (
    <span onClick={() => setShown(text.length)} className="cursor-pointer">
      <span aria-hidden={!finished}>{text.slice(0, shown)}</span>
      {!finished && <span className="sr-only">{text}</span>}
    </span>
  );
}
