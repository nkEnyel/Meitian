import { z } from "zod";
import { generateText } from "ai";
import { createRouter, publicQuery } from "../middleware";
import { ELEPHANT_CONTEXTS, type ElephantComment, type ElephantContext } from "@contracts/elephant";
import { addToPool, poolFor } from "../queries/elephant";
import { buildPrompt, needsRefill, parseGeneratedLines, pickFromPool } from "../elephant/lines";
import { kimiGw } from "../ai/provider";
import { classifyAiError, AiUnavailable, listModels } from "../ai/ai-client";
import { log } from "../lib/logger";

/**
 * Elefante con personalidad.
 * Estrategia anti-coste: el LLM NUNCA se invoca en la ruta del jugador.
 * Sirve de la pool MySQL; si la pool escasea dispara una regeneración en
 * background. Pool vacía → { text: null } y el cliente usa sus frases estáticas.
 */

let llmDisabled = false;      // cuota agotada → no volver a intentar en este proceso
const refilling = new Set<string>(); // evita refills duplicados en paralelo

async function refillPool(context: ElephantContext, lang: string): Promise<void> {
  const key = `${context}:${lang}`;
  if (refilling.has(key) || llmDisabled) return;
  refilling.add(key);
  try {
    const { defaultModelId } = await listModels();
    const result = await generateText({
      model: kimiGw(defaultModelId),
      prompt: buildPrompt(context, lang),
    });
    const lines = parseGeneratedLines(result.text);
    await addToPool(context, lang, lines);
    log.info("elephant pool rellenada", { context, lang, added: lines.length });
  } catch (err) {
    const classified = classifyAiError(err);
    if (classified instanceof AiUnavailable) {
      llmDisabled = true; // cuota agotada: dejar de intentarlo, el fallback estático cubre
      log.warn("elephant LLM desactivado (cuota agotada)", { context, lang });
    } else {
      log.warn("elephant refill falló", { context, lang, error: classified.message });
    }
  } finally {
    refilling.delete(key);
  }
}

export const elephantRouter = createRouter({
  comment: publicQuery
    .input(
      z.object({
        context: z.enum(ELEPHANT_CONTEXTS),
        lang: z.string().min(2).max(8),
      }),
    )
    .query(async ({ input }): Promise<ElephantComment> => {
      const pool = await poolFor(input.context, input.lang);
      if (needsRefill(pool.length)) {
        // fire-and-forget: la respuesta nunca espera al LLM
        void refillPool(input.context, input.lang).catch(() => {});
      }
      const text = pickFromPool(pool);
      return text ? { text, source: "pool" } : { text: null, source: "none" };
    }),
});
