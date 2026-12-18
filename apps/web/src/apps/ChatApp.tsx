import { computeScore, type GameState, joinIssues, safetyIssues, visibleObjectives } from "@hle/engine";
import type { CaseData, StickerId } from "@hle/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Avatar } from "../game/Avatar.tsx";
import { Sticker } from "../game/Sticker.tsx";
import { useGame } from "../game/store.ts";
import { useSettings } from "../os/settings.ts";
import { TypedText } from "../game/TypedText.tsx";
import { QrPhoto } from "./QrPhoto.tsx";

/** El jugador es Alex: en el grupo, sus mensajes salen a la derecha. */
const PLAYER = "alex";

/**
 * Mensajes: el chat con el jefe, o con quien lleve el caso (objetivos, pistas y puntos) y el grupo de la oficina.
 * La introducción del caso llega a uno de los dos y se escribe sola; luego el chat explica cada paso según se avanza.
 */
export function ChatApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const view = useGame((g) => g.chatView);

  if (!caseData || !state) return <p className="p-4 text-sm text-os-muted">No hay ninguna partida en curso.</p>;

  const group = caseData.groupChat;
  return (
    <div className="flex h-full flex-col">
      <ChatTabs caseData={caseData} />
      {view === "boss" ? (
        <BossChat caseData={caseData} state={state} />
      ) : !group || group.locked !== undefined ? (
        <LockedGroup reason={group?.locked ?? "Todavía no hay conversaciones."} />
      ) : (
        <GroupChat caseData={caseData} state={state} />
      )}
    </div>
  );
}

function ChatTabs({ caseData }: { caseData: CaseData }) {
  const view = useGame((g) => g.chatView);
  const unread = useGame((g) => g.unread);
  const openChat = useGame((g) => g.openChat);
  const group = caseData.groupChat;
  const locked = !group || group.locked !== undefined;

  return (
    <div role="group" aria-label="Conversaciones" className="flex shrink-0 gap-1 border-b border-os-border p-2">
      <ChatTab active={view === "boss"} unread={unread.boss} onClick={() => openChat("boss")}>
        {caseData.characters[0]!.name.split(" ")[0]}
      </ChatTab>
      <ChatTab active={view === "group"} unread={unread.group} onClick={() => openChat("group")}>
        {locked && (
          <>
            <span aria-hidden="true">🔒 </span>
            <span className="sr-only">Bloqueado: </span>
          </>
        )}
        {group?.name ?? "Oficina 🥐"}
      </ChatTab>
    </div>
  );
}

function ChatTab({ active, unread, onClick, children }: { active: boolean; unread: number; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold ${
        active ? "bg-os-accent/20 text-os-accent" : "text-os-muted hover:bg-os-text/10 hover:text-os-text"
      }`}
    >
      <span className="truncate">{children}</span>
      {unread > 0 && (
        <span className="grid min-w-5 place-items-center rounded-full bg-os-danger px-1 text-xs font-bold text-white">
          {unread}
          <span className="sr-only"> sin leer</span>
        </span>
      )}
    </button>
  );
}

function LockedGroup({ reason }: { reason: string }) {
  return (
    <div className="grid flex-1 place-content-center justify-items-center gap-3 p-8 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔒
      </span>
      <h3 className="text-lg font-semibold">No estás en este grupo</h3>
      <p className="max-w-xs text-sm text-os-muted">{reason}</p>
    </div>
  );
}

function BossChat({ caseData, state }: { caseData: CaseData; state: GameState }) {
  const briefingDone = useGame((g) => g.briefingDone);
  const openChat = useGame((g) => g.openChat);
  const boss = caseData.characters[0]!;
  const briefingHere = caseData.briefingStyle !== "group";
  // Si la llamada no la hizo quien está en este chat, aquí no sale.
  const callHere = caseData.briefingStyle === "call" && caseData.briefing[0]!.from === boss.id;

  return (
    <>
      <header className="flex items-center gap-3 border-b border-os-border px-4 py-2.5">
        <Avatar id={boss.id} name={boss.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{boss.name}</p>
          <p className="text-xs text-os-muted">{boss.role} · en línea</p>
        </div>
        {briefingHere && <Points caseData={caseData} state={state} />}
      </header>
      <MessageList caseData={caseData} state={state} group={false}>
        <li className="text-center text-xs text-os-muted">Caso: {caseData.title}</li>
        {callHere && <li className="text-center text-xs text-os-muted">📞 Llamada transcrita</li>}
        {!briefingHere && <li className="text-center text-xs text-os-muted">{boss.name} te ha añadido al grupo «{caseData.groupChat?.name}»</li>}
      </MessageList>
      <QuickReplies caseData={caseData} state={state} group={false} />
      <footer className="border-t border-os-border p-3">
        {!briefingHere ? (
          // El caso transcurre en el grupo: allí están los objetivos y las pistas.
          <button type="button" onClick={() => openChat("group")} className="w-full rounded-lg border border-os-border px-3 py-2 text-sm hover:bg-os-text/10">
            Volver al grupo «{caseData.groupChat?.name}»
          </button>
        ) : !briefingDone && state.status === "playing" ? (
          <BriefingControls />
        ) : (
          <Objectives caseData={caseData} state={state} />
        )}
      </footer>
    </>
  );
}

function GroupChat({ caseData, state }: { caseData: CaseData; state: GameState }) {
  const briefingDone = useGame((g) => g.briefingDone);
  const openChat = useGame((g) => g.openChat);
  const members = caseData.characters.filter((c) => c.id !== PLAYER && !c.outsider).map((c) => c.name.split(" ")[0]);
  // En los casos que transcurren en el grupo, los objetivos, las pistas y los puntos están aquí.
  const leadsHere = caseData.briefingStyle === "group";

  return (
    <>
      <header className="flex items-center gap-3 border-b border-os-border px-4 py-2">
        <p className="min-w-0 flex-1 truncate text-xs text-os-muted">{members.join(", ")} y tú</p>
        {leadsHere && <Points caseData={caseData} state={state} />}
      </header>
      <MessageList caseData={caseData} state={state} group>
        <li className="text-center text-xs text-os-muted">
          {caseData.briefingStyle === "group" ? `${caseData.characters[0]!.name} te ha añadido al grupo` : "Grupo de la oficina"}
        </li>
      </MessageList>
      <QuickReplies caseData={caseData} state={state} group />
      <footer className="border-t border-os-border p-3">
        {leadsHere && !briefingDone && state.status === "playing" ? (
          <BriefingControls />
        ) : leadsHere ? (
          <Objectives caseData={caseData} state={state} />
        ) : (
          <button type="button" onClick={() => openChat("boss")} className="w-full rounded-lg border border-os-border px-3 py-2 text-sm hover:bg-os-text/10">
            Ver objetivos y pistas
          </button>
        )}
      </footer>
    </>
  );
}

/** Preguntas abiertas en esta conversación: el jugador contesta eligiendo una respuesta. */
function QuickReplies({ caseData, state, group }: { caseData: CaseData; state: GameState; group: boolean }) {
  const dispatch = useGame((g) => g.dispatch);
  const { writing } = useReveal(state, group);
  // Mientras alguien sigue escribiendo en este chat, aún no hay nada que contestar.
  if (state.status !== "playing" || writing) return null;
  const open = (caseData.chatPrompts ?? []).filter((p) => (p.group ?? false) === group && state.prompts[p.id] && !state.prompts[p.id]!.done && !state.prompts[p.id]!.expired);
  if (open.length === 0) return null;
  return (
    <section aria-label="Contestar" className="space-y-1.5 border-t border-os-border bg-os-surface-2/60 px-3 py-2.5">
      <p className="text-xs font-semibold text-os-muted">💬 Contesta:</p>
      {open.flatMap((p) =>
        shuffled(p.replies)
          .filter((r) => !state.prompts[p.id]!.replies.includes(r.id))
          .map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => dispatch("CHAT_REPLY", r.id)}
              className="block w-full rounded-xl border border-os-accent/50 bg-os-surface px-3 py-2 text-left text-sm hover:border-os-accent hover:bg-os-accent/10"
            >
              {r.text}
            </button>
          )),
      )}
    </section>
  );
}

/** Número fijo a partir de un texto (FNV-1a con una mezcla final): sirve para barajar siempre igual sin usar `Math.random`. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}

/**
 * Las respuestas en un orden que no delata cuál es la buena (en el caso, la buena suele ir primero).
 * El orden depende solo de los textos: no cambia al volver a pintar la pantalla ni al recargar.
 */
function shuffled<T extends { text: string }>(replies: T[]): T[] {
  return [...replies].sort((a, b) => hash(a.text) - hash(b.text));
}

function Points({ caseData, state }: { caseData: CaseData; state: GameState }) {
  const score = computeScore(caseData, state);
  return (
    <p className="shrink-0 rounded-full bg-os-surface-2 px-3 py-1 text-sm font-semibold tabular-nums" aria-label={`Puntos: ${score}`}>
      🏅 {score}
    </p>
  );
}

/** Mensajes de una conversación: la introducción, si llega aquí, y lo que se ha ido diciendo. */
function MessageList({ caseData, state, group, children }: { caseData: CaseData; state: GameState; group: boolean; children: ReactNode }) {
  const briefingStep = useGame((g) => g.briefingStep);
  const briefingDone = useGame((g) => g.briefingDone);
  const typing = useGame((g) => g.briefingTyping);
  const { markMessagesRead, setBriefingTyping } = useGame.getState();
  const bottomRef = useRef<HTMLDivElement>(null);

  const boss = caseData.characters[0]!;
  // Una llamada solo se guarda en el chat de quien llamó.
  const briefingHere = caseData.briefingStyle === "group" ? group : !group && (caseData.briefingStyle !== "call" || caseData.briefing[0]!.from === boss.id);
  const briefing = briefingHere ? caseData.briefing.slice(0, briefingStep + 1) : [];
  const { shown: messages, writer } = useReveal(state, group);
  const nameOf = (id: string) => caseData.characters.find((c) => c.id === id)?.name ?? id;
  const bubbleProps = (id: string) => ({ id, name: nameOf(id), group, showName: id !== PLAYER && (group || id !== boss.id) });

  useEffect(() => {
    markMessagesRead(group ? "group" : "boss");
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [briefingStep, messages.length, typing, group, markMessagesRead, writer?.from]);

  return (
    // `relative`: los textos sr-only son absolutos; sin esto se salen de la lista y la ventana se puede bajar de más.
    <ol className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4" aria-label="Conversación" aria-live="polite">
      {children}
      {briefing.map((line, i) => (
        // El sticker llega cuando quien habla termina de escribir.
        <Bubble key={`b${i}`} {...bubbleProps(line.from)} sticker={i < briefingStep || briefingDone || !typing ? line.sticker : undefined}>
          {i === briefingStep && !briefingDone ? (
            <TypedText key={i} text={line.text} onDone={() => setBriefingTyping(false)} onStart={() => setBriefingTyping(true)} />
          ) : (
            line.text
          )}
        </Bubble>
      ))}
      {messages.map((m, i) => {
        const photo = m.photo && caseData.groupChat?.script?.find((line) => line.photo?.image === m.photo)?.photo;
        return (
          <Bubble key={`m${i}`} {...bubbleProps(m.from)} sticker={m.sticker}>
            {m.text}
            {photo && <QrPhoto photo={photo} />}
          </Bubble>
        );
      })}
      {writer && <TypingBubble id={writer.from} name={nameOf(writer.from)} />}
      <div ref={bottomRef} />
    </ol>
  );
}

/** Lo que tarda alguien en escribir un mensaje: más cuanto más largo, entre 1,2 y 3,5 segundos. */
const typingMs = (text: string) => Math.min(3_500, Math.max(1_200, 900 + text.length * 25));

/**
 * Cuándo se ve cada mensaje (ms de partida). Los del jugador, en el acto; los demás, tras escribirlos,
 * y siempre uno detrás de otro: nadie contesta dos cosas a la vez.
 */
function revealTimes(messages: { from: string; text: string; at: number }[]): number[] {
  let last = 0;
  return messages.map((m) => {
    last = m.from === PLAYER ? Math.max(m.at, last) : Math.max(m.at, last) + typingMs(m.text);
    return last;
  });
}

/**
 * Qué mensajes de esta conversación se ven ya. Cada mensaje de otra persona se ve después de
 * «escribirlo»; mientras, `writer` dice quién está escribiendo y `writing` que aún falta alguno.
 */
function useReveal(state: GameState, group: boolean) {
  const all = state.messages.filter((m) => (m.group ?? false) === group);
  const reveals = revealTimes(all);
  const playing = state.status === "playing";
  const elapsed = useGameElapsed(playing && (reveals.at(-1) ?? 0) > state.elapsedMs - 5_000);
  if (!playing) return { shown: all, writer: undefined, writing: false };
  return {
    shown: all.filter((_, i) => reveals[i]! <= elapsed),
    writer: all.find((m, i) => m.at <= elapsed && reveals[i]! > elapsed),
    writing: (reveals.at(-1) ?? 0) > elapsed,
  };
}

/** Reloj de la partida en ms. Mientras `active`, se actualiza varias veces por segundo. */
function useGameElapsed(active: boolean): number {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(t);
  }, [active]);
  const { running, startedAt, state } = useGame.getState();
  return running ? performance.now() - startedAt : (state?.elapsedMs ?? 0);
}

/** «Marta está escribiendo…», con su foto y tres puntos. */
function TypingBubble({ id, name }: { id: string; name: string }) {
  return (
    <li className="flex max-w-[90%] gap-2 self-start">
      <Avatar id={id} name={name} className="size-8 text-xs" />
      <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm bg-os-surface-2 px-3.5 py-2 text-sm text-os-muted">
        <span className="typing-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span>{name.split(" ")[0]} está escribiendo…</span>
      </div>
    </li>
  );
}

/** Pausa para leer un mensaje antes de que llegue el siguiente. */
const readPauseMs = (text: string) => Math.min(900 + text.length * 20, 3500);

/** La introducción avanza sola, como un chat de verdad. Si el jugador se pone a trabajar, se da por leída. */
function BriefingControls() {
  const briefing = useGame((g) => g.caseData?.briefing ?? []);
  const step = useGame((g) => g.briefingStep);
  const typing = useGame((g) => g.briefingTyping);
  const { nextBriefingStep, skipBriefing } = useGame.getState();

  useEffect(() => {
    if (typing) return;
    const t = setTimeout(nextBriefingStep, readPauseMs(briefing[step]?.text ?? ""));
    return () => clearTimeout(t);
  }, [typing, step, briefing, nextBriefingStep]);

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-os-muted" aria-live="off">
        {typing ? "Escribiendo… · " : ""}{step + 1} / {briefing.length}
      </span>
      <button type="button" onClick={skipBriefing} className="rounded-md px-2 py-1 text-xs text-os-muted hover:bg-os-text/10 hover:text-os-text">
        Saltar introducción
      </button>
    </div>
  );
}

function Objectives({ caseData, state }: { caseData: CaseData; state: GameState }) {
  const dispatch = useGame((g) => g.dispatch);
  const [confirmFinish, setConfirmFinish] = useState(false);
  // Plegados, dejan sitio a la conversación. La preferencia se guarda y vale para todos los niveles.
  const folded = useSettings((s) => s.objectivesFolded);
  const setFolded = useSettings((s) => s.setObjectivesFolded);
  const objectives = visibleObjectives(caseData, state);
  const done = objectives.filter((o) => state.objectivesDone.includes(o.id)).length;

  return (
    <div className={folded ? "space-y-2" : "space-y-3"}>
      <section aria-label="Objetivos">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wider text-os-muted uppercase">
            Objetivos{" "}
            <span className="tabular-nums normal-case">
              ({done}/{objectives.length})
            </span>
          </p>
          <button
            type="button"
            aria-expanded={!folded}
            aria-controls="objectives-list"
            onClick={() => setFolded(!folded)}
            className="rounded-md px-2 py-0.5 text-xs text-os-muted hover:bg-os-text/10 hover:text-os-text"
          >
            {folded ? "▴ Mostrar" : "▾ Ocultar"}
          </button>
        </div>
        {!folded && (
          <div id="objectives-list">
            <ul className="space-y-1 text-sm">
              {objectives.map((o) => (
                <Objective key={o.id} done={state.objectivesDone.includes(o.id)} text={o.text} />
              ))}
            </ul>
            <SafetyNote caseData={caseData} state={state} />
          </div>
        )}
      </section>

      {state.status === "playing" &&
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
  );
}

function Bubble({
  id,
  name,
  group,
  showName,
  sticker,
  children,
}: {
  id: string;
  name: string;
  group: boolean;
  showName: boolean;
  sticker?: StickerId | undefined;
  children: ReactNode;
}) {
  // Lo que escribe el jugador va a la derecha y en verde, en el grupo y en el chat privado.
  const mine = id === PLAYER;
  return (
    <li className={`flex max-w-[90%] gap-2 ${mine ? "self-end" : "self-start"}`}>
      {group && !mine && <Avatar id={id} name={name} className="size-8 text-xs" />}
      <div className="min-w-0">
        <div
          className={`animate-pop-in w-fit whitespace-pre-line rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
            mine ? "rounded-tr-sm bg-os-accent/25" : "rounded-tl-sm bg-os-surface-2"
          }`}
        >
          <span className={showName ? `block text-xs font-semibold ${id === "hacker" ? "text-os-danger" : "text-os-muted"}` : "sr-only"}>{name}: </span>
          {children}
        </div>
        {sticker && <Sticker id={sticker} className="sticker-in mt-2 w-44" />}
      </div>
    </li>
  );
}

/** Si todo está marcado pero algo no está a salvo (no debería pasar), se dice qué falta. */
function SafetyNote({ caseData, state }: { caseData: CaseData; state: GameState }) {
  if (state.status !== "playing") return null;
  const ticked = visibleObjectives(caseData, state)
    .filter((o) => o.required)
    .every((o) => state.objectivesDone.includes(o.id));
  const issues = safetyIssues(caseData, state);
  if (!ticked || issues.length === 0) return null;
  return (
    <p role="status" className="mt-1 text-xs font-medium text-os-danger">
      ⚠ Aún falta: {joinIssues(issues)}.
    </p>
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
