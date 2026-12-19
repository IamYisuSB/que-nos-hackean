import croquetaUrl from "../assets/croqueta.webp";
import tortillaUrl from "../assets/tortilla.webp";
import tortillaHackerUrl from "../assets/tortilla-hacker.webp";

/** Iconos propios en SVG. Decorativos: el texto que los acompaña es el que se anuncia. */
interface IconProps {
  className?: string;
}

const base = { "aria-hidden": true, focusable: false } as const;

/** Logo de CroquetOS. Es una foto (no SVG); se adapta al tamaño sin deformarse. */
export function CroquetaLogo({ className = "" }: IconProps) {
  return <img src={croquetaUrl} alt="" draggable={false} className={`object-contain ${className}`} />;
}

export function NotesIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="9" y="6" width="30" height="36" rx="4" fill="oklch(0.92 0.12 100)" />
      <rect x="9" y="6" width="30" height="8" rx="4" fill="oklch(0.80 0.15 90)" />
      <path d="M15 21h18M15 27h18M15 33h11" stroke="oklch(0.45 0.05 90)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function TrashIcon({ className, full }: IconProps & { full: boolean }) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      {full && (
        <>
          <rect x="15" y="7" width="10" height="13" rx="1" fill="oklch(0.95 0.01 100)" transform="rotate(-12 20 13)" />
          <rect x="23" y="6" width="10" height="13" rx="1" fill="oklch(0.85 0.08 150)" transform="rotate(10 28 12)" />
        </>
      )}
      <path d="M11 16h26l-2.5 25a3 3 0 0 1-3 2.7h-15a3 3 0 0 1-3-2.7z" fill="oklch(0.62 0.13 155)" />
      <rect x="8" y="13" width="32" height="5" rx="2.5" fill="oklch(0.50 0.12 155)" />
      <path d="M19 23v14M24 23v14M29 23v14" stroke="oklch(0.38 0.08 155)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function SettingsIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="6" y="6" width="36" height="36" rx="10" fill="oklch(0.40 0.04 220)" />
      <path d="M14 17h20M14 24h20M14 31h20" stroke="oklch(0.85 0.02 220)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="19" cy="17" r="3.5" fill="oklch(0.75 0.16 150)" />
      <circle cx="29" cy="24" r="3.5" fill="oklch(0.80 0.14 75)" />
      <circle cx="22" cy="31" r="3.5" fill="oklch(0.70 0.15 250)" />
    </svg>
  );
}

export function BellIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" />
      <path d="M10 21a2 2 0 0 0 4 0" />
    </svg>
  );
}

/** Altavoz: con ondas si suena, tachado si está en silencio. */
export function SpeakerIcon({ className, muted }: IconProps & { muted: boolean }) {
  return (
    <svg {...base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      {muted ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />}
    </svg>
  );
}

export function NetworkIcon({ className, online }: IconProps & { online: boolean }) {
  return (
    <svg {...base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <rect x="3" y="15" width="4" height="5" rx="1" />
      <rect x="10" y="10" width="4" height="10" rx="1" opacity={online ? 1 : 0.35} />
      <rect x="17" y="5" width="4" height="15" rx="1" opacity={online ? 1 : 0.35} />
      {!online && <path d="M3 3l18 18" />}
    </svg>
  );
}

export function PowerIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <path d="M12 3v9" />
      <path d="M6.3 7.5a8 8 0 1 0 11.4 0" />
    </svg>
  );
}

export function LogoutIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="M10 8l-4 4 4 4M6 12h10" />
    </svg>
  );
}

export function MinimizeIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}>
      <path d="M4 8h8" />
    </svg>
  );
}

export function MaximizeIcon({ className, restore }: IconProps & { restore: boolean }) {
  return (
    <svg {...base} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      {restore ? (
        <>
          <rect x="3.5" y="5.5" width="7" height="7" rx="1.5" />
          <path d="M6 5.5V4.5a1 1 0 0 1 1-1h4.5a1 1 0 0 1 1 1V9a1 1 0 0 1-1 1h-1" />
        </>
      ) : (
        <rect x="3.5" y="3.5" width="9" height="9" rx="2" />
      )}
    </svg>
  );
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}>
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

export function HomeIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function MailIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="5" y="10" width="38" height="28" rx="5" fill="oklch(0.62 0.14 245)" />
      <path d="M7 14l17 12 17-12" fill="none" stroke="oklch(0.93 0.03 245)" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function FolderIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M5 13a4 4 0 0 1 4-4h10l4 4h16a4 4 0 0 1 4 4v3H5z" fill="oklch(0.70 0.13 75)" />
      <rect x="5" y="17" width="38" height="23" rx="4" fill="oklch(0.80 0.14 80)" />
    </svg>
  );
}

export function ShieldIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M24 5l16 6v11c0 10-7 18-16 21C15 40 8 32 8 22V11z" fill="oklch(0.55 0.15 150)" />
      <path d="M16 24l6 6 11-12" fill="none" stroke="oklch(0.97 0.02 150)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** «Optimizador Croquetil» (nivel 12): un velocímetro de colorines. Es la app Seguridad disfrazada por la tortilla. */
export function OptimizerIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <circle cx="24" cy="26" r="18" fill="oklch(0.62 0.2 330)" />
      <path d="M10 30a14 14 0 0 1 28 0" fill="none" stroke="oklch(0.95 0.1 95)" strokeWidth="4" strokeLinecap="round" />
      <path d="M24 30l9-10" stroke="oklch(0.98 0.02 95)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="24" cy="30" r="3" fill="oklch(0.98 0.02 95)" />
      <path d="M34 6l2 4 4 1-4 2-2 4-2-4-4-2 4-1z" fill="oklch(0.92 0.17 95)" />
    </svg>
  );
}

/** Icono de TortillaGuard: la mascota tortilla, sin marco (como las demás fotos de la app, CroquetaLogo incluida). */
export function TortillaGuardIcon({ className = "", hacker = false }: IconProps & { hacker?: boolean }) {
  return <img src={hacker ? tortillaHackerUrl : tortillaUrl} alt="" aria-hidden="true" draggable={false} className={`object-contain ${className}`} />;
}

/** Móvil con un bocadillo: un SMS que acaba de llegar. */
export function SmsIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="12" y="4" width="22" height="40" rx="5" fill="oklch(0.30 0.03 250)" stroke="oklch(0.75 0.05 250)" strokeWidth="2" />
      <path d="M22 14h20a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-9l-6 5v-5h-5a3 3 0 0 1-3-3V17a3 3 0 0 1 3-3z" fill="oklch(0.75 0.16 75)" />
      <circle cx="27" cy="22" r="1.8" fill="white" />
      <circle cx="32" cy="22" r="1.8" fill="white" />
      <circle cx="37" cy="22" r="1.8" fill="white" />
    </svg>
  );
}

/** Un QR impreso con otro pegado encima, torcido: el nivel del QR trampa. Es un dibujo, no se puede escanear. */
export function QrIcon({ className }: IconProps) {
  const finder = (x: number, y: number, fill: string) => (
    <g>
      <rect x={x} y={y} width="9" height="9" rx="1" fill={fill} />
      <rect x={x + 2} y={y + 2} width="5" height="5" fill="white" />
      <rect x={x + 3.2} y={y + 3.2} width="2.6" height="2.6" fill={fill} />
    </g>
  );
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="4" y="4" width="34" height="34" rx="3" fill="white" />
      {finder(7, 7, "oklch(0.25 0.02 250)")}
      {finder(26, 7, "oklch(0.25 0.02 250)")}
      {finder(7, 26, "oklch(0.25 0.02 250)")}
      <path d="M19 8h3v3h-3zM19 14h3v3h-3zM8 19h3v3H8zM14 19h3v3h-3z" fill="oklch(0.25 0.02 250)" />
      <g transform="rotate(-9 30 30)">
        <rect x="17" y="17" width="26" height="26" rx="2.5" fill="oklch(0.97 0.01 90)" stroke="oklch(0.70 0.15 30)" strokeWidth="1.5" />
        {finder(20, 20, "oklch(0.55 0.20 28)")}
        {finder(31, 20, "oklch(0.55 0.20 28)")}
        {finder(20, 31, "oklch(0.55 0.20 28)")}
        <path d="M32 32h3v3h-3zM37 36h3v3h-3zM32 38h3v2h-3z" fill="oklch(0.55 0.20 28)" />
        <path d="M43 37v6h-6z" fill="oklch(0.85 0.02 90)" />
      </g>
    </svg>
  );
}

/** Memoria USB con una etiqueta escrita a mano: el nivel del USB del aparcamiento. */
export function UsbIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <g transform="rotate(-30 24 24)">
        <rect x="18" y="2" width="12" height="9" rx="1" fill="oklch(0.85 0.01 250)" stroke="oklch(0.60 0.01 250)" strokeWidth="1" />
        <rect x="21" y="5" width="2.5" height="2.5" fill="oklch(0.35 0.02 250)" />
        <rect x="24.5" y="5" width="2.5" height="2.5" fill="oklch(0.35 0.02 250)" />
        <rect x="14" y="10" width="20" height="34" rx="4" fill="oklch(0.22 0.01 250)" />
        <rect x="16.5" y="14" width="15" height="18" rx="1.5" fill="oklch(0.97 0.01 90)" />
        <path d="M18.5 19h11M18.5 23h9M18.5 27h10" stroke="oklch(0.30 0.02 250)" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="24" cy="38" r="2.2" fill="oklch(0.75 0.14 75)" />
      </g>
    </svg>
  );
}

export function ChatIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M8 10h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22l-9 8v-8H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill="oklch(0.68 0.16 300)" />
      <circle cx="16" cy="22" r="2.5" fill="white" />
      <circle cx="24" cy="22" r="2.5" fill="white" />
      <circle cx="32" cy="22" r="2.5" fill="white" />
    </svg>
  );
}

export function TerminalIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="4" y="8" width="40" height="32" rx="5" fill="oklch(0.22 0.02 165)" stroke="oklch(0.55 0.10 155)" strokeWidth="2" />
      <path d="M12 18l7 6-7 6M23 31h12" fill="none" stroke="oklch(0.82 0.17 150)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function NetworkMapIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M24 12v14M24 24L11 36M24 24l13 12" stroke="oklch(0.75 0.09 220)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="11" r="7" fill="oklch(0.65 0.14 220)" />
      <circle cx="11" cy="37" r="6" fill="oklch(0.72 0.16 150)" />
      <circle cx="37" cy="37" r="6" fill="oklch(0.78 0.15 80)" />
    </svg>
  );
}

export function BankIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M24 5l19 10v4H5v-4z" fill="oklch(0.78 0.13 85)" />
      <path d="M11 20v16M20 20v16M28 20v16M37 20v16" stroke="oklch(0.90 0.06 90)" strokeWidth="5" />
      <rect x="5" y="36" width="38" height="6" rx="2" fill="oklch(0.68 0.13 75)" />
      <circle cx="24" cy="13.5" r="2.5" fill="oklch(0.45 0.10 70)" />
    </svg>
  );
}

export function PhoneIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="5" y="5" width="38" height="38" rx="11" fill="oklch(0.62 0.17 150)" />
      <path
        d="M17 13l4 1 2 6-3 3c1.5 3 3 4.5 6 6l3-3 6 2 1 4c0 2-2 4-4 4-10 0-19-9-19-19 0-2 2-4 4-4z"
        fill="white"
      />
    </svg>
  );
}

/** Un gusano con cara de pocos amigos. */
export function WormIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M6 38c0-9 9-9 9-2s9 7 9-3-1-16 10-16" fill="none" stroke="oklch(0.72 0.19 140)" strokeWidth="9" strokeLinecap="round" />
      <path d="M9 34l3 3M19 39l3-3M22 26h4" stroke="oklch(0.50 0.15 140)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="35" cy="17" r="9" fill="oklch(0.78 0.19 140)" />
      <path d="M29 11l5 3M41 11l-5 3" stroke="oklch(0.25 0.06 140)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="17" r="1.8" fill="oklch(0.20 0.05 140)" />
      <circle cx="38" cy="17" r="1.8" fill="oklch(0.20 0.05 140)" />
      <path d="M32 22c2-1.5 4-1.5 6 0" fill="none" stroke="oklch(0.25 0.06 140)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Una persona y una llave. */
export function AccountsIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <circle cx="19" cy="15" r="9" fill="oklch(0.72 0.13 300)" />
      <path d="M3 42c0-10 6-15 16-15s16 5 16 15z" fill="oklch(0.55 0.16 300)" />
      <path d="M35 28v15M35 37h5M35 42h6" fill="none" stroke="oklch(0.84 0.15 85)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="35" cy="23" r="5.5" fill="none" stroke="oklch(0.84 0.15 85)" strokeWidth="3.5" />
    </svg>
  );
}

export function PrinterIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="14" y="5" width="20" height="14" rx="2" fill="oklch(0.95 0.01 250)" />
      <rect x="5" y="16" width="38" height="19" rx="5" fill="oklch(0.58 0.04 250)" />
      <circle cx="36" cy="22" r="2" fill="oklch(0.65 0.22 27)" />
      <rect x="13" y="27" width="22" height="16" rx="2" fill="oklch(0.97 0.01 250)" />
      <path d="M21 32.5a3.2 3.2 0 1 1 4.6 2.9c-1 .5-1.6 1-1.6 2" fill="none" stroke="oklch(0.50 0.16 27)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24" cy="40.3" r="1.2" fill="oklch(0.50 0.16 27)" />
    </svg>
  );
}

export function ReportIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="9" y="7" width="30" height="36" rx="4" fill="oklch(0.92 0.02 150)" />
      <rect x="17" y="4" width="14" height="7" rx="2" fill="oklch(0.55 0.15 150)" />
      <path d="M15 22l3 3 5-6M15 33l3 3 5-6M27 23h7M27 34h7" fill="none" stroke="oklch(0.45 0.12 150)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Llave dorada: la «licencia Premium» del nivel 11. */
export function KeyIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <g transform="rotate(-40 24 24)">
        <circle cx="13" cy="24" r="9" fill="oklch(0.80 0.15 85)" stroke="oklch(0.60 0.13 70)" strokeWidth="2" />
        <circle cx="13" cy="24" r="3.5" fill="oklch(0.30 0.04 60)" />
        <rect x="21" y="21.5" width="22" height="5" rx="1.5" fill="oklch(0.80 0.15 85)" stroke="oklch(0.60 0.13 70)" strokeWidth="1.5" />
        <path d="M34 26.5v6h4v-6M40 26.5v4h3v-4" fill="oklch(0.80 0.15 85)" stroke="oklch(0.60 0.13 70)" strokeWidth="1.5" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Antifaz: alguien que se esconde (nivel 12). No dice quién. */
export function MaskIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path
        d="M4 18c6-4 13-4 20 0 7-4 14-4 20 0 0 9-4 16-11 16-4 0-6-3-9-6-3 3-5 6-9 6-7 0-11-7-11-16z"
        fill="oklch(0.25 0.03 280)"
        stroke="oklch(0.75 0.16 300)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M10 22c2-2 6-2 8 1-2 3-6 3-8-1zM38 22c-2-2-6-2-8 1 2 3 6 3 8-1z" fill="oklch(0.92 0.03 300)" />
      <path d="M3 18l-2-3M45 18l2-3" stroke="oklch(0.75 0.16 300)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function LockIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M15 21v-6a9 9 0 0 1 18 0v6" fill="none" stroke="oklch(0.75 0.05 27)" strokeWidth="4" />
      <rect x="10" y="21" width="28" height="22" rx="4" fill="oklch(0.58 0.21 27)" />
      <circle cx="24" cy="31" r="3" fill="oklch(0.95 0.02 27)" />
      <path d="M24 33v4" stroke="oklch(0.95 0.02 27)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

const FILE_COLORS: Record<string, string> = {
  pdf: "oklch(0.58 0.20 27)",
  txt: "oklch(0.60 0.03 250)",
  xlsx: "oklch(0.55 0.14 150)",
  pptx: "oklch(0.65 0.16 50)",
  jpg: "oklch(0.60 0.14 300)",
  exe: "oklch(0.50 0.05 250)",
  croqlock: "oklch(0.45 0.18 27)",
};

/** Icono de archivo según su extensión: una hoja con una etiqueta de color. */
export function FileIcon({ className, ext }: IconProps & { ext: string }) {
  const color = FILE_COLORS[ext] ?? "oklch(0.60 0.03 250)";
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M12 4h17l9 9v29a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="oklch(0.96 0.005 250)" stroke="oklch(0.80 0.01 250)" />
      <path d="M29 4v9h9" fill="oklch(0.88 0.01 250)" />
      <rect x="6" y="26" width="28" height="12" rx="2" fill={color} />
      <text x="20" y="35" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="white" fontFamily="system-ui, sans-serif">
        {ext === "croqlock" ? "LOCK" : ext.toUpperCase().slice(0, 4) || "?"}
      </text>
    </svg>
  );
}

/** Móvil con una petición «¿Eres tú?» repetida (nivel 10). */
export function MfaIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="10" y="6" width="22" height="38" rx="4" fill="oklch(0.22 0.01 250)" />
      <rect x="12.5" y="10" width="17" height="28" rx="1.5" fill="oklch(0.95 0.01 250)" />
      <rect x="16" y="15" width="10" height="8" rx="1.5" fill="oklch(0.70 0.15 75)" />
      <path d="M18 15v-2a3 3 0 0 1 6 0v2" stroke="oklch(0.70 0.15 75)" strokeWidth="1.8" fill="none" />
      <rect x="15" y="27" width="5.5" height="4" rx="1" fill="oklch(0.62 0.15 150)" />
      <rect x="21.5" y="27" width="5.5" height="4" rx="1" fill="oklch(0.58 0.19 27)" />
      <circle cx="36" cy="12" r="8" fill="oklch(0.58 0.19 27)" />
      <path d="M33.3 9.5a2.8 2.8 0 1 1 3.6 2.7c-.6.2-.9.7-.9 1.3v.5M36 16.6v.2" stroke="white" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Tickets de soporte (tomo 3): un ticket con muescas y una etiqueta de prioridad. */
export function TicketIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path d="M6 13a3 3 0 0 1 3-3h30a3 3 0 0 1 3 3v6a5 5 0 0 0 0 10v6a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-6a5 5 0 0 0 0-10z" fill="oklch(0.78 0.13 75)" />
      <path d="M31 12v24" stroke="oklch(0.55 0.1 65)" strokeWidth="2" strokeDasharray="3 3" />
      <path d="M12 19h13M12 24.5h10M12 30h12" stroke="oklch(0.42 0.08 60)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="37" cy="24" r="3" fill="oklch(0.62 0.21 27)" />
    </svg>
  );
}

/** Vigía (tomo 3): un ojo con el barrido de un radar. */
export function SiemIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="3" y="7" width="42" height="34" rx="8" fill="oklch(0.25 0.05 240)" />
      <path d="M8 24c4.5-7 9.8-10.5 16-10.5S35.5 17 40 24c-4.5 7-9.8 10.5-16 10.5S12.5 31 8 24z" fill="oklch(0.82 0.1 220)" />
      <circle cx="24" cy="24" r="7.5" fill="oklch(0.3 0.08 240)" />
      <path d="M24 24 30.5 20.3A7.5 7.5 0 0 0 24 16.5z" fill="oklch(0.78 0.17 150)" />
      <circle cx="24" cy="24" r="2" fill="oklch(0.95 0.02 220)" />
    </svg>
  );
}

export function WifiIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="3" y="5" width="42" height="38" rx="10" fill="oklch(0.42 0.12 250)" />
      <path d="M9.5 20.5a21 21 0 0 1 29 0" fill="none" stroke="oklch(0.95 0.02 250)" strokeWidth="4" strokeLinecap="round" />
      <path d="M15 26.3a13 13 0 0 1 18 0" fill="none" stroke="oklch(0.95 0.02 250)" strokeWidth="4" strokeLinecap="round" />
      <path d="M20.4 32a5.5 5.5 0 0 1 7.2 0" fill="none" stroke="oklch(0.95 0.02 250)" strokeWidth="4" strokeLinecap="round" />
      <path d="M33 29.5h8.5v5.7c0 3-1.9 5-4.25 6-2.35-1-4.25-3-4.25-6z" fill="oklch(0.78 0.17 150)" stroke="oklch(0.3 0.08 250)" strokeWidth="1.2" />
    </svg>
  );
}

export function LanIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="3" y="5" width="42" height="38" rx="10" fill="oklch(0.3 0.06 200)" />
      <path d="M24 14v8M14 30v-4h20v4M24 22v4" fill="none" stroke="oklch(0.85 0.06 200)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="17" y="9" width="14" height="7" rx="2" fill="oklch(0.78 0.17 150)" />
      <rect x="8" y="30" width="12" height="8" rx="2" fill="oklch(0.9 0.03 200)" />
      <rect x="28" y="30" width="12" height="8" rx="2" fill="oklch(0.82 0.15 70)" />
    </svg>
  );
}

export function TimelineIcon({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="3" y="5" width="42" height="38" rx="10" fill="oklch(0.3 0.05 300)" />
      <path d="M12 12v24" stroke="oklch(0.85 0.05 300)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="12" cy="15" r="3" fill="oklch(0.78 0.17 150)" />
      <circle cx="12" cy="24" r="3" fill="oklch(0.82 0.15 70)" />
      <circle cx="12" cy="33" r="3" fill="oklch(0.65 0.2 25)" />
      <rect x="18" y="12" width="20" height="6" rx="2" fill="oklch(0.92 0.02 300)" />
      <rect x="18" y="21" width="16" height="6" rx="2" fill="oklch(0.92 0.02 300)" />
      <rect x="18" y="30" width="19" height="6" rx="2" fill="oklch(0.92 0.02 300)" />
    </svg>
  );
}
