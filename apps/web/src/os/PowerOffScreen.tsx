import { useGame } from "../game/store.ts";
import { PowerIcon } from "./icons.tsx";
import { useOs } from "./store.ts";

export function PowerOffScreen() {
  const boot = useOs((s) => s.boot);
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-6 bg-black">
      <button
        type="button"
        onClick={boot}
        autoFocus
        className="flex flex-col items-center gap-3 rounded-2xl p-6 text-white/60 hover:text-green-400"
      >
        <PowerIcon className="size-14" />
        <span className="text-sm">Encender el equipo</span>
      </button>
      <button type="button" onClick={() => useGame.getState().leave()} className="rounded-lg px-3 py-2 text-sm text-white/60 hover:bg-white/10 hover:text-white">
        ← Volver a los casos
      </button>
    </div>
  );
}
