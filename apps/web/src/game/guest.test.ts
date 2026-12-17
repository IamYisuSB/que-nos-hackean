import { describe, expect, test } from "bun:test";
import { caseSchema } from "@hle/shared";
import rawCase from "../../../../cases/correo-sospechoso.json" with { type: "json" };
import { clearGuestRun, newGuestRun, readGuestRun, writeGuestRun } from "./guest.ts";

const caseData = caseSchema.parse(rawCase);
function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("partida sin cuenta", () => {
  test("se guarda, se recupera y se borra", () => {
    const storage = memory();
    const run = newGuestRun(caseData, 2);
    expect(readGuestRun(storage)).toBeNull();
    expect(writeGuestRun(run, [{ type: "OPEN_EMAIL", target: "mail-phish", at: 10 }], storage)).toBe(true);
    expect(readGuestRun(storage)).toEqual({ ...run, actions: [{ type: "OPEN_EMAIL", target: "mail-phish", at: 10 }] });
    clearGuestRun(storage);
    expect(readGuestRun(storage)).toBeNull();
  });

  test("unos datos estropeados no rompen la web", () => {
    const storage = memory();
    storage.setItem("hle-guest-run", "{esto no es json");
    expect(readGuestRun(storage)).toBeNull();
    storage.setItem("hle-guest-run", '{"id":"x"}');
    expect(readGuestRun(storage)).toBeNull();
  });

  test("si el navegador no deja guardar, avisa en vez de fallar", () => {
    const full = { ...memory(), setItem: () => { throw new Error("lleno"); } };
    expect(writeGuestRun(newGuestRun(caseData, 1), [], full)).toBe(false);
  });
});
