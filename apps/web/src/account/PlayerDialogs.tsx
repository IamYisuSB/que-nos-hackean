import { aliasSchema, type CaseSummary, type RankingOverview } from "@hle/shared";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { usePlayer } from "./player.ts";

/**
 * Ventana emergente con <dialog> del navegador: atrapa el foco, se cierra con Escape y oscurece el fondo.
 * No bloquea la pestaña: es una ventana de la web, como cualquier otra.
 */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // Un clic en el fondo (fuera de la caja) también cierra.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/70 ${wide ? "max-w-2xl" : "max-w-md"}`}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 id={titleId} className="text-lg font-black tracking-tight">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-md px-2 py-1 text-xl leading-none text-muted-foreground hover:bg-foreground/10 hover:text-foreground">
            ×
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto p-5">{children}</div>
      </div>
    </dialog>
  );
}

/**
 * Pregunta el nombre para el ranking. Es opcional: «Jugar sin nombre» sigue sin guardar nada.
 * `onDone` se llama al elegir cualquiera de las dos opciones.
 */
export function NameDialog({
  open,
  onClose,
  onDone,
  starting,
  onCreateAccount,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  starting: boolean;
  /** Si el servidor tiene cuentas: se recomienda crear una en vez de jugar solo con un nombre. */
  onCreateAccount?: (() => void) | undefined;
}) {
  const { name: saved, setName: saveName, playWithoutName } = usePlayer();
  const [name, setName] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setName(usePlayer.getState().name);
      setError(null);
    }
  }, [open]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = aliasSchema.safeParse(name);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Nombre no válido.");
    saveName(parsed.data);
    onDone();
  };
  const skip = () => {
    playWithoutName();
    onDone();
  };

  return (
    <Modal open={open} onClose={onClose} title={starting ? "Antes de empezar" : "Tu nombre en el ranking"}>
      {onCreateAccount && (
        <div className="mb-4 grid gap-2 rounded-md border border-primary/50 bg-primary/10 p-3 text-sm">
          <p>
            <strong>Recomendado: crea una cuenta.</strong> Tu progreso se guarda y lo sigues en cualquier dispositivo. Sin contraseña: solo tu correo.
          </p>
          <Button type="button" className="justify-self-start font-bold" onClick={onCreateAccount}>
            Crear cuenta
          </Button>
          <p className="text-xs text-muted-foreground">O sigue sin cuenta: lo que juegues se queda solo en este navegador.</p>
        </div>
      )}
      <form onSubmit={submit} className="grid gap-3 text-sm">
        <label htmlFor="player-name" className="font-semibold">
          ¿Cómo quieres salir en el ranking?
        </label>
        <input
          id="player-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
          autoComplete="nickname"
          placeholder="Tu nombre o apodo"
          aria-describedby="player-name-help"
          aria-invalid={error ? true : undefined}
          autoFocus
          className="rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
        <p id="player-name-help" className="text-xs text-muted-foreground">
          Es opcional. Se verá en público: mejor un apodo que tu nombre completo. No se guarda nada más de ti.
        </p>
        {error && (
          <p role="alert" className="font-medium text-destructive">
            ✖ {error}
          </p>
        )}
        <div className="mt-1 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={skip}>
            {starting ? "Jugar sin nombre" : "Quitar mi nombre"}
          </Button>
          <Button type="submit" className="font-bold" disabled={name.trim() === ""}>
            {starting ? "Guardar y jugar" : "Guardar"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const MEDALS = ["🥇", "🥈", "🥉"];
const place = (i: number) => MEDALS[i] ?? `${i + 1}.`;

/** Ranking completo: general (suma de los mejores de cada nivel) y por nivel, con la media de todos. */
export function RankingDialog({ open, onClose, overview, cases }: { open: boolean; onClose: () => void; overview: RankingOverview | null; cases: CaseSummary[] }) {
  const [tab, setTab] = useState<"general" | "levels">("general");
  const title = (slug: string) => cases.find((c) => c.slug === slug);

  return (
    <Modal open={open} onClose={onClose} title="🏆 Ranking" wide>
      <div role="tablist" aria-label="Tipo de ranking" className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-background p-1 text-sm">
        {(
          [
            ["general", "General"],
            ["levels", "Por nivel"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-md px-3 py-1.5 font-semibold ${tab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {!overview && <p role="status">Cargando el ranking…</p>}

      {overview && tab === "general" && (
        <section role="tabpanel" aria-label="General">
          <p className="mb-3 text-xs text-muted-foreground">Se suma tu mejor puntuación de cada nivel. Repetir un nivel solo cuenta si mejoras.</p>
          {overview.players.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no hay nadie. ¡Puedes ser el primero!</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th scope="col" className="w-10 py-1 font-normal">
                    <span className="sr-only">Puesto</span>
                  </th>
                  <th scope="col" className="py-1 font-normal">
                    Nombre
                  </th>
                  <th scope="col" className="py-1 text-right font-normal">
                    Niveles
                  </th>
                  <th scope="col" className="py-1 text-right font-normal">
                    Media
                  </th>
                  <th scope="col" className="py-1 text-right font-normal">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {overview.players.map((p, i) => (
                  <tr key={`${i}-${p.alias}`} className="border-t border-border">
                    <td className="py-1.5 text-muted-foreground tabular-nums">{place(i)}</td>
                    <td className="max-w-0 truncate py-1.5">{p.alias}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {p.levels}/{cases.length}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{p.average}</td>
                    <td className="py-1.5 text-right font-bold tabular-nums">{p.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {overview && tab === "levels" && (
        <section role="tabpanel" aria-label="Por nivel" className="grid gap-4">
          {overview.levels.map((level) => {
            const info = title(level.caseSlug);
            return (
              <article key={level.caseSlug} className="rounded-lg border border-border p-3">
                <h3 className="font-black">
                  {info ? `${info.difficulty}. ${info.title}` : level.caseSlug}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {level.players === 0
                    ? "Nadie en el ranking todavía"
                    : `${level.players} ${level.players === 1 ? "jugador" : "jugadores"} · media ${level.average} puntos`}
                </p>
                {level.entries.length > 0 && (
                  <ol className="mt-2 text-sm">
                    {level.entries.map((e, i) => (
                      <li key={`${e.finishedAt}-${e.alias}`} className="flex gap-3 border-t border-border py-1">
                        <span className="w-6 text-right text-muted-foreground tabular-nums">{place(i)}</span>
                        <span className="min-w-0 flex-1 truncate">{e.alias}</span>
                        <span className="font-semibold tabular-nums">{e.score}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            );
          })}
        </section>
      )}
    </Modal>
  );
}

/** Confirma antes de borrar las marcas de niveles superados de este navegador. */
export function ResetDialog({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="¿Empezar todo de cero?">
      <p className="text-sm">
        Se borran de este navegador las marcas de niveles superados y la partida a medias, si la hay. Tu nombre y el ranking no cambian: lo que ya
        ganaste sigue ahí.
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="destructive" className="font-bold" onClick={onConfirm}>
          Empezar de cero
        </Button>
      </div>
    </Modal>
  );
}

/** Antes de empezar de cero un nivel a medias: lo que llevabas se pierde. */
export function RestartLevelDialog({ title, onClose, onConfirm }: { title: string | null; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal open={title !== null} onClose={onClose} title="¿Empezar este nivel de cero?">
      <p className="text-sm">
        Vas a reiniciar <strong>{title}</strong>. Se pierde lo que llevabas en esta partida: pistas, puntos y pasos hechos. Tus niveles superados no cambian.
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="destructive" className="font-bold" onClick={onConfirm}>
          Reiniciar el nivel
        </Button>
      </div>
    </Modal>
  );
}
