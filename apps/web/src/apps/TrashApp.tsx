import { useState } from "react";
import { useOs } from "../os/store.ts";

export function TrashApp() {
  const trash = useOs((s) => s.trash);
  const restore = useOs((s) => s.restoreFromTrash);
  const emptyTrash = useOs((s) => s.emptyTrash);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-os-border px-4 py-2">
        <p className="text-sm text-os-muted">{trash.length === 0 ? "La papelera está vacía" : `${trash.length} elementos`}</p>
        {trash.length > 0 && !confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="rounded-md border border-os-border px-3 py-1 text-sm hover:border-os-danger hover:text-os-danger"
          >
            Vaciar papelera
          </button>
        )}
      </div>

      {confirming && (
        <div role="alertdialog" aria-label="Confirmar vaciado" className="m-3 rounded-lg border border-os-danger/60 bg-os-danger/10 p-3 text-sm">
          <p className="font-medium">⚠ Los archivos se borrarán para siempre. ¿Seguro?</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setConfirming(false)}
              className="rounded-md border border-os-border px-3 py-1 hover:bg-os-text/10"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                emptyTrash();
                setConfirming(false);
              }}
              className="rounded-md bg-os-danger px-3 py-1 font-medium text-white hover:brightness-110"
            >
              Vaciar
            </button>
          </div>
        </div>
      )}

      {trash.length === 0 ? (
        <p className="m-auto p-6 text-center text-sm text-os-muted">Nada por aquí. Ni una miga.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-os-muted">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">Nombre</th>
              <th scope="col" className="hidden px-2 py-2 font-medium sm:table-cell">Ubicación original</th>
              <th scope="col" className="hidden px-2 py-2 font-medium sm:table-cell">Eliminado</th>
              <th scope="col" className="px-4 py-2"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {trash.map((item) => (
              <tr key={item.id} className="border-t border-os-border hover:bg-os-text/5">
                <td className="max-w-0 truncate px-4 py-2" title={item.name}>{item.name}</td>
                <td className="hidden px-2 py-2 whitespace-nowrap text-os-muted sm:table-cell">{item.from}</td>
                <td className="hidden px-2 py-2 whitespace-nowrap text-os-muted sm:table-cell">{item.deletedAt}</td>
                <td className="px-4 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => restore(item.id)}
                    aria-label={`Restaurar ${item.name}`}
                    className="rounded-md px-2 py-1 text-os-accent hover:bg-os-text/10"
                  >
                    Restaurar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
