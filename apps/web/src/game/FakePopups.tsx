import { useEffect, useRef, useState } from "react";
import { useOs } from "../os/store.ts";
import { usePlayerMachine } from "./store.ts";

/**
 * Síntoma visible de la infección: ventanas emergentes falsas y cutres, como las de un PC infectado de verdad.
 * Son solo aspecto (no cambian la partida). La lección: no se pincha en ellas; se cierran y se usa Seguridad.
 *
 * Límites de seguridad del plan: nunca piden datos, no hay destellos rápidos y todas dicen «simulación».
 */

interface PopupTemplate {
  title: string;
  headline: string;
  text: string;
  cta: string;
  style: "alert" | "prize" | "support" | "speed";
}

const TEMPLATES: PopupTemplate[] = [
  {
    style: "alert",
    title: "⚠ ALERTA DE SEGURIDAD ⚠",
    headline: "¡¡TU PC TIENE 47 VIRUS!!",
    text: "Tus archivos están en PELIGRO. Descarga CroqCleaner PRO 100% GRATIS y elimina todos los virus en 1 clic.",
    cta: "DESCARGAR AHORA",
  },
  {
    style: "prize",
    title: "🎉 ¡¡FELICIDADES!! 🎉",
    headline: "Eres el visitante 1.000.000",
    text: "Has ganado un MóvilPhone 27 Ultra. Solo quedan 2 minutos para reclamarlo. ¡No lo dejes escapar!",
    cta: "RECLAMAR PREMIO",
  },
  {
    style: "support",
    title: "Soporte Técnico Oficial",
    headline: "Su equipo ha sido BLOQUEADO",
    text: "Hemos detectado actividad ilegal. No apague el ordenador. Pulse el botón para hablar con un técnico certificado.",
    cta: "HABLAR CON UN TÉCNICO",
  },
  {
    style: "speed",
    title: "TurboCroqueta 2026",
    headline: "¿Tu PC va LENTO?",
    text: "Acelera tu ordenador un 300% con TurboCroqueta. Recomendado por 9 de cada 10 cuñados.",
    cta: "¡¡ACELERAR YA!!",
  },
];

const FIRST_POPUP_MS = 6000;
const POPUP_EVERY_MS = 11000;
const MAX_POPUPS = 4;
const POPUP_WIDTH = 300;

interface Popup {
  id: number;
  template: PopupTemplate;
  x: number;
  y: number;
}

let popupSeq = 1;

export function FakePopups() {
  const infected = usePlayerMachine()?.status === "infected";
  const viewport = useOs((s) => s.viewport);
  const [popups, setPopups] = useState<Popup[]>([]);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const spawn = () => {
    const vp = viewportRef.current;
    setPopups((current) => {
      if (current.length >= MAX_POPUPS) return current;
      const template = TEMPLATES[(popupSeq - 1) % TEMPLATES.length]!;
      const width = Math.min(POPUP_WIDTH, vp.width - 16);
      return [
        ...current,
        {
          id: popupSeq++,
          template,
          x: Math.round(8 + Math.random() * Math.max(0, vp.width - width - 16)),
          y: Math.round(8 + Math.random() * Math.max(0, vp.height - 300)),
        },
      ];
    });
  };

  // Mientras el equipo está infectado, van saliendo ventanas. Al limpiarlo (o al cifrarse), desaparecen.
  useEffect(() => {
    if (!infected) {
      setPopups([]);
      return;
    }
    const first = setTimeout(spawn, FIRST_POPUP_MS);
    const every = setInterval(spawn, POPUP_EVERY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [infected]);

  const close = (id: number) => setPopups((current) => current.filter((p) => p.id !== id));

  const clickCta = (id: number) => {
    close(id);
    useOs
      .getState()
      .notify(
        "⚠ Era una ventana falsa del virus",
        "Nunca pinches en estas ventanas: suelen instalar más virus o robar datos. Ciérralas y usa la app Seguridad.",
      );
    // El clásico: pinchar en una ventana falsa abre otra.
    setTimeout(spawn, 600);
  };

  return (
    <>
      {popups.map((p) => (
        <FakePopup key={p.id} popup={p} onClose={() => close(p.id)} onCta={() => clickCta(p.id)} />
      ))}
    </>
  );
}

const STYLES: Record<PopupTemplate["style"], { frame: string; bar: string; headline: string; cta: string }> = {
  alert: {
    frame: "border-4 border-double border-red-600 bg-yellow-200",
    bar: "bg-gradient-to-r from-red-700 via-red-500 to-red-700 text-yellow-200",
    headline: "text-red-700 animate-[slow-blink_1.6s_steps(1)_infinite]",
    cta: "bg-gradient-to-b from-lime-300 to-green-600 text-white border-2 border-green-900",
  },
  prize: {
    frame: "border-4 border-fuchsia-500 bg-gradient-to-br from-yellow-100 via-pink-100 to-cyan-100",
    bar: "bg-gradient-to-r from-fuchsia-600 via-yellow-400 to-cyan-500 text-white",
    headline: "text-fuchsia-700",
    cta: "bg-gradient-to-b from-yellow-300 to-orange-500 text-red-800 border-2 border-red-700",
  },
  support: {
    frame: "border-2 border-blue-900 bg-white",
    bar: "bg-blue-800 text-white",
    headline: "text-blue-900 uppercase",
    cta: "bg-red-600 text-white border-2 border-red-900",
  },
  speed: {
    frame: "border-4 border-orange-500 bg-gradient-to-b from-white to-orange-100",
    bar: "bg-gradient-to-r from-orange-600 to-yellow-400 text-white italic",
    headline: "text-orange-600 italic",
    cta: "bg-gradient-to-b from-cyan-300 to-blue-600 text-white border-2 border-blue-900",
  },
};

function FakePopup({ popup, onClose, onCta }: { popup: Popup; onClose: () => void; onCta: () => void }) {
  const { template: t } = popup;
  const s = STYLES[t.style];
  return (
    <div
      role="dialog"
      aria-label={`Ventana emergente sospechosa: ${t.title}`}
      style={{ left: popup.x, top: popup.y, width: POPUP_WIDTH, maxWidth: "calc(100% - 16px)" }}
      className={`animate-pop-in absolute z-[8000] shadow-[6px_6px_0_rgb(0_0_0/0.45)] select-none ${s.frame}`}
    >
      <div className={`flex items-center justify-between px-2 py-0.5 text-xs font-bold ${s.bar}`}>
        <span className="truncate font-['Comic_Sans_MS','Comic_Sans',cursive]">{t.title}</span>
        {/* La X diminuta, como en las ventanas falsas de verdad. */}
        <button type="button" onClick={onClose} aria-label="Cerrar ventana emergente" className="ml-2 grid size-4 shrink-0 place-items-center bg-white/80 text-[9px] leading-none text-black hover:bg-white">
          x
        </button>
      </div>
      <div className="space-y-2 p-3 text-center font-['Comic_Sans_MS','Comic_Sans',cursive] text-neutral-900">
        <p className={`text-lg leading-tight font-black ${s.headline}`}>{t.headline}</p>
        <p className="text-xs leading-snug">{t.text}</p>
        <button type="button" onClick={onCta} className={`w-full px-3 py-2 text-sm font-black tracking-wide shadow-md ${s.cta}`}>
          {t.cta}
        </button>
        <p className="text-[9px] text-neutral-500">simulación educativa · no es real</p>
      </div>
    </div>
  );
}
