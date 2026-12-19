import { volumeOf } from "@hle/shared";
import { useId } from "react";
import { useGame } from "../game/store.ts";
import { useSettings } from "../os/settings.ts";

/** Bloc de notas sencillo. Cada tomo tiene su nota, y el texto se guarda solo en este navegador. */
export function NotesApp() {
  const tome = volumeOf(useGame((g) => g.caseData?.difficulty ?? 1));
  const notes = useSettings((s) => (tome === 1 ? s.notes : (s.tomeNotes[tome] ?? "")));
  const setNotes = useSettings((s) => s.setNotes);
  const setTomeNote = useSettings((s) => s.setTomeNote);
  const id = useId();

  return (
    <div className="flex h-full flex-col">
      <label htmlFor={id} className="sr-only">
        Texto de la nota
      </label>
      <textarea
        id={id}
        value={notes}
        onChange={(e) => (tome === 1 ? setNotes(e.target.value) : setTomeNote(tome, e.target.value))}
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
