import type { CaseLink, CasePhoto, CaseQr } from "@hle/shared";
import { useState } from "react";
import { PHOTO_URLS } from "../game/photos.ts";
import { useGame } from "../game/store.ts";
import { UrlPreview } from "./PhoneApp.tsx";

/**
 * Foto que alguien manda al chat. Cada QR es un botón encima de la foto: al tocarlo se «escanea» y se ve a dónde lleva,
 * sin abrirlo. Debajo hay un botón con el nombre de cada QR: un QR medio tapado es difícil de acertar con el dedo. Los QR son parte de la foto: no llevan a ninguna web de verdad, y lo que se abre es una página simulada.
 */
export function QrPhoto({ photo }: { photo: CasePhoto }) {
  const [selected, setSelected] = useState<string | null>(null);
  const dispatch = useGame((g) => g.dispatch);
  const qr = photo.qrs?.find((q) => q.link.id === selected);
  const scan = (id: string) => {
    setSelected(id);
    if (selected !== id) dispatch("INSPECT_LINK", id);
  };
  return (
    <figure className="mt-2 w-72 max-w-full space-y-2">
      <div className="relative overflow-hidden rounded-xl">
        <img src={PHOTO_URLS[photo.image]} alt={photo.alt} className="block w-full" draggable={false} />
        {photo.qrs?.map((q) => (
          <button
            key={q.link.id}
            type="button"
            aria-label={`Escanear: ${q.label}`}
            aria-pressed={selected === q.link.id}
            onClick={() => scan(q.link.id)}
            style={{ left: `${q.box.x}%`, top: `${q.box.y}%`, width: `${q.box.w}%`, height: `${q.box.h}%` }}
            className="qr-spot absolute rounded-md"
          />
        ))}
      </div>
      {photo.qrs && (
        <>
          <figcaption className="text-center text-xs text-os-muted">{qr ? `Escaneado: ${qr.label}` : "📷 Toca un QR de la foto, o elige uno aquí, para escanearlo"}</figcaption>
          <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="QR de la foto">
            {photo.qrs.map((q) => (
              <button
                key={q.link.id}
                type="button"
                aria-pressed={selected === q.link.id}
                onClick={() => scan(q.link.id)}
                className="rounded-full border border-os-border px-2.5 py-1 text-xs hover:bg-os-text/10 aria-pressed:border-[oklch(0.80_0.18_153)] aria-pressed:bg-[oklch(0.80_0.18_153)]/15 aria-pressed:font-semibold"
              >
                {q.label}
              </button>
            ))}
          </div>
        </>
      )}
      {qr && <QrResult key={qr.link.id} qr={qr} />}
    </figure>
  );
}

/** Lo que enseña el móvil al escanear un QR: a dónde lleva y qué hacer con él. */
function QrResult({ qr }: { qr: CaseQr }) {
  const state = useGame((g) => g.state);
  const hasAv = useGame((g) => g.caseData?.antivirus !== undefined);
  const dispatch = useGame((g) => g.dispatch);
  const [checked, setChecked] = useState(false);
  const [opened, setOpened] = useState(false);
  if (!state) return null;
  const playing = state.status === "playing";
  const reported = state.linksReported.includes(qr.link.id);
  return (
    <section aria-label={`QR escaneado: ${qr.label}`} className="space-y-2">
      <UrlPreview href={qr.link.href} />
      {checked && (
        <p role="status" className="tg-surface rounded-lg px-3 py-2 text-sm font-semibold text-[oklch(0.92_0.12_90)]">
          TortillaGuard 💛: {qr.link.av ?? "sin amenazas"}
        </p>
      )}
      {opened && <OpenedPage link={qr.link} onClose={() => setOpened(false)} />}
      <div className="flex flex-wrap gap-2">
        {hasAv && (
          <button
            type="button"
            disabled={!playing}
            onClick={() => {
              setChecked(true);
              dispatch("AV_CHECK_LINK", qr.link.id);
            }}
            className="rounded-lg border border-[oklch(0.75_0.14_85)] px-3 py-1.5 text-sm font-semibold hover:bg-[oklch(0.75_0.14_85)]/15 disabled:opacity-50"
          >
            💛 Analizar con TortillaGuard
          </button>
        )}
        <button
          type="button"
          disabled={!playing || opened}
          onClick={() => {
            setOpened(true);
            dispatch("CLICK_LINK", qr.link.id);
          }}
          className="rounded-lg border border-os-border px-3 py-1.5 text-sm hover:bg-os-text/10 disabled:opacity-50"
        >
          Abrir
        </button>
        <button
          type="button"
          disabled={!playing || reported}
          onClick={() => dispatch("REPORT_LINK", qr.link.id)}
          className="w-full rounded-lg bg-os-danger px-3 py-1.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
        >
          {reported ? "⚑ Reportado" : "⚑ Reportar como QR trampa"}
        </button>
      </div>
    </section>
  );
}

/** La página que abre el QR, simulada y como texto, con su dirección arriba. Nunca sale del juego. */
function OpenedPage({ link, onClose }: { link: CaseLink; onClose: () => void }) {
  return (
    <div className="overflow-hidden rounded-lg border border-os-border bg-os-surface">
      <div className="flex items-center gap-2 border-b border-os-border px-2 py-1.5">
        <p className="min-w-0 flex-1 truncate font-mono text-xs">🔒 {new URL(link.href).hostname}</p>
        <button type="button" onClick={onClose} className="rounded px-1.5 text-xs hover:bg-os-text/10">
          Cerrar
        </button>
      </div>
      <p className="p-3 text-sm whitespace-pre-line">{link.page ?? "Página simulada."}</p>
    </div>
  );
}
