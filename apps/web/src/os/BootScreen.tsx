import { useEffect, useState } from "react";
import { CroquetaLogo } from "./icons.tsx";
import { useOs } from "./store.ts";

const LINES = [
  "CroquetBIOS v1.0 · Croquetas Digitales S.L.",
  "Comprobando memoria ........ 16384 MB OK",
  "Detectando teclado ......... OK (con migas)",
  "Montando disco /croquetas .. OK",
  "Cargando antivirus corporativo ... OK",
  "Iniciando CroquetOS ...",
];
const LINE_MS = 320;

/** Pantalla de encendido. Se puede saltar con cualquier tecla o clic. */
export function BootScreen() {
  const finishBoot = useOs((s) => s.finishBoot);
  const [shown, setShown] = useState(0);
  const done = shown > LINES.length;

  useEffect(() => {
    const t = setTimeout(() => (done ? finishBoot() : setShown((n) => n + 1)), done ? 1400 : LINE_MS);
    return () => clearTimeout(t);
  }, [shown, done, finishBoot]);

  useEffect(() => {
    const skip = () => finishBoot();
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, [finishBoot]);

  return (
    <div className="fixed inset-0 flex cursor-wait flex-col bg-black p-6 font-mono text-sm text-green-400" onClick={finishBoot}>
      {done ? (
        <div className="m-auto flex flex-col items-center gap-6 font-sans">
          <CroquetaLogo className="size-20" />
          <p className="text-2xl font-semibold tracking-wide text-white">CroquetOS</p>
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="Cargando el sistema">
            <div className="animate-boot-progress h-full rounded-full bg-green-400" />
          </div>
        </div>
      ) : (
        <ul aria-live="polite">
          {LINES.slice(0, shown).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <p className="mt-auto text-center text-xs text-white/40">Pulsa cualquier tecla para saltar</p>
    </div>
  );
}
