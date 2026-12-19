import type { ReactNode } from "react";

/**
 * Iconos de línea de la portada: todos con el mismo trazo y heredan el color del texto.
 * Sustituyen a los emojis en botones y etiquetas (los emojis cambian de aspecto en cada sistema).
 */
function Line({ children, className = "size-4" }: { children: ReactNode; className?: string | undefined }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

type P = { className?: string | undefined };

export const PlayIcon = ({ className }: P) => (
  <Line className={className}>
    <path d="M7 4.5v15l12-7.5-12-7.5Z" fill="currentColor" />
  </Line>
);
/** Bicho: botón de avisar de fallos y mandar sugerencias. */
export const BugIcon = ({ className }: P) => (
  <Line className={className}>
    <path d="M9 7.5V6a3 3 0 0 1 6 0v1.5" />
    <rect x="7" y="7.5" width="10" height="12" rx="5" />
    <path d="M12 11v8.5M3 13h4m10 0h4M4 7l3.2 2.2M20 7l-3.2 2.2M4 19.5l3.3-2M20 19.5l-3.3-2" />
  </Line>
);
export const TrophyIcon = ({ className }: P) => (
  <Line className={className}>
    <path d="M8 3h8v7a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v6m-4 0h8" />
  </Line>
);
export const UserIcon = ({ className }: P) => (
  <Line className={className}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21v-1a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v1" />
  </Line>
);
export const LockSmallIcon = ({ className }: P) => (
  <Line className={className}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Line>
);
export const CheckIcon = ({ className }: P) => (
  <Line className={className}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Line>
);
export const RepeatIcon = ({ className }: P) => (
  <Line className={className}>
    <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
  </Line>
);
export const FilmIcon = ({ className }: P) => (
  <Line className={className}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="m10 9 5 3-5 3V9Z" />
  </Line>
);
export const WrenchIcon = ({ className }: P) => (
  <Line className={className}>
    <path d="M14.5 6.5a4 4 0 0 0 5 5l-8 8a2.1 2.1 0 0 1-3-3l8-8a4 4 0 0 0-2-2Z" />
  </Line>
);
/** Logo de Ko-fi dibujado a mano: taza blanca con corazón rojo y un poco de vapor de café. */
export const KofiIcon = ({ className }: P) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
    <path d="M11 2.5c-1.2 1.3 1.2 2.4 0 3.8M16 2c-1.2 1.3 1.2 2.4 0 3.8M21 2.5c-1.2 1.3 1.2 2.4 0 3.8" fill="none" stroke="white" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
    <path d="M4 9.5h19.5v10.5a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7Z" fill="white" />
    <path d="M23.5 11.5h1.8a4.2 4.2 0 0 1 0 8.4h-1.8v-2.6h1.6a1.6 1.6 0 0 0 0-3.2h-1.6Z" fill="white" />
    <path d="M13.8 23.2 9.6 19.3a2.7 2.7 0 0 1 3.9-3.7l.3.3.3-.3a2.7 2.7 0 0 1 3.9 3.7Z" fill="#ff5e5b" />
  </svg>
);
/** Marca de GitHub (el gato con tentáculos), en el color del texto. */
export const GithubIcon = ({ className }: P) => (
  <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);
/** Porfolio: una ventana de navegador con «</>». */
export const PortfolioIcon = ({ className }: P) => (
  <Line className={className}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M3 8.5h18M6 6.3h.01M8.3 6.3h.01M10 12l-2 2 2 2m4-4 2 2-2 2m-1.3-5-1.4 6" />
  </Line>
);
