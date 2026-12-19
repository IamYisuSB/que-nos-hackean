import { describe, expect, test } from "bun:test";
import { createApp } from "./app.ts";
import { FEEDBACK_IP_LIMIT } from "./feedback.ts";
import { createMailer, type Mail } from "./mailer.ts";

let ipSeq = 0;
function setup() {
  const sent: Mail[] = [];
  const clock = { now: 1_000_000 };
  const app = createApp({
    pingDatabase: async () => true,
    feedback: { mailer: async (m) => void sent.push(m), to: "autor@example.com", now: () => clock.now },
    now: () => clock.now,
  });
  const ip = `203.0.113.${++ipSeq}`;
  const post = (body: unknown, from = ip) =>
    app.request("/api/feedback", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": from, "user-agent": "Prueba/1.0" }, body: JSON.stringify(body) });
  return { app, sent, post, clock };
}

const ok = { kind: "bug", message: "En el nivel 12 la nota de rescate se cierra sola.", level: "tortilla-al-descubierto" };

describe("botón 🐞: avisos y sugerencias", () => {
  test("la web puede preguntar si el botón está disponible", async () => {
    const { app } = setup();
    expect(await (await app.request("/api/feedback")).json()).toEqual({ enabled: true });
  });

  test("sin correo de destino, la ruta no existe", async () => {
    const app = createApp({ pingDatabase: async () => true });
    expect((await app.request("/api/feedback")).status).toBe(404);
  });

  test("un aviso llega por correo, en texto, con el nivel y el navegador", async () => {
    const { post, sent } = setup();
    expect((await post({ ...ok, email: "jugador@example.com" })).status).toBe(204);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("autor@example.com");
    expect(sent[0]!.subject).toStartWith("🐞 Fallo: En el nivel 12");
    expect(sent[0]!.text).toContain("Nivel: tortilla-al-descubierto");
    expect(sent[0]!.text).toContain("Navegador: Prueba/1.0");
    expect(sent[0]!.replyTo).toBe("jugador@example.com");
  });

  test("el asunto va en una sola línea aunque el mensaje tenga saltos", async () => {
    const { post, sent } = setup();
    await post({ kind: "idea", message: "Primera línea\nBcc: otro@example.com\r\nmás texto" });
    expect(sent[0]!.subject).not.toMatch(/[\r\n]/);
    expect(sent[0]!.replyTo).toBeUndefined();
  });

  test("rechaza mensajes vacíos, enormes o con un correo mal escrito", async () => {
    const { post, sent } = setup();
    expect((await post({ kind: "bug", message: "corto" })).status).toBe(400);
    expect((await post({ kind: "bug", message: "x".repeat(2001) })).status).toBe(400);
    expect((await post({ ...ok, email: "no-es-un-correo" })).status).toBe(400);
    expect((await post({ ...ok, kind: "spam" })).status).toBe(400);
    expect(sent).toHaveLength(0);
  });

  test("si un bot rellena el campo trampa, le decimos que sí pero no se envía nada", async () => {
    const { post, sent } = setup();
    expect((await post({ ...ok, website: "http://spam.example" })).status).toBe(204);
    expect(sent).toHaveLength(0);
  });

  test("pocos avisos por IP y hora", async () => {
    const { post, sent, clock } = setup();
    for (let i = 0; i < FEEDBACK_IP_LIMIT.max; i++) expect((await post(ok)).status).toBe(204);
    const blocked = await post(ok);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).not.toBeNull();
    clock.now += FEEDBACK_IP_LIMIT.windowMs;
    expect((await post(ok)).status).toBe(204);
    expect(sent).toHaveLength(FEEDBACK_IP_LIMIT.max + 1);
  });

  test("si el correo falla, el jugador se entera", async () => {
    const app = createApp({ pingDatabase: async () => true, feedback: { mailer: async () => Promise.reject(new Error("caído")), to: "autor@example.com" } });
    const original = console.error;
    console.error = () => {};
    const res = await app.request("/api/feedback", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.7" }, body: JSON.stringify(ok) });
    console.error = original;
    expect(res.status).toBe(503);
  });
});

describe("envío con Resend", () => {
  test("llama a la API de Resend con la clave, en texto y con reply_to", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ id: "1" }), { status: 200 });
    }) as unknown as typeof fetch;
    const send = createMailer({ apiKey: "re_test", from: "Juego <no-reply@correo.example>", fetch: fakeFetch });
    await send({ to: "autor@example.com", subject: "Hola", text: "<b>no es html</b>", replyTo: "j@example.com" });
    expect(calls[0]!.url).toBe("https://api.resend.com/emails");
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe("Bearer re_test");
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body).toEqual({ from: "Juego <no-reply@correo.example>", to: ["autor@example.com"], subject: "Hola", text: "<b>no es html</b>", reply_to: "j@example.com" });
    expect(body.html).toBeUndefined();
    await send({ to: "a@example.com", subject: "s", text: "t", html: "<p>t</p>" });
    expect(JSON.parse(String(calls[1]!.init.body)).html).toBe("<p>t</p>");
  });

  test("si Resend responde con error, falla", async () => {
    const fakeFetch = (async () => new Response("{}", { status: 429 })) as unknown as typeof fetch;
    const send = createMailer({ apiKey: "re_test", from: "x <a@correo.example>", fetch: fakeFetch });
    await expect(send({ to: "a@example.com", subject: "s", text: "t" })).rejects.toThrow("429");
  });

  test("sin clave, se escribe en la consola y no se llama a nadie", async () => {
    const lines: string[] = [];
    const send = createMailer({ from: "x <a@correo.example>", log: (l) => lines.push(l), fetch: (() => { throw new Error("no debería llamar"); }) as unknown as typeof fetch });
    await send({ to: "a@example.com", subject: "Asunto", text: "Texto" });
    expect(lines[0]).toContain("Asunto");
  });
});
