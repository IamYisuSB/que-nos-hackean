import { expect, test } from "bun:test";
import { clientIp, createLimiter } from "./rateLimit.ts";

test("deja pasar hasta el máximo y dice cuánto esperar", () => {
  let now = 0;
  const hit = createLimiter({ max: 2, windowMs: 10_000 }, () => now);
  expect([hit("a"), hit("a"), hit("a")]).toEqual([0, 0, 10]);
  now = 4_000;
  expect(hit("a")).toBe(6);
  expect(hit("b")).toBe(0);
  now = 10_000;
  expect(hit("a")).toBe(0);
});

test("solo se fía de X-Forwarded-For si trae una IP", () => {
  expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.5" }))).toBe("203.0.113.5");
  expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.5" }))).toBe("sin-ip");
  expect(clientIp(new Headers())).toBe("sin-ip");
});
