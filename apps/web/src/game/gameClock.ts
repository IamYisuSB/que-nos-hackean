import type { CaseData } from "@hle/shared";

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;

/** Como mucho, el reloj del juego avanza 2 horas: al seguir otro día una partida, no se hace de noche. */
const MAX_ELAPSED_MS = 2 * 60 * 60 * 1000;

/**
 * Hora que marca el PC simulado. Si el caso tiene `clock`, empieza ese día de la semana
 * (el más reciente) a esa hora cuando se creó la partida, y avanza con el tiempo real.
 * Así cuadra con las horas de correos, archivos y copias del caso.
 */
export function toGameTime(real: Date, clock: CaseData["clock"], startedAt: Date): Date {
  if (!clock) return real;
  const [hours = 0, minutes = 0] = clock.time.split(":").map(Number);
  const start = new Date(startedAt);
  start.setDate(start.getDate() - ((start.getDay() - WEEKDAYS.indexOf(clock.weekday) + 7) % 7));
  start.setHours(hours, minutes, 0, 0);
  const elapsed = Math.min(Math.max(real.getTime() - startedAt.getTime(), 0), MAX_ELAPSED_MS);
  return new Date(start.getTime() + elapsed);
}
