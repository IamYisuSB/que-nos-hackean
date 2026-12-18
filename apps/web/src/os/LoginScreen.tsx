import { volumeOf } from "@hle/shared";
import { type FormEvent, useId, useState } from "react";
import { formatLongDate, formatTime, useNow } from "./hooks.ts";
import { PowerIcon } from "./icons.tsx";
import { Avatar } from "../game/Avatar.tsx";
import { useGame, usePcInfo } from "../game/store.ts";
import { useOs } from "./store.ts";

/**
 * PIN del empleado ficticio. Está escrito en un pósit a propósito: es la primera mala práctica del juego.
 * En el tomo 2 «por fin» lo cambiaron… a 1234 al revés, y siguen teniéndolo en el pósit.
 */
export const EMPLOYEE_PIN = "1234";
export const NEW_EMPLOYEE_PIN = "4321";

export function LoginScreen() {
  const login = useOs((s) => s.login);
  const shutdown = useOs((s) => s.shutdown);
  const { user, userId, machine } = usePcInfo();
  const now = useNow();
  const changed = volumeOf(useGame((g) => g.caseData?.difficulty ?? 1)) >= 2;
  const expected = changed ? NEW_EMPLOYEE_PIN : EMPLOYEE_PIN;
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const pinId = useId();
  const errorId = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pin === expected) login();
    else {
      setError(true);
      setPin("");
    }
  };

  return (
    <div className="wallpaper fixed inset-0 overflow-y-auto text-white">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-sm" aria-hidden="true" />
      {/*
        Nada va superpuesto: todo está en el flujo normal, así que nunca se pisa, sea cual sea el tamaño.
        Pantalla estrecha: una columna que se puede desplazar. Pantalla ancha: el pósit va al lado del formulario.
      */}
      <div className="relative flex min-h-full flex-col items-center gap-6 p-6 sm:gap-8">
        <div className="relative mt-auto text-center">
          <p className="text-5xl font-light tabular-nums sm:text-6xl">{formatTime(now)}</p>
          <p className="mt-1 text-lg text-white/80 first-letter:uppercase">{formatLongDate(now)}</p>
        </div>

        <div className="flex w-full flex-col items-center gap-6 lg:flex-row lg:justify-center lg:gap-12">
          {/* Hueco del mismo ancho que el pósit, para que el formulario quede centrado en pantalla ancha. */}
          <div className="hidden w-40 shrink-0 lg:block" aria-hidden="true" />
          <form onSubmit={submit} className="relative flex w-full max-w-xs flex-col items-center gap-4">
            <Avatar id={userId} name={user.name} className="size-24 text-3xl shadow-lg" />
            <div className="text-center">
              <h1 className="text-xl font-semibold">{user.name}</h1>
              <p className="text-sm text-white/70">{user.role} · {machine?.name}</p>
            </div>

            <label htmlFor={pinId} className="sr-only">
              PIN
            </label>
            <div className="flex w-full gap-2">
              <input
                id={pinId}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder="PIN"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ""));
                  setError(false);
                }}
                aria-invalid={error}
                aria-describedby={error ? errorId : undefined}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-white/25 bg-white/15 px-4 py-2.5 text-center text-lg tracking-[0.5em] text-white placeholder:tracking-normal placeholder:text-white/50"
              />
              <button type="submit" className="rounded-lg bg-os-accent px-4 font-semibold text-os-accent-fg hover:brightness-110">
                Entrar
              </button>
            </div>
            {error && (
              <p id={errorId} role="alert" className="rounded-md bg-os-danger/90 px-3 py-1.5 text-sm font-medium">
                ✖ PIN incorrecto. Pista: mira el pósit.
              </p>
            )}
          </form>

          {/* El pósit pegado al monitor: mala práctica intencionada que el juego explicará más adelante. */}
          <aside
            aria-label="Pósit pegado al monitor"
            className="relative w-40 shrink-0 rotate-3 bg-yellow-200 p-3 font-[cursive] text-neutral-800 shadow-xl lg:rotate-6"
          >
            {changed ? (
              <>
                <p className="text-sm">PIN del ordenador:</p>
                <p className="text-lg font-bold text-neutral-500 line-through decoration-red-600 decoration-2">{EMPLOYEE_PIN}</p>
                <p className="text-2xl font-bold">{NEW_EMPLOYEE_PIN}</p>
                <p className="mt-1 text-xs">¡Cambiado! Ahora al revés, imposible de adivinar 😎</p>
              </>
            ) : (
              <>
                <p className="text-sm">PIN del ordenador:</p>
                <p className="text-2xl font-bold">{EMPLOYEE_PIN}</p>
                <p className="mt-1 text-xs">¡No se lo digas a nadie!</p>
              </>
            )}
          </aside>
        </div>

        <div className="mt-auto flex w-full items-center justify-between gap-4 pt-2 text-xs text-white/70">
          <span>Simulación educativa · este PIN es parte del juego</span>
          <button type="button" onClick={() => useGame.getState().leave()} className="ml-auto shrink-0 rounded-md px-2 py-1 hover:bg-white/10">
            ← Volver a los casos
          </button>
          <button type="button" onClick={shutdown} className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 hover:bg-white/10">
            <PowerIcon className="size-4" /> Apagar
          </button>
        </div>
      </div>
    </div>
  );
}
