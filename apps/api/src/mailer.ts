/**
 * Envío de correos con Resend, con una llamada directa a su API (sin su librería).
 * Sin clave (en desarrollo o en los tests), el correo se escribe en la consola del servidor y no sale a ningún sitio.
 * Todos llevan versión en texto. Solo los que escribe entero el servidor (el del código) llevan además HTML:
 * lo que escribe el jugador (el botón 🐞) va siempre solo en texto.
 */
export interface Mail {
  to: string;
  subject: string;
  text: string;
  /** Solo para correos que escribe entero el servidor, nunca con texto del jugador. */
  html?: string;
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
      body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text, ...(mail.html ? { html: mail.html } : {}), ...(mail.replyTo ? { reply_to: mail.replyTo } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend respondió ${res.status}`);
  };
}
