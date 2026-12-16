import { expect, test } from "bun:test";
import { ENGINE_VERSION } from "./index.ts";

test("el motor expone su versión", () => {
  expect(ENGINE_VERSION).toBe(1);
});
