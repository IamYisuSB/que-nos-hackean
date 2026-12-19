import { computeScore, type GameState, joinIssues, safetyIssues, visibleObjectives } from "@hle/engine";
import type { CaseData, CasePhoto, PhotoId, StickerId, VoiceId } from "@hle/shared";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Avatar } from "../game/Avatar.tsx";
import { Sticker } from "../game/Sticker.tsx";
import { shuffled } from "../game/shuffle.ts";
import { useGame } from "../game/store.ts";
import { villainStyle } from "../game/villains.ts";
import { useSettings } from "../os/settings.ts";
import { TypedText } from "../game/TypedText.tsx";
import { VOICE_URLS } from "../game/voices.ts";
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
  const stranger = caseData.characters.find((c) => c.id === view && c.number !== undefined);
  return (
    <div className="flex h-full flex-col">
      <ChatTabs caseData={caseData} state={state} />
      {stranger ? (
        <StrangerChat caseData={caseData} state={state} id={stranger.id} />
      ) : view === "boss" ? (
        <BossChat caseData={caseData} state={state} />
      ) : !group || group.locked !== undefined ? (
        <LockedGroup reason={group?.locked ?? "Todavía no hay conversaciones."} />
      ) : (
        <GroupChat caseData={caseData} state={state} />
      )}
    </div>
  );
}

/** Conversación en la que sale un mensaje o una pregunta: un número desconocido, el grupo o el jefe. */
const channelOf = (m: { group?: boolean | undefined; thread?: string | undefined }) => m.thread ?? (m.group ? "group" : "boss");

/** Números desconocidos que ya han escrito: cada uno tiene su conversación. */
function strangers(caseData: CaseData, state: GameState) {
  return caseData.characters.filter((c) => c.number !== undefined && state.messages.some((m) => m.thread === c.id));
}

function ChatTabs({ caseData, state }: { caseData: CaseData; state: GameState }) {
  const view = useGame((g) => g.chatView);
  const unread = useGame((g) => g.unread);
  const openChat = useGame((g) => g.openChat);
  const group = caseData.groupChat;
  const locked = !group || group.locked !== undefined;

  return (
    <div role="group" aria-label="Conversaciones" className="flex shrink-0 gap-1 border-b border-os-border p-2">
      <ChatTab active={view === "boss"} unread={unread.boss ?? 0} onClick={() => openChat("boss")}>
        {caseData.characters[0]!.name.split(" ")[0]}
      </ChatTab>
      <ChatTab active={view === "group"} unread={unread.group ?? 0} onClick={() => openChat("group")}>
        {locked && (
          <>
            <span aria-hidden="true">🔒 </span>
            <span className="sr-only">Bloqueado: </span>
          </>
        )}
        {group?.name ?? "Oficina 🥐"}
      </ChatTab>
      {strangers(caseData, state).map((c) => (
        <ChatTab key={c.id} active={view === c.id} unread={unread[c.id] ?? 0} onClick={() => openChat(c.id)}>
          <span aria-hidden="true">❔ </span>
          {c.name}
        </ChatTab>
      ))}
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
      <header className="flex shrink-0 items-center gap-3 border-b border-os-border px-4 py-2.5">
        <Avatar id={boss.id} name={boss.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{boss.name}</p>
          <p className="text-xs text-os-muted">{boss.role} · en línea</p>
        </div>
        {briefingHere && <Points caseData={caseData} state={state} />}
      </header>
      <MessageList caseData={caseData} state={state} channel="boss">
        <li className="text-center text-xs text-os-muted">Caso: {caseData.title}</li>
        {callHere && <li className="text-center text-xs text-os-muted">📞 Llamada transcrita</li>}
        {!briefingHere && <li className="text-center text-xs text-os-muted">{boss.name} te ha añadido al grupo «{caseData.groupChat?.name}»</li>}
      </MessageList>
      <QuickReplies caseData={caseData} state={state} channel="boss" />
      <footer className="shrink-0 border-t border-os-border p-3">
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
      <header className="flex shrink-0 items-center gap-3 border-b border-os-border px-4 py-2">
        <p className="min-w-0 flex-1 truncate text-xs text-os-muted">{members.join(", ")} y tú</p>
        {leadsHere && <Points caseData={caseData} state={state} />}
      </header>
      <MessageList caseData={caseData} state={state} channel="group">
        <li className="text-center text-xs text-os-muted">
          {caseData.briefingStyle === "group" ? `${caseData.characters[0]!.name} te ha añadido al grupo` : "Grupo de la oficina"}
        </li>
      </MessageList>
      <QuickReplies caseData={caseData} state={state} channel="group" />
      <footer className="shrink-0 border-t border-os-border p-3">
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

/**
 * Chat con un número que no está en la agenda (nivel 17). Arriba avisa de que no es un contacto
 * y deja bloquearlo; bloqueado, ya no puede escribir y lo que quedaba por contestar se cierra.
 */
function StrangerChat({ caseData, state, id }: { caseData: CaseData; state: GameState; id: string }) {
  const dispatch = useGame((g) => g.dispatch);
  const openChat = useGame((g) => g.openChat);
  const [confirm, setConfirm] = useState(false);
  const who = caseData.characters.find((c) => c.id === id)!;
  const blocked = (state.chatsBlocked ?? []).includes(id);
  const playing = state.status === "playing";

  return (
    <>
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-os-border px-4 py-2.5">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-os-surface-2 text-lg">
          ❔
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold tabular-nums">{who.name}</p>
          <p className="text-xs text-amber-300">⚠ {who.role}</p>
        </div>
        {blocked ? (
          <span className="rounded-full bg-os-danger/20 px-2.5 py-1 text-xs font-semibold text-os-danger">⛔ Bloqueado</span>
        ) : confirm ? (
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              autoFocus
              onClick={() => {
                setConfirm(false);
                dispatch("BLOCK_CHAT", id);
              }}
              className="rounded-lg bg-os-danger px-2.5 py-1 text-xs font-semibold text-white"
            >
              Sí, bloquear
            </button>
            <button type="button" onClick={() => setConfirm(false)} className="rounded-lg border border-os-border px-2.5 py-1 text-xs hover:bg-os-text/10">
              Cancelar
            </button>
          </span>
        ) : (
          <button
            type="button"
            disabled={!playing}
            onClick={() => setConfirm(true)}
            aria-label={`Bloquear el número ${who.name}`}
            className="rounded-lg border border-os-danger/60 px-2.5 py-1 text-xs font-semibold text-os-danger hover:bg-os-danger/10 disabled:opacity-50"
          >
            ⛔ Bloquear número
          </button>
        )}
      </header>
      <MessageList caseData={caseData} state={state} channel={id}>
        <li className="mx-auto max-w-xs rounded-lg bg-amber-400/10 px-3 py-1.5 text-center text-xs text-amber-200">Este número no está en tus contactos.</li>
      </MessageList>
      {!blocked && <QuickReplies caseData={caseData} state={state} channel={id} />}
      <footer className="shrink-0 border-t border-os-border p-3">
        {blocked && <p className="mb-2 text-center text-xs text-os-muted">Has bloqueado este número: ya no puede escribirte.</p>}
        <button type="button" onClick={() => openChat(caseData.briefingStyle === "group" ? "group" : "boss")} className="w-full rounded-lg border border-os-border px-3 py-2 text-sm hover:bg-os-text/10">
          Ver objetivos y pistas
        </button>
      </footer>
    </>
  );
}

/** Foto de un mensaje: del guion del grupo o de un mensaje que manda una regla. */
function findPhoto(caseData: CaseData, image: PhotoId): CasePhoto | undefined {
  const fromScript = caseData.groupChat?.script?.find((line) => line.photo?.image === image)?.photo;
  if (fromScript) return fromScript;
  for (const rule of caseData.rules) {
    for (const effect of [...rule.then, ...(rule.else ?? [])]) {
      if (effect.effect === "MESSAGE" && effect.photo?.image === image) return effect.photo;
    }
  }
  return undefined;
}

const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * Nota de voz: botón de reproducir, barra de progreso y duración. Debajo va siempre la transcripción,
 * para quien juega sin sonido o no puede oírla. No suena sola: solo al pulsar.
 */
/** Las notas de voz suenan a media potencia: los audios vienen muy altos y pillan al jugador con los cascos puestos. */
const VOICE_VOLUME = 0.5;

function VoiceNote({ voice, transcript }: { voice: VoiceId; transcript: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const sound = useSettings((s) => s.sound);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  useEffect(() => () => audioRef.current?.pause(), []);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = VOICE_VOLUME;
    // Con el sonido del sistema apagado, la nota se reproduce en silencio: queda la transcripción.
    audio.muted = !sound;
  }, [sound]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => setPlaying(false));
    else audio.pause();
  };

  return (
    <span className="block w-64 max-w-full">
      <span className="flex items-center gap-2.5 py-1">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pausar la nota de voz" : "Escuchar la nota de voz"}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-os-accent text-os-accent-fg hover:brightness-110"
        >
          <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
        </button>
        <span className="min-w-0 flex-1">
          <span className="block h-1.5 overflow-hidden rounded-full bg-os-text/15" aria-hidden="true">
            <span className="block h-full rounded-full bg-os-accent" style={{ width: `${progress}%` }} />
          </span>
          <span className="mt-1 flex justify-between text-[11px] text-os-muted tabular-nums">
            <span>🎤 Nota de voz{sound ? "" : " · 🔇 sin sonido"}</span>
            <span>{duration > 0 ? formatSeconds(playing || time > 0 ? time : duration) : "…"}</span>
          </span>
        </span>
      </span>
      <audio
        ref={audioRef}
        src={VOICE_URLS[voice]}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setTime(0);
        }}
      />
      <span className="mt-1 block border-t border-os-text/10 pt-1.5 text-xs leading-relaxed text-os-muted">
        <span className="font-semibold">Transcripción: </span>«{transcript}»
      </span>
    </span>
  );
}

/** Preguntas abiertas en esta conversación: el jugador contesta eligiendo una respuesta. */
function QuickReplies({ caseData, state, channel }: { caseData: CaseData; state: GameState; channel: string }) {
  const dispatch = useGame((g) => g.dispatch);
  const { writing } = useReveal(state, channel);
  // Mientras alguien sigue escribiendo en este chat, aún no hay nada que contestar.
  if (state.status !== "playing" || writing) return null;
  const open = (caseData.chatPrompts ?? []).filter((p) => channelOf(p) === channel && state.prompts[p.id] && !state.prompts[p.id]!.done && !state.prompts[p.id]!.expired);
  if (open.length === 0) return null;
  return (
    // Si no caben todas las respuestas, se desplazan ellas: la conversación nunca se queda en una línea.
    <section aria-label="Contestar" className="min-h-0 space-y-1.5 overflow-y-auto overscroll-contain border-t border-os-border bg-os-surface-2/60 px-3 py-2.5">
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

function Points({ caseData, state }: { caseData: CaseData; state: GameState }) {
  const score = computeScore(caseData, state);
  return (
    <p className="shrink-0 rounded-full bg-os-surface-2 px-3 py-1 text-sm font-semibold tabular-nums" aria-label={`Puntos: ${score}`}>
      🏅 {score}
    </p>
  );
}

/** Mensajes de una conversación: la introducción, si llega aquí, y lo que se ha ido diciendo. */
function MessageList({ caseData, state, channel, children }: { caseData: CaseData; state: GameState; channel: string; children: ReactNode }) {
  const group = channel === "group";
  const briefingStep = useGame((g) => g.briefingStep);
  const briefingDone = useGame((g) => g.briefingDone);
  const typing = useGame((g) => g.briefingTyping);
  const { markMessagesRead, setBriefingTyping } = useGame.getState();
  const bottomRef = useRef<HTMLDivElement>(null);

  const boss = caseData.characters[0]!;
  // Una llamada solo se guarda en el chat de quien llamó.
  const briefingHere = caseData.briefingStyle === "group" ? group : channel === "boss" && (caseData.briefingStyle !== "call" || caseData.briefing[0]!.from === boss.id);
  const briefing = briefingHere ? caseData.briefing.slice(0, briefingStep + 1) : [];
  const { shown: messages, writer } = useReveal(state, channel);
  const nameOf = (id: string) => caseData.characters.find((c) => c.id === id)?.name ?? id;
  // En el chat con un número desconocido solo escribe él: no hace falta decir quién habla.
  const bubbleProps = (id: string) => ({ id, name: nameOf(id), group, showName: id !== PLAYER && (group || (channel === "boss" && id !== boss.id)) });

  useEffect(() => {
    markMessagesRead(channel);
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [briefingStep, messages.length, typing, channel, markMessagesRead, writer?.from]);

  return (
    // `relative`: los textos sr-only son absolutos; sin esto se salen de la lista y la ventana se puede bajar de más.
    <ol className="relative flex min-h-28 flex-1 flex-col gap-2 overflow-y-auto p-4" aria-label="Conversación" aria-live="polite">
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
        const photo = m.photo && findPhoto(caseData, m.photo);
        return (
          <Bubble key={`m${i}`} {...bubbleProps(m.from)} sticker={m.sticker}>
            {m.voice ? <VoiceNote voice={m.voice} transcript={m.text} /> : m.text}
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
function useReveal(state: GameState, channel: string) {
  const all = state.messages.filter((m) => channelOf(m) === channel);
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
  const villain = villainStyle(id);
  return (
    <li className={`flex max-w-[90%] gap-2 ${mine ? "self-end" : "self-start"}`}>
      {group && !mine && <Avatar id={id} name={name} className="size-8 text-xs" />}
      <div className="min-w-0">
        <div
          className={`animate-pop-in w-fit whitespace-pre-line rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
            mine ? "rounded-tr-sm bg-os-accent/25" : `rounded-tl-sm ${villain?.bubble ?? "bg-os-surface-2"}`
          }`}
        >
          <span className={showName ? (villain ? `block text-sm font-black tracking-wide uppercase ${villain.name}` : "block text-xs font-semibold text-os-muted") : "sr-only"}>{name}: </span>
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
