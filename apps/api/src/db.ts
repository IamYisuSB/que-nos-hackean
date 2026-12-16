import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export function createDb(databaseUrl: string) {
  const client = postgres(databaseUrl, { max: 10, connect_timeout: 5 });
  const db = drizzle(client);

  /** Devuelve true si la base de datos responde a una consulta trivial. */
  async function ping(): Promise<boolean> {
    try {
      await db.execute(sql`select 1`);
      return true;
    } catch {
      return false;
    }
  }

  return { db, ping, close: () => client.end() };
}
