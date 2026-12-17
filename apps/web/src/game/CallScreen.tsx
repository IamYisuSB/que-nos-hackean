import { callTranscript, findCall, pendingReplies } from "@hle/engine";
import type { CaseCallLine } from "@hle/shared";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useSettings } from "../os/settings.ts";
import { Avatar } from "./Avatar.tsx";
import { startRingtone } from "./ringtone.ts";
import { useGame } from "./store.ts";
import { TypedText } from "./TypedText.tsx";

/** Pausa tras cada frase, según lo larga que sea, para que dé tiempo a leerla. */
const readingPause = (text: string) => 900 + text.length * 25;

/**
 * Introducción en forma de llamada: suena, contestas y la conversación se transcribe en directo.
 * El tiempo del caso no corre hasta colgar.
 */
export function CallScreen() {
  const caseData = useGame((g) => g.caseData)!;
  const endCall = useGame((g) => g.endCall);
  const lines = caseData.briefing;
  return (
    <CallView callerId={lines[0]!.from} lines={lines} incoming>
      {({ finished }) => (
        <button type="button" autoFocus onClick={endCall} className={finished ? hangUpButton : plainButton}>
          {finished ? "Colgar y empezar" : "Saltar llamada"}
        </button>
      )}
    </CallView>
  );
}

/** Llamada durante la partida. La conversación sale del motor; en algunas hay que elegir qué contestar. */
export function GameCallScreen() {
  const caseData = useGame((g) => g.caseData)!;
  const call = useGame((g) => g.state?.call);
  const dispatch = useGame((g) => g.dispatch);
  const definition = call && findCall(caseData, call.id);
  if (!call || !definition) return null;
  const replies = pendingReplies(caseData, call);

  return (
    <CallView callerId={definition.with} lines={callTranscript(caseData, call)} incoming={call.incoming}>
      {({ finished, showAll }) =>
        !finished ? (
          <button type="button" onClick={showAll} className={plainButton}>
            Ver todo
          </button>
        ) : replies.length > 0 ? (
          <div role="group" aria-label="Qué contestas" className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-os-muted uppercase">¿Qué contestas?</p>
            {replies.map((r) => (
              <button
                key={r.id}
                type="button"
                disabled={call.replies.includes(r.id)}
                onClick={() => dispatch("REPLY", r.id)}
                className="w-full rounded-xl border border-os-border px-4 py-2.5 text-left text-sm hover:border-os-accent hover:bg-os-accent/10 disabled:line-through disabled:opacity-40"
              >
                {r.text}
              </button>
            ))}
          </div>
        ) : (
          <button type="button" autoFocus onClick={() => dispatch("HANG_UP", call.id)} className={hangUpButton}>
            Colgar
          </button>
        )
      }
    </CallView>
  );
}

interface FooterState {
  /** Ya se ha leído todo lo que hay. */
  finished: boolean;
  showAll: () => void;
}

/** Pantalla de llamada: si entra, primero suena; después se transcribe frase a frase. Puede recibir más frases por el camino. */
function CallView({ callerId, lines, incoming, children }: { callerId: string; lines: CaseCallLine[]; incoming: boolean; children: (state: FooterState) => ReactNode }) {
  const characters = useGame((g) => g.caseData)!.characters;
  const sound = useSettings((s) => s.sound);
  const setSound = useSettings((s) => s.setSound);
  const [answered, setAnswered] = useState(!incoming);
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);

  const caller = characters.find((c) => c.id === callerId) ?? characters[0]!;
  const speaker = (id: string) => characters.find((c) => c.id === id) ?? caller;
  const current = lines[step]!;
  const finished = typed && step === lines.length - 1;

  useEffect(() => {
    if (!answered && sound) return startRingtone();
  }, [answered, sound]);

  const onStart = useCallback(() => setTyped(false), []);
  const onDone = useCallback(() => setTyped(true), []);
  const goTo = (next: number) => {
    setTyped(false);
    setStep(next);
  };

  // La conversación avanza sola, como una llamada de verdad.
  useEffect(() => {
    if (!answered || !typed || finished) return;
    const t = setTimeout(() => goTo(step + 1), readingPause(current.text));
    return () => clearTimeout(t);
  }, [answered, typed, finished, step, current.text]);

  // Siempre a la vista la última frase.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [step, typed]);

  return (
    <div className="fixed inset-0 z-[9500] grid place-items-center bg-black/65 p-3 backdrop-blur-sm select-none">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={answered ? `En llamada con ${caller.name}` : `Llamada entrante de ${caller.name}`}
        className="animate-pop-in flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-os-border bg-os-surface text-os-text shadow-2xl"
      >
        {answered ? (
          <>
            <header className="flex items-center gap-3 border-b border-os-border px-5 py-3">
              <Avatar id={caller.id} name={caller.name} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-semibold">{caller.name}</h2>
                <p className="text-xs text-os-muted">📞 Transcripción en directo</p>
              </div>
              <CallTimer />
            </header>
            <ol ref={listRef} className="relative min-h-24 flex-1 space-y-3 overflow-y-auto p-5 sm:h-80 sm:flex-initial" aria-label="Transcripción de la llamada" aria-live="polite">
              {lines.slice(0, step + 1).map((line, i) => {
                const who = speaker(line.from);
                return (
                  <li key={i} className="flex gap-3">
                    <Avatar id={who.id} name={who.name} className="size-8 text-xs" />
                    <div className="min-w-0 text-sm leading-relaxed">
                      <p className={`text-xs font-semibold ${who.id === "hacker" ? "text-os-danger" : "text-os-muted"}`}>{who.name}</p>
                      {i === step ? <TypedText key={i} text={line.text} onStart={onStart} onDone={onDone} /> : line.text}
                    </div>
                  </li>
                );
              })}
            </ol>
            <footer className="shrink-0 border-t border-os-border p-4">{children({ finished, showAll: () => goTo(lines.length - 1) })}</footer>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 p-8 text-center">
            <div className="phone-ring rounded-full">
              <Avatar id={caller.id} name={caller.name} className="size-28 text-3xl" />
            </div>
            <h2 className="mt-4 text-2xl font-bold">{caller.name}</h2>
            <p className="text-os-muted">{caller.role} · llamada entrante…</p>
            <button
              type="button"
              autoFocus
              onClick={() => setAnswered(true)}
              className="mt-5 w-full rounded-full bg-os-accent px-6 py-3 font-semibold text-os-accent-fg hover:brightness-110"
            >
              📞 Contestar
            </button>
            <button type="button" aria-pressed={!sound} onClick={() => setSound(!sound)} className="rounded-full px-4 py-2 text-sm text-os-muted hover:bg-os-text/10 hover:text-os-text">
              {sound ? "🔊 Silenciar tono" : "🔇 Tono silenciado"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

const plainButton = "w-full rounded-full border border-os-border px-4 py-2.5 text-sm font-semibold hover:bg-os-text/10";
const hangUpButton = "w-full rounded-full bg-os-danger px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110";

function CallTimer() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <p className="text-sm text-os-muted tabular-nums" aria-hidden="true">
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
    </p>
  );
}
