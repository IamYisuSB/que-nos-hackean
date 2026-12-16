/**
 * Autenticación con Better Auth: registro e inicio de sesión con email y contraseña.
 * No programamos la autenticación a mano: Better Auth guarda las contraseñas con hash, gestiona las cookies
 * de sesión, comprueba el origen de las peticiones y limita los intentos.
 */
import { aliasSchema } from "@hle/shared";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import type { Database } from "./db.ts";
import * as schema from "./schema.ts";

export interface AuthConfig {
  secret: string;
  baseURL: string;
  production: boolean;
}

/** Comprueba el alias (el campo `name`) al registrarse o cambiarlo. Devuelve el alias limpio. */
function checkAlias(name: unknown): string {
  const result = aliasSchema.safeParse(name);
  if (!result.success) throw new APIError("BAD_REQUEST", { message: result.error.issues[0]?.message ?? "Alias no válido." });
  return result.data;
}

export function createAuth(db: Database, { secret, baseURL, production }: AuthConfig) {
  return betterAuth({
    secret,
    baseURL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification, rateLimit: schema.rateLimit },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    user: {
      additionalFields: {
        // input: false -> nadie puede registrarse como admin enviando "role" en el formulario.
        role: { type: "string", required: false, defaultValue: "player", input: false },
      },
    },
    databaseHooks: {
      user: {
        create: { before: async (user) => ({ data: { ...user, name: checkAlias(user.name) } }) },
        update: {
          before: async (user) => (user.name === undefined ? { data: user } : { data: { ...user, name: checkAlias(user.name) } }),
        },
      },
    },
    rateLimit: {
      // Activo también en desarrollo para poder probarlo. Contadores en PostgreSQL: no se pierden al reiniciar.
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 3 },
      },
    },
    advanced: {
      useSecureCookies: production,
    },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
