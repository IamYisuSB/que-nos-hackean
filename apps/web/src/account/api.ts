/** Llamadas a la API del juego. Las respuestas se validan con los mismos esquemas Zod que usa el servidor. */
import {
  apiErrorSchema,
  type CaseSummary,
  caseSummarySchema,
  type FinishRunResult,
  finishRunResultSchema,
  type GameAction,
  publishedCaseSchema,
  type Ranking,
  type RankingOverview,
  rankingOverviewSchema,
  rankingSchema,
  type Feedback,
  type Me,
  meSchema,
  type Progress,
  progressSchema,
  type Run,
  usernameCheckSchema,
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

/** `token` es el código secreto de la partida: lo piden las rutas que la modifican. */
async function request(method: string, path: string, body?: unknown, token?: string): Promise<unknown> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers["x-run-token"] = token;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      // keepalive: el último guardado termina aunque se cierre la pestaña.
      keepalive: method === "PUT",
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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
  rankingOverview: async (): Promise<RankingOverview> => rankingOverviewSchema.parse(await request("GET", "/ranking/overview")),
  run: async (id: string, token: string): Promise<Run> => runSchema.parse(await request("GET", `/runs/${id}`, undefined, token)),
  startRun: async (caseSlug: string): Promise<Run> => runSchema.parse(await request("POST", "/runs", { caseSlug })),
  saveRun: async (id: string, token: string, actions: GameAction[]): Promise<void> => {
    await request("PUT", `/runs/${id}`, { actions }, token);
  },
  finishRun: async (id: string, token: string, actions: GameAction[]): Promise<FinishRunResult> =>
    finishRunResultSchema.parse(await request("POST", `/runs/${id}/finish`, { actions }, token)),
  setAlias: async (id: string, token: string, alias: string, playerId: string): Promise<void> => {
    await request("PUT", `/runs/${id}/alias`, { alias, playerId }, token);
  },
  /** ¿Está el botón 🐞 disponible en este servidor? (Sin correo de destino configurado, no.) */
  feedbackEnabled: async (): Promise<boolean> => {
    try {
      await request("GET", "/feedback");
      return true;
    } catch {
      return false;
    }
  },
  sendFeedback: async (feedback: Feedback): Promise<void> => {
    await request("POST", "/feedback", feedback);
  },
  /** La cuenta con la que se ha entrado. Lanza ApiError 404 si el servidor no tiene cuentas. */
  me: async (): Promise<Me> => meSchema.parse(await request("GET", "/me")),
  usernameCheck: async (name: string) => usernameCheckSchema.parse(await request("GET", `/account/username?name=${encodeURIComponent(name)}`)),
  saveProgress: async (progress: Progress): Promise<Progress> => progressSchema.parse(await request("PUT", "/me/progress", progress)),
  deleteAccount: async (): Promise<void> => {
    await request("DELETE", "/me");
  },
};
