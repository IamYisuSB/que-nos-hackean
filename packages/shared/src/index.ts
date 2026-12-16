import { z } from "zod";

export * from "./api.ts";
export * from "./case.ts";

/** Respuesta de GET /api/health. La comparten la API y la web. */
export const healthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  database: z.enum(["up", "down"]),
  version: z.string(),
});

export type Health = z.infer<typeof healthSchema>;
