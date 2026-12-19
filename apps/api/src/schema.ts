/**
 * Esquema de la base de datos (Drizzle). Las migraciones se generan desde aquí con `bun run db:generate`.
 *
 * - cases y case_versions: los niveles, con todas sus versiones.
 * - runs: las partidas. Cada partida tiene un código secreto que solo conoce el navegador que la empezó.
 * - user, session, account, verification y rate_limit: las de Better Auth (cuentas opcionales, sin contraseña:
 *   se entra con un código que llega al correo). progress: los niveles superados de cada cuenta.
 */
import type { CaseData, GameAction, RunStatus } from "@hle/shared";
import { sql } from "drizzle-orm";
import { bigint, boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

// ---------- Cuentas (Better Auth 1.7) ----------

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    /** Nombre de usuario: es el que sale en el ranking. Único sin distinguir mayúsculas. */
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    /** El código de jugador del navegador donde se creó la cuenta: así no se pierde lo que ya tenía en el ranking. */
    playerId: text("player_id").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_name_lower_idx").on(sql`lower(${t.name})`)],
);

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

/** Better Auth la necesita aunque no haya contraseñas: apunta con qué método se creó cada cuenta. */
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
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

/** Códigos de entrada pendientes. Se guardan con hash: quien lea la tabla no puede usarlos. */
export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Intentos de pedir y meter códigos. En la base de datos para que no se reinicien al reiniciar el servidor. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/** Niveles superados de cada cuenta, con la mejor puntuación: { slug: { best, won } }. Se borra con la cuenta. */
export const progress = pgTable("progress", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  levels: jsonb("levels").$type<Record<string, { best: number; won: boolean }>>().notNull().default(sql`'{}'::jsonb`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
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
    /** Hash del código secreto de la partida. El código solo lo tiene el navegador; aquí no se guarda en claro. */
    tokenHash: text("token_hash"),
    /** Nombre para el ranking. Se pone al terminar; sin él, la partida no sale en el ranking. */
    alias: text("alias"),
    /** Código al azar del navegador que jugó. Separa en el ranking a dos jugadores con el mismo nombre. No identifica a nadie. */
    playerId: text("player_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("runs_case_version_score_idx").on(t.caseVersionId, t.score), index("runs_status_updated_idx").on(t.status, t.updatedAt)],
);
