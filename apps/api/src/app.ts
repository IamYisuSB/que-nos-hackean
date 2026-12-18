import { serveStatic } from "@hono/bun";
import type { Health } from "@hle/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import pkg from "../package.json" with { type: "json" };
import { clientIp, type RateLimit, rateLimit } from "./rateLimit.ts";
import { type GameRoutesDeps, gameRoutes } from "./routes.ts";

/** Peticiones a la API por IP y minuto. Una partida normal hace muchas menos. */
export const IP_LIMIT: RateLimit = { max: 300, windowMs: 60_000 };

export interface AppDeps {
  /** Comprueba la base de datos. Se inyecta para poder probar la app sin PostgreSQL. */
  pingDatabase: () => Promise<boolean>;
  /** Carpeta con la web compilada. Si se omite, no se sirven archivos estáticos (modo desarrollo). */
  webDist?: string;
  /** Better Auth (registro, login y sesión). Opcional para poder probar la app sin él. */
  auth?: { handler: (request: Request) => Promise<Response> };
  /** Datos del juego (casos, partidas y ranking). */
  game?: GameRoutesDeps;
  /** Reloj para los límites de peticiones. Se inyecta para poder probarlos. */
  now?: () => number;
}

export function createApp({ pingDatabase, webDist, auth, game, now }: AppDeps) {
  const app = new Hono();

  app.use(
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    }),
  );

  app.use("/api/*", bodyLimit({ maxSize: 100 * 1024 }));
  // La comprobación de salud la hace Coolify cada pocos segundos: no cuenta.
  const perIp = rateLimit(IP_LIMIT, (c) => clientIp(c.req.raw.headers), now);
  app.use("/api/*", (c, next) => (c.req.path === "/api/health" ? next() : perIp(c, next)));
  // Las respuestas de la API son personales o cambian a menudo: que nadie las guarde en caché.
  app.use("/api/*", async (c, next) => {
    await next();
    if (!c.res.headers.has("cache-control")) c.header("Cache-Control", "no-store");
  });

  app.get("/api/health", async (c) => {
    const databaseUp = await pingDatabase();
    const body: Health = {
      status: databaseUp ? "ok" : "degraded",
      database: databaseUp ? "up" : "down",
      version: pkg.version,
    };
    return c.json(body, databaseUp ? 200 : 503);
  });

  if (auth) app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  if (game) app.route("/api", gameRoutes(game));

  app.all("/api/*", (c) => c.json({ error: "No encontrado" }, 404));

  if (webDist) {
    app.use("/*", serveStatic({ root: webDist }));
    // SPA: cualquier ruta que no sea un archivo devuelve index.html.
    app.get("/*", serveStatic({ path: `${webDist}/index.html` }));
  }

  return app;
}
