/** La interfaz AccountStore con PostgreSQL y Drizzle. */
import type { Progress } from "@hle/shared";
import { eq, sql } from "drizzle-orm";
import type { AccountStore } from "./account.ts";
import type { Database } from "./db.ts";
import { progress, runs, user } from "./schema.ts";

export function createAccountStore(db: Database): AccountStore {
  return {
    getProgress: async (userId) => {
      const [row] = await db.select({ levels: progress.levels }).from(progress).where(eq(progress.userId, userId));
      return row?.levels ?? {};
    },
    saveProgress: async (userId, levels: Progress) => {
      await db
        .insert(progress)
        .values({ userId, levels })
        .onConflictDoUpdate({ target: progress.userId, set: { levels, updatedAt: new Date() } });
    },
    deleteAccount: async ({ id, playerId }) => {
      await db.transaction(async (tx) => {
        // Su nombre sale del ranking: las partidas quedan sin nombre y la limpieza las borrará.
        if (playerId) await tx.update(runs).set({ alias: null, playerId: null }).where(eq(runs.playerId, playerId));
        await tx.delete(user).where(eq(user.id, id));
      });
    },
    usernameTaken: async (name) => {
      const [row] = await db.select({ id: user.id }).from(user).where(sql`lower(${user.name}) = lower(${name})`).limit(1);
      return row !== undefined;
    },
  };
}
