import { and, eq } from "drizzle-orm";
import { getDb } from "./connection";
import { elephantLines } from "@db/schema";

/** Pool actual de frases para un (contexto, idioma). */
export async function poolFor(context: string, lang: string): Promise<string[]> {
  const rows = await getDb()
    .select({ text: elephantLines.text })
    .from(elephantLines)
    .where(and(eq(elephantLines.context, context), eq(elephantLines.lang, lang)));
  return rows.map((r) => r.text);
}

/** Añade frases nuevas a la pool, ignorando duplicados ya existentes. */
export async function addToPool(context: string, lang: string, texts: string[]): Promise<void> {
  if (texts.length === 0) return;
  const existing = new Set(await poolFor(context, lang));
  const fresh = texts.filter((t) => !existing.has(t));
  if (fresh.length === 0) return;
  await getDb()
    .insert(elephantLines)
    .values(fresh.map((text) => ({ context, lang, text })));
}

/** Limpieza de pruebas de integración. */
export async function deletePool(context: string, lang: string): Promise<void> {
  await getDb()
    .delete(elephantLines)
    .where(and(eq(elephantLines.context, context), eq(elephantLines.lang, lang)));
}
