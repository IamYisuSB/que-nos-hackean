import { describe, expect, test } from "bun:test";
import { aliasSchema, healthSchema, isOffensiveAlias } from "./index.ts";

describe("healthSchema", () => {
  test("acepta una respuesta válida", () => {
    const parsed = healthSchema.parse({ status: "ok", database: "up", version: "0.1.0" });
    expect(parsed.database).toBe("up");
  });

  test("rechaza un estado desconocido", () => {
    expect(() => healthSchema.parse({ status: "roto", database: "up", version: "0.1.0" })).toThrow();
  });
});

describe("nombre para el ranking", () => {
  test("acepta nombres normales, también con palabras parecidas a las prohibidas", () => {
    for (const ok of ["Ana", "Penélope", "Computadora", "Culotte_99", "Ñandú", "Sr. Croqueta"]) expect(aliasSchema.safeParse(ok).success).toBe(true);
  });
  test("rechaza insultos aunque vayan disfrazados", () => {
    for (const bad of ["puta", "Gilipollas", "p0ll4", "hijo_de_puta", "M1erda22", "C A B R O N", "xXnaziXx"]) expect(isOffensiveAlias(bad)).toBe(true);
  });
});
