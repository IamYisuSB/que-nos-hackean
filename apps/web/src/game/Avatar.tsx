import alexUrl from "../assets/alex.webp";
import boletusUrl from "../assets/croqueta-boletus.webp";
import diegoUrl from "../assets/diego.webp";
import hackerUrl from "../assets/favicon.png";
import javiUrl from "../assets/javi.webp";
import { villainStyle } from "./villains.ts";
import luciaUrl from "../assets/lucia.webp";
import menosMovilUrl from "../assets/menosmovil.webp";
import martaUrl from "../assets/marta.webp";
import pacoUrl from "../assets/paco.webp";
import tortillaUrl from "../assets/tortilla-hacker.webp";

/** Fotos de perfil por id de personaje. «voice» es el falso Paco del nivel 6: a propósito, se ve igual que el auténtico. Igual la falsa operadora del nivel 17: en la llamada sale el logo de MenosMóvil, como si fuera ella. Quien no tenga foto sale con sus iniciales. */
const PHOTOS: Record<string, string> = { alex: alexUrl, paco: pacoUrl, lucia: luciaUrl, marta: martaUrl, diego: diegoUrl, hacker: hackerUrl, voice: pacoUrl, tortilla: tortillaUrl, boletus: boletusUrl, javi: javiUrl, menosmovil: menosMovilUrl, "falsa-operadora": menosMovilUrl };

/** Un número de teléfono (alguien que no está en la agenda) no tiene iniciales: sale un interrogante. */
const initials = (name: string) =>
  /^\d/.test(name)
    ? "?"
    : name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2);

export function Avatar({ id, name, className = "size-12" }: { id: string; name: string; className?: string }) {
  const photo = PHOTOS[id];
  if (photo) return <img src={photo} alt="" draggable={false} className={`shrink-0 rounded-full object-cover ring-2 ${villainStyle(id)?.ring ?? "ring-os-accent/60"} ${className}`} />;
  return (
    <div className={`grid shrink-0 place-items-center rounded-full bg-os-accent font-bold text-os-accent-fg ${className}`} aria-hidden="true">
      {initials(name)}
    </div>
  );
}
