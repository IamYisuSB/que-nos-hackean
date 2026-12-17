import type { StickerId } from "@hle/shared";
import type { ReactNode } from "react";
import croquetaUrl from "../assets/croqueta.webp";
import eyesUrl from "../assets/paco-ojos.webp";
import dogStillUrl from "../assets/perro-ventanilla-fijo.webp";
import dogUrl from "../assets/perro-ventanilla.webp";
import pacoUrl from "../assets/paco-sticker.webp";

/**
 * Stickers del chat. Son montajes propios con Paco y la croqueta, con el formato de los memes de internet.
 * Excepción: `not-me` es un GIF de internet; hay que revisar sus derechos antes de publicar la web.
 */
const STICKER_ART: Record<StickerId, { alt: string; art: ReactNode }> = {
  suspicious: {
    alt: "Paco entrecierra los ojos: «No sé, Alex… parece falso»",
    art: (
      <>
        <Photo src={eyesUrl} />
        <Caption top>No sé, Alex…</Caption>
        <Caption>Parece falso</Caption>
      </>
    ),
  },
  trap: {
    alt: "Una croqueta colgada de un anzuelo: «¡Es una trampa!»",
    art: (
      <>
        <Background css="radial-gradient(circle, oklch(0.62 0.12 230), oklch(0.28 0.08 250))" />
        <Croqueta className="inset-x-[16%] top-[33%] w-[68%] rotate-12" />
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" fill="none" strokeLinecap="round">
          <path d="M60 0V46a13 13 0 0 1-26 0v-6l7 6" stroke="black" strokeWidth="6.5" />
          <path d="M60 0V46a13 13 0 0 1-26 0v-6l7 6" stroke="oklch(0.9 0.01 230)" strokeWidth="3.5" />
        </svg>
        <Caption>¡Es una trampa!</Caption>
      </>
    ),
  },
  "under-control": {
    alt: "Una croqueta rodeada de llamas: «Todo bajo control»",
    art: (
      <>
        <Background css="linear-gradient(oklch(0.35 0.1 40), oklch(0.65 0.2 45))" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          <path d="M0 100V48c5 8 8 2 9-12 8 8 7 18 12 21 4-10 1-22 9-33 3 14 10 19 12 32 6-6 4-18 12-27 3 12 8 14 9 27 6-5 5-17 12-27 2 13 8 18 9 28 5-5 4-13 8-19 4 8 5 10 8 14v48z" fill="oklch(0.72 0.19 50)" />
          <path d="M0 100V68c6 5 8-3 10-9 7 7 7 13 13 14 5-6 3-13 9-21 4 10 9 13 12 21 5-5 5-11 10-17 5 8 7 10 10 17 6-4 6-11 11-17 3 9 8 12 11 18 5-3 5-8 8-11 3 5 4 6 6 8v29z" fill="oklch(0.88 0.17 90)" />
        </svg>
        <Croqueta className="inset-x-[19%] top-[40%] w-[62%]" />
        <Caption top>Todo bajo control</Caption>
      </>
    ),
  },
  croquetonks: {
    alt: "Una croqueta con una flecha que sube: «Croquetonks»",
    art: (
      <>
        <Background css="linear-gradient(150deg, oklch(0.3 0.09 260), oklch(0.5 0.13 250))" />
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" fill="none">
          <path d="M0 25h100M0 50h100M0 75h100M25 0v100M50 0v100M75 0v100" stroke="white" strokeOpacity="0.13" />
          <path d="M4 72 28 52l14 11 40-42" stroke="oklch(0.75 0.19 50)" strokeWidth="8" />
          <path d="m92 10-4 23-19-18z" fill="oklch(0.75 0.19 50)" />
        </svg>
        <Croqueta className="top-[32%] left-[14%] w-[64%]" />
        <Caption>Croquetonks</Caption>
      </>
    ),
  },
  reported: {
    alt: "Paco come una croqueta: «Se tenía que reportar y se reportó»",
    art: (
      <>
        <Photo src={pacoUrl} />
        <Caption top>Se tenía que reportar</Caption>
        <Caption>y se reportó</Caption>
      </>
    ),
  },
  "press-f": {
    alt: "Una croqueta en blanco y negro y una tecla F: «F por los 2.000 €»",
    art: (
      <>
        <Background css="radial-gradient(circle at 50% 35%, oklch(0.5 0 0), oklch(0.13 0 0))" />
        <Croqueta className="inset-x-[20%] top-[5%] w-[60%] opacity-80 grayscale" />
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
          <rect x="35" y="42" width="30" height="31" rx="5" fill="oklch(0.6 0 0)" />
          <rect x="35" y="39" width="30" height="29" rx="5" fill="oklch(0.95 0 0)" />
          <text x="50" y="61" textAnchor="middle" fontSize="22" fontWeight="900" fontFamily="Arial, sans-serif" fill="oklch(0.2 0 0)">
            F
          </text>
        </svg>
        <Caption>Por los 2.000 €</Caption>
      </>
    ),
  },
  "not-me": {
    alt: "Un perro sube la ventanilla del coche sin dejar de mirarte: «Yo no he sido»",
    art: (
      <>
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={dogStillUrl} />
          <img src={dogUrl} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
        </picture>
        <Caption>Yo no he sido</Caption>
      </>
    ),
  },
  "ola-ke-ase": {
    alt: "Paco come una croqueta: «Ola ke ase, ¿reportando al jefe o ke ase?»",
    art: (
      <>
        <Photo src={pacoUrl} />
        <Caption top>Ola ke ase</Caption>
        <Caption>¿Reportando al jefe o ke ase?</Caption>
      </>
    ),
  },
};

export function Sticker({ id, className = "" }: { id: StickerId; className?: string }) {
  const { alt, art } = STICKER_ART[id];
  return (
    <div role="img" aria-label={`Sticker. ${alt}`} className={`sticker ${className}`}>
      {art}
    </div>
  );
}

function Caption({ top, children }: { top?: boolean; children: string }) {
  return <span className={`sticker-text ${top ? "top-[4cqw]" : "bottom-[4cqw]"}`}>{children}</span>;
}

function Photo({ src }: { src: string }) {
  return <img src={src} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />;
}

function Croqueta({ className }: { className: string }) {
  return <img src={croquetaUrl} alt="" draggable={false} className={`absolute drop-shadow-lg ${className}`} />;
}

function Background({ css }: { css: string }) {
  return <div className="absolute inset-0" style={{ background: css }} />;
}
