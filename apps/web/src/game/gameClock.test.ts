import { describe, expect, test } from "bun:test";
import { toGameTime } from "./gameClock.ts";

// Viernes 18 de diciembre de 2026, 12:00 (hora local).
const startedAt = new Date(2026, 11, 18, 12, 0);
const minutes = (n: number) => new Date(startedAt.getTime() + n * 60_000);

describe("reloj del juego", () => {
  test("sin clock marca la hora real", () => {
    expect(toGameTime(minutes(5), undefined, startedAt)).toEqual(minutes(5));
  });

  test("empieza el día y la hora del caso y avanza con el tiempo real", () => {
    const clock = { weekday: "lunes", time: "08:05" } as const;
    expect(toGameTime(startedAt, clock, startedAt)).toEqual(new Date(2026, 11, 14, 8, 5));
    expect(toGameTime(minutes(10), clock, startedAt)).toEqual(new Date(2026, 11, 14, 8, 15));
  });

  test("si el día del caso es hoy, usa la fecha de hoy", () => {
    expect(toGameTime(startedAt, { weekday: "viernes", time: "09:00" }, startedAt)).toEqual(new Date(2026, 11, 18, 9, 0));
  });

  test("no avanza más de 2 horas aunque la partida se siga otro día", () => {
    const clock = { weekday: "jueves", time: "09:58" } as const;
    expect(toGameTime(minutes(60 * 24), clock, startedAt)).toEqual(new Date(2026, 11, 17, 11, 58));
  });
});
