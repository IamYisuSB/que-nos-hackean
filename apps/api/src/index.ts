import { createApp } from "./app.ts";
import { createDb } from "./db.ts";
import { loadEnv } from "./env.ts";
import { createAccountStore } from "./accountStore.ts";
import { createAuth } from "./auth.ts";
import { createMailer } from "./mailer.ts";
import { syncCases } from "./seed.ts";
import { createGameStore } from "./store.ts";

const env = loadEnv();
const database = createDb(env.DATABASE_URL);

// Al arrancar: migraciones pendientes y casos de cases/. Las dos cosas se pueden repetir sin problema.
await database.runMigrations();
for (const line of await syncCases(database.db)) console.log(`Casos · ${line}`);

const store = createGameStore(database.db);

// Limpieza: las partidas sin terminar (o sin nombre) que llevan una semana sin tocarse no sirven para nada.
const STALE_MS = 7 * 24 * 60 * 60 * 1000;
const purge = () =>
  store
    .purgeStale(new Date(Date.now() - STALE_MS))
    .then((n) => n > 0 && console.log(`Limpieza · ${n} partidas viejas borradas`))
    .catch((err) => console.error("Limpieza fallida:", err));
await purge();
const purgeTimer = setInterval(purge, 6 * 60 * 60 * 1000);

const mailer = createMailer({ apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM });
if (!env.RESEND_API_KEY) console.log("Correo · sin RESEND_API_KEY: los correos se escriben aquí y no se envían");

// Cuentas: solo si hay secreto y dirección pública. Sin ellas, el juego funciona igual, sin cuenta.
const accountStore = createAccountStore(database.db);
const auth =
  env.BETTER_AUTH_SECRET && env.BETTER_AUTH_URL
    ? createAuth(database.db, {
        secret: env.BETTER_AUTH_SECRET,
        baseURL: env.BETTER_AUTH_URL,
        production: env.NODE_ENV === "production",
        mailer,
        usernameTaken: accountStore.usernameTaken,
      })
    : null;
if (!auth) console.log("Cuentas · desactivadas (faltan BETTER_AUTH_SECRET o BETTER_AUTH_URL)");

const app = createApp({
  pingDatabase: database.ping,
  game: { store },
  ...(env.FEEDBACK_TO ? { feedback: { mailer, to: env.FEEDBACK_TO } } : {}),
  ...(auth
    ? {
        accounts: {
          handler: auth.handler,
          store: accountStore,
          getUser: async (headers: Headers) => {
            const session = await auth.api.getSession({ headers });
            if (!session) return null;
            const u = session.user as typeof session.user & { playerId?: string | null };
            return { id: u.id, username: u.name, email: u.email, playerId: u.playerId ?? null };
          },
        },
      }
    : {}),
  // En producción Hono sirve la web compilada desde el mismo dominio.
  ...(env.NODE_ENV === "production" ? { webDist: "../web/dist" } : {}),
});

const server = Bun.serve({ port: env.PORT, fetch: app.fetch });
console.log(`API escuchando en http://localhost:${server.port}`);

const shutdown = async () => {
  clearInterval(purgeTimer);
  await server.stop();
  await database.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
