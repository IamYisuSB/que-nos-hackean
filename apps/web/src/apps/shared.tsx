import type { CaseFile } from "@hle/shared";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { displayName, iconExt, isExecutable, realType } from "../game/files.ts";
import { useGame } from "../game/store.ts";
import { CloseIcon, FileIcon } from "../os/icons.tsx";

/** Diálogo dentro de una ventana (no del navegador): tapa solo esa ventana. Escape lo cierra. */
export function InnerDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-black/40 p-4">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
          }
        }}
        className="animate-pop-in flex max-h-full w-full max-w-md flex-col rounded-xl border border-os-border bg-os-surface text-os-text shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-os-border py-2 pr-2 pl-4">
          <h3 id={titleId} className="font-semibold">
            {title}
          </h3>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="grid size-8 place-items-center rounded-md hover:bg-os-text/10">
            <CloseIcon className="size-4" />
          </button>
        </div>
        <div className="overflow-auto p-4">{children}</div>
      </div>
    </div>
  );
}

/** Propiedades: aquí se ve la extensión real del archivo. */
export function FilePropertiesDialog({ file, onClose }: { file: CaseFile; onClose: () => void }) {
  const exe = isExecutable(file.name);
  return (
    <InnerDialog title={`Propiedades de ${displayName(file.name, false)}`} onClose={onClose}>
      <div className="flex items-center gap-3">
        <FileIcon className="size-12" ext={iconExt(file.name)} />
        <p className="font-medium break-all">{displayName(file.name, false)}</p>
      </div>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-os-muted">Nombre completo</dt>
        <dd className="font-mono break-all">{file.name}</dd>
        <dt className="text-os-muted">Tipo de archivo</dt>
        <dd className={exe ? "font-semibold text-os-danger" : ""}>
          {exe && <span aria-hidden="true">⚠ </span>}
          {realType(file.name)}
        </dd>
        <dt className="text-os-muted">Ubicación</dt>
        <dd>{file.folder}</dd>
        <dt className="text-os-muted">Tamaño</dt>
        <dd>{file.size}</dd>
        {file.lastOpened && (
          <>
            <dt className="text-os-muted">Último uso</dt>
            <dd className="font-semibold">{file.lastOpened}</dd>
          </>
        )}
      </dl>
      {exe && (
        <p className="mt-4 rounded-lg border border-os-danger/50 bg-os-danger/10 p-3 text-sm">
          ⚠ Es un <strong>programa</strong>: al abrirlo se ejecuta. Un documento de verdad nunca termina en «.exe».
        </p>
      )}
    </InnerDialog>
  );
}

export function FileViewerDialog({ file, onClose }: { file: CaseFile; onClose: () => void }) {
  return (
    <InnerDialog title={file.name} onClose={onClose}>
      {file.content ? (
        <pre className="font-mono text-sm whitespace-pre-wrap">{file.content}</pre>
      ) : (
        <p className="text-sm text-os-muted">Vista previa no disponible en esta simulación.</p>
      )}
    </InnerDialog>
  );
}

/**
 * Abre un archivo a través del motor. Devuelve true si se puede mostrar su contenido.
 * Si el archivo es malicioso, el motor decide qué pasa (normalmente, infectar el equipo).
 */
export function openFileThroughEngine(file: CaseFile): boolean {
  const effects = useGame.getState().dispatch("OPEN_FILE", file.id);
  if (effects.some((e) => e.type === "REJECTED")) return false;
  return !file.threat;
}
