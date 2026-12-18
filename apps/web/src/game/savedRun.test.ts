import { describe, expect, test } from "bun:test";
import { caseSchema, type Run } from "@hle/shared";
import rawCase from "../../../../cases/correo-sospechoso.json" with { type: "json" };
import { clearSavedRun, readSavedRun, writeSavedRun } from "./savedRun.ts";

const caseData = caseSchema.parse(rawCase);
const run: Run = { id: "r1", token: "secreto", status: "playing", actions: [], score: null, caseVersion: 2, case: caseData, createdAt: "2026-12-18T10:00:00.000Z" };

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("partida guardada en el navegador", () => {
  test("se guarda con su código, se recupera y se borra", () => {
    const storage = memory();
    expect(readSavedRun(storage)).toBeNull();
    expect(writeSavedRun(run, [{ type: "OPEN_EMAIL", target: "mail-phish", at: 10 }], storage)).toBe(true);
    expect(readSavedRun(storage)).toEqual({ ...run, actions: [{ type: "OPEN_EMAIL", target: "mail-phish", at: 10 }] });
    clearSavedRun(storage);
    expect(readSavedRun(storage)).toBeNull();
  });

  test("unos datos estropeados o de una versión vieja no rompen la web", () => {
    const storage = memory();
    storage.setItem("hle-run", "{esto no es json");
    expect(readSavedRun(storage)).toBeNull();
    // Sin código secreto (como las partidas de antes): no sirve.
    const { token: _, ...old } = run;
    storage.setItem("hle-run", JSON.stringify(old));
    expect(readSavedRun(storage)).toBeNull();
  });

  test("si el navegador no deja guardar, avisa en vez de fallar", () => {
    const full = { ...memory(), setItem: () => { throw new Error("lleno"); } };
    expect(writeSavedRun(run, [], full)).toBe(false);
  });
});
