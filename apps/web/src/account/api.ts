/** Llamadas a la API del juego. Las respuestas se validan con los mismos esquemas Zod que usa el servidor. */
import {
  activeRunSchema,
  apiErrorSchema,
  type CaseSummary,
  caseSummarySchema,
  type FinishRunResult,
  finishRunResultSchema,
  type GameAction,
  publishedCaseSchema,
  type Ranking,
  rankingSchema,
  type Run,
  runSchema,
} from "@hle/shared";

/** Error de la API. `status` 0 significa que no hubo respuesta (sin conexión o servidor caído). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
  /** Fallos pasajeros: tiene sentido volver a intentarlo. */
  get retryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

async function request(method: string, path: string, body?: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      // keepalive: el último guardado termina aunque se cierre la pestaña.
      keepalive: method === "PUT",
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, "No hay conexión con el servidor.");
  }
  if (res.status === 204) return undefined;
  const data: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(data);
    throw new ApiError(res.status, parsed.success ? parsed.data.error : "El servidor no ha podido responder.");
  }
  return data;
}

export const api = {
  cases: async (): Promise<CaseSummary[]> => caseSummarySchema.array().parse(await request("GET", "/cases")),
  case: async (slug: string) => publishedCaseSchema.parse(await request("GET", `/cases/${encodeURIComponent(slug)}`)),
  ranking: async (slug: string): Promise<Ranking> => rankingSchema.parse(await request("GET", `/ranking?case=${encodeURIComponent(slug)}`)),
  activeRun: async (): Promise<Run | null> => activeRunSchema.parse(await request("GET", "/runs/active")).run,
  run: async (id: string): Promise<Run> => runSchema.parse(await request("GET", `/runs/${id}`)),
  startRun: async (caseSlug: string): Promise<Run> => runSchema.parse(await request("POST", "/runs", { caseSlug })),
  saveRun: async (id: string, actions: GameAction[]): Promise<void> => {
    await request("PUT", `/runs/${id}`, { actions });
  },
  finishRun: async (id: string, actions: GameAction[]): Promise<FinishRunResult> =>
    finishRunResultSchema.parse(await request("POST", `/runs/${id}/finish`, { actions })),
};
