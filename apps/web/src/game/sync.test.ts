import { describe, expect, test } from "bun:test";
import type { FinishRunResult, GameAction, Run } from "@hle/shared";
import { ApiError } from "../account/api.ts";
import { createSync, type SyncStatus } from "./sync.ts";

const actions = (n: number): GameAction[] => Array.from({ length: n }, (_, i) => ({ type: "TICK", at: i }));

/** API falsa: cada llamada usa la siguiente respuesta de la lista (un error o nada). */
function setup(replies: (ApiError | null)[] = [], finishedRun?: Partial<Run>) {
  const calls: string[] = [];
  const statuses: SyncStatus[] = [];
  const finished: FinishRunResult[] = [];
  const reply = async (name: string) => {
    calls.push(name);
    await Bun.sleep(2);
    const r = replies.shift();
    if (r) throw r;
  };
  const sync = createSync({
    api: {
      saveRun: (_id, _token, a) => reply(`save ${a.length}`),
      finishRun: async (_id, _token, a) => {
        await reply(`finish ${a.length}`);
        return { status: "won", score: 1300 };
      },
      run: async () => finishedRun as Run,
    },
    onStatus: (_id, s) => statuses.push(s),
    onFinished: (_id, r) => finished.push(r),
    saveDelayMs: 5,
    retryDelayMs: 10,
  });
  return { sync, calls, statuses, finished };
}

describe("guardado automático", () => {
  test("varias acciones seguidas se guardan en una sola petición, con la última lista", async () => {
    const { sync, calls } = setup();
    sync.save("r", "t", actions(1));
    sync.save("r", "t", actions(2));
    sync.save("r", "t", actions(3));
    await Bun.sleep(30);
    expect(calls).toEqual(["save 3"]);
  });

  test("las peticiones van de una en una: terminar espera al guardado en curso", async () => {
    const { sync, calls, finished } = setup();
    sync.save("r", "t", actions(1));
    const saving = sync.flush();
    await sync.finish("r", "t", actions(2));
    await saving;
    expect(calls).toEqual(["save 1", "finish 2"]);
    expect(finished).toEqual([{ status: "won", score: 1300 }]);
  });

  test("sin conexión se reintenta solo", async () => {
    const { sync, calls, statuses } = setup([new ApiError(0, "sin red"), null]);
    sync.save("r", "t", actions(1));
    await Bun.sleep(60);
    expect(calls).toEqual(["save 1", "save 1"]);
    expect(statuses).toEqual(["saving", "offline", "saving", "saved"]);
  });

  test("si el servidor rechaza la partida, no se insiste", async () => {
    const { sync, calls, statuses } = setup([new ApiError(422, "tiempo imposible")]);
    sync.save("r", "t", actions(1));
    await Bun.sleep(40);
    expect(calls).toEqual(["save 1"]);
    expect(statuses.at(-1)).toBe("blocked");
  });

  test("si se perdió la respuesta del final, se recupera el resultado oficial", async () => {
    const { sync, finished, statuses } = setup([new ApiError(409, "ya ha terminado")], { status: "won", score: 1150 });
    await sync.finish("r", "t", actions(1));
    expect(finished).toEqual([{ status: "won", score: 1150 }]);
    expect(statuses.at(-1)).toBe("saved");
  });
});
