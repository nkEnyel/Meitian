import type { ElephantContext } from "@contracts/elephant";

/**
 * Lógica pura del Elefante con personalidad — sin red ni BD, 100% testeable.
 */

/** Nombre del idioma para el prompt (salida del LLM en la lengua materna del jugador). */
export const LANG_NAMES: Record<string, string> = {
  es: "Spanish",
  en: "English",
  it: "Italian",
  pt: "Portuguese",
  fr: "French",
  de: "German",
  ru: "Russian",
  ar: "Arabic",
  zh: "Simplified Chinese",
};

const CONTEXT_DESC: Record<ElephantContext, string> = {
  start: "the speed duel against you is about to start; greet your challenger with confident humor",
  ahead: "you (the elephant) are winning the duel; tease the player playfully",
  behind: "you are losing the duel; act nervous but defiant",
  sabotage: "the player just hit you with a sabotage (freeze / fog / earthquake); react with comic outrage",
  hit: "you just sabotaged the player's board; celebrate mischievously",
  win: "you won the duel; celebrate with charming arrogance",
  lose: "you lost the duel; be a sore but adorable loser and demand a rematch",
};

/** Prompt de generación de la pool (una vez por contexto×idioma, no por jugada). */
export function buildPrompt(context: ElephantContext, lang: string): string {
  const langName = LANG_NAMES[lang] ?? "Spanish";
  return (
    `You are the Wise Elephant, the mischievous but lovable mascot and rival of a ` +
    `language-learning match game. Write 8 short lines (each under 60 characters) in ${langName} ` +
    `for this situation: ${CONTEXT_DESC[context]}. ` +
    `Tone: playful, cheeky, adorable arrogance; family-friendly. At most one emoji per line. ` +
    `Return only the 8 lines, one per line, no numbering, no quotes.`
  );
}

/**
 * Limpia la salida del LLM: quita numeración/viñetas/comillas, recorta,
 * filtra por longitud (4..140), deduplica y limita a 8.
 */
export function parseGeneratedLines(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const lineRaw of raw.split("\n")) {
    const line = lineRaw
      .replace(/^\s*(?:\d+[.)-]|[-*•])\s*/, "") // numeración / viñetas
      .replace(/^["'«»]+|["'«»]+$/g, "")        // comillas envolventes
      .trim();
    if (line.length < 4 || line.length > 140) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
    if (out.length >= 8) break;
  }
  return out;
}

/** Elige una frase de la pool evitando repetir la última servida (si hay >1). */
export function pickFromPool(
  pool: string[],
  rand: () => number = Math.random,
  exclude?: string,
): string | null {
  if (pool.length === 0) return null;
  const candidates = exclude && pool.length > 1 ? pool.filter((t) => t !== exclude) : pool;
  return candidates[Math.min(candidates.length - 1, Math.floor(rand() * candidates.length))];
}

/** ¿Hace falta regenerar la pool en background? (umbral bajo de variedad) */
export const POOL_REFILL_THRESHOLD = 6;
export function needsRefill(poolSize: number): boolean {
  return poolSize < POOL_REFILL_THRESHOLD;
}
