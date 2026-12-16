/** Iconos propios en SVG. Decorativos: el texto que los acompaña es el que se anuncia. */
interface IconProps {
  className?: string;
}

const base = { "aria-hidden": true, focusable: false } as const;

export function CroquetaLogo({ className }: IconProps) {
  return (
    <svg {...base} viewBox="0 0 32 32" className={className}>
      <ellipse cx="16" cy="16" rx="13" ry="9" transform="rotate(-20 16 16)" fill="oklch(0.72 0.14 65)" />
      <ellipse cx="16" cy="16" rx="13" ry="9" transform="rotate(-20 16 16)" fill="none" stroke="oklch(0.45 0.09 50)" strokeWidth="1.5" />
      <circle cx="11" cy="15" r="1.2" fill="oklch(0.50 0.10 55)" />
      <circle cx="17" cy="12" r="1" fill="oklch(0.50 0.10 55)" />
      <circle cx="20" cy="18" r="1.3" fill="oklch(0.50 0.10 55)" />
      <circle cx="14" cy="20" r="0.9" fill="oklch(0.50 0.10 55)" />
    </svg>
  );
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
