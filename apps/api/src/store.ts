/**
 * Acceso a los datos del juego. Las rutas solo conocen la interfaz `GameStore`; así se pueden probar
 * con un almacén en memoria, sin PostgreSQL.
 */
import type { CaseData, CaseSummary, GameAction, RankingEntry, RankingOverview, RunStatus } from "@hle/shared";
import { and, asc, eq, inArray, lt, or, sql } from "drizzle-orm";
import type { Database } from "./db.ts";
import { caseVersions, cases, runs } from "./schema.ts";

export interface RunRecord {
  id: string;
  /** Hash del código secreto. null en partidas antiguas (de cuando había cuentas): esas ya no se pueden tocar. */
  tokenHash: string | null;
  alias: string | null;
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
  /** Crea una partida con la versión actual del caso. */
  createRun(caseSlug: string, engineVersion: number, tokenHash: string): Promise<RunRecord | null>;
  getRun(id: string): Promise<RunRecord | null>;
  saveActions(id: string, actions: GameAction[]): Promise<void>;
  finishRun(id: string, data: FinishData): Promise<void>;
  /** Pone el nombre para el ranking (y el código del jugador, si lo hay) en una partida ya terminada. */
  setAlias(id: string, alias: string, playerId: string | null): Promise<void>;
  /** Mejor puntuación de cada jugador en un caso. */
  ranking(caseSlug: string, limit: number): Promise<RankingEntry[]>;
  /** Ranking general (suma de la mejor puntuación de cada nivel) y resumen de cada nivel publicado. */
  rankingOverview(limit: number): Promise<RankingOverview>;
  /** Borra las partidas sin terminar y sin tocar desde `before`, y las terminadas que no pusieron nombre. Devuelve cuántas. */
  purgeStale(before: Date): Promise<number>;
}

type EntryRow = { alias: string; score: number; finished_at: Date | string };
const toEntry = (r: EntryRow): RankingEntry => ({ alias: r.alias, score: Number(r.score), finishedAt: new Date(r.finished_at).toISOString() });

/**
 * Mejor partida de cada jugador en cada nivel (DISTINCT ON). Un jugador es su código de navegador; las partidas
 * antiguas, sin código, se agrupan por nombre sin distinguir mayúsculas. A igual puntuación, cuenta la primera.
 */
const bestPerPlayer = sql`
  select distinct on (c.slug, coalesce(r.player_id, 'nombre:' || lower(r.alias)))
    c.slug, coalesce(r.player_id, 'nombre:' || lower(r.alias)) as player, r.alias, r.score, r.finished_at
  from runs r
  join case_versions v on v.id = r.case_version_id
  join cases c on c.id = v.case_id
  where c.status = 'published' and r.alias is not null and r.score is not null and r.status in ('won', 'lost')
  order by c.slug, coalesce(r.player_id, 'nombre:' || lower(r.alias)), r.score desc, r.finished_at asc
`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createGameStore(db: Database): GameStore {
  const runColumns = {
    id: runs.id,
    tokenHash: runs.tokenHash,
    alias: runs.alias,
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

    createRun: async (caseSlug, engineVersion, tokenHash) => {
      const version = await publishedVersion(caseSlug);
      if (!version) return null;
      const [run] = await db.insert(runs).values({ caseVersionId: version.id, engineVersion, tokenHash }).returning({ id: runs.id });
      return getRun(run!.id);
    },

    getRun,

    saveActions: async (id, actions) => {
      await db.update(runs).set({ actions, updatedAt: new Date() }).where(stillPlaying(id));
    },

    finishRun: async (id, { status, score, durationMs, actions }) => {
      const now = new Date();
      await db.update(runs).set({ status, score, durationMs, actions, updatedAt: now, finishedAt: now }).where(stillPlaying(id));
    },

    setAlias: async (id, alias, playerId) => {
      await db.update(runs).set({ alias, playerId, updatedAt: new Date() }).where(and(eq(runs.id, id), inArray(runs.status, ["won", "lost"])));
    },

    purgeStale: async (before) => {
      const deleted = await db
        .delete(runs)
        .where(and(lt(runs.updatedAt, before), or(inArray(runs.status, ["playing", "abandoned"]), sql`${runs.alias} is null`)))
        .returning({ id: runs.id });
      return deleted.length;
    },

    ranking: async (caseSlug, limit) => {
      const rows = await db.execute<EntryRow>(sql`
        with best as (${bestPerPlayer})
        select alias, score, finished_at from best where slug = ${caseSlug}
        order by score desc, finished_at asc
        limit ${limit}
      `);
      return rows.map(toEntry);
    },

    rankingOverview: async (limit) => {
      const [players, levels, entries] = await Promise.all([
        // El nombre que se enseña es el último que usó: se puede cambiar sin perder lo ganado.
        db.execute<{ alias: string; total: number; levels: number; average: number }>(sql`
          with best as (${bestPerPlayer})
          select (array_agg(alias order by finished_at desc))[1] as alias, sum(score) as total, count(*) as levels, round(avg(score)) as average
          from best group by player
          order by total desc, levels desc, min(finished_at) asc
          limit ${limit}
        `),
        db.execute<{ slug: string; players: number; average: number }>(sql`
          with best as (${bestPerPlayer})
          select slug, count(*) as players, round(avg(score)) as average from best group by slug
        `),
        db.execute<EntryRow & { slug: string }>(sql`
          with best as (${bestPerPlayer})
          select slug, alias, score, finished_at from (
            select *, row_number() over (partition by slug order by score desc, finished_at asc) as position from best
          ) ranked
          where position <= ${limit}
          order by slug, position
        `),
      ]);
      const published = await db.select({ slug: cases.slug }).from(cases).where(eq(cases.status, "published")).orderBy(asc(cases.difficulty), asc(cases.title));
      return {
        players: players.map((p) => ({ alias: p.alias, total: Number(p.total), levels: Number(p.levels), average: Number(p.average) })),
        levels: published.map(({ slug }) => {
          const stats = levels.find((l) => l.slug === slug);
          return {
            caseSlug: slug,
            players: Number(stats?.players ?? 0),
            average: Number(stats?.average ?? 0),
            entries: entries.filter((e) => e.slug === slug).map(toEntry),
          };
        }),
      };
    },
  };
}
