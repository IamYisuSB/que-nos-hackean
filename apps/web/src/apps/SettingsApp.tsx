import type { CaseProgram } from "@hle/shared";
import { useState } from "react";
import { programState } from "../game/programs.ts";
import { shuffled } from "../game/shuffle.ts";
import { useGame, usePcInfo } from "../game/store.ts";
import { type Theme, useSettings, useWallpaper, WALLPAPERS, type WallpaperId } from "../os/settings.ts";

const THEMES: { id: Theme; label: string }[] = [
  { id: "dark", label: "Oscuro" },
  { id: "light", label: "Claro" },
];

export function SettingsApp() {
  const { theme, setTheme, setWallpaper, sound, setSound } = useSettings();
  const { user, userId, machine } = usePcInfo();
  const wallpaper = useWallpaper(userId);
  const wallpapers = (Object.keys(WALLPAPERS) as WallpaperId[]).filter((id) => (WALLPAPERS[id].owner ?? userId) === userId);

  return (
    <div className="space-y-6 p-5">
      <fieldset>
        <legend className="mb-2 font-semibold">Fondo de escritorio</legend>
        <div className={`grid gap-3 ${wallpapers.length > 3 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
          {wallpapers.map((id) => (
            <label key={id} className="group cursor-pointer">
              <input type="radio" name="wallpaper" value={id} checked={wallpaper === id} onChange={() => setWallpaper(id, userId)} className="peer sr-only" />
              <span
                className="block aspect-video rounded-lg border-2 border-os-border bg-cover peer-checked:border-os-accent peer-focus-visible:ring-2 peer-focus-visible:ring-os-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-os-surface"
                style={{ background: WALLPAPERS[id].css }}
              />
              <span className="mt-1 block text-center text-sm peer-checked:font-semibold">
                {wallpaper === id && <span aria-hidden="true">✔ </span>}
                {WALLPAPERS[id].name}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">Tema</legend>
        <div className="inline-flex rounded-lg border border-os-border p-1">
          {THEMES.map((t) => (
            <label key={t.id} className="cursor-pointer">
              <input type="radio" name="theme" value={t.id} checked={theme === t.id} onChange={() => setTheme(t.id)} className="peer sr-only" />
              <span className="block rounded-md px-4 py-1.5 text-sm peer-checked:bg-os-accent peer-checked:font-semibold peer-checked:text-os-accent-fg peer-focus-visible:ring-2 peer-focus-visible:ring-os-accent">
                {t.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">Sonido</legend>
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} className="size-4 accent-[var(--os-accent)]" />
          Sonidos del juego
        </label>
      </fieldset>

      <InstalledPrograms />

      <section aria-labelledby="about-title">
        <h3 id="about-title" className="mb-2 font-semibold">Sobre este equipo</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 rounded-lg bg-os-surface-2 p-3 text-sm">
          <dt className="text-os-muted">Sistema</dt>
          <dd>CroquetOS 1.0</dd>
          <dt className="text-os-muted">Equipo</dt>
          <dd>{machine?.name}</dd>
          <dt className="text-os-muted">Usuario</dt>
          <dd>{user.address}</dd>
          <dt className="text-os-muted">Dirección IP</dt>
          <dd>{machine?.ip}</dd>
          <dt className="text-os-muted">Empresa</dt>
          <dd>Croquetas Digitales S.L. (ficticia)</dd>
        </dl>
      </section>
    </div>
  );
}

/** Programas instalados (solo en los casos que los traen). Los detalles son datos del caso. */
function InstalledPrograms() {
  const programs = useGame((g) => g.caseData?.programs);
  if (!programs) return null;
  return (
    <section aria-labelledby="programs-title">
      <h3 id="programs-title" className="mb-2 font-semibold">Programas instalados</h3>
      <ul className="divide-y divide-os-border rounded-lg border border-os-border">
        {programs.map((p) => (
          <ProgramRow key={p.id} program={p} />
        ))}
      </ul>
    </section>
  );
}

function ProgramRow({ program }: { program: CaseProgram }) {
  const dispatch = useGame((g) => g.dispatch);
  const playing = useGame((g) => g.state?.status === "playing");
  const { active, removed } = useGame((g) => programState(g.caseData, g.state, program.id));
  // Solo en los casos donde se puede reactivar algo (nivel 12); y entonces en todos, para no señalar cuál es.
  const canEnable = useGame((g) => g.caseData?.programs?.some((p) => p.app !== undefined) ?? false);
  const [open, setOpen] = useState(false);
  /** Por qué no se ha podido activar o desinstalar (lo dice el motor). */
  const [feedback, setFeedback] = useState<string | null>(null);
  const details = `program-${program.id}`;
  // Disfrazado, sale con el nombre falso hasta que se activa (nivel 12).
  const name = !active && program.disguise ? program.disguise : program.name;
  const act = (type: "ENABLE_PROGRAM" | "UNINSTALL_PROGRAM") => {
    const rejected = dispatch(type, program.id).find((e) => e.type === "REJECTED");
    setFeedback(rejected && rejected.type === "REJECTED" ? rejected.reason : null);
  };
  if (removed)
    return (
      <li className="p-3 text-sm text-os-muted">
        <span className="line-through">{name}</span> <span className="text-xs">· Desinstalado</span>
      </li>
    );
  return (
    <li className="p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <span className="font-medium">{name}</span>
          <span className={`ml-2 text-xs ${active ? "text-os-muted" : "font-semibold text-os-danger"}`}>{active ? "Activo" : "⚠ Desactivado"}</span>
        </span>
        <span className="flex gap-1.5">
          {!active && canEnable && (
            <button type="button" disabled={!playing} onClick={() => act("ENABLE_PROGRAM")} className="rounded-md bg-os-accent px-3 py-1 text-xs font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50">
              Activar
            </button>
          )}
          {program.removable && (
            <button type="button" disabled={!playing} onClick={() => act("UNINSTALL_PROGRAM")} className="rounded-md border border-os-danger/60 px-3 py-1 text-xs font-semibold text-os-danger hover:bg-os-danger/10 disabled:opacity-50">
              Desinstalar
            </button>
          )}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={details}
          onClick={() => {
            if (!open) dispatch("INSPECT_PROGRAM", program.id);
            setOpen(!open);
          }}
          className="rounded-md bg-os-surface-2 px-3 py-1 text-xs font-semibold hover:bg-os-text/10"
        >
          {open ? "Ocultar" : "Detalles"}
        </button>
        </span>
      </div>
      {feedback && (
        <p role="alert" className="mt-2 rounded-md border border-os-danger/60 bg-os-danger/10 p-2 text-xs">
          <span aria-hidden="true">✖ </span>
          {feedback}
        </p>
      )}
      {open && (
        <dl id={details} className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 rounded-md bg-os-surface-2 p-2 text-xs">
          <dt className="text-os-muted">Fabricante</dt>
          <dd>{program.vendor}</dd>
          <dt className="text-os-muted">Versión</dt>
          <dd>{program.version}</dd>
          <dt className="text-os-muted">Instalado</dt>
          <dd>{program.installedAt}</dd>
          <dt className="text-os-muted">Instalado por</dt>
          <dd>{program.installedBy}</dd>
          {program.note && (
            <>
              <dt className="text-os-muted">Nota</dt>
              <dd>{program.note}</dd>
            </>
          )}
        </dl>
      )}
      <EvidenceReport program={program.id} />
    </li>
  );
}

/**
 * Informe para denunciar un programa sospechoso (nivel 11). Mezcla pruebas de verdad con otras que lo parecen:
 * no dice cuáles son cuáles. Las pruebas salen en un orden fijo que no delata nada.
 */
function EvidenceReport({ program }: { program: string }) {
  const evidence = useGame((g) => (g.caseData?.evidence?.program === program ? g.caseData.evidence : undefined));
  const marked = useGame((g) => g.state?.evidenceMarked ?? []);
  const denounced = useGame((g) => g.state?.programDenounced === true);
  const playing = useGame((g) => g.state?.status === "playing");
  const dispatch = useGame((g) => g.dispatch);
  const [open, setOpen] = useState(false);
  /** Qué pasó con el último envío, si no se aceptó: así queda claro que se envió y por qué no vale. */
  const [feedback, setFeedback] = useState<string | null>(null);
  if (!evidence) return null;
  const send = () => {
    const effects = dispatch("DENOUNCE_PROGRAM", program);
    const rejected = effects.find((e) => e.type === "REJECTED");
    if (rejected && rejected.type === "REJECTED") setFeedback(rejected.reason);
    else if (!useGame.getState().state?.programDenounced)
      setFeedback(`Denuncia rechazada: con esas pruebas no basta (${evidence.failCost} puntos). Revisa cuáles has comprobado de verdad.`);
  };
  if (denounced) return <p className="mt-2 text-xs font-semibold text-os-danger">⚑ Denunciado como programa sospechoso</p>;
  if (!open)
    return (
      <button type="button" disabled={!playing} onClick={() => setOpen(true)} className="mt-2 rounded-md border border-os-danger/60 px-3 py-1 text-xs font-semibold text-os-danger hover:bg-os-danger/10">
        ⚑ Denunciar programa sospechoso
      </button>
    );
  return (
    <fieldset className="mt-2 space-y-2 rounded-md border border-os-border p-3">
      <legend className="px-1 text-sm font-semibold">Informe de pruebas</legend>
      <p className="text-xs text-os-muted">
        No hace falta marcarlas todas: bastan {evidence.min} que sean ciertas. Marca solo lo que hayas comprobado, porque cada prueba falsa resta puntos.
      </p>
      <ul className="space-y-1">
        {shuffled(evidence.items).map((item) => (
          <li key={item.id}>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={marked.includes(item.id)}
                disabled={!playing}
                onChange={() => {
                  setFeedback(null);
                  dispatch("MARK_EVIDENCE", item.id);
                }} className="mt-0.5 size-4 shrink-0 accent-[var(--os-accent)]" />
              {item.text}
            </label>
          </li>
        ))}
      </ul>
      {feedback && (
        <p role="alert" className="rounded-md border border-os-danger/60 bg-os-danger/10 p-2 text-xs">
          <span aria-hidden="true">✖ </span>
          {feedback}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-xs text-os-muted">Pruebas marcadas: {marked.length}</span>
        <span className="flex gap-2">
          <button type="button" onClick={() => setOpen(false)} className="rounded-md px-3 py-1 text-xs hover:bg-os-text/10">
            Cerrar
          </button>
          <button type="button" disabled={!playing || marked.length === 0} onClick={send} className="rounded-md bg-os-danger px-3 py-1 text-xs font-semibold text-white disabled:opacity-50">
            Enviar denuncia
          </button>
        </span>
      </div>
    </fieldset>
  );
}
