import { createApp } from "./app.ts";
import { createDb } from "./db.ts";
import { loadEnv } from "./env.ts";

const env = loadEnv();
const database = createDb(env.DATABASE_URL);

const app = createApp({
  pingDatabase: database.ping,
  // En producción Hono sirve la web compilada desde el mismo dominio.
  ...(env.NODE_ENV === "production" ? { webDist: "../web/dist" } : {}),
});

const server = Bun.serve({ port: env.PORT, fetch: app.fetch });
console.log(`API escuchando en http://localhost:${server.port}`);

const shutdown = async () => {
  await server.stop();
  await database.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
