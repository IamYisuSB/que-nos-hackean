/** bun run db:seed — aplica las migraciones y carga los casos de cases/. */
import { createDb } from "../db.ts";
import { loadEnv } from "../env.ts";
import { syncCases } from "../seed.ts";

const env = loadEnv();
const database = createDb(env.DATABASE_URL);
try {
  await database.runMigrations();
  for (const line of await syncCases(database.db)) console.log(line);
} finally {
  await database.close();
}
