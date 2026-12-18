import { describe, expect, test } from "bun:test";
import { type CaseData, caseSchema, type GameAction } from "@hle/shared";
import rawCase from "../../../cases/correo-sospechoso.json" with { type: "json" };
import { createApp, IP_LIMIT } from "./app.ts";
import { START_LIMIT, WRITE_LIMIT } from "./routes.ts";
import type { GameStore, RunRecord } from "./store.ts";

const caseData: CaseData = caseSchema.parse(rawCase);

/** Almacén en memoria con la misma interfaz que el de PostgreSQL. */
type MemoryRun = RunRecord & { durationMs?: number; playerId?: string | null };
function memoryStore(): GameStore & { runs: Map<string, MemoryRun> } {
  const runs = new Map<string, MemoryRun>();
  let seq = 0;
  return {
    runs,
    listPublishedCases: async () => [{ slug: caseData.slug, title: caseData.title, summary: caseData.summary, difficulty: caseData.difficulty }],
    getPublishedCase: async (slug) => (slug === caseData.slug ? { version: 1, content: caseData } : null),
    createRun: async (slug, _engine, tokenHash) => {
      if (slug !== caseData.slug) return null;
      const run: RunRecord = {
        id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`,
        tokenHash,
        alias: null,
        status: "playing",
        actions: [],
        score: null,
        createdAt: new Date(clock.now),
        caseSlug: slug,
        caseVersion: 1,
        content: caseData,
      };
      runs.set(run.id, run);
      return run;
    },
    getRun: async (id) => runs.get(id) ?? null,
    saveActions: async (id, actions) => {
      runs.get(id)!.actions = actions;
    },
    finishRun: async (id, data) => {
      Object.assign(runs.get(id)!, data);
    },
    setAlias: async (id, alias, playerId) => {
      Object.assign(runs.get(id)!, { alias, playerId });
    },
    ranking: async () => [],
    rankingOverview: async () => ({ players: [], levels: [] }),
    purgeStale: async () => 0,
  };
}

const clock = { now: 1_000_000 };
let ipSeq = 0;

function setup() {
  const store = memoryStore();
  const app = createApp({
    pingDatabase: async () => true,
    game: { store, now: () => clock.now },
    now: () => clock.now,
  });
  // Cada llamada de prueba usa una IP distinta salvo que se indique: así el límite por IP no interfiere en los demás tests.
  // `token` es el código secreto de la partida (null: sin código).
  const call = (method: string, path: string, token: string | null, body?: unknown, ip = `198.51.100.${++ipSeq % 250}`) =>
    app.request(`/api${path}`, {
      method,
      headers: { "content-type": "application/json", "x-forwarded-for": ip, ...(token ? { "x-run-token": token } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { store, call };
}

const a = (type: GameAction["type"], target: string | undefined, at: number): GameAction => (target ? { type, target, at } : { type, at });
describe("límite de peticiones", () => {
  test("cada partida tiene su propio límite de guardados y se recupera al minuto", async () => {
    const { call } = setup();
    const ana = await startRun(call);
    const save = (run = ana) => call("PUT", `/runs/${run.id}`, run.token, { actions: [] });
    for (let i = 0; i < WRITE_LIMIT.max; i++) expect((await save()).status).toBe(204);
    const blocked = await save();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    // Otra partida no se ve afectada.
    expect((await save(await startRun(call))).status).toBe(204);
    clock.now += WRITE_LIMIT.windowMs;
    expect((await save()).status).toBe(204);
  });

  test("no se pueden empezar partidas sin parar desde la misma IP", async () => {
    const { call } = setup();
    const start = () => call("POST", "/runs", null, { caseSlug: "correo-sospechoso" }, "203.0.113.9");
    for (let i = 0; i < START_LIMIT.max; i++) expect((await start()).status).toBe(201);
    expect((await start()).status).toBe(429);
    clock.now += START_LIMIT.windowMs;
  });

  test("por IP, sin contar la comprobación de salud", async () => {
    const { call } = setup();
    const from = (ip: string) => call("GET", "/cases", null, undefined, ip);
    for (let i = 0; i < IP_LIMIT.max; i++) expect((await from("203.0.113.7")).status).toBe(200);
    expect((await from("203.0.113.7")).status).toBe(429);
    expect((await from("203.0.113.8")).status).toBe(200);
    expect((await call("GET", "/health", null, undefined, "203.0.113.7")).status).toBe(200);
    clock.now += IP_LIMIT.windowMs;
  });
});

const winning = [a("OPEN_EMAIL", "mail-phish", 1000), a("REPORT_EMAIL", "mail-phish", 3000)];

async function startRun(call: ReturnType<typeof setup>["call"]) {
  const res = await call("POST", "/runs", null, { caseSlug: "correo-sospechoso" });
  expect(res.status).toBe(201);
  return (await res.json()) as { id: string; token: string };
}

describe("rutas del juego", () => {
  test("se juega sin cuenta: el servidor da un código secreto y solo guarda su hash", async () => {
    const { call, store } = setup();
    const run = await startRun(call);
    expect(run.token.length).toBeGreaterThanOrEqual(40);
    expect(store.runs.get(run.id)!.tokenHash).not.toContain(run.token);
    expect(store.runs.get(run.id)!.tokenHash).toHaveLength(64);
  });

  test("sin el código de la partida no se puede tocar", async () => {
    const { call } = setup();
    const run = await startRun(call);
    const other = await startRun(call);
    for (const token of [null, "inventado", other.token]) {
      expect((await call("GET", `/runs/${run.id}`, token)).status).toBe(404);
      expect((await call("PUT", `/runs/${run.id}`, token, { actions: [] })).status).toBe(404);
      expect((await call("POST", `/runs/${run.id}/finish`, token, { actions: winning })).status).toBe(404);
    }
    expect((await call("GET", `/runs/${run.id}`, run.token)).status).toBe(200);
  });

  test("los casos publicados son públicos", async () => {
    const { call } = setup();
    expect((await call("GET", "/cases", null)).status).toBe(200);
    expect((await call("GET", "/cases/correo-sospechoso", null)).status).toBe(200);
    expect((await call("GET", "/cases/no-existe", null)).status).toBe(404);
  });

  test("la puntuación la calcula el servidor e ignora la que envía el cliente", async () => {
    const { call, store } = setup();
    const run = await startRun(call);
    clock.now += 60_000;
    const res = await call("POST", `/runs/${run.id}/finish`, run.token, { actions: winning, score: 999_999 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "won", score: 1300 });
    expect(store.runs.get(run.id)!.score).toBe(1300);
  });

  test("rechaza una partida más larga que el tiempo real", async () => {
    const { call } = setup();
    const run = await startRun(call);
    clock.now += 2000;
    const res = await call("POST", `/runs/${run.id}/finish`, run.token, { actions: [a("REPORT_EMAIL", "mail-phish", 10 * 60_000)] });
    expect(res.status).toBe(422);
  });

  test("no se puede reescribir lo que ya se guardó", async () => {
    const { call } = setup();
    const run = await startRun(call);
    clock.now += 5000;
    await call("PUT", `/runs/${run.id}`, run.token, { actions: [a("OPEN_FILE", "file-invoice", 1000)] });
    const res = await call("POST", `/runs/${run.id}/finish`, run.token, { actions: winning });
    expect(res.status).toBe(409);
  });

  test("una partida terminada no se puede volver a terminar", async () => {
    const { call } = setup();
    const run = await startRun(call);
    clock.now += 60_000;
    await call("POST", `/runs/${run.id}/finish`, run.token, { actions: winning });
    expect((await call("POST", `/runs/${run.id}/finish`, run.token, { actions: winning })).status).toBe(409);
  });

  test("el nombre para el ranking se pone al terminar, y se comprueba", async () => {
    const { call, store } = setup();
    const run = await startRun(call);
    const name = (alias: unknown) => call("PUT", `/runs/${run.id}/alias`, run.token, { alias });
    expect((await name("Ana")).status).toBe(409);
    clock.now += 60_000;
    await call("POST", `/runs/${run.id}/finish`, run.token, { actions: winning });
    const bad = await name("p0ll4");
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { error: string }).error).toContain("no está permitido");
    expect((await name("<script>")).status).toBe(400);
    expect((await name("  Ana  ")).status).toBe(204);
    expect(store.runs.get(run.id)!.alias).toBe("Ana");
    expect((await call("PUT", `/runs/${run.id}/alias`, "otro", { alias: "Luis" })).status).toBe(404);
  });

  test("con el nombre se guarda el código del jugador, si es válido", async () => {
    const { call, store } = setup();
    const run = await startRun(call);
    clock.now += 60_000;
    await call("POST", `/runs/${run.id}/finish`, run.token, { actions: winning });
    const name = (body: unknown) => call("PUT", `/runs/${run.id}/alias`, run.token, body);
    expect((await name({ alias: "Ana", playerId: "corto" })).status).toBe(400);
    expect((await name({ alias: "Ana", playerId: "a/b".repeat(10) })).status).toBe(400);
    expect((await name({ alias: "Ana", playerId: "Xk3_9fQ-2mPz7LwA8vRt" })).status).toBe(204);
    expect(store.runs.get(run.id)!.playerId).toBe("Xk3_9fQ-2mPz7LwA8vRt");
  });

  test("el ranking general responde aunque no haya nadie", async () => {
    const { call } = setup();
    const res = await call("GET", "/ranking/overview", null);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ players: [], levels: [] });
  });

  test("cuerpos no válidos devuelven 400", async () => {
    const { call } = setup();
    const run = await startRun(call);
    expect((await call("PUT", `/runs/${run.id}`, run.token, { actions: [{ type: "HACK", at: 1 }] })).status).toBe(400);
    expect((await call("POST", "/runs", null, { caseSlug: 42 })).status).toBe(400);
  });
});
