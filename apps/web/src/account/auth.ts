/** Cliente de Better Auth con códigos por correo. Sin baseURL usa el mismo dominio de la web (/api/auth). */
import { createAuthClient } from "better-auth/client";
import { emailOTPClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({ plugins: [emailOTPClient()] });

/** Better Auth responde en inglés: traducimos los errores que puede ver el jugador. */
const MESSAGES: Record<string, string> = {
  INVALID_OTP: "Ese código no es correcto. Revisa el correo y vuelve a probar.",
  OTP_EXPIRED: "El código ha caducado. Pide uno nuevo.",
  TOO_MANY_ATTEMPTS: "Demasiados intentos con ese código. Pide uno nuevo.",
  INVALID_EMAIL: "Ese correo no es válido.",
};

export function authErrorMessage(error: { status: number; code?: string | undefined; message?: string | undefined }): string {
  if (error.status === 429) return "Demasiados intentos. Espera un minuto y vuelve a probar.";
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code]!;
  // Los mensajes de nuestras comprobaciones (nombre cogido, sin cuenta…) ya vienen en español.
  if (error.message && /[áéíóúñ¿¡]|cuenta|nombre/i.test(error.message)) return error.message;
  return "No se ha podido completar. Inténtalo de nuevo en un momento.";
}
