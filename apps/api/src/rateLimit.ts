/**
 * Límite de peticiones en memoria, por ventanas de tiempo fijas.
 * Better Auth ya limita el login y el registro; esto protege el resto de la API para que nadie acapare el servidor.
 * Con una sola instancia del servidor basta tenerlo en memoria: si se reinicia, los contadores empiezan de cero.
 */
import type { Context, MiddlewareHandler } from "hono";

/** Si hay más claves que esto, se borran las caducadas. Evita que la memoria crezca sin fin. */
const MAX_KEYS = 10_000;

export interface RateLimit {
  max: number;
  windowMs: number;
}

export function createLimiter({ max, windowMs }: RateLimit, now: () => number = Date.now) {
  const windows = new Map<string, { count: number; resetAt: number }>();

  /** Cuenta una petición. Devuelve los segundos que hay que esperar, o 0 si se puede pasar. */
  return function hit(key: string): number {
    const t = now();
    if (windows.size >= MAX_KEYS) {
      for (const [k, w] of windows) if (w.resetAt <= t) windows.delete(k);
      // Si siguen sin caber, se empieza de cero antes que gastar memoria sin límite.
      if (windows.size >= MAX_KEYS) windows.clear();
    }
    const current = windows.get(key);
    if (!current || current.resetAt <= t) {
      windows.set(key, { count: 1, resetAt: t + windowMs });
      return 0;
    }
    current.count++;
    return current.count > max ? Math.ceil((current.resetAt - t) / 1000) : 0;
  };
}

/**
 * IP del jugador. Detrás del proxy de Coolify llega en `X-Forwarded-For` con una sola IP, que pone el propio proxy.
 * Si trae varias o ninguna (por ejemplo, en desarrollo), todas esas peticiones comparten un mismo contador.
 */
export function clientIp(headers: Headers): string {
  const value = headers.get("x-forwarded-for")?.trim();
  return value && !value.includes(",") ? value : "sin-ip";
}

/** Middleware de Hono: aplica el límite con la clave que devuelva `key` (la IP, el usuario...). */
export function rateLimit(limit: RateLimit, key: (c: Context) => string, now?: () => number): MiddlewareHandler {
  const hit = createLimiter(limit, now);
  return async (c, next) => {
    const wait = hit(key(c));
    if (wait > 0) {
      c.header("Retry-After", String(wait));
      return c.json({ error: "Demasiadas peticiones. Espera un momento." }, 429);
    }
    await next();
  };
}
