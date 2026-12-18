/**
 * Rutas del juego: casos, partidas y ranking.
 *
 * Regla de oro: el servidor no se fía del navegador. Solo recibe acciones; la puntuación la calcula él
 * repitiendo la partida con el motor (`verifyRun`).
 *
 * No hay cuentas. Al empezar, el servidor da a la partida un código secreto que solo conoce ese navegador.
 * Para guardar, terminar o poner el nombre hay que enviarlo en la cabecera `X-Run-Token`.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { ENGINE_VERSION, verifyRun } from "@hle/engine";
import { type FinishRunResult, type GameAction, type Ranking, type RankingOverview, type Run, saveRunSchema, setAliasSchema, startRunSchema } from "@hle/shared";
import { type Context, Hono } from "hono";
import type { z } from "zod";
import { clientIp, type RateLimit, rateLimit } from "./rateLimit.ts";
import type { GameStore, RunRecord } from "./store.ts";

/** Guardados por partida y minuto. El juego guarda como mucho uno por segundo; cada uno repite la partida entera. */
export const WRITE_LIMIT: RateLimit = { max: 90, windowMs: 60_000 };
/** Partidas nuevas por IP y minuto. Nadie empieza tantas jugando; así no se llena la base de datos a propósito. */
export const START_LIMIT: RateLimit = { max: 15, windowMs: 60_000 };

export interface GameRoutesDeps {
  store: GameStore;
  /** Reloj del servidor. Se inyecta para poder probar las comprobaciones de tiempo. */
  now?: () => number;
}

const RANKING_SIZE = 10;
/** Jugadores en el ranking general. */
const OVERVIEW_SIZE = 20;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const toRun = (r: RunRecord, token: string): Run => ({
  id: r.id,
  token,
  status: r.status,
  actions: r.actions,
  score: r.score,
  caseVersion: r.caseVersion,
  case: r.content,
  createdAt: r.createdAt.toISOString(),
});

const error = (c: Context, status: 400 | 404 | 409 | 422, message: string) => c.json({ error: message }, status);

/** Lee el cuerpo JSON y lo valida. Devuelve null si no es JSON o no cumple el esquema. */
async function readBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T> | null> {
  const raw: unknown = await c.req.json().catch(() => undefined);
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Las acciones nuevas tienen que continuar las ya guardadas: no se puede reescribir lo que ya pasó. */
/** Se comparan campo a campo: PostgreSQL (jsonb) puede devolver las claves en otro orden. */
const sameAction = (a: GameAction, b: GameAction | undefined) => b !== undefined && a.type === b.type && a.target === b.target && a.value === b.value && a.at === b.at;
const extendsSaved = (saved: readonly GameAction[], next: readonly GameAction[]) =>
  next.length >= saved.length && saved.every((a, i) => sameAction(a, next[i]));

/** Compara el código recibido con el guardado sin dar pistas por el tiempo que tarda. */
function tokenMatches(run: RunRecord, token: string | undefined): boolean {
  if (!token || !run.tokenHash) return false;
  const given = Buffer.from(hashToken(token), "hex");
  const saved = Buffer.from(run.tokenHash, "hex");
  return given.length === saved.length && timingSafeEqual(given, saved);
}

export function gameRoutes({ store, now = Date.now }: GameRoutesDeps) {
  const app = new Hono();

  /** La partida, si existe y el código es el suyo. Si no, 404: no revelamos si existe. */
  async function ownRun(c: Context): Promise<RunRecord | Response> {
    const run = await store.getRun(c.req.param("id") ?? "");
    if (!run || !tokenMatches(run, c.req.header("x-run-token"))) return error(c, 404, "Partida no encontrada.");
    return run;
  }

  // Solo en lo que escribe, que es lo que cuesta. Los guardados se cuentan por partida.
  const perRun = rateLimit(WRITE_LIMIT, (c) => c.req.param("id") ?? "", now);
  app.post("/runs", rateLimit(START_LIMIT, (c) => clientIp(c.req.raw.headers), now));
  app.put("/runs/:id", perRun);
  app.post("/runs/:id/finish", perRun);
  app.put("/runs/:id/alias", perRun);

  app.get("/cases", async (c) => c.json(await store.listPublishedCases()));

  app.get("/cases/:slug", async (c) => {
    const found = await store.getPublishedCase(c.req.param("slug"));
    return found ? c.json(found) : error(c, 404, "Caso no encontrado.");
  });

  app.post("/runs", async (c) => {
    const body = await readBody(c, startRunSchema);
    if (!body) return error(c, 400, "Petición no válida.");
    const token = randomBytes(32).toString("base64url");
    const run = await store.createRun(body.caseSlug, ENGINE_VERSION, hashToken(token));
    return run ? c.json(toRun(run, token), 201) : error(c, 404, "Caso no encontrado.");
  });

  app.get("/runs/:id", async (c) => {
    const run = await ownRun(c);
    return run instanceof Response ? run : c.json(toRun(run, c.req.header("x-run-token")!));
  });

  app.put("/runs/:id", async (c) => {
    const run = await ownRun(c);
    if (run instanceof Response) return run;
    if (run.status !== "playing") return error(c, 409, "La partida ya ha terminado.");
    const body = await readBody(c, saveRunSchema);
    if (!body) return error(c, 400, "Petición no válida.");
    if (!extendsSaved(run.actions, body.actions)) return error(c, 409, "Las acciones no continúan la partida guardada.");

    const check = verifyRun(run.content, body.actions, { wallClockMs: now() - run.createdAt.getTime() });
    if (!check.ok) return error(c, 422, check.reason);
    await store.saveActions(run.id, body.actions);
    return c.body(null, 204);
  });

  app.post("/runs/:id/finish", async (c) => {
    const run = await ownRun(c);
    if (run instanceof Response) return run;
    if (run.status !== "playing") return error(c, 409, "La partida ya ha terminado.");
    const body = await readBody(c, saveRunSchema);
    if (!body) return error(c, 400, "Petición no válida.");
    if (!extendsSaved(run.actions, body.actions)) return error(c, 409, "Las acciones no continúan la partida guardada.");

    const check = verifyRun(run.content, body.actions, { wallClockMs: now() - run.createdAt.getTime(), requireFinished: true });
    if (!check.ok) return error(c, 422, check.reason);
    // Cualquier puntuación que mande el navegador se ignora: solo vale la del servidor.
    const result: FinishRunResult = { status: check.state.status, score: check.score };
    await store.finishRun(run.id, { ...result, durationMs: body.actions.at(-1)?.at ?? 0, actions: body.actions });
    return c.json(result);
  });

  app.put("/runs/:id/alias", async (c) => {
    const run = await ownRun(c);
    if (run instanceof Response) return run;
    if (run.status !== "won" && run.status !== "lost") return error(c, 409, "Primero hay que terminar la partida.");
    const raw: unknown = await c.req.json().catch(() => undefined);
    const parsed = setAliasSchema.safeParse(raw);
    // El mensaje del esquema es el que ve el jugador: «Ese nombre no está permitido», «al menos 3 caracteres»...
    if (!parsed.success) return error(c, 400, parsed.error.issues[0]?.message ?? "Nombre no válido.");
    await store.setAlias(run.id, parsed.data.alias, parsed.data.playerId ?? null);
    return c.body(null, 204);
  });

  app.get("/ranking/overview", async (c) => {
    const body: RankingOverview = await store.rankingOverview(OVERVIEW_SIZE);
    return c.json(body);
  });

  app.get("/ranking", async (c) => {
    const caseSlug = c.req.query("case");
    if (!caseSlug) return error(c, 400, "Falta el caso.");
    const body: Ranking = { caseSlug, entries: await store.ranking(caseSlug, RANKING_SIZE) };
    return c.json(body);
  });

  return app;
}
