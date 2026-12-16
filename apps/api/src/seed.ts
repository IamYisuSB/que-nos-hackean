/**
 * Carga los casos de la carpeta cases/ en la base de datos.
 * Si un caso ha cambiado, crea una versión nueva; las anteriores no se tocan (las partidas viejas apuntan a ellas).
 */
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { type CaseData, caseSchema } from "@hle/shared";
import { eq } from "drizzle-orm";
import type { Database } from "./db.ts";
import { caseVersions, cases } from "./schema.ts";

export const CASES_DIR = join(import.meta.dir, "..", "..", "..", "cases");

/** JSON con las claves ordenadas: PostgreSQL (jsonb) cambia el orden de las claves, así que comparamos así. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Lee y valida todos los casos. Si uno no es válido, falla con el nombre del archivo. */
export async function readCases(dir = CASES_DIR): Promise<CaseData[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  const result: CaseData[] = [];
  for (const file of files) {
    const parsed = caseSchema.safeParse(await Bun.file(join(dir, file)).json());
    if (!parsed.success) throw new Error(`El caso ${file} no es válido: ${parsed.error.message}`);
    result.push(parsed.data);
  }
  return result;
}

export async function syncCases(db: Database, dir = CASES_DIR): Promise<string[]> {
  const log: string[] = [];
  for (const data of await readCases(dir)) {
    const meta = { title: data.title, summary: data.summary, difficulty: data.difficulty };
    await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(cases).where(eq(cases.slug, data.slug));
      if (!existing) {
        const [created] = await tx.insert(cases).values({ slug: data.slug, ...meta, status: "published", currentVersion: 1 }).returning();
        await tx.insert(caseVersions).values({ caseId: created!.id, version: 1, content: data });
        log.push(`${data.slug}: creado (versión 1)`);
        return;
      }
      const versions = await tx.select().from(caseVersions).where(eq(caseVersions.caseId, existing.id));
      const current = versions.find((v) => v.version === existing.currentVersion);
      if (current && canonicalJson(current.content) === canonicalJson(data)) {
        log.push(`${data.slug}: sin cambios (versión ${existing.currentVersion})`);
        return;
      }
      const next = Math.max(...versions.map((v) => v.version)) + 1;
      await tx.insert(caseVersions).values({ caseId: existing.id, version: next, content: data });
      await tx.update(cases).set({ ...meta, currentVersion: next }).where(eq(cases.id, existing.id));
      log.push(`${data.slug}: actualizado (versión ${next})`);
    });
  }
  return log;
}
