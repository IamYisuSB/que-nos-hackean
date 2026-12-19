import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import alexUrl from "../assets/alex.webp";
import pacoUrl from "../assets/paco.webp";
import { ChatIcon, CroquetaLogo, FolderIcon, MailIcon, TerminalIcon } from "../os/icons.tsx";
import { BugIcon, TrophyIcon } from "./lobbyIcons.tsx";

/**
 * Bienvenida de la primera visita: el primer día de Alex en Croquetas Digitales, contado por Paco, el jefe.
 * Cuatro hojas: la acreditación, cómo se juega, la cuenta (recomendada) y dos detalles antes de empezar.
 * Se cierra con «Saltar», Escape o la X, y no vuelve a salir (se puede repetir desde el pie de la portada).
 */

interface Props {
  open: boolean;
  onClose: () => void;
  /** Las cuentas existen en este servidor y el jugador aún no tiene una. */
  canCreateAccount: boolean;
  onCreateAccount: () => void;
  onPlay: () => void;
  playLabel: string;
}

interface Sheet {
  tab: string;
  title: string;
  paco: string;
  stage: ReactNode;
  body?: ReactNode;
}

export function WelcomeDialog({ open, onClose, canCreateAccount, onCreateAccount, onPlay, playLabel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStep(0);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const sheets: Sheet[] = [
    {
      tab: "Acreditación",
      title: "Tu primer día",
      paco: "¡Hombre, Alex! Bienvenido a Croquetas Digitales. Eres el nuevo de informática, así que si algo se rompe… te toca a ti. Toma, tu acreditación.",
      stage: <Badge />,
    },
    {
      tab: "Cómo va",
      title: "Cómo funciona esto",
      paco: "Cada nivel es un día en la oficina. Yo te escribo por el chat lo que hay que hacer. Y desconfía de todo: correos, llamadas, USB que aparecen solos…",
      stage: <MiniDesktop />,
      body: (
        <ol className="welcome-list">
          <li>
            <b>Usa el PC como uno de verdad:</b> correo, chat, archivos, navegador y terminal.
          </li>
          <li>
            <b>Tus decisiones cuentan.</b> Si picas, verás lo que pasa y por qué.
          </li>
          <li>
            <b>Si te atascas,</b> repite el nivel: cada vez lo verás más claro.
          </li>
        </ol>
      ),
    },
    {
      tab: "Tu cuenta",
      title: "Guarda lo que avances",
      paco: canCreateAccount
        ? "Un consejo de jefe: hazte una cuenta. Sin ella, si borras el navegador o cambias de ordenador, vuelves a empezar desde el nivel 1."
        : "Tu avance se guarda en este navegador. Si lo borras, vuelves a empezar desde el nivel 1, así que ojo con limpiar el historial.",
      stage: <CodeMail />,
      body: canCreateAccount ? (
        <ol className="welcome-list">
          <li>
            <b>Solo tu correo y un nombre de usuario.</b> Nada más.
          </li>
          <li>
            <b>Sin contraseña:</b> entras con un código de 6 cifras que te llega al correo.
          </li>
          <li>
            <b>Tu progreso te sigue</b> en el móvil, en el PC y donde juegues.
          </li>
        </ol>
      ) : undefined,
    },
    {
      tab: "Antes de empezar",
      title: "Un par de cosas más",
      paco: "Y tranquilo, que aquí nada es de verdad: ni los virus ni los hackers. Bueno, eso espero. ¡Venga, a trabajar!",
      stage: <Stamp />,
      body: <Tips />,
    },
  ];
  const sheet = sheets[step]!;
  const last = step === sheets.length - 1;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="welcome force-dark m-auto h-[min(42rem,92dvh)] w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-2xl p-0 text-card-foreground"
    >
      <div className="flex h-full flex-col">
        {/* Pestañas de carpeta: dónde estás y adónde puedes saltar. */}
        <nav aria-label="Hojas de la bienvenida" className="welcome-tabs">
          {sheets.map((s, i) => (
            <button
              key={s.tab}
              type="button"
              className="welcome-tab"
              aria-current={i === step ? "step" : undefined}
              data-done={i < step || undefined}
              onClick={() => setStep(i)}
            >
              <span className="font-mono text-[0.65rem] opacity-70">{String(i + 1).padStart(2, "0")}</span>
              <span className="hidden sm:inline">{s.tab}</span>
            </button>
          ))}
          <button type="button" onClick={onClose} aria-label="Cerrar la bienvenida" className="welcome-close">
            ×
          </button>
        </nav>

        <div key={step} className="welcome-sheet min-h-0 flex-1 overflow-y-auto">
          <div className="welcome-stage" aria-hidden="true">
            {sheet.stage}
          </div>
          <div className="px-5 pt-4 pb-2 sm:px-6">
            <p className="font-mono text-[0.7rem] tracking-[0.2em] text-primary uppercase">
              Hoja {step + 1} de {sheets.length}
            </p>
            <h2 id={titleId} className="mt-1 text-2xl leading-tight font-black tracking-tight">
              {sheet.title}
            </h2>
            {/* Paco habla como en el chat del juego. */}
            <figure className="mt-4 flex items-start gap-3">
              <img src={pacoUrl} alt="" className="size-10 shrink-0 rounded-full object-cover ring-2 ring-primary/50" draggable={false} />
              <div className="min-w-0">
                <figcaption className="text-xs text-muted-foreground">
                  <b className="text-foreground">Paco Gómez</b> · tu jefe
                </figcaption>
                <blockquote className="welcome-bubble mt-1">{sheet.paco}</blockquote>
              </div>
            </figure>
            {sheet.body && <div className="mt-4">{sheet.body}</div>}
          </div>
        </div>

        <footer className="flex items-center gap-2 border-t border-border px-5 py-3 sm:px-6">
          {step === 0 ? (
            <button type="button" onClick={onClose} className="text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Saltar
            </button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => setStep(step - 1)}>
              Atrás
            </Button>
          )}
          <span className="flex-1" />
          {last ? (
            <Button type="button" onClick={onPlay}>
              {playLabel}
            </Button>
          ) : step === 2 && canCreateAccount ? (
            // La cuenta es lo recomendado: es el botón principal, y «Ahora no» sigue sin ella.
            <>
              <Button type="button" variant="ghost" onClick={() => setStep(step + 1)}>
                Ahora no
              </Button>
              <Button type="button" onClick={onCreateAccount}>
                Crear mi cuenta
              </Button>
            </>
          ) : (
            <Button type="button" onClick={() => setStep(step + 1)}>
              Siguiente
            </Button>
          )}
        </footer>
      </div>
    </dialog>
  );
}

/** Acreditación de empleado de Alex, colgando de su cinta. */
function Badge() {
  return (
    <div className="welcome-badge-wrap">
      <span className="welcome-lanyard" />
      <div className="welcome-badge">
        <span className="welcome-badge-hole" />
        <div className="flex items-center gap-1.5 text-[0.6rem] font-black tracking-wider text-primary uppercase">
          <CroquetaLogo className="size-4" />
          Croquetas Digitales S.L.
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <img src={alexUrl} alt="" className="size-14 rounded-lg object-cover ring-1 ring-black/10" draggable={false} />
          <div className="min-w-0 text-left">
            <p className="text-base leading-tight font-black text-neutral-900">Alex Martín</p>
            <p className="text-xs text-neutral-600">Informática · Soporte</p>
            <p className="mt-1 font-mono text-[0.6rem] text-neutral-500">EMP-0042 · Planta 1</p>
          </div>
        </div>
        <div className="welcome-barcode" />
      </div>
    </div>
  );
}

/** El escritorio en pequeño: las apps que vas a usar. */
function MiniDesktop() {
  const apps = [
    { name: "Correo", icon: <MailIcon /> },
    { name: "Chat", icon: <ChatIcon />, ping: true },
    { name: "Archivos", icon: <FolderIcon /> },
    { name: "Terminal", icon: <TerminalIcon /> },
  ];
  return (
    <div className="welcome-desktop">
      {apps.map((a) => (
        <div key={a.name} className="flex flex-col items-center gap-1">
          <span className="relative size-11 [&>svg]:size-full">
            {a.icon}
            {a.ping && <span className="welcome-ping">1</span>}
          </span>
          <span className="text-[0.65rem] font-semibold text-white/90 [text-shadow:0_1px_2px_black]">{a.name}</span>
        </div>
      ))}
    </div>
  );
}

/** Un correo con el código para entrar, sin contraseña. */
function CodeMail() {
  return (
    <div className="welcome-mail">
      <p className="text-[0.65rem] text-neutral-500">
        <b className="text-neutral-700">De:</b> ¡Que nos hackean! · <b className="text-neutral-700">Asunto:</b> Tu código
      </p>
      <div className="mt-2 flex justify-center gap-1.5 font-mono">
        {["4", "8", "1", "2", "0", "7"].map((d, i) => (
          <span key={i} className="welcome-digit" style={{ animationDelay: `${i * 70}ms` }}>
            {d}
          </span>
        ))}
      </div>
      <p className="mt-2 text-center text-[0.65rem] text-neutral-500">Caduca en 10 minutos · no se lo des a nadie</p>
    </div>
  );
}

/** Sello de «Simulación» sobre un papel: aquí nada es real. */
function Stamp() {
  return (
    <div className="welcome-paper">
      <span className="welcome-paper-line w-4/5" />
      <span className="welcome-paper-line w-3/5" />
      <span className="welcome-paper-line w-2/3" />
      <span className="welcome-stamp">Simulación</span>
    </div>
  );
}

/** Lo que conviene saber de la portada antes de empezar. */
function Tips() {
  const tips = [
    { icon: <TrophyIcon className="size-5 text-amber-400" />, text: "La copa de cada nivel abre su ranking." },
    { icon: <BugIcon className="size-5 text-primary" />, text: "¿Algo falla o tienes una idea? Cuéntalo en «Fallos e ideas»." },
    { icon: <span className="welcome-sim">SIM</span>, text: "Todo es simulado: no toca tu ordenador ni tus datos." },
  ];
  return (
    <ul className="space-y-2">
      {tips.map((t) => (
        <li key={t.text} className="welcome-tip">
          <span className="grid size-8 shrink-0 place-items-center">{t.icon}</span>
          <span>{t.text}</span>
        </li>
      ))}
    </ul>
  );
}
