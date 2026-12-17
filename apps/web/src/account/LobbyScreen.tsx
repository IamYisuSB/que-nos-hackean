import type { CaseSummary, RankingEntry, Run } from "@hle/shared";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { newGuestRun, readGuestRun } from "../game/guest.ts";
import { flushSync, useGame } from "../game/store.ts";
import { useOs } from "../os/store.ts";
import { ApiError, api } from "./api.ts";
import { authClient } from "./auth.ts";

interface LobbyData {
  cases: CaseSummary[];
  active: Run | null;
  rankings: Record<string, RankingEntry[]>;
}

const message = (err: unknown) => (err instanceof ApiError ? err.message : "Algo ha fallado. Inténtalo de nuevo.");

/** Elección de caso, partida a medias y ranking. `alias` es null si se juega sin cuenta. */
export function LobbyScreen({ alias, onAccount }: { alias: string | null; onAccount: () => void }) {
  const guest = alias === null;
  const [data, setData] = useState<LobbyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      // Si venimos de una partida, primero termina de guardarse.
      await flushSync();
      const [cases, active] = await Promise.all([api.cases(), guest ? readGuestRun() : api.activeRun()]);
      const rankings = await Promise.all(cases.map((c) => api.ranking(c.slug)));
      setData({ cases, active, rankings: Object.fromEntries(rankings.map((r) => [r.caseSlug, r.entries])) });
    } catch (err) {
      setError(message(err));
    }
  }, [guest]);
  useEffect(() => void refresh(), [refresh]);

  const play = (run: Run) => {
    useGame.getState().load(run, guest);
    useOs.getState().boot();
  };
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };
  const startNew = (slug: string) => run(async () => {
      if (!guest) return play(await api.startRun(slug));
      const { version, content } = await api.case(slug);
      play(newGuestRun(content, version));
    });
  // Se vuelve a pedir: puede que haya avanzado en otro dispositivo con esta pantalla abierta.
  const resume = () =>
    run(async () => {
      const active = guest ? readGuestRun() : await api.activeRun();
      if (active) return play(active);
      await refresh();
      setBusy(false);
    });
  const signOut = () =>
    run(async () => {
      const { error: failed } = await authClient.signOut();
      if (failed) throw new ApiError(0, "No se ha podido cerrar la sesión.");
    });

  return (
    <main className="fixed inset-0 overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black tracking-tight">Hackea la empresa</h1>
            <p className="text-muted-foreground">
              {guest ? "Aprende a reconocer amenazas en un PC simulado. Elige un caso y juega." : `Hola, ${alias}. Elige un caso.`}
            </p>
          </div>
          {guest ? (
            <Button variant="outline" className="h-9 px-3" onClick={onAccount} disabled={busy}>
              Cuenta (opcional)
            </Button>
          ) : (
            <Button variant="outline" className="h-9 px-3" onClick={() => void signOut()} disabled={busy}>
              Salir de la cuenta
            </Button>
          )}
        </header>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/60 bg-destructive/15 px-4 py-3 text-sm">
            <span>✖ {error}</span>
            <Button variant="outline" onClick={() => void refresh()}>
              Reintentar
            </Button>
          </div>
        )}
        {!data && !error && <p role="status">Cargando los casos…</p>}

        {data?.cases.map((c) => {
          const active = data.active?.case.slug === c.slug ? data.active : null;
          return (
            <Card key={c.slug}>
              <CardHeader>
                <CardTitle className="text-xl font-bold">
                  <h2>
                    Nivel {c.difficulty} · {c.title}
                  </h2>
                </CardTitle>
                <CardDescription>{c.summary}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5">
                <div className="flex flex-wrap items-center gap-2">
                  {active && (
                    <Button className="h-10 px-4" onClick={() => void resume()} disabled={busy}>
                      ▶ Continuar partida
                    </Button>
                  )}
                  <Button variant={active ? "outline" : "default"} className="h-10 px-4" onClick={() => void startNew(c.slug)} disabled={busy}>
                    {active ? "Empezar de cero" : "Jugar"}
                  </Button>
                  {active && <p className="text-sm text-muted-foreground">Si empiezas de cero, la partida a medias se pierde.</p>}
                </div>
                <RankingList entries={data.rankings[c.slug] ?? []} />
                {guest && <p className="text-sm text-muted-foreground">Sin cuenta, tu partida se guarda en este navegador y no sale en el ranking.</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </main>
  );
}

function RankingList({ entries }: { entries: RankingEntry[] }) {
  return (
    <section>
      <h3 className="mb-2 font-semibold">Mejores puntuaciones</h3>
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay puntuaciones en este caso.</p>
      ) : (
        <ol className="text-sm">
          {entries.map((e, i) => (
            <li key={`${e.finishedAt}-${e.alias}`} className="flex gap-3 border-t border-border py-2">
              <span className="w-6 text-right text-muted-foreground tabular-nums">{i + 1}.</span>
              <span className="min-w-0 flex-1 truncate">{e.alias}</span>
              <span className="font-semibold tabular-nums">{e.score}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
