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

/** El correo con el código. Solo texto. */
export function otpMail(otp: string) {
  return {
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
