import type { CaseContact } from "@hle/shared";
import { useGame } from "../game/store.ts";

/** Teléfono simulado: solo llama a los contactos del caso. No usa el micrófono ni hace llamadas de verdad. */
export function PhoneApp() {
  const contacts = useGame((g) => g.caseData?.contacts) ?? [];
  return (
    <div className="space-y-5 p-4">
      <ContactList title="Recientes" contacts={contacts.filter((c) => c.recent)} />
      <ContactList title="Contactos" contacts={contacts.filter((c) => !c.recent)} />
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
