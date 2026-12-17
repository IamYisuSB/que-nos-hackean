import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "../os/hooks.ts";

const TYPE_SPEED_MS = 22;

/** Texto que se va escribiendo letra a letra. Un clic lo completa. Sin animación si el usuario lo prefiere. */
export function TypedText({ text, onStart, onDone }: { text: string; onStart: () => void; onDone: () => void }) {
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
