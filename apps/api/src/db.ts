import { join } from "node:path";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema.ts";

export function createDb(databaseUrl: string) {
  const client = postgres(databaseUrl, { max: 10, connect_timeout: 5, onnotice: () => {} });
  const db = drizzle(client, { schema });

  /** Devuelve true si la base de datos responde a una consulta trivial. */
  async function ping(): Promise<boolean> {
    try {
      await db.execute(sql`select 1`);
      return true;
    } catch {
      return false;
    }
  }

  /** Aplica las migraciones pendientes (carpeta drizzle/). Las ya aplicadas no se repiten. */
  const runMigrations = () => migrate(db, { migrationsFolder: join(import.meta.dir, "..", "drizzle") });

  return { db, ping, runMigrations, close: () => client.end() };
}

export type Database = ReturnType<typeof createDb>["db"];
