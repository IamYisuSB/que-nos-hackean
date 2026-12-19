/**
 * Botón 🐞: avisos de fallos y sugerencias. Llegan por correo al autor del juego.
 * Protecciones: esquema con tamaños máximos, campo trampa para bots, pocos envíos por IP y un tope diario
 * para no agotar el plan gratuito de Resend (100 correos al día).
 */
import { feedbackSchema } from "@hle/shared";
import { Hono } from "hono";
import type { Mailer } from "./mailer.ts";
import { clientIp, createLimiter, type RateLimit } from "./rateLimit.ts";

/** Avisos por IP y hora. Nadie manda más de unos pocos de verdad. */
export const FEEDBACK_IP_LIMIT: RateLimit = { max: 5, windowMs: 60 * 60_000 };
/** Avisos en total al día: deja sitio en Resend para los códigos de las cuentas. */
export const FEEDBACK_DAILY_LIMIT: RateLimit = { max: 50, windowMs: 24 * 60 * 60_000 };

export interface FeedbackDeps {
  mailer: Mailer;
  /** Correo que recibe los avisos. Sin él, la ruta no se monta. */
  to: string;
  now?: () => number;
}

/** Quita saltos de línea y caracteres de control: el asunto va en una sola línea. */
const oneLine = (text: string) => text.replace(/[\p{Cc}\s]+/gu, " ").trim();

export function feedbackRoutes({ mailer, to, now }: FeedbackDeps) {
  const app = new Hono();
  const perIp = createLimiter(FEEDBACK_IP_LIMIT, now);
  const perDay = createLimiter(FEEDBACK_DAILY_LIMIT, now);

  /** La web pregunta si el botón está disponible (si la ruta no existe, responde 404 y no lo enseña). */
  app.get("/feedback", (c) => c.json({ enabled: true }));

  app.post("/feedback", async (c) => {
    const parsed = feedbackSchema.safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos no válidos." }, 400);
    const { kind, message, email, level, website } = parsed.data;
    // Bot: se le dice que todo ha ido bien, pero no se envía nada.
    if (website) return c.body(null, 204);

    const wait = Math.max(perIp(clientIp(c.req.raw.headers)), perDay("total"));
    if (wait > 0) {
      c.header("Retry-After", String(wait));
      return c.json({ error: "Has mandado varios avisos seguidos. Prueba un poco más tarde." }, 429);
    }

    const label = kind === "bug" ? "🐞 Fallo" : "💡 Sugerencia";
    const text = [
      `${label} en ¡Que nos hackean!`,
      "",
      message,
      "",
      "—",
      `Nivel: ${level ? oneLine(level) : "fuera de una partida"}`,
      `Navegador: ${oneLine(c.req.header("user-agent") ?? "desconocido").slice(0, 300)}`,
      `Correo para contestar: ${email || "no lo ha dejado"}`,
    ].join("\n");
    try {
      await mailer({ to, subject: `${label}: ${oneLine(message).slice(0, 60)}`, text, ...(email ? { replyTo: email } : {}) });
    } catch (err) {
      console.error("No se pudo enviar el aviso:", err);
      return c.json({ error: "No se ha podido enviar ahora mismo. Prueba más tarde." }, 503);
    }
    return c.body(null, 204);
  });

  return app;
}
