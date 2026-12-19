import { z } from "zod";

/** Variables de entorno validadas al arrancar: si falta algo, la app no arranca. */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Clave de Resend. Sin ella, los correos se escriben en la consola y no se envían. */
  RESEND_API_KEY: z.string().startsWith("re_").optional(),
  /** Remitente de los correos: tiene que ser de un dominio verificado en Resend. */
  MAIL_FROM: z.string().min(3).default("¡Que nos hackean! <no-reply@correo.jesusgs.es>"),
  /** Correo que recibe los avisos del botón 🐞. Sin él, el botón no se ofrece. */
  FEEDBACK_TO: z.email().optional(),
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
