import { useId } from "react";
import { useSettings } from "../os/settings.ts";

/** Bloc de notas sencillo. El texto se guarda solo en este navegador. */
export function NotesApp() {
  const notes = useSettings((s) => s.notes);
  const setNotes = useSettings((s) => s.setNotes);
  const id = useId();

  return (
    <div className="flex h-full flex-col">
      <label htmlFor={id} className="sr-only">
        Texto de la nota
      </label>
      <textarea
        id={id}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        spellCheck
        className="min-h-0 flex-1 resize-none bg-[oklch(0.97_0.04_100)] p-4 font-mono text-sm leading-relaxed text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-os-accent focus-visible:ring-inset"
      />
      <p className="flex justify-between border-t border-os-border px-3 py-1.5 text-xs text-os-muted">
        <span>Guardado automáticamente</span>
        <span>{notes.length} caracteres</span>
      </p>
    </div>
  );
}
