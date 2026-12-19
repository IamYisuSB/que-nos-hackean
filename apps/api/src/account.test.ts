import { describe, expect, test } from "bun:test";
import { mergeProgress, type Progress } from "@hle/shared";
import type { AccountStore, AccountUser } from "./account.ts";
import { createApp } from "./app.ts";
import { OTP_MINUTES, otpMail } from "./auth.ts";

const ana: AccountUser = { id: "u1", username: "Ana", email: "ana@example.com", playerId: "e2eTesterPlayer000001" };

function setup(signedIn: AccountUser | null = ana) {
  const saved = new Map<string, Progress>();
  const deleted: AccountUser[] = [];
  const store: AccountStore = {
    getProgress: async (id) => saved.get(id) ?? {},
    saveProgress: async (id, p) => void saved.set(id, p),
    deleteAccount: async (u) => void deleted.push(u),
    usernameTaken: async (name) => name.toLowerCase() === "paco",
  };
  const app = createApp({
    pingDatabase: async () => true,
    accounts: { handler: async () => new Response("auth"), getUser: async () => signedIn, store },
  });
  return { app, saved, deleted };
}
const json = (body: unknown) => ({ headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

describe("cuentas opcionales", () => {
  test("sin cuenta, /api/me dice null", async () => {
    const { app } = setup(null);
    expect(await (await app.request("/api/me")).json()).toEqual({ user: null });
  });

  test("sin configurar cuentas, las rutas no existen (se juega sin cuenta)", async () => {
    const app = createApp({ pingDatabase: async () => true });
    expect((await app.request("/api/me")).status).toBe(404);
  });

  test("con cuenta, /api/me da el nombre, el correo, el código de jugador y el progreso", async () => {
    const { app, saved } = setup();
    saved.set("u1", { "lunes-negro": { best: 800, won: true } });
    expect(await (await app.request("/api/me")).json()).toEqual({
      user: { username: "Ana", email: "ana@example.com", playerId: "e2eTesterPlayer000001", progress: { "lunes-negro": { best: 800, won: true } } },
    });
  });

  test("el progreso del navegador se junta con el de la cuenta: nunca se pierde nada", async () => {
    const { app, saved } = setup();
    saved.set("u1", { a: { best: 900, won: true }, b: { best: 100, won: false } });
    const res = await app.request("/api/me/progress", { method: "PUT", ...json({ a: { best: 500, won: false }, b: { best: 700, won: true }, c: { best: 50, won: false } }) });
    expect(await res.json()).toEqual({ a: { best: 900, won: true }, b: { best: 700, won: true }, c: { best: 50, won: false } });
  });

  test("rechaza progresos raros y pide haber entrado", async () => {
    expect((await setup().app.request("/api/me/progress", { method: "PUT", ...json({ a: { best: -5, won: true } }) })).status).toBe(400);
    expect((await setup(null).app.request("/api/me/progress", { method: "PUT", ...json({}) })).status).toBe(401);
  });

  test("borrar la cuenta", async () => {
    const { app, deleted } = setup();
    expect((await app.request("/api/me", { method: "DELETE" })).status).toBe(204);
    expect(deleted).toEqual([ana]);
    expect((await setup(null).app.request("/api/me", { method: "DELETE" })).status).toBe(401);
  });

  test("antes de pedir el código se comprueba si el nombre está libre y es válido", async () => {
    const { app } = setup(null);
    expect(await (await app.request("/api/account/username?name=Croquetero")).json()).toEqual({ available: true });
    expect(await (await app.request("/api/account/username?name=PACO")).json()).toMatchObject({ available: false, error: expect.stringContaining("cogido") });
    expect(await (await app.request("/api/account/username?name=ab")).json()).toMatchObject({ available: false, error: expect.stringContaining("3 caracteres") });
  });

  test("lo de entrar y salir lo atiende Better Auth", async () => {
    expect(await (await setup().app.request("/api/auth/get-session")).text()).toBe("auth");
  });
});

describe("el correo con el código", () => {
  test("lleva el código, cuándo caduca y el consejo de no dárselo a nadie", () => {
    const mail = otpMail("123456");
    expect(mail.subject).toContain("123456");
    expect(mail.text).toContain("123456");
    expect(mail.text).toContain(`${OTP_MINUTES} minutos`);
    expect(mail.text).toContain("nunca le digas este código a nadie");
    expect(mail.html).toContain("123456");
    expect(mail.html).toContain("Nunca le digas este código a nadie");
    expect(mail.html).not.toMatch(/<(script|img|a)\b/);
  });

  test("en el HTML solo puede ir un código de cifras", () => {
    expect(() => otpMail("<b>1</b>")).toThrow();
  });
});

describe("juntar progresos", () => {
  test("se queda con lo mejor de cada nivel", () => {
    expect(mergeProgress({ a: { best: 10, won: true } }, { a: { best: 20, won: false } })).toEqual({ a: { best: 20, won: true } });
  });
});
