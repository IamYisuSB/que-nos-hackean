/**
 * Acceso a los datos del juego. Las rutas solo conocen la interfaz `GameStore`; así se pueden probar
 * con un almacén en memoria, sin PostgreSQL.
 */
import type { CaseData, CaseSummary, GameAction, RankingEntry, RunStatus } from "@hle/shared";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Database } from "./db.ts";
import { caseVersions, cases, runs } from "./schema.ts";

export interface RunRecord {
  id: string;
  userId: string;
  status: RunStatus;
  actions: GameAction[];
  score: number | null;
  createdAt: Date;
  caseSlug: string;
  caseVersion: number;
  content: CaseData;
}

export interface FinishData {
  status: RunStatus;
  score: number;
  durationMs: number;
  actions: GameAction[];
}

export interface GameStore {
  listPublishedCases(): Promise<CaseSummary[]>;
  getPublishedCase(slug: string): Promise<{ version: number; content: CaseData } | null>;
  /** Crea una partida con la versión actual del caso. Si el jugador tenía otra a medias, queda abandonada. */
  createRun(userId: string, caseSlug: string, engineVersion: number): Promise<RunRecord | null>;
  getRun(id: string): Promise<RunRecord | null>;
  /** La última partida a medias del jugador, para retomarla desde cualquier dispositivo. */
  getActiveRun(userId: string): Promise<RunRecord | null>;
  saveActions(id: string, actions: GameAction[]): Promise<void>;
  finishRun(id: string, data: FinishData): Promise<void>;
  /** Mejor puntuación de cada jugador en un caso. */
  ranking(caseSlug: string, limit: number): Promise<RankingEntry[]>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createGameStore(db: Database): GameStore {
  const runColumns = {
    id: runs.id,
    userId: runs.userId,
    status: runs.status,
    actions: runs.actions,
    score: runs.score,
    createdAt: runs.createdAt,
    caseSlug: cases.slug,
    caseVersion: caseVersions.version,
    content: caseVersions.content,
  };
  const runQuery = () =>
    db.select(runColumns).from(runs).innerJoin(caseVersions, eq(runs.caseVersionId, caseVersions.id)).innerJoin(cases, eq(caseVersions.caseId, cases.id));

  const publishedVersion = async (slug: string) => {
    const [row] = await db
      .select({ id: caseVersions.id, version: caseVersions.version, content: caseVersions.content })
      .from(cases)
      .innerJoin(caseVersions, and(eq(caseVersions.caseId, cases.id), eq(caseVersions.version, cases.currentVersion)))
      .where(and(eq(cases.slug, slug), eq(cases.status, "published")));
    return row ?? null;
  };

  const getRun = async (id: string) => {
    if (!UUID.test(id)) return null;
    const [row] = await runQuery().where(eq(runs.id, id));
    return row ?? null;
  };

  /** Solo se escribe en partidas abiertas: un guardado que llega tarde no puede tocar una ya terminada. */
  const stillPlaying = (id: string) => and(eq(runs.id, id), eq(runs.status, "playing"));

  return {
    listPublishedCases: () =>
      db
        .select({ slug: cases.slug, title: cases.title, summary: cases.summary, difficulty: cases.difficulty })
        .from(cases)
        .where(eq(cases.status, "published"))
        .orderBy(asc(cases.difficulty), asc(cases.title)),

    getPublishedCase: async (slug) => {
      const row = await publishedVersion(slug);
      return row && { version: row.version, content: row.content };
    },

    createRun: async (userId, caseSlug, engineVersion) => {
      const version = await publishedVersion(caseSlug);
      if (!version) return null;
      const id = await db.transaction(async (tx) => {
        await tx
          .update(runs)
          .set({ status: "abandoned", updatedAt: new Date() })
          .where(and(eq(runs.userId, userId), eq(runs.status, "playing")));
        const [run] = await tx.insert(runs).values({ userId, caseVersionId: version.id, engineVersion }).returning({ id: runs.id });
        return run!.id;
      });
      return getRun(id);
    },

    getRun,

    getActiveRun: async (userId) => {
      const [row] = await runQuery()
        .where(and(eq(runs.userId, userId), eq(runs.status, "playing")))
        .orderBy(desc(runs.updatedAt))
        .limit(1);
      return row ?? null;
    },

    saveActions: async (id, actions) => {
      await db.update(runs).set({ actions, updatedAt: new Date() }).where(stillPlaying(id));
    },

    finishRun: async (id, { status, score, durationMs, actions }) => {
      const now = new Date();
      await db.update(runs).set({ status, score, durationMs, actions, updatedAt: now, finishedAt: now }).where(stillPlaying(id));
    },

    ranking: async (caseSlug, limit) => {
      // Mejor partida de cada jugador (DISTINCT ON) y, entre ellas, las mejores. A igual puntuación, gana quien llegó antes.
      const rows = await db.execute<{ alias: string; score: number; finished_at: Date | string }>(sql`
        select alias, score, finished_at from (
          select distinct on (r.user_id) u.name as alias, r.score, r.finished_at
          from runs r
          join case_versions v on v.id = r.case_version_id
          join cases c on c.id = v.case_id
          join "user" u on u.id = r.user_id
          where c.slug = ${caseSlug} and r.score is not null and r.status in ('won', 'lost')
          order by r.user_id, r.score desc, r.finished_at asc
        ) best
        order by score desc, finished_at asc
        limit ${limit}
      `);
      return rows.map((r) => ({ alias: r.alias, score: Number(r.score), finishedAt: new Date(r.finished_at).toISOString() }));
    },
  };
}
