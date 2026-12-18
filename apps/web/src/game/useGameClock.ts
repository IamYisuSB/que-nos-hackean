import { useNow } from "../os/hooks.ts";
import { toGameTime } from "./gameClock.ts";
import { useGame } from "./store.ts";

/** Convierte una hora real en la del PC de la partida en curso. */
export function useGameTime(): (real: Date) => Date {
  const run = useGame((s) => s.run);
  return (real) => (run ? toGameTime(real, run.case.clock, new Date(run.createdAt)) : real);
}

/** Hora actual del PC de la partida en curso. */
export function useGameNow(): Date {
  const now = useNow();
  return useGameTime()(now);
}
