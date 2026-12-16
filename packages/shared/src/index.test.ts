import { describe, expect, test } from "bun:test";
import { healthSchema } from "./index.ts";

describe("healthSchema", () => {
  test("acepta una respuesta válida", () => {
    const parsed = healthSchema.parse({ status: "ok", database: "up", version: "0.1.0" });
    expect(parsed.database).toBe("up");
  });

  test("rechaza un estado desconocido", () => {
    expect(() => healthSchema.parse({ status: "roto", database: "up", version: "0.1.0" })).toThrow();
  });
});
