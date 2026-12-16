/**
 * Esquema de la base de datos (Drizzle). Las migraciones se generan desde aquí con `bun run db:generate`.
 *
 * - user, session, account, verification y rate_limit: las tablas que necesita Better Auth (versión 1.7).
 * - cases, case_versions y runs: las del juego.
 */
import type { CaseData, GameAction, RunStatus } from "@hle/shared";
import { sql } from "drizzle-orm";
import { bigint, boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

// ---------- Better Auth ----------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  /** Alias público del jugador: es lo que se ve en el ranking. */
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** "player" o "admin". Solo lo cambia el servidor: Better Auth no lo acepta desde el registro. */
  role: text("role").notNull().default("player"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    /** Hash de la contraseña (nunca la contraseña en claro). */
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Contador de intentos (limitar el login). En la base de datos para que no se reinicie al reiniciar el servidor. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// ---------- Juego ----------

export const cases = pgTable("cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  difficulty: integer("difficulty").notNull(),
  status: text("status", { enum: ["draft", "published"] }).notNull().default("draft"),
  currentVersion: integer("current_version").notNull(),
});

/** Cada versión publicada de un caso. No se modifican: publicar crea una nueva. Las partidas apuntan a la versión exacta. */
export const caseVersions = pgTable(
  "case_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    content: jsonb("content").$type<CaseData>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("case_versions_case_version_idx").on(t.caseId, t.version)],
);

export const runs = pgTable(
  "runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    caseVersionId: uuid("case_version_id")
      .notNull()
      .references(() => caseVersions.id),
    status: text("status").$type<RunStatus>().notNull().default("playing"),
    actions: jsonb("actions").$type<GameAction[]>().notNull().default(sql`'[]'::jsonb`),
    /** Puntuación oficial, calculada por el servidor al terminar. */
    score: integer("score"),
    /** Duración de la partida según el juego (ms). */
    durationMs: integer("duration_ms"),
    engineVersion: integer("engine_version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("runs_user_status_idx").on(t.userId, t.status), index("runs_case_version_score_idx").on(t.caseVersionId, t.score)],
);
