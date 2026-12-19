import { aliasSchema, type CaseSummary, type RankingOverview } from "@hle/shared";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { callout, dangerBox, field, hint, label } from "./formStyles.ts";
import { RepeatIcon, TrophyIcon, UserIcon } from "./lobbyIcons.tsx";
import { type LevelResult, usePlayer } from "./player.ts";

/**
 * Ventana emergente con <dialog> del navegador: atrapa el foco, se cierra con Escape y oscurece el fondo.
 * No bloquea la pestaña: es una ventana de la web, como cualquier otra. Siempre oscura, como la portada.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
  icon,
  subtitle,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
  /** Icono a la izquierda del título. */
  icon?: ReactNode;
  subtitle?: string;
}) {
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
      className={`web-modal force-dark m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-primary/25 bg-card p-0 text-card-foreground shadow-[0_24px_70px_-12px_rgb(0_0_0/0.85)] ${wide ? "max-w-2xl" : "max-w-md"}`}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="relative flex items-center gap-3 border-b border-border bg-gradient-to-b from-primary/15 to-transparent px-5 py-4">
          {icon && <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30">{icon}</span>}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg leading-tight font-black tracking-tight">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-8 shrink-0 place-items-center rounded-full text-xl leading-none text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
          >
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
    <Modal
      open={open}
      onClose={onClose}
      title={starting ? "Antes de empezar" : "Tu nombre en el ranking"}
      subtitle={starting ? "Elige cómo quieres jugar" : "Así te verán los demás"}
      icon={<UserIcon className="size-5" />}
    >
      {onCreateAccount && (
        <div className={`mb-5 grid gap-2.5 ${callout}`}>
          <p>
            <strong>Recomendado: crea una cuenta.</strong> Tu progreso se guarda y lo sigues en cualquier dispositivo. Sin contraseña: solo tu correo.
          </p>
          <Button type="button" className="justify-self-start font-bold" onClick={onCreateAccount}>
            Crear cuenta
          </Button>
          <p className={hint}>O sigue sin cuenta: lo que juegues se queda solo en este navegador.</p>
        </div>
      )}
      <form onSubmit={submit} className="grid gap-3 text-sm">
        <label htmlFor="player-name" className={label}>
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
          className={field}
        />
        <p id="player-name-help" className={hint}>
          Es opcional. Se verá en público: mejor un apodo que tu nombre completo. No se guarda nada más de ti.
        </p>
        {error && (
          <p role="alert" className={`${dangerBox} font-medium text-destructive`}>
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

const MEDAL_STYLES = [
  { medal: "🥇", ring: "ring-[oklch(0.82_0.15_85)]", bar: "from-[oklch(0.82_0.15_85/0.55)] to-[oklch(0.82_0.15_85/0.12)]", height: "h-16" },
  { medal: "🥈", ring: "ring-[oklch(0.80_0.02_250)]", bar: "from-[oklch(0.80_0.02_250/0.5)] to-[oklch(0.80_0.02_250/0.1)]", height: "h-11" },
  { medal: "🥉", ring: "ring-[oklch(0.68_0.12_55)]", bar: "from-[oklch(0.68_0.12_55/0.5)] to-[oklch(0.68_0.12_55/0.1)]", height: "h-8" },
];
const same = (a: string, b: string) => a.trim().toLocaleLowerCase("es") === b.trim().toLocaleLowerCase("es") && a.trim() !== "";

interface Row {
  key: string;
  alias: string;
  score: number;
  detail?: string;
}

/** Los tres primeros en un podio (2.º, 1.º, 3.º) y el resto en lista. Tu nombre sale destacado. */
function Leaderboard({ rows, me, empty }: { rows: Row[]; me: string; empty: string }) {
  if (rows.length === 0)
    return (
      <div className="grid place-items-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        <TrophyIcon className="size-8 opacity-50" />
        {empty}
      </div>
    );
  const podium = rows.slice(0, 3);
  const order = [1, 0, 2].filter((i) => podium[i]);
  return (
    <div className="grid gap-4">
      <ol className="grid grid-cols-3 items-end gap-2" aria-label="Podio">
        {order.map((i) => {
          const r = podium[i]!;
          const s = MEDAL_STYLES[i]!;
          const mine = same(r.alias, me);
          return (
            <li key={r.key} className="flex min-w-0 flex-col items-center gap-1.5 text-center" style={{ gridColumn: i === 0 ? 2 : i === 1 ? 1 : 3, gridRow: 1 }}>
              <span className={`grid size-11 place-items-center rounded-full bg-background text-2xl ring-2 ${s.ring}`} aria-hidden="true">
                {s.medal}
              </span>
              <span className={`w-full truncate text-sm font-bold ${mine ? "text-primary" : ""}`}>
                <span className="sr-only">Puesto {i + 1}: </span>
                {r.alias}
                {mine && <span className="sr-only"> (tú)</span>}
              </span>
              <span className="text-lg leading-none font-black tabular-nums">{r.score}</span>
              {r.detail && <span className="text-[11px] text-muted-foreground">{r.detail}</span>}
              <span
                aria-hidden="true"
                className={`podium-step w-full rounded-t-lg bg-gradient-to-b ${s.bar} ${s.height} grid place-items-start justify-center pt-1.5 text-xl font-black text-foreground/70`}
                style={{ animationDelay: `${i * 90}ms` }}
              >
                {i + 1}
              </span>
            </li>
          );
        })}
      </ol>
      {rows.length > 3 && (
        <ol start={4} className="grid gap-1.5">
          {rows.slice(3).map((r, n) => {
            const mine = same(r.alias, me);
            return (
              <li
                key={r.key}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm ${mine ? "border-primary/60 bg-primary/10" : "border-border bg-background/40"}`}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground/10 text-xs font-bold tabular-nums">{n + 4}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {r.alias}
                    {mine && <span className="ml-2 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">TÚ</span>}
                  </span>
                  {r.detail && <span className="block text-xs text-muted-foreground">{r.detail}</span>}
                </span>
                <span className="font-black tabular-nums">{r.score}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 px-3 py-2 text-center">
      <div className="text-lg leading-tight font-black tabular-nums">{value}</div>
      <div className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</div>
    </div>
  );
}

/**
 * Ranking: general (suma de los mejores de cada nivel) y por nivel, con podio, media y tu mejor puntuación.
 * `focus`: si se abre desde la tarjeta de un nivel, va directo a ese nivel.
 */
export function RankingDialog({
  open,
  onClose,
  overview,
  cases,
  focus = null,
  me = "",
  progress = {},
}: {
  open: boolean;
  onClose: () => void;
  overview: RankingOverview | null;
  cases: CaseSummary[];
  focus?: string | null;
  me?: string;
  progress?: Record<string, LevelResult>;
}) {
  const [tab, setTab] = useState<"general" | "levels">("general");
  const ordered = [...cases].sort((a, b) => a.difficulty - b.difficulty);
  const [slug, setSlug] = useState<string | null>(null);
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    setTab(focus ? "levels" : "general");
    setSlug(focus ?? ordered[0]?.slug ?? null);
  }, [open, focus]);
  // El nivel elegido se ve en la fila de niveles aunque esté al final.
  useEffect(() => {
    chips.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [slug, tab]);

  const level = overview?.levels.find((l) => l.caseSlug === slug);
  const info = ordered.find((c) => c.slug === slug);
  const mine = slug ? progress[slug] : undefined;

  return (
    <Modal open={open} onClose={onClose} title="Ranking" subtitle="Los mejores de Croquetas Digitales" icon={<TrophyIcon className="size-5 text-[oklch(0.82_0.15_85)]" />} wide>
      <div role="tablist" aria-label="Tipo de ranking" className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-background/60 p-1 text-sm">
        {(
          [
            ["general", "General"],
            ["levels", "Por nivel"],
          ] as const
        ).map(([id, text]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-3 py-2 font-bold transition-colors ${tab === id ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"}`}
          >
            {text}
          </button>
        ))}
      </div>

      {!overview && <p role="status">Cargando el ranking…</p>}

      {overview && tab === "general" && (
        <section role="tabpanel" aria-label="General" className="grid gap-3">
          <p className={hint}>Se suma tu mejor puntuación de cada nivel. Repetir un nivel solo cuenta si mejoras.</p>
          <Leaderboard
            me={me}
            empty="Todavía no hay nadie. ¡Puedes ser el primero!"
            rows={overview.players.map((p, i) => ({ key: `${i}-${p.alias}`, alias: p.alias, score: p.total, detail: `${p.levels}/${cases.length} niveles · media ${p.average}` }))}
          />
        </section>
      )}

      {overview && tab === "levels" && (
        <section role="tabpanel" aria-label="Por nivel" className="grid gap-4">
          <div ref={chips} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Elige un nivel">
            {ordered.map((c) => (
              <button
                key={c.slug}
                type="button"
                aria-pressed={c.slug === slug}
                aria-label={`Nivel ${c.difficulty}: ${c.title}`}
                title={c.title}
                onClick={() => setSlug(c.slug)}
                className={`grid size-10 shrink-0 place-items-center rounded-xl border text-sm font-black tabular-nums transition-colors ${
                  c.slug === slug ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background/50 hover:border-primary/60"
                } ${progress[c.slug]?.won && c.slug !== slug ? "text-primary" : ""}`}
              >
                {c.difficulty}
              </button>
            ))}
          </div>
          {info && (
            <div className="grid gap-3">
              <h3 className="text-lg leading-tight font-black">
                <span className="mr-2 text-primary">Nivel {info.difficulty}</span>
                {info.title}
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Jugadores" value={level?.players ?? 0} />
                <Stat label="Media" value={level && level.players > 0 ? level.average : "—"} />
                <Stat label="Récord" value={level?.entries[0]?.score ?? "—"} />
                <Stat label="Tu mejor" value={mine ? mine.best : "—"} />
              </div>
              <Leaderboard
                me={me}
                empty="Nadie en el ranking de este nivel todavía."
                rows={(level?.entries ?? []).map((e) => ({ key: `${e.finishedAt}-${e.alias}`, alias: e.alias, score: e.score }))}
              />
            </div>
          )}
        </section>
      )}
    </Modal>
  );
}

/** Confirma antes de borrar las marcas de niveles superados de este navegador. */
export function ResetDialog({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="¿Empezar todo de cero?" icon={<RepeatIcon className="size-5 text-destructive" />}>
      <p className={dangerBox}>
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
    <Modal open={title !== null} onClose={onClose} title="¿Empezar este nivel de cero?" icon={<RepeatIcon className="size-5 text-destructive" />}>
      <p className={dangerBox}>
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
