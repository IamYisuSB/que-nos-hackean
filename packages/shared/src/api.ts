/**
 * Contratos de la API: lo que se envía y se recibe. Los usan el servidor (para validar) y la web (para tipar).
 */
import { z } from "zod";
import { caseSchema, gameActionSchema } from "./case.ts";

/** Máximo de acciones por partida. Una persona no llega ni de lejos, y 1000 acciones caben en el límite de 100 KB por petición. */
export const MAX_RUN_ACTIONS = 1000;

/**
 * Alias público del jugador: es lo que sale en el ranking (nunca el email).
 * Letras, números, espacios, puntos, guiones y guiones bajos.
 */
export const aliasSchema = z
  .string()
  .trim()
  .min(3, "El alias necesita al menos 3 caracteres.")
  .max(20, "El alias puede tener como mucho 20 caracteres.")
  .regex(/^[\p{L}\p{N} ._-]+$/u, "El alias solo puede tener letras, números, espacios, puntos y guiones.");

export const RUN_STATUSES = ["playing", "won", "lost", "abandoned"] as const;
export const runStatusSchema = z.enum(RUN_STATUSES);
export type RunStatus = z.infer<typeof runStatusSchema>;

export const caseSummarySchema = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  difficulty: z.number(),
});
export type CaseSummary = z.infer<typeof caseSummarySchema>;

/** GET /api/cases/:slug */
export const publishedCaseSchema = z.object({ version: z.number(), content: caseSchema });

export const actionListSchema = z.array(gameActionSchema).max(MAX_RUN_ACTIONS);

/** POST /api/runs */
export const startRunSchema = z.object({ caseSlug: z.string().min(1).max(100) });
/** PUT /api/runs/:id y POST /api/runs/:id/finish */
export const saveRunSchema = z.object({ actions: actionListSchema });

/** Una partida, con el caso exacto (la versión) con el que se juega. */
export const runSchema = z.object({
  id: z.string(),
  status: runStatusSchema,
  actions: actionListSchema,
  /** Puntuación oficial: solo existe cuando el servidor ha validado el final. */
  score: z.number().nullable(),
  caseVersion: z.number(),
  case: caseSchema,
  createdAt: z.string(),
});
export type Run = z.infer<typeof runSchema>;

/** GET /api/runs/active */
export const activeRunSchema = z.object({ run: runSchema.nullable() });
/** Forma de todos los errores de las rutas del juego. */
export const apiErrorSchema = z.object({ error: z.string() });

export const finishRunResultSchema = z.object({
  status: runStatusSchema,
  score: z.number(),
});
export type FinishRunResult = z.infer<typeof finishRunResultSchema>;

export const rankingEntrySchema = z.object({
  alias: z.string(),
  score: z.number(),
  finishedAt: z.string(),
});
export const rankingSchema = z.object({ caseSlug: z.string(), entries: z.array(rankingEntrySchema) });
export type RankingEntry = z.infer<typeof rankingEntrySchema>;
export type Ranking = z.infer<typeof rankingSchema>;
