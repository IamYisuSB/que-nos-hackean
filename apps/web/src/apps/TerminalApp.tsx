import { completeCommand, type Folder, MAX_COMMAND_LENGTH, runCommand } from "@hle/engine";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useGame } from "../game/store.ts";

interface Entry {
  prompt: string;
  command: string;
  lines: string[];
}

const MAX_ENTRIES = 100;
const promptOf = (folder: Folder | null) => `alex:~${folder ? `/${folder}` : ""}$`;

/**
 * Terminal simulada. Lo que se escribe solo llega al intérprete del motor (packages/engine/src/terminal.ts),
 * que tiene una lista cerrada de comandos. Nunca se ejecuta nada de verdad.
 */
export function TerminalApp() {
  const caseData = useGame((g) => g.caseData);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [folder, setFolder] = useState<Folder | null>(null);
  const [input, setInput] = useState("");
  /** Posición al recorrer los comandos anteriores con las flechas. null: se está escribiendo uno nuevo. */
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries]);

  if (!caseData) return null;

  const submit = () => {
    const { state, dispatch } = useGame.getState();
    if (!state) return;
    const result = runCommand(caseData, state, folder, input);
    const entry = { prompt: promptOf(folder), command: input, lines: result.lines };
    setEntries((all) => (result.clear ? [] : [...all, entry].slice(-MAX_ENTRIES)));
    setFolder(result.folder);
    if (input.trim()) setHistory((all) => [...all, input].slice(-MAX_ENTRIES));
    setHistoryIndex(null);
    setInput("");
    for (const action of result.actions) dispatch(action.type, action.target);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Con la línea vacía, Tab sigue sirviendo para salir de la terminal con el teclado.
    if (e.key === "Tab" && !e.shiftKey && input.trim()) {
      e.preventDefault();
      const { state } = useGame.getState();
      if (state) setInput(completeCommand(caseData, state, folder, input));
    }
    if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !e.altKey && history.length > 0) {
      e.preventDefault();
      const current = historyIndex ?? history.length;
      const next = Math.max(0, current + (e.key === "ArrowUp" ? -1 : 1));
      setHistoryIndex(next >= history.length ? null : next);
      setInput(history[next] ?? "");
    }
  };

  return (
    <div
      ref={scrollRef}
      className="h-full overflow-y-auto bg-[oklch(0.14_0.015_165)] p-4 font-mono text-sm leading-relaxed text-[oklch(0.90_0.03_150)]"
      onClick={() => {
        // Un clic en cualquier parte lleva a la línea de comandos, salvo si se está seleccionando texto.
        if (!window.getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      <p className="text-[oklch(0.80_0.17_150)]">CroquetOS Terminal · simulación</p>
      <p className="mb-3 text-white/60">Escribe help para ver los comandos. Tab completa las palabras.</p>

      <div role="log" aria-label="Resultado de los comandos">
        {entries.map((entry, i) => (
          <div key={i} className="mb-2">
            <p className="break-words">
              <span className="text-[oklch(0.80_0.17_150)]">{entry.prompt}</span> {entry.command}
            </p>
            {entry.lines.length > 0 && <pre className="font-mono break-words whitespace-pre-wrap text-white/85">{entry.lines.join("\n")}</pre>}
          </div>
        ))}
      </div>

      <form
        className="flex items-baseline gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <span className="shrink-0 text-[oklch(0.80_0.17_150)]" aria-hidden="true">
          {promptOf(folder)}
        </span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={MAX_COMMAND_LENGTH}
          aria-label="Línea de comandos"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          // El cursor ya indica dónde está el foco, como en una terminal de verdad.
          style={{ outline: "none" }}
          className="min-w-0 flex-1 bg-transparent text-base text-white caret-[oklch(0.80_0.17_150)] sm:text-sm"
        />
      </form>
    </div>
  );
}
