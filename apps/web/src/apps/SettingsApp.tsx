import { usePcInfo } from "../game/store.ts";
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
          Tono de las llamadas
        </label>
      </fieldset>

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
