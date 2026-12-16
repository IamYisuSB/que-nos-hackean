import { createApp } from "./app.ts";
import { createAuth } from "./auth.ts";
import { createDb } from "./db.ts";
import { loadEnv } from "./env.ts";
import { syncCases } from "./seed.ts";
import { createGameStore } from "./store.ts";

const env = loadEnv();
const database = createDb(env.DATABASE_URL);

// Al arrancar: migraciones pendientes y casos de cases/. Las dos cosas se pueden repetir sin problema.
await database.runMigrations();
for (const line of await syncCases(database.db)) console.log(`Casos · ${line}`);

const auth = createAuth(database.db, {
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  production: env.NODE_ENV === "production",
});

const app = createApp({
  pingDatabase: database.ping,
  auth,
  game: {
    store: createGameStore(database.db),
    getUserId: async (headers) => (await auth.api.getSession({ headers }))?.user.id ?? null,
  },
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
