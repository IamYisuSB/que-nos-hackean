import { type CSSProperties, useEffect, useState } from "react";
import { useGame } from "../game/store.ts";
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

/** Pantalla del logo: un mensaje por etapa. La barra de progreso dura lo mismo que todas juntas. */
const STAGES = ["Calentando el aceite…", "Friendo el sistema…", "Escurriendo los procesos…", "Emplatando el escritorio…"];
const STAGE_MS = 1150;

/** Pantalla de encendido. Se puede saltar con cualquier tecla o clic. */
export function BootScreen() {
  const finishBoot = useOs((s) => s.finishBoot);
  const caseData = useGame((g) => g.caseData);
  const [shown, setShown] = useState(0);
  const done = shown > LINES.length;
  /** Etapa del logo (0, 1, 2...). Al pasar la última, arranca. */
  const stage = shown - LINES.length - 1;
  const finished = stage >= STAGES.length;

  useEffect(() => {
    if (finished) return finishBoot();
    const t = setTimeout(() => setShown((n) => n + 1), done ? STAGE_MS : LINE_MS);
    return () => clearTimeout(t);
  }, [shown, done, finished, finishBoot]);

  useEffect(() => {
    const skip = () => finishBoot();
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, [finishBoot]);

  return (
    <div className="fixed inset-0 flex cursor-wait flex-col bg-black p-6 font-mono text-sm text-green-400" onClick={finishBoot}>
      {done ? (
        <div className="m-auto flex flex-col items-center gap-5 font-sans">
          <JumpingCroqueta />
          <p className="text-3xl font-semibold tracking-wide text-white">CroquetOS</p>
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="Cargando el sistema">
            <div className="animate-boot-progress h-full rounded-full bg-green-400" style={{ animationDuration: `${STAGES.length * STAGE_MS}ms` }} />
          </div>
          <p className="text-sm text-white/60">{STAGES[Math.min(stage, STAGES.length - 1)]}</p>
        </div>
      ) : (
        <ul aria-live="polite">
          {LINES.slice(0, shown).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {caseData && (
        <p className="mt-auto text-center font-sans text-base font-semibold text-white/80">
          Nivel {caseData.difficulty} · {caseData.title}
        </p>
      )}
      <p className="mt-2 text-center text-xs text-white/40">Pulsa cualquier tecla para saltar</p>
    </div>
  );
}

/** Migas que saltan al caer: hacia dónde va cada una (px). */
const CRUMBS = [
  { x: -78, y: -26 },
  { x: -52, y: -44 },
  { x: 50, y: -40 },
  { x: 80, y: -22 },
];

/** La croqueta cae, rebota y da volteretas. Con movimiento reducido se queda quieta (ver index.css). */
function JumpingCroqueta() {
  return (
    <div className="croqueta-stage" aria-hidden="true">
      <div className="croqueta-shadow" />
      {CRUMBS.map((c) => (
        <span key={c.x} className="croqueta-crumb" style={{ "--x": `${c.x}px`, "--y": `${c.y}px` } as CSSProperties} />
      ))}
      <div className="croqueta-drop">
        <div className="croqueta-hop">
          <CroquetaLogo className="croqueta-spin w-44" />
        </div>
      </div>
    </div>
  );
}
