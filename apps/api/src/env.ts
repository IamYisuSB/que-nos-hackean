import { z } from "zod";

/** Variables de entorno validadas al arrancar: si falta algo, la app no arranca. */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Secreto para firmar las cookies de sesión. Nunca se sube al repositorio. */
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET necesita al menos 32 caracteres"),
  /** URL pública de la web (en desarrollo, la de Vite). Las peticiones de login solo se aceptan desde aquí. */
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    console.error("Variables de entorno no válidas:", z.prettifyError(result.error));
    process.exit(1);
  }
  return result.data;
}
