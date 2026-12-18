import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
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

  test("la web: lo de /assets se guarda para siempre; el service worker y el manifest, no", async () => {
    const dist = mkdtempSync(join(tmpdir(), "hle-dist-"));
    mkdirSync(join(dist, "assets"));
    writeFileSync(join(dist, "index.html"), "<!doctype html>");
    writeFileSync(join(dist, "sw.js"), "// sw");
    writeFileSync(join(dist, "manifest.webmanifest"), "{}");
    writeFileSync(join(dist, "assets", "index-abc123.js"), "// js");
    // serveStatic de Bun busca la carpeta desde el directorio de trabajo.
    const app = createApp({ pingDatabase: async () => true, webDist: relative(process.cwd(), dist) });
    const cache = async (path: string) => (await app.request(path)).headers.get("cache-control");
    expect(await cache("/assets/index-abc123.js")).toContain("immutable");
    expect(await cache("/sw.js")).toBe("no-cache");
    expect(await cache("/")).toBe("no-cache");
    const manifest = await app.request("/manifest.webmanifest");
    expect(manifest.headers.get("content-type")).toContain("application/manifest+json");
    expect(await cache("/api/health")).toBe("no-store");
  });

  test("las rutas de API desconocidas devuelven 404 en JSON", async () => {
    const app = createApp({ pingDatabase: async () => true });
    const res = await app.request("/api/no-existe");
    expect(res.status).toBe(404);
  });
});
