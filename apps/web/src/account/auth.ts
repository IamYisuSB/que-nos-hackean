import { createAuthClient } from "better-auth/react";

/** Cliente de Better Auth. Sin baseURL usa el mismo dominio de la web (/api/auth). */
export const authClient = createAuthClient();

/** Better Auth responde en inglés: traducimos los errores que puede ver el jugador. */
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "El email o la contraseña no son correctos.",
  USER_ALREADY_EXISTS: "Ya hay una cuenta con ese email.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya hay una cuenta con ese email.",
  INVALID_EMAIL: "Ese email no es válido.",
  PASSWORD_TOO_SHORT: "La contraseña necesita al menos 8 caracteres.",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga.",
};

export function authErrorMessage(error: { status: number; code?: string | undefined }): string {
  if (error.status === 429) return "Demasiados intentos. Espera un minuto y vuelve a probar.";
  return (error.code && MESSAGES[error.code]) || "No se ha podido completar. Inténtalo de nuevo en un momento.";
}
