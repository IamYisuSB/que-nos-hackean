/**
 * Cuentas opcionales con Better Auth, sin contraseñas: se entra con un código de 6 cifras que llega al correo.
 *
 * - Registro y entrada usan el mismo camino (plugin email-otp): si el correo no tiene cuenta y trae nombre de
 *   usuario, se crea; si no lo trae, se rechaza («No hay ninguna cuenta con ese correo»).
 * - El código caduca a los 10 minutos, admite 3 intentos y se guarda con hash.
 * - Límites guardados en la base de datos: 3 códigos por minuto y 5 intentos de entrar por minuto, por IP.
 * - Al entrar con el código, el correo queda verificado: demuestra que es suyo.
 */
import { playerIdSchema, usernameSchema } from "@hle/shared";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";
import type { Database } from "./db.ts";
import type { Mailer } from "./mailer.ts";
import * as schema from "./schema.ts";

export interface AuthConfig {
  secret: string;
  baseURL: string;
  production: boolean;
  mailer: Mailer;
  /** ¿Está cogido ya ese nombre de usuario? (sin distinguir mayúsculas) */
  usernameTaken: (name: string) => Promise<boolean>;
}

export const OTP_MINUTES = 10;

/** Las 6 cifras, comprobadas: es lo único que cambia en el HTML del correo. */
const digitsOnly = (otp: string) => {
  if (!/^\d{4,10}$/.test(otp)) throw new Error("Código con un formato inesperado");
  return otp;
};

/**
 * HTML del correo del código: sencillo y con estilos en línea, que es lo que entienden los programas de correo.
 * Fondo claro con la tarjeta oscura del juego, el código grande y el consejo de seguridad. Sin imágenes ni enlaces.
 */
function otpHtml(otp: string) {
  const code = digitsOnly(otp);
  const font = "font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif";
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Tu código</title></head>
<body style="margin:0;padding:0;background:#eef2ef;${font}">
<div style="display:none;max-height:0;overflow:hidden">Tu código es ${code}. Caduca en ${OTP_MINUTES} minutos.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ef;padding:32px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#0f1a14;border-radius:16px;overflow:hidden">
<tr><td style="padding:28px 28px 8px;text-align:center">
<div style="font-size:13px;letter-spacing:3px;text-transform:uppercase;color:#4ade80;font-weight:700">🥐 ¡Que nos hackean!</div>
<h1 style="margin:14px 0 6px;font-size:22px;line-height:1.3;color:#ffffff">Tu código para entrar</h1>
<p style="margin:0;font-size:15px;line-height:1.5;color:#b9c7be">Escríbelo en el juego para entrar en tu cuenta.</p>
</td></tr>
<tr><td style="padding:20px 28px;text-align:center">
<div style="display:inline-block;padding:14px 22px;border-radius:12px;background:#16271d;border:2px solid #4ade80;font-family:Consolas,Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#ffffff">${code}</div>
<p style="margin:14px 0 0;font-size:14px;color:#b9c7be">Caduca en <strong style="color:#ffffff">${OTP_MINUTES} minutos</strong> y solo sirve una vez.</p>
</td></tr>
<tr><td style="padding:4px 28px 24px">
<div style="padding:14px 16px;border-radius:10px;background:#2a1414;border:1px solid #f87171;font-size:14px;line-height:1.5;color:#fecaca">🔒 <strong style="color:#ffffff">Nunca le digas este código a nadie</strong>, ni aunque diga ser del juego. Nadie te lo va a pedir.</div>
</td></tr>
<tr><td style="padding:16px 28px 26px;border-top:1px solid #23362b;font-size:13px;line-height:1.5;color:#8da396;text-align:center">
Si no lo has pedido tú, ignora este correo: sin el código nadie puede entrar en tu cuenta.
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

/** El correo con el código: versión en texto y en HTML. */
export function otpMail(otp: string) {
  return {
    html: otpHtml(otp),
    subject: `${otp} es tu código para ¡Que nos hackean!`,
    text: [
      "¡Hola!",
      "",
      `Tu código para entrar en ¡Que nos hackean! es: ${otp}`,
      "",
      `Caduca en ${OTP_MINUTES} minutos y solo sirve una vez.`,
      "Si no lo has pedido tú, ignora este correo: sin el código nadie puede entrar en tu cuenta.",
      "",
      "Consejo de seguridad: nunca le digas este código a nadie, ni aunque diga ser del juego. 🥐",
    ].join("\n"),
  };
}

export function createAuth(db: Database, { secret, baseURL, production, mailer, usernameTaken }: AuthConfig) {
  return betterAuth({
    secret,
    baseURL,
    basePath: "/api/auth",
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification, rateLimit: schema.rateLimit },
    }),
    user: {
      additionalFields: {
        // El código de jugador del navegador: se manda al crear la cuenta y no se puede cambiar después.
        playerId: { type: "string", required: false, input: true },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: OTP_MINUTES * 60,
        allowedAttempts: 3,
        storeOTP: "hashed",
        // Sin await: así la respuesta tarda lo mismo exista o no la cuenta, y nadie averigua qué correos hay.
        sendVerificationOTP: async ({ email, otp }) => {
          void mailer({ to: email, ...otpMail(otp) }).catch((err) => console.error("No se pudo enviar el código:", err));
        },
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!user.name) throw new APIError("BAD_REQUEST", { message: "No hay ninguna cuenta con ese correo. Crea una primero." });
            const name = usernameSchema.safeParse(user.name);
            if (!name.success) throw new APIError("BAD_REQUEST", { message: name.error.issues[0]?.message ?? "Nombre de usuario no válido." });
            if (await usernameTaken(name.data)) throw new APIError("BAD_REQUEST", { message: "Ese nombre de usuario ya está cogido. Prueba con otro." });
            const playerId = playerIdSchema.safeParse((user as { playerId?: unknown }).playerId);
            return { data: { ...user, name: name.data, playerId: playerId.success ? playerId.data : null } };
          },
        },
        // El nombre y el código de jugador no se cambian desde fuera.
        update: {
          before: async (user) => {
            const { name: _name, playerId: _playerId, ...rest } = user as typeof user & { playerId?: unknown };
            return { data: rest };
          },
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/email-otp/send-verification-otp": { window: 60, max: 3 },
        "/sign-in/email-otp": { window: 60, max: 5 },
      },
    },
    advanced: {
      useSecureCookies: production,
      // Detrás del proxy de Coolify la IP llega en X-Forwarded-For.
      ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
    },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
