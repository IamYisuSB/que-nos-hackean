/**
 * Envío de correos con Resend, con una llamada directa a su API (sin su librería).
 * Sin clave (en desarrollo o en los tests), el correo se escribe en la consola del servidor y no sale a ningún sitio.
 * Los correos van solo en texto: lo que escribe el jugador nunca se convierte en HTML.
 */
export interface Mail {
  to: string;
  subject: string;
  text: string;
  /** A quién se contesta al darle a «Responder». */
  replyTo?: string;
}

export type Mailer = (mail: Mail) => Promise<void>;

const RESEND_URL = "https://api.resend.com/emails";

export function createMailer({
  apiKey,
  from,
  fetch: doFetch = fetch,
  log = console.log,
}: {
  apiKey?: string | undefined;
  from: string;
  fetch?: typeof fetch;
  log?: (line: string) => void;
}): Mailer {
  if (!apiKey) {
    return async (mail) => {
      log(`Correo (sin Resend, no se envía) · para ${mail.to} · ${mail.subject}\n${mail.text}`);
    };
  }
  return async (mail) => {
    const res = await doFetch(RESEND_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text, ...(mail.replyTo ? { reply_to: mail.replyTo } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend respondió ${res.status}`);
  };
}
