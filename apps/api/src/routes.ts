/**
 * Rutas del juego: casos, partidas y ranking.
 *
 * Regla de oro: el servidor no se fía del navegador. Solo recibe acciones; la puntuación la calcula él
 * repitiendo la partida con el motor (`verifyRun`).
 */
import { ENGINE_VERSION, verifyRun } from "@hle/engine";
import { type FinishRunResult, type GameAction, type Ranking, type Run, saveRunSchema, startRunSchema } from "@hle/shared";
import { type Context, Hono } from "hono";
import type { z } from "zod";
import { type RateLimit, rateLimit } from "./rateLimit.ts";
import type { GameStore, RunRecord } from "./store.ts";

/** Guardados por jugador y minuto. El juego guarda como mucho uno por segundo; cada uno repite la partida entera. */
export const WRITE_LIMIT: RateLimit = { max: 90, windowMs: 60_000 };

export interface GameRoutesDeps {
  store: GameStore;
  /** Devuelve el id del usuario con sesión iniciada, o null. Se inyecta para poder probar sin Better Auth. */
  getUserId: (headers: Headers) => Promise<string | null>;
  /** Reloj del servidor. Se inyecta para poder probar las comprobaciones de tiempo. */
  now?: () => number;
}

type Env = { Variables: { userId: string | null } };

const RANKING_SIZE = 10;

const toRun = (r: RunRecord): Run => ({
  id: r.id,
  status: r.status,
  actions: r.actions,
  score: r.score,
  caseVersion: r.caseVersion,
  case: r.content,
  createdAt: r.createdAt.toISOString(),
});

const error = (c: Context, status: 400 | 401 | 404 | 409 | 422, message: string) => c.json({ error: message }, status);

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

export function gameRoutes({ store, getUserId, now = Date.now }: GameRoutesDeps) {
  const app = new Hono<Env>();

  app.use(async (c, next) => {
    c.set("userId", await getUserId(c.req.raw.headers));
    await next();
  });

  // Solo en lo que escribe, que es lo que cuesta: repetir la partida con el motor.
  const perUser = rateLimit(WRITE_LIMIT, (c) => c.get("userId") ?? "sin-sesion", now);
  app.post("/runs", perUser);
  app.put("/runs/:id", perUser);
  app.post("/runs/:id/finish", perUser);

  /** Partida del usuario: 401 sin sesión, 404 si no existe o es de otro (no revelamos que existe). */
  async function ownRun(c: Context<Env>): Promise<RunRecord | Response> {
    const userId = c.get("userId");
    if (!userId) return error(c, 401, "Inicia sesión para jugar.");
    const run = await store.getRun(c.req.param("id") ?? "");
    if (!run || run.userId !== userId) return error(c, 404, "Partida no encontrada.");
    return run;
  }

  app.get("/cases", async (c) => c.json(await store.listPublishedCases()));

  app.get("/cases/:slug", async (c) => {
    const found = await store.getPublishedCase(c.req.param("slug"));
    return found ? c.json(found) : error(c, 404, "Caso no encontrado.");
  });

  app.post("/runs", async (c) => {
    const userId = c.get("userId");
    if (!userId) return error(c, 401, "Inicia sesión para jugar.");
    const body = await readBody(c, startRunSchema);
    if (!body) return error(c, 400, "Petición no válida.");
    const run = await store.createRun(userId, body.caseSlug, ENGINE_VERSION);
    return run ? c.json(toRun(run), 201) : error(c, 404, "Caso no encontrado.");
  });

  app.get("/runs/active", async (c) => {
    const userId = c.get("userId");
    if (!userId) return error(c, 401, "Inicia sesión para jugar.");
    const run = await store.getActiveRun(userId);
    return c.json({ run: run ? toRun(run) : null });
  });

  app.get("/runs/:id", async (c) => {
    const run = await ownRun(c);
    return run instanceof Response ? run : c.json(toRun(run));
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

  app.get("/ranking", async (c) => {
    const caseSlug = c.req.query("case");
    if (!caseSlug) return error(c, 400, "Falta el caso.");
    const body: Ranking = { caseSlug, entries: await store.ranking(caseSlug, RANKING_SIZE) };
    return c.json(body);
  });

  return app;
}
