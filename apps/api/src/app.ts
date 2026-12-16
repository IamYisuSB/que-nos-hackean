import { serveStatic } from "@hono/bun";
import type { Health } from "@hle/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import pkg from "../package.json" with { type: "json" };

export interface AppDeps {
  /** Comprueba la base de datos. Se inyecta para poder probar la app sin PostgreSQL. */
  pingDatabase: () => Promise<boolean>;
  /** Carpeta con la web compilada. Si se omite, no se sirven archivos estáticos (modo desarrollo). */
  webDist?: string;
}

export function createApp({ pingDatabase, webDist }: AppDeps) {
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

  app.get("/api/health", async (c) => {
    const databaseUp = await pingDatabase();
    const body: Health = {
      status: databaseUp ? "ok" : "degraded",
      database: databaseUp ? "up" : "down",
      version: pkg.version,
    };
    return c.json(body, databaseUp ? 200 : 503);
  });

  app.all("/api/*", (c) => c.json({ error: "No encontrado" }, 404));

  if (webDist) {
    app.use("/*", serveStatic({ root: webDist }));
    // SPA: cualquier ruta que no sea un archivo devuelve index.html.
    app.get("/*", serveStatic({ path: `${webDist}/index.html` }));
  }

  return app;
}
