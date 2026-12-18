/**
 * Guardado automático. Todas las peticiones van en una cola, de una en una: así nunca llega un guardado viejo
 * después de uno nuevo. No conoce React ni el estado del juego; recibe una copia de las acciones.
 */
import type { FinishRunResult, GameAction } from "@hle/shared";
import { type api as gameApi, ApiError } from "../account/api.ts";

export type SyncStatus = "saved" | "saving" | "offline" | "blocked";

export interface SyncDeps {
  api: Pick<typeof gameApi, "saveRun" | "finishRun" | "run">;
  onStatus: (runId: string, status: SyncStatus, message?: string) => void;
  onFinished: (runId: string, result: FinishRunResult) => void;
  saveDelayMs?: number;
  retryDelayMs?: number;
}

interface Job {
  runId: string;
  token: string;
  actions: GameAction[];
  finish: boolean;
}

export function createSync({ api, onStatus, onFinished, saveDelayMs = 1000, retryDelayMs = 5000 }: SyncDeps) {
  /** Solo hace falta el último estado: cada guardado lleva todas las acciones. */
  let pending: Job | null = null;
  let running: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function send(job: Job) {
    if (!job.finish) return api.saveRun(job.runId, job.token, job.actions);
    try {
      onFinished(job.runId, await api.finishRun(job.runId, job.token, job.actions));
    } catch (err) {
      // Puede que el servidor ya la terminara y se perdiera la respuesta: se lo preguntamos.
      if (!(err instanceof ApiError) || err.status !== 409) throw err;
      const run = await api.run(job.runId, job.token);
      if (run.score === null) throw err;
      onFinished(job.runId, { status: run.status, score: run.score });
    }
  }

  async function drain() {
    while (pending) {
      const job: Job = pending;
      pending = null;
      onStatus(job.runId, "saving");
      try {
        await send(job);
        onStatus(job.runId, "saved");
      } catch (err) {
        if (err instanceof ApiError && !err.retryable) {
          onStatus(job.runId, "blocked", err.message);
          continue;
        }
        onStatus(job.runId, "offline");
        pending ??= job;
        clearTimeout(timer);
        timer = setTimeout(flush, retryDelayMs);
        return;
      }
    }
  }

  /** Envía ya lo pendiente y espera a que termine (o a que falle la conexión). */
  function flush(): Promise<void> {
    clearTimeout(timer);
    running ??= drain().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    save(runId: string, token: string, actions: GameAction[]) {
      pending = { runId, token, actions, finish: false };
      clearTimeout(timer);
      timer = setTimeout(flush, saveDelayMs);
    },
    finish(runId: string, token: string, actions: GameAction[]): Promise<void> {
      pending = { runId, token, actions, finish: true };
      return flush();
    },
    flush,
  };
}
