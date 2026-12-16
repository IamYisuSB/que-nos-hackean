import { describe, expect, test } from "bun:test";
import { type CaseData, caseSchema, type GameAction } from "@hle/shared";
import rawCase from "../../../cases/correo-sospechoso.json" with { type: "json" };
import { createApp } from "./app.ts";
import type { GameStore, RunRecord } from "./store.ts";

const caseData: CaseData = caseSchema.parse(rawCase);

/** Almacén en memoria con la misma interfaz que el de PostgreSQL. */
function memoryStore(): GameStore & { runs: Map<string, RunRecord & { durationMs?: number }> } {
  const runs = new Map<string, RunRecord & { durationMs?: number }>();
  let seq = 0;
  return {
    runs,
    listPublishedCases: async () => [{ slug: caseData.slug, title: caseData.title, summary: caseData.summary, difficulty: caseData.difficulty }],
    getPublishedCase: async (slug) => (slug === caseData.slug ? { version: 1, content: caseData } : null),
    createRun: async (userId, slug) => {
      if (slug !== caseData.slug) return null;
      for (const r of runs.values()) if (r.userId === userId && r.status === "playing") r.status = "abandoned";
      const run: RunRecord = {
        id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`,
        userId,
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
    getActiveRun: async (userId) => [...runs.values()].find((r) => r.userId === userId && r.status === "playing") ?? null,
    saveActions: async (id, actions) => {
      runs.get(id)!.actions = actions;
    },
    finishRun: async (id, data) => {
      Object.assign(runs.get(id)!, data);
    },
    ranking: async () => [],
  };
}

const clock = { now: 1_000_000 };

function setup() {
  const store = memoryStore();
  const app = createApp({
    pingDatabase: async () => true,
    game: { store, getUserId: async (h) => h.get("x-test-user"), now: () => clock.now },
  });
  const call = (method: string, path: string, user: string | null, body?: unknown) =>
    app.request(`/api${path}`, {
      method,
      headers: { "content-type": "application/json", ...(user ? { "x-test-user": user } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { store, call };
}

const a = (type: GameAction["type"], target: string | undefined, at: number): GameAction => (target ? { type, target, at } : { type, at });
const winning = [a("OPEN_EMAIL", "mail-phish", 1000), a("REPORT_EMAIL", "mail-phish", 3000)];

async function startRun(call: ReturnType<typeof setup>["call"], user = "ana") {
  const res = await call("POST", "/runs", user, { caseSlug: "correo-sospechoso" });
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

describe("rutas del juego", () => {
  test("sin sesión no se puede jugar", async () => {
    const { call } = setup();
    expect((await call("POST", "/runs", null, { caseSlug: "correo-sospechoso" })).status).toBe(401);
    expect((await call("GET", "/runs/active", null)).status).toBe(401);
  });

  test("los casos publicados son públicos", async () => {
    const { call } = setup();
    expect((await call("GET", "/cases", null)).status).toBe(200);
    expect((await call("GET", "/cases/correo-sospechoso", null)).status).toBe(200);
    expect((await call("GET", "/cases/no-existe", null)).status).toBe(404);
  });

  test("la puntuación la calcula el servidor e ignora la que envía el cliente", async () => {
    const { call, store } = setup();
    const id = await startRun(call);
    clock.now += 60_000;
    const res = await call("POST", `/runs/${id}/finish`, "ana", { actions: winning, score: 999_999 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "won", score: 1300 });
    expect(store.runs.get(id)!.score).toBe(1300);
  });

  test("rechaza una partida más larga que el tiempo real", async () => {
    const { call } = setup();
    const id = await startRun(call);
    clock.now += 2000;
    const res = await call("POST", `/runs/${id}/finish`, "ana", { actions: [a("REPORT_EMAIL", "mail-phish", 10 * 60_000)] });
    expect(res.status).toBe(422);
  });

  test("guardar y retomar desde otro dispositivo", async () => {
    const { call } = setup();
    const id = await startRun(call);
    clock.now += 5000;
    expect((await call("PUT", `/runs/${id}`, "ana", { actions: [winning[0]] })).status).toBe(204);

    // "Otro dispositivo": solo cuenta la sesión del usuario.
    const active = (await (await call("GET", "/runs/active", "ana")).json()) as { run: { id: string; actions: GameAction[] } };
    expect(active.run.id).toBe(id);
    expect(active.run.actions).toEqual([winning[0]!]);
  });

  test("no se puede reescribir lo que ya se guardó", async () => {
    const { call } = setup();
    const id = await startRun(call);
    clock.now += 5000;
    await call("PUT", `/runs/${id}`, "ana", { actions: [a("OPEN_FILE", "file-invoice", 1000)] });
    const res = await call("POST", `/runs/${id}/finish`, "ana", { actions: winning });
    expect(res.status).toBe(409);
  });

  test("la partida de otra persona no existe para ti", async () => {
    const { call } = setup();
    const id = await startRun(call, "ana");
    expect((await call("GET", `/runs/${id}`, "luis")).status).toBe(404);
    expect((await call("PUT", `/runs/${id}`, "luis", { actions: [] })).status).toBe(404);
  });

  test("una partida terminada no se puede volver a terminar", async () => {
    const { call } = setup();
    const id = await startRun(call);
    clock.now += 60_000;
    await call("POST", `/runs/${id}/finish`, "ana", { actions: winning });
    expect((await call("POST", `/runs/${id}/finish`, "ana", { actions: winning })).status).toBe(409);
  });

  test("empezar otra partida abandona la que estaba a medias", async () => {
    const { call, store } = setup();
    const first = await startRun(call);
    await startRun(call);
    expect(store.runs.get(first)!.status).toBe("abandoned");
  });

  test("cuerpos no válidos devuelven 400", async () => {
    const { call } = setup();
    const id = await startRun(call);
    expect((await call("PUT", `/runs/${id}`, "ana", { actions: [{ type: "HACK", at: 1 }] })).status).toBe(400);
    expect((await call("POST", "/runs", "ana", { caseSlug: 42 })).status).toBe(400);
  });
});
