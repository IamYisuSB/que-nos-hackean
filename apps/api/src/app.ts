import { serveStatic } from "@hono/bun";
import type { Health } from "@hle/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import pkg from "../package.json" with { type: "json" };
import { type AccountDeps, accountRoutes } from "./account.ts";
import { type FeedbackDeps, feedbackRoutes } from "./feedback.ts";
import { clientIp, type RateLimit, rateLimit } from "./rateLimit.ts";
import { type GameRoutesDeps, gameRoutes } from "./routes.ts";

/** Peticiones a la API por IP y minuto. Una partida normal hace muchas menos. */
export const IP_LIMIT: RateLimit = { max: 300, windowMs: 60_000 };

export interface AppDeps {
  /** Comprueba la base de datos. Se inyecta para poder probar la app sin PostgreSQL. */
  pingDatabase: () => Promise<boolean>;
  /** Carpeta con la web compilada. Si se omite, no se sirven archivos estáticos (modo desarrollo). */
  webDist?: string;
  /** Datos del juego (casos, partidas y ranking). */
  game?: GameRoutesDeps;
  /** Cuentas opcionales: Better Auth (entrar y salir) y las rutas de la cuenta. Sin ellas, se juega sin cuenta. */
  accounts?: AccountDeps & { handler: (request: Request) => Promise<Response> };
  /** Avisos de fallos y sugerencias (botón 🐞). Sin correo de destino no se monta la ruta. */
  feedback?: FeedbackDeps;
  /** Reloj para los límites de peticiones. Se inyecta para poder probarlos. */
  now?: () => number;
}

export function createApp({ pingDatabase, webDist, game, accounts, feedback, now }: AppDeps) {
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

  if (game) app.route("/api", gameRoutes(game));
  if (feedback) app.route("/api", feedbackRoutes(feedback));
  if (accounts) {
    const { handler } = accounts;
    app.on(["GET", "POST"], "/api/auth/*", (c) => handler(c.req.raw));
    app.route("/api", accountRoutes(accounts));
  }

  app.all("/api/*", (c) => c.json({ error: "No encontrado" }, 404));

  if (webDist) {
    // Los archivos de /assets llevan un hash en el nombre: si cambian, cambia el nombre, así que se guardan para siempre.
    // El resto (index.html, el service worker de la PWA, el manifest) se comprueba en cada visita para ver si hay versión nueva.
    app.use("/*", async (c, next) => {
      await next();
      if (c.res.headers.has("cache-control")) return;
      c.header("Cache-Control", c.req.path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache");
    });
    app.use("/*", serveStatic({ root: webDist }));
    // SPA: cualquier ruta que no sea un archivo devuelve index.html.
    app.get("/*", serveStatic({ path: `${webDist}/index.html` }));
  }

  return app;
}
