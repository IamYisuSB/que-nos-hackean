/**
 * Contratos de la API: lo que se envía y se recibe. Los usan el servidor (para validar) y la web (para tipar).
 */
import { z } from "zod";
import { caseSchema, gameActionSchema } from "./case.ts";

/** Máximo de acciones por partida. Una persona no llega ni de lejos, y 1000 acciones caben en el límite de 100 KB por petición. */
export const MAX_RUN_ACTIONS = 1000;

/** Palabras que no se aceptan en el ranking si aparecen dentro del nombre, aunque vayan pegadas a otras. */
const BANNED_INSIDE = ["gilipollas", "hijoputa", "hijodeputa", "maricon", "subnormal", "retrasad", "mierda", "cabron", "follar", "nigger", "faggot", "hitler", "nazi"];
/** Palabras cortas que solo se rechazan sueltas (así «Penélope» o «Computadora» no dan problemas). */
const BANNED_WORDS = ["puta", "puto", "putas", "polla", "pene", "coño", "zorra", "joder", "culo", "fuck", "shit", "bitch", "sexo", "porno"];

/** Pasa a minúsculas, quita tildes y deshace los trucos típicos (p0ll4, $exo...). */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/ñ/g, "\u0000")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0000/g, "ñ")
    .replace(/[0134578@$]/g, (c) => ({ "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", $: "s" })[c] ?? c);

/** true si el nombre lleva una palabra ofensiva. No es perfecto: es una primera barrera. */
export function isOffensiveAlias(alias: string): boolean {
  const text = normalize(alias);
  const joined = text.replace(/[^a-zñ]/g, "");
  if (BANNED_INSIDE.some((w) => joined.includes(w))) return true;
  const words = text.split(/[^a-zñ]+/).filter(Boolean);
  return words.some((w) => BANNED_WORDS.includes(w)) || BANNED_WORDS.includes(joined);
}

/**
 * Nombre que el jugador pone al acabar un nivel para salir en el ranking. No hay cuentas: es lo único que se guarda de él.
 * Letras, números, espacios, puntos, guiones y guiones bajos.
 */
export const aliasSchema = z
  .string()
  .trim()
  .min(3, "El nombre necesita al menos 3 caracteres.")
  .max(20, "El nombre puede tener como mucho 20 caracteres.")
  .regex(/^[\p{L}\p{N} ._-]+$/u, "El nombre solo puede tener letras, números, espacios, puntos y guiones.")
  .refine((alias) => !isOffensiveAlias(alias), "Ese nombre no está permitido. Prueba con otro.");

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
  /** Código secreto de la partida: solo lo tiene el navegador que la empezó. Sin él no se puede guardar ni terminar. */
  token: z.string(),
  status: runStatusSchema,
  actions: actionListSchema,
  /** Puntuación oficial: solo existe cuando el servidor ha validado el final. */
  score: z.number().nullable(),
  caseVersion: z.number(),
  case: caseSchema,
  createdAt: z.string(),
});
export type Run = z.infer<typeof runSchema>;

/**
 * Identificador del jugador: un código al azar que el navegador crea la primera vez.
 * No dice nada de la persona; solo sirve para que dos jugadores con el mismo nombre no se mezclen en el ranking.
 */
export const playerIdSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

/** PUT /api/runs/:id/alias */
export const setAliasSchema = z.object({ alias: aliasSchema, playerId: playerIdSchema.optional() });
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

/** Un jugador en el ranking general: la suma de su mejor puntuación en cada nivel. */
export const rankingPlayerSchema = z.object({
  alias: z.string(),
  total: z.number(),
  levels: z.number(),
  average: z.number(),
});
export type RankingPlayer = z.infer<typeof rankingPlayerSchema>;

/** Resumen de un nivel: cuántos lo han jugado, su media y los mejores. */
export const rankingLevelSchema = z.object({
  caseSlug: z.string(),
  players: z.number(),
  average: z.number(),
  entries: z.array(rankingEntrySchema),
});
export type RankingLevel = z.infer<typeof rankingLevelSchema>;

/** GET /api/ranking/overview */
export const rankingOverviewSchema = z.object({ players: z.array(rankingPlayerSchema), levels: z.array(rankingLevelSchema) });
export type RankingOverview = z.infer<typeof rankingOverviewSchema>;

/** POST /api/feedback: avisar de un fallo o mandar una sugerencia. */
export const FEEDBACK_KINDS = ["bug", "idea"] as const;
export const FEEDBACK_MAX_LENGTH = 2000;
export const feedbackSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS),
  message: z
    .string()
    .trim()
    .min(10, "Cuéntalo con un poco más de detalle (al menos 10 caracteres).")
    .max(FEEDBACK_MAX_LENGTH, `Como mucho ${FEEDBACK_MAX_LENGTH} caracteres.`),
  /** Opcional: solo para poder contestar. */
  email: z.union([z.literal(""), z.email("Ese correo no parece válido.").max(200)]).optional(),
  /** Nivel en el que estaba el jugador, si estaba jugando. */
  level: z.string().max(100).optional(),
  /** Campo trampa: la persona no lo ve; si llega relleno, es un bot. */
  website: z.string().max(200).optional(),
});
export type Feedback = z.infer<typeof feedbackSchema>;

// ---------- Cuentas (opcionales) ----------

/** Nombre de usuario: las mismas reglas que el nombre del ranking, porque es el que sale en él. */
export const usernameSchema = aliasSchema;

/** Niveles superados: { slug: { best, won } }. */
export const levelProgressSchema = z.object({ best: z.number().int().min(0).max(100_000), won: z.boolean() });
export const progressSchema = z
  .record(z.string().min(1).max(100), levelProgressSchema)
  .refine((p) => Object.keys(p).length <= 200, "Demasiados niveles.");
export type Progress = z.infer<typeof progressSchema>;

/** Junta dos progresos: de cada nivel, la mejor puntuación y si se superó en alguno de los dos. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const out: Progress = { ...a };
  for (const [slug, level] of Object.entries(b)) {
    const before = out[slug];
    out[slug] = { best: Math.max(before?.best ?? 0, level.best), won: (before?.won ?? false) || level.won };
  }
  return out;
}

/** GET /api/me: la cuenta con la que se ha entrado, o null si se juega sin cuenta. */
export const meSchema = z.object({
  user: z.object({ username: z.string(), email: z.string(), playerId: z.string().nullable(), progress: progressSchema }).nullable(),
});
export type Me = z.infer<typeof meSchema>;

/** GET /api/account/username?name=: si un nombre de usuario se puede usar. */
export const usernameCheckSchema = z.object({ available: z.boolean(), error: z.string().optional() });

/** Correo de la cuenta (y del formulario de fallos). */
export const accountEmailSchema = z.email("Ese correo no parece válido.").max(200);
