import type { CaseContact, CaseLink, CaseSms, PHOTOS } from "@hle/shared";
import { useState } from "react";
import cartelCafeteriaUrl from "../assets/cartel-cafeteria.webp";
import { useGame } from "../game/store.ts";

/** Las fotos que pueden traer los casos. El caso solo dice cuál: nunca trae la dirección de una imagen. */
const PHOTO_URLS: Record<(typeof PHOTOS)[number], string> = {
  "cartel-cafeteria": cartelCafeteriaUrl,
};

/**
 * Móvil de la empresa simulado: SMS y llamadas a los contactos del caso.
 * No usa el micrófono, no manda SMS ni hace llamadas de verdad, y los enlaces nunca salen del juego.
 */
export function PhoneApp() {
  const contacts = useGame((g) => g.caseData?.contacts) ?? [];
  const sms = useGame((g) => g.caseData?.sms);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = sms?.find((m) => m.id === openId);

  if (open) return <SmsView sms={open} onBack={() => setOpenId(null)} />;
  return (
    <div className="space-y-5 p-4">
      {sms && <SmsList messages={sms} onOpen={setOpenId} />}
      <ContactList title="Recientes" contacts={contacts.filter((c) => c.recent)} />
      <ContactList title="Contactos" contacts={contacts.filter((c) => !c.recent)} />
    </div>
  );
}

function SmsList({ messages, onOpen }: { messages: CaseSms[]; onOpen: (id: string) => void }) {
  const state = useGame((g) => g.state);
  const dispatch = useGame((g) => g.dispatch);
  if (!state) return null;
  // Los más nuevos arriba: primero los que han llegado durante la partida.
  const arrived = messages.filter((m) => state.smsArrived.includes(m.id) && !state.sms[m.id]?.deleted).reverse();
  return (
    <section aria-label="Mensajes SMS">
      <h3 className="mb-2 text-xs font-semibold tracking-wider text-os-muted uppercase">Mensajes SMS</h3>
      {arrived.length === 0 ? (
        <p className="rounded-xl border border-os-border p-3 text-sm text-os-muted">No tienes mensajes.</p>
      ) : (
        <ul className="divide-y divide-os-border rounded-xl border border-os-border">
          {arrived.map((m) => {
            const status = state.sms[m.id]!;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => {
                    onOpen(m.id);
                    if (!status.read) dispatch("OPEN_SMS", m.id);
                  }}
                  className="flex w-full items-start gap-3 p-3 text-left text-sm hover:bg-os-text/5"
                >
                  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-os-surface-2 font-bold">
                    {/^\d/.test(m.from) ? "#" : m.from[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={status.read ? "font-medium" : "font-bold"}>{m.from}</span>
                      <span className="shrink-0 text-xs text-os-muted">{m.receivedAt}</span>
                    </span>
                    <span className="line-clamp-2 text-os-muted">{m.body}</span>
                    {status.reported && <span className="mt-1 inline-block rounded bg-os-danger/20 px-1.5 text-xs font-semibold text-os-danger">⚑ Reportado como fraude</span>}
                  </span>
                  {!status.read && <span className="mt-1 size-2.5 shrink-0 rounded-full bg-os-accent" aria-label="Sin leer" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Un SMS abierto: el texto, su enlace (se puede ver a dónde lleva sin abrirlo) y qué hacer con él. */
function SmsView({ sms, onBack }: { sms: CaseSms; onBack: () => void }) {
  const state = useGame((g) => g.state);
  const dispatch = useGame((g) => g.dispatch);
  const [shownUrl, setShownUrl] = useState(false);
  const [page, setPage] = useState<CaseLink | null>(null);
  const status = state?.sms[sms.id];
  if (!state || !status) return null;
  const playing = state.status === "playing";
  const link = sms.link;

  if (page) return <LinkPage link={page} onBack={() => setPage(null)} />;
  return (
    <article className="flex h-full flex-col" aria-label={`SMS de ${sms.from}`}>
      <header className="flex items-center gap-2 border-b border-os-border px-3 py-2">
        <button type="button" onClick={onBack} className="rounded-md px-2 py-1 text-sm hover:bg-os-text/10">
          ‹ Volver
        </button>
        <div className="min-w-0">
          <p className="truncate font-semibold">{sms.from}</p>
          <p className="text-xs text-os-muted">{/^\d/.test(sms.from) ? "Número no guardado en la agenda" : "Remitente con nombre"}</p>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <p className="text-center text-xs text-os-muted">{sms.receivedAt}</p>
        <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-os-surface-2 px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line">
          {sms.body}
          {link && (
            <>
              {" "}
              <button
                type="button"
                disabled={!playing}
                onClick={() => {
                  setPage(link);
                  dispatch("CLICK_LINK", link.id);
                }}
                className="font-semibold break-all text-[oklch(0.70_0.14_245)] underline underline-offset-2"
              >
                {link.text}
              </button>
            </>
          )}
        </div>
        {link && (
          <div className="space-y-2">
            {/* En un móvil no se puede pasar el ratón por encima: se mantiene pulsado. Aquí, este botón. */}
            <button
              type="button"
              onClick={() => {
                setShownUrl(true);
                if (!shownUrl) dispatch("INSPECT_LINK", link.id);
              }}
              className="rounded-md px-2 py-1 text-xs text-os-muted underline hover:text-os-text"
            >
              ¿A dónde lleva el enlace?
            </button>
            {shownUrl && <UrlPreview href={link.href} />}
          </div>
        )}
        {sms.photo && <Photo photo={sms.photo} onOpen={setPage} />}
      </div>

      <footer className="flex flex-wrap gap-2 border-t border-os-border p-3">
        {/* Una foto de un compañero no es un fraude: lo que se reporta es el QR. */}
        {!sms.photo && (
          <button
            type="button"
            disabled={!playing || status.reported}
            onClick={() => dispatch("REPORT_SMS", sms.id)}
            className="flex-1 rounded-lg bg-os-danger px-3 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            {status.reported ? "⚑ Reportado" : "⚑ Reportar como fraude"}
          </button>
        )}
        <button
          type="button"
          disabled={!playing}
          onClick={() => {
            dispatch("DELETE_SMS", sms.id);
            onBack();
          }}
          className="rounded-lg border border-os-border px-3 py-2 text-sm hover:bg-os-text/10 disabled:opacity-50"
        >
          🗑 Borrar
        </button>
      </footer>
    </article>
  );
}

type CasePhoto = NonNullable<CaseSms["photo"]>;
type CaseQr = NonNullable<CasePhoto["qrs"]>[number];

/**
 * Foto adjunta a un SMS. Cada QR es un botón encima de la foto: al tocarlo se «escanea» y se ve a dónde lleva,
 * sin abrirlo. Los QR de la foto son un dibujo: no llevan a ninguna web de verdad.
 */
function Photo({ photo, onOpen }: { photo: CasePhoto; onOpen: (link: CaseLink) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const dispatch = useGame((g) => g.dispatch);
  const qr = photo.qrs?.find((q) => q.link.id === selected);
  return (
    <figure className="space-y-2">
      <div className="relative mx-auto w-full max-w-xs overflow-hidden rounded-2xl rounded-tl-sm border border-os-border">
        <img src={PHOTO_URLS[photo.image]} alt={photo.alt} className="block w-full" draggable={false} />
        {photo.qrs?.map((q) => (
          <button
            key={q.link.id}
            type="button"
            aria-label={`Escanear: ${q.label}`}
            aria-pressed={selected === q.link.id}
            onClick={() => {
              setSelected(q.link.id);
              if (selected !== q.link.id) dispatch("INSPECT_LINK", q.link.id);
            }}
            style={{ left: `${q.box.x}%`, top: `${q.box.y}%`, width: `${q.box.w}%`, height: `${q.box.h}%` }}
            className="qr-spot absolute rounded-md"
          />
        ))}
      </div>
      {photo.qrs && (
        <figcaption className="text-center text-xs text-os-muted">
          {qr ? `Escaneado: ${qr.label}` : "📷 Toca un QR de la foto para escanearlo"}
        </figcaption>
      )}
      {qr && <QrResult key={qr.link.id} qr={qr} onOpen={onOpen} />}
    </figure>
  );
}

/** Lo que enseña el móvil al escanear un QR: a dónde lleva y qué hacer con él. */
function QrResult({ qr, onOpen }: { qr: CaseQr; onOpen: (link: CaseLink) => void }) {
  const state = useGame((g) => g.state);
  const dispatch = useGame((g) => g.dispatch);
  const [checked, setChecked] = useState(false);
  if (!state) return null;
  const playing = state.status === "playing";
  const reported = state.linksReported.includes(qr.link.id);
  const hasAv = useGame.getState().caseData?.antivirus !== undefined;
  return (
    <section aria-label={`QR escaneado: ${qr.label}`} className="space-y-2 rounded-xl border border-os-border bg-os-surface-2/60 p-3">
      <UrlPreview href={qr.link.href} />
      {checked && (
        <p role="status" className="tg-surface rounded-lg px-3 py-2 text-sm font-semibold text-[oklch(0.92_0.12_90)]">
          TortillaGuard 💛: {qr.link.av ?? "sin amenazas"}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {hasAv && (
          <button
            type="button"
            disabled={!playing}
            onClick={() => {
              setChecked(true);
              dispatch("AV_CHECK_LINK", qr.link.id);
            }}
            className="rounded-lg border border-[oklch(0.75_0.14_85)] px-3 py-2 text-sm font-semibold hover:bg-[oklch(0.75_0.14_85)]/15 disabled:opacity-50"
          >
            💛 Analizar con TortillaGuard
          </button>
        )}
        <button
          type="button"
          disabled={!playing}
          onClick={() => {
            onOpen(qr.link);
            dispatch("CLICK_LINK", qr.link.id);
          }}
          className="rounded-lg border border-os-border px-3 py-2 text-sm hover:bg-os-text/10 disabled:opacity-50"
        >
          Abrir
        </button>
        <button
          type="button"
          disabled={!playing || reported}
          onClick={() => dispatch("REPORT_LINK", qr.link.id)}
          className="flex-1 rounded-lg bg-os-danger px-3 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
        >
          {reported ? "⚑ Reportado" : "⚑ Reportar como QR trampa"}
        </button>
      </div>
    </section>
  );
}

/** Dirección completa, con lo que manda (cómo termina el dominio) resaltado. */
function UrlPreview({ href }: { href: string }) {
  const url = new URL(href);
  const parts = url.hostname.split(".");
  const ending = parts.slice(-2).join(".");
  const start = parts.slice(0, -2).join(".");
  return (
    <p role="status" className="rounded-lg border border-os-border bg-os-surface p-2.5 font-mono text-xs break-all">
      <span className="text-os-muted">{url.protocol}//</span>
      {start && <span>{start}.</span>}
      <strong className="rounded bg-yellow-300 px-0.5 text-neutral-900">{ending}</strong>
      <span className="text-os-muted">{url.pathname}</span>
      <span className="mt-1.5 block font-sans text-os-muted">Lo que manda es cómo termina: «{ending}».</span>
    </p>
  );
}

/** Página simulada que abre el enlace. Si el antivirus la bloquea, sale su aviso. Nunca se sale del juego. */
function LinkPage({ link, onBack }: { link: CaseLink; onBack: () => void }) {
  const host = new URL(link.href).hostname;
  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-os-border px-3 py-2">
        <button type="button" onClick={onBack} className="rounded-md px-2 py-1 text-sm hover:bg-os-text/10">
          ‹ Volver
        </button>
        <p className="min-w-0 truncate rounded-full bg-os-surface-2 px-3 py-1 font-mono text-xs">🔒 {host}</p>
      </header>
      {link.blocked ? (
        <div className="tg-surface m-4 flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl p-6 text-center">
          <p className="text-4xl" aria-hidden="true">🛡️</p>
          <p className="text-lg font-black text-[oklch(0.90_0.12_90)]">¡Amenaza bloqueada!</p>
          <p className="text-sm text-[oklch(0.90_0.03_80)]">
            TortillaGuard ha bloqueado <strong className="font-mono break-all">{host}</strong>. Tranquilidad: nosotros nos encargamos de todo. 💛
          </p>
        </div>
      ) : (
        <p className="m-4 flex-1 rounded-xl border border-os-border bg-os-surface p-4 text-sm whitespace-pre-line">{link.page ?? "Página simulada."}</p>
      )}
    </div>
  );
}

function ContactList({ title, contacts }: { title: string; contacts: CaseContact[] }) {
  const dispatch = useGame((g) => g.dispatch);
  const playing = useGame((g) => g.state?.status === "playing");
  if (contacts.length === 0) return null;
  return (
    <section aria-label={title}>
      <h3 className="mb-2 text-xs font-semibold tracking-wider text-os-muted uppercase">{title}</h3>
      <ul className="divide-y divide-os-border rounded-xl border border-os-border">
        {contacts.map((c) => (
          <li key={c.id} className="flex items-center gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{c.name}</p>
              <p className="text-xs text-os-muted">
                {c.recent ? `↙ ${c.detail} · ${c.recent}` : c.detail}
              </p>
              <p className="font-mono text-xs">{c.number}</p>
            </div>
            <button
              type="button"
              disabled={!playing}
              aria-label={c.recent ? `Devolver la llamada a ${c.name}, ${c.number}` : `Llamar a ${c.name}`}
              onClick={() => dispatch("CALL", c.id)}
              className="rounded-full bg-os-accent px-4 py-2 font-semibold text-os-accent-fg hover:brightness-110 disabled:opacity-50"
            >
              <span aria-hidden="true">📞 </span>
              {c.recent ? "Devolver" : "Llamar"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
