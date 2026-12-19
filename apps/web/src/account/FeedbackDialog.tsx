import { FEEDBACK_MAX_LENGTH, type Feedback, feedbackSchema } from "@hle/shared";
import { type FormEvent, useEffect, useState } from "react";
import { create } from "zustand";
import { Button } from "@/components/ui/button";
import { ApiError, api } from "./api.ts";
import { BugIcon } from "./lobbyIcons.tsx";
import { callout, dangerBox, field, hint, label } from "./formStyles.ts";
import { Modal } from "./PlayerDialogs.tsx";

/** Si el servidor tiene el botón 🐞 activado. Se pregunta una sola vez. */
const useFeedbackAvailability = create<{ enabled: boolean; checked: boolean }>(() => ({ enabled: false, checked: false }));

export function useFeedbackEnabled(): boolean {
  const { enabled, checked } = useFeedbackAvailability();
  useEffect(() => {
    if (checked) return;
    useFeedbackAvailability.setState({ checked: true });
    void api.feedbackEnabled().then((ok) => useFeedbackAvailability.setState({ enabled: ok }));
  }, [checked]);
  return enabled;
}

type Kind = Feedback["kind"];
const KINDS: { id: Kind; label: string; placeholder: string }[] = [
  { id: "bug", label: "🐞 Un fallo", placeholder: "¿Qué ha pasado? ¿Qué esperabas que pasara? Si puedes, di qué hiciste justo antes." },
  { id: "idea", label: "💡 Una sugerencia", placeholder: "¿Qué cambiarías o qué te gustaría ver en el juego?" },
];

/**
 * Formulario para avisar de un fallo o mandar una sugerencia. Llega por correo al autor.
 * `level`: el nivel en el que está el jugador, si está jugando (ayuda a reproducir el fallo).
 */
export function FeedbackDialog({ open, onClose, level }: { open: boolean; onClose: () => void; level?: string | undefined }) {
  const [kind, setKind] = useState<Kind>("bug");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // Al volver a abrir tras un envío, el formulario empieza limpio.
    if (status === "sent") {
      setMessage("");
      setStatus("idle");
    }
    setError(null);
  }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = feedbackSchema.safeParse({ kind, message, email, website, ...(level ? { level } : {}) });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Revisa el formulario.");
    setStatus("sending");
    setError(null);
    try {
      await api.sendFeedback(parsed.data);
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(err instanceof ApiError ? err.message : "No se ha podido enviar. Prueba más tarde.");
    }
  };

  const placeholder = KINDS.find((k) => k.id === kind)!.placeholder;

  return (
    <Modal open={open} onClose={onClose} title="Fallos y sugerencias" subtitle="Lo lee el autor del juego" icon={<BugIcon className="size-5" />}>
      {status === "sent" ? (
        <div className={`grid gap-3 text-center ${callout}`} role="status">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary/20 text-3xl">💚</span>
          <p className="text-base font-bold">¡Gracias! Ya lo tengo.</p>
          <p className="text-muted-foreground">Lo leo todo. {email ? "Si hace falta, te contesto a tu correo." : ""}</p>
          <Button type="button" autoFocus onClick={onClose} className="mx-auto font-bold">
            Volver
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-3 text-sm" noValidate>
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className={`mb-2 ${label}`}>¿Qué quieres contarme?</legend>
            {KINDS.map((k) => (
              <label
                key={k.id}
                className={`cursor-pointer rounded-xl border px-3 py-2.5 text-center font-bold transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary/30 ${
                  kind === k.id ? "border-primary bg-primary/15 text-foreground" : "border-border bg-background/40 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                <input type="radio" name="feedback-kind" value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} className="sr-only" />
                {k.label}
              </label>
            ))}
          </fieldset>

          <label htmlFor="feedback-message" className={label}>
            Cuéntamelo
          </label>
          <textarea
            id="feedback-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={FEEDBACK_MAX_LENGTH}
            rows={5}
            placeholder={placeholder}
            aria-describedby="feedback-count"
            autoFocus
            className={`${field} resize-y`}
          />
          <p id="feedback-count" className="-mt-2 text-right text-xs text-muted-foreground tabular-nums">
            {message.length} / {FEEDBACK_MAX_LENGTH}
          </p>

          <label htmlFor="feedback-email" className={label}>
            Tu correo <span className="font-normal text-muted-foreground">(opcional)</span>
          </label>
          <input
            id="feedback-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={200}
            autoComplete="email"
            placeholder="Solo si quieres que te conteste"
            className={field}
          />

          {/* Campo trampa: está oculto para las personas; los bots lo rellenan y así se descartan. */}
          <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
            <label htmlFor="feedback-website">No rellenes esto</label>
            <input id="feedback-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>

          <p className={hint}>
            {level ? "Se envía también el nivel en el que estás y tu navegador, " : "Se envía también tu navegador, "}
            para poder reproducir el fallo. Nada más.
          </p>
          {error && (
            <p role="alert" className={`${dangerBox} font-medium text-destructive`}>
              ✖ {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" className="font-bold" disabled={status === "sending" || message.trim() === ""}>
              {status === "sending" ? "Enviando…" : "Enviar"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
