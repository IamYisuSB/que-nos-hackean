import type { CSSProperties, ReactNode } from "react";
import logoUrl from "../assets/logo.webp";

/** Columnas de código del fondo: posición (%), duración y retraso (s). El retraso negativo hace que ya estén cayendo al entrar. */
const COLUMNS = [
  { x: 4, duration: 34, delay: -6 },
  { x: 13, duration: 46, delay: -30 },
  { x: 24, duration: 38, delay: -19 },
  { x: 37, duration: 52, delay: -41 },
  { x: 49, duration: 40, delay: -11 },
  { x: 61, duration: 48, delay: -25 },
  { x: 72, duration: 36, delay: -33 },
  { x: 84, duration: 44, delay: -3 },
  { x: 94, duration: 39, delay: -22 },
];
/** Ceros y unos que parecen al azar pero son siempre los mismos: así el fondo no cambia en cada render. */
const bits = (seed: number) => Array.from({ length: 34 }, (_, i) => ((i * i * 7 + i * seed + seed) % 5 < 2 ? "1" : "0")).join("\n");

/** Marco de las pantallas de fuera del PC: siempre oscuro, aunque dentro del PC se elija el tema claro. */
export function WebFrame({ children }: { children: ReactNode }) {
  return (
    <main className="force-dark fixed inset-0 overflow-x-hidden overflow-y-auto bg-background text-foreground">
      <div className="web-backdrop pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {COLUMNS.map((c) => (
          <span key={c.x} className="code-rain" style={{ left: `${c.x}%`, animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s` } as CSSProperties}>
            {bits(c.x)}
          </span>
        ))}
      </div>
      <div className="relative min-h-full">{children}</div>
    </main>
  );
}

/** Logo de la web (no confundir con el de CroquetOS, que es el del PC simulado). Es el título de la página. */
export function GameLogo({ className = "" }: { className?: string }) {
  return (
    <h1 className={className}>
      <img src={logoUrl} width={640} height={653} alt="¡Que nos hackean!" draggable={false} className="logo-float h-auto w-full select-none" />
    </h1>
  );
}
