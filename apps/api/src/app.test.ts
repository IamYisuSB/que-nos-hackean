import { describe, expect, test } from "bun:test";
import { healthSchema } from "@hle/shared";
import { createApp } from "./app.ts";

describe("GET /api/health", () => {
  test("responde 200 cuando la base de datos está arriba", async () => {
    const app = createApp({ pingDatabase: async () => true });
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    const body = healthSchema.parse(await res.json());
    expect(body).toMatchObject({ status: "ok", database: "up" });
  });

  test("responde 503 cuando la base de datos no responde", async () => {
    const app = createApp({ pingDatabase: async () => false });
    const res = await app.request("/api/health");
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ status: "degraded", database: "down" });
  });

  test("envía cabeceras de seguridad con CSP", async () => {
    const app = createApp({ pingDatabase: async () => true });
    const res = await app.request("/api/health");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  test("las rutas de API desconocidas devuelven 404 en JSON", async () => {
    const app = createApp({ pingDatabase: async () => true });
    const res = await app.request("/api/no-existe");
    expect(res.status).toBe(404);
  });
});
