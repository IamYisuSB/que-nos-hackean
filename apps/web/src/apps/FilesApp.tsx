import { type CaseFile, FOLDERS } from "@hle/shared";
import { useId, useState } from "react";
import { displayName, ENCRYPTED_EXT, iconExt, realType } from "../game/files.ts";
import { useGame } from "../game/store.ts";
import { FileIcon, FolderIcon } from "../os/icons.tsx";
import { useSettings } from "../os/settings.ts";
import { FilePropertiesDialog, FileViewerDialog, openFileThroughEngine } from "./shared.tsx";

type Folder = (typeof FOLDERS)[number];

export function FilesApp() {
  const caseData = useGame((g) => g.caseData);
  const state = useGame((g) => g.state);
  const dispatch = useGame((g) => g.dispatch);
  const { showExtensions, setShowExtensions } = useSettings();
  const [folder, setFolder] = useState<Folder>("Descargas");
  const [dialog, setDialog] = useState<{ kind: "props" | "view"; file: CaseFile } | null>(null);
  const toggleId = useId();

  if (!caseData || !state) return <p className="p-4 text-sm text-os-muted">No hay archivos.</p>;

  const machineStatus = state.machines[caseData.playerMachine]!.status;
  const encrypted = machineStatus === "encrypted" || machineStatus === "lost";
  // Los archivos en cuarentena desaparecen de su carpeta.
  const visible = caseData.files.filter((f) => !(f.threat && state.threats[f.threat]?.removed));
  const isEncrypted = (f: CaseFile) => encrypted && !f.threat;
  const nameOf = (f: CaseFile) => (isEncrypted(f) ? f.name + ENCRYPTED_EXT : f.name);
  const files = visible.filter((f) => f.folder === folder);

  const open = (file: CaseFile) => {
    if (openFileThroughEngine(file)) setDialog({ kind: "view", file });
  };

  return (
    <div className="relative grid h-full grid-rows-[auto_1fr] sm:grid-cols-[11rem_1fr] sm:grid-rows-1">
      <nav aria-label="Carpetas" className="flex gap-1 overflow-x-auto border-b border-os-border p-2 sm:flex-col sm:border-r sm:border-b-0">
        {FOLDERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-current={f === folder}
            onClick={() => setFolder(f)}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-os-text/10 ${f === folder ? "bg-os-accent/15 font-semibold" : ""}`}
          >
            <FolderIcon className="size-5" />
            {f}
            <span className="ml-auto text-xs text-os-muted">{visible.filter((x) => x.folder === f).length}</span>
          </button>
        ))}
      </nav>

      <div className="flex min-h-0 flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-os-border px-3 py-2 text-sm">
          <span className="font-semibold">{folder}</span>
          <label htmlFor={toggleId} className="flex cursor-pointer items-center gap-2 text-os-muted">
            <input id={toggleId} type="checkbox" checked={showExtensions} onChange={(e) => setShowExtensions(e.target.checked)} className="size-4 accent-[var(--os-accent)]" />
            Mostrar extensiones
          </label>
        </div>

        {encrypted && (
          <p className="m-3 rounded-lg border border-os-danger/60 bg-os-danger/10 p-2 text-sm font-medium text-os-danger">
            ✖ Los archivos de este equipo están cifrados y no se pueden abrir.
          </p>
        )}

        <ul className="relative min-h-0 flex-1 overflow-y-auto p-2" aria-label={`Archivos de ${folder}`}>
          {files.length === 0 && <li className="p-6 text-center text-sm text-os-muted">Carpeta vacía.</li>}
          {files.map((file) => {
            const name = nameOf(file);
            return (
              <li key={file.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-os-text/5" onDoubleClick={() => open(file)}>
                <FileIcon className="size-9 shrink-0" ext={isEncrypted(file) ? "croqlock" : iconExt(file.name)} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm ${isEncrypted(file) ? "text-os-danger" : ""}`}>{displayName(name, showExtensions || isEncrypted(file))}</p>
                  <p className="truncate text-xs text-os-muted">
                    {isEncrypted(file) ? "Archivo cifrado" : realType(file.name)} · {file.size}
                  </p>
                </div>
                <button type="button" onClick={() => open(file)} className="rounded-md bg-os-surface-2 px-2.5 py-1 text-xs font-medium hover:bg-os-text/15">
                  Abrir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dispatch("VIEW_FILE_PROPERTIES", file.id);
                    setDialog({ kind: "props", file });
                  }}
                  className="hidden rounded-md px-2.5 py-1 text-xs hover:bg-os-text/10 sm:block"
                >
                  Propiedades
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {dialog?.kind === "props" && <FilePropertiesDialog file={dialog.file} onClose={() => setDialog(null)} />}
      {dialog?.kind === "view" && <FileViewerDialog file={dialog.file} onClose={() => setDialog(null)} />}
    </div>
  );
}
