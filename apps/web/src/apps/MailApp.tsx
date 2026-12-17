import type { CaseEmail, CaseFile } from "@hle/shared";
import { useState } from "react";
import { displayName, iconExt } from "../game/files.ts";
import { useGame } from "../game/store.ts";
import { useIsMobile } from "../os/hooks.ts";
import { FileIcon } from "../os/icons.tsx";
import { useSettings } from "../os/settings.ts";
import { FilePropertiesDialog, FileViewerDialog, openFileThroughEngine } from "./shared.tsx";

/**
 * Cliente de correo. Todo lo que hace el jugador pasa por el motor (dispatch).
 * Los enlaces nunca salen del PC simulado: solo se muestra su dirección.
 */
export function MailApp() {
  const caseData = useGame((g) => g.caseData);
  const emailsState = useGame((g) => g.state?.emails);
  const isMobile = useIsMobile();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!caseData || !emailsState) return <p className="p-4 text-sm text-os-muted">No hay correo.</p>;

  const inbox = caseData.emails.filter((e) => !emailsState[e.id]?.deleted).reverse();
  const selected = inbox.find((e) => e.id === selectedId) ?? null;
  const unread = inbox.filter((e) => !emailsState[e.id]?.read).length;

  const select = (email: CaseEmail) => {
    setSelectedId(email.id);
    if (!emailsState[email.id]?.read) useGame.getState().dispatch("OPEN_EMAIL", email.id);
  };

  const list = (
    <nav aria-label="Bandeja de entrada" className="flex h-full flex-col">
      <p className="border-b border-os-border px-4 py-2 text-sm font-semibold">
        Bandeja de entrada {unread > 0 && <span className="ml-1 rounded-full bg-os-accent px-2 text-xs text-os-accent-fg">{unread}</span>}
      </p>
      <ul className="relative min-h-0 flex-1 overflow-y-auto">
        {inbox.map((email) => {
          const st = emailsState[email.id]!;
          return (
            <li key={email.id}>
              <button
                type="button"
                onClick={() => select(email)}
                aria-current={email.id === selectedId}
                className={`w-full border-b border-os-border px-4 py-3 text-left hover:bg-os-text/5 ${email.id === selectedId ? "bg-os-accent/15" : ""}`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className={`truncate text-sm ${st.read ? "" : "font-bold"}`}>
                    {!st.read && <span className="sr-only">No leído: </span>}
                    {email.from.name}
                  </span>
                  <span className="shrink-0 text-xs text-os-muted">{email.receivedAt}</span>
                </span>
                <span className={`block truncate text-sm ${st.read ? "text-os-muted" : "font-semibold"}`}>{email.subject}</span>
                {st.reported && <span className="mt-1 inline-block rounded bg-os-danger/15 px-1.5 text-xs text-os-danger">⚑ Reportado</span>}
              </button>
            </li>
          );
        })}
        {inbox.length === 0 && <li className="p-6 text-center text-sm text-os-muted">Bandeja vacía. ¡Qué paz!</li>}
      </ul>
    </nav>
  );

  if (isMobile) {
    return selected ? <EmailReader email={selected} onBack={() => setSelectedId(null)} onDeleted={() => setSelectedId(null)} /> : list;
  }

  return (
    <div className="grid h-full grid-cols-[minmax(14rem,18rem)_1fr]">
      <div className="min-h-0 border-r border-os-border">{list}</div>
      {selected ? (
        <EmailReader key={selected.id} email={selected} onDeleted={() => setSelectedId(null)} />
      ) : (
        <p className="m-auto text-sm text-os-muted">Selecciona un correo para leerlo.</p>
      )}
    </div>
  );
}

function EmailReader({ email, onBack, onDeleted }: { email: CaseEmail; onBack?: () => void; onDeleted: () => void }) {
  const caseData = useGame((g) => g.caseData)!;
  const reported = useGame((g) => g.state?.emails[email.id]?.reported ?? false);
  const dispatch = useGame((g) => g.dispatch);
  const showExtensions = useSettings((s) => s.showExtensions);
  const [senderOpen, setSenderOpen] = useState(false);
  const [statusUrl, setStatusUrl] = useState<string | null>(null);
  const [inspected, setInspected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<{ kind: "props" | "view"; file: CaseFile } | null>(null);
  const attachments = (email.attachments ?? []).map((id) => caseData.files.find((f) => f.id === id)!).filter(Boolean);

  // Ver un enlace (pasar el ratón o enfocarlo) cuenta como inspeccionarlo, una sola vez.
  const inspectLink = (linkId: string, href: string) => {
    setStatusUrl(href);
    if (!inspected.has(linkId)) {
      setInspected(new Set(inspected).add(linkId));
      dispatch("INSPECT_LINK", linkId);
    }
  };

  return (
    <article className="relative flex min-h-0 flex-col" aria-label={`Correo: ${email.subject}`}>
      <div className="flex flex-wrap items-center gap-1 border-b border-os-border px-3 py-2">
        {onBack && (
          <button type="button" onClick={onBack} className="rounded-md px-2 py-1 text-sm hover:bg-os-text/10">
            ‹ Volver
          </button>
        )}
        <button
          type="button"
          onClick={() => dispatch("REPORT_EMAIL", email.id)}
          disabled={reported}
          className="rounded-md px-3 py-1.5 text-sm font-medium text-os-danger hover:bg-os-danger/10 disabled:opacity-60"
        >
          ⚑ {reported ? "Reportado" : "Reportar"}
        </button>
        <button
          type="button"
          onClick={() => {
            dispatch("DELETE_EMAIL", email.id);
            onDeleted();
          }}
          className="rounded-md px-3 py-1.5 text-sm hover:bg-os-text/10"
        >
          🗑 Eliminar
        </button>
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto p-5">
        <h3 className="text-lg font-semibold">{email.subject}</h3>
        <div className="mt-3 text-sm">
          <p>
            <span className="text-os-muted">De: </span>
            <button
              type="button"
              aria-expanded={senderOpen}
              onClick={() => {
                if (!senderOpen) dispatch("INSPECT_SENDER", email.id);
                setSenderOpen(!senderOpen);
              }}
              className="rounded px-1 font-semibold underline decoration-dotted underline-offset-4 hover:bg-os-text/10"
              title="Ver la dirección completa"
            >
              {email.from.name} {senderOpen ? "▴" : "▾"}
            </button>
            {senderOpen && <span className="ml-1 rounded bg-os-surface-2 px-1.5 py-0.5 font-mono text-xs break-all">&lt;{email.from.address}&gt;</span>}
          </p>
          <p>
            <span className="text-os-muted">Para: </span>
            {email.to}
          </p>
          {/* Solo la hora: es de hoy. Si trae el día («viernes 13:10»), se muestra tal cual. */}
          <p className="text-os-muted first-letter:uppercase">{/^\d/.test(email.receivedAt) ? `Hoy, ${email.receivedAt}` : email.receivedAt}</p>
        </div>

        <p className="mt-5 text-sm leading-relaxed whitespace-pre-wrap">{email.body}</p>

        {email.links && email.links.length > 0 && (
          <ul className="mt-4 flex flex-col items-start gap-2">
            {email.links.map((link) => (
              <li key={link.id} className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onMouseEnter={() => inspectLink(link.id, link.href)}
                  onFocus={() => inspectLink(link.id, link.href)}
                  onMouseLeave={() => setStatusUrl(null)}
                  onBlur={() => setStatusUrl(null)}
                  onClick={() => dispatch("CLICK_LINK", link.id)}
                  className="rounded-lg bg-[oklch(0.55_0.15_245)] px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
                >
                  {link.text}
                </button>
                {/* En móvil no hay ratón: este botón enseña a dónde lleva el enlace sin pulsarlo. */}
                <button
                  type="button"
                  onClick={() => inspectLink(link.id, link.href)}
                  className="rounded-md px-2 py-1 text-xs text-os-muted underline hover:text-os-text"
                >
                  ¿A dónde lleva?
                </button>
              </li>
            ))}
          </ul>
        )}

        {attachments.length > 0 && (
          <section className="mt-6" aria-label="Adjuntos">
            <p className="mb-2 text-xs font-semibold tracking-wider text-os-muted uppercase">Adjuntos ({attachments.length})</p>
            <ul className="flex flex-wrap gap-2">
              {attachments.map((file) => (
                <li key={file.id} className="flex items-center gap-2 rounded-lg border border-os-border p-2">
                  <FileIcon className="size-9" ext={iconExt(file.name)} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{displayName(file.name, showExtensions)}</p>
                    <p className="text-xs text-os-muted">{file.size}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openFileThroughEngine(file) && setDialog({ kind: "view", file })}
                    className="rounded-md bg-os-surface-2 px-2.5 py-1 text-xs font-medium hover:bg-os-text/15"
                  >
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dispatch("VIEW_FILE_PROPERTIES", file.id);
                      setDialog({ kind: "props", file });
                    }}
                    className="rounded-md px-2.5 py-1 text-xs hover:bg-os-text/10"
                  >
                    Propiedades
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Barra de estado: como en un navegador real, muestra a dónde lleva el enlace. */}
      <p className="h-7 shrink-0 truncate border-t border-os-border px-3 py-1 font-mono text-xs text-os-muted" aria-live="polite">
        {statusUrl && <>🔗 {statusUrl}</>}
      </p>

      {dialog?.kind === "props" && <FilePropertiesDialog file={dialog.file} onClose={() => setDialog(null)} />}
      {dialog?.kind === "view" && <FileViewerDialog file={dialog.file} onClose={() => setDialog(null)} />}
    </article>
  );
}
