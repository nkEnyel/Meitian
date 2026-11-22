import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createRouter } from "../middleware";
import { authedProcedure } from "../authMiddleware";
import { progressForUser, putProgress } from "../queries/users";
import { recalculateUserScores } from "../queries/leaderboard";
import { log } from "../lib/logger";

/**
 * SEC-003 (auditoría v1.1): el cliente ya no manda el timestamp de escritura
 * ni datos opacos. La fecha que manda es SOLO un hint de fusión (el merge
 * profundo ocurre en el cliente con progressMerge antes de subir); el
 * servidor ignora el orden del cliente y escribe con su propia hora.
 */
const pairItem = z.object({
  pairKey: z.string().regex(/^[a-z]{2}-[a-z]{2}$/, "pairKey inválido"),
  // Tipo opaco a propósito: la validación estricta ocurre en sanitizeProgressData
  // dentro de putProgress (rechaza funciones, círculos, tamaños abusivos).
  data: z.unknown(),
  // Metadato informativo de fusión; el servidor NO lo usa para last-write-wins.
  clientUpdatedAt: z.number().int().min(0).max(Date.now() + 24 * 3600 * 1000).optional(),
});

export const syncRouter = createRouter({
  /** Todo el progreso en la nube del usuario. */
  getAll: authedProcedure.query(async ({ ctx }) => {
    const rows = await progressForUser(ctx.user.id);
    return rows.map((r) => ({ pairKey: r.pairKey, data: r.data, updatedAt: r.updatedAt }));
  }),

  /**
   * Sincronización: sube pares y devuelve el estado completo del servidor.
   * Cada push es una verdad nueva del servidor (hora de llegada); el cliente
   * fusiona al recibir (mergeProgress) y re-sube si la fusión añadió algo.
   */
  push: authedProcedure
    .input(z.object({ items: z.array(pairItem).max(50) }))
    .mutation(async ({ ctx, input }) => {
      for (const item of input.items) {
        try {
          await putProgress(ctx.user.id, item.pairKey, item.data);
        } catch (err) {
          // Payload inválido: se rechaza ese par con error de negocio, sin
          // romper el resto de la sincronización.
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `progreso inválido para ${item.pairKey}: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      }
      // AC-03: tras aplicar el progreso, recalcula el scoreboard en servidor.
      // Es derivado e idempotente (mismo progreso → misma fila); un fallo del
      // ranking nunca debe romper la sincronización del progreso.
      try {
        await recalculateUserScores(ctx.user.id);
      } catch (err) {
        log.error("leaderboard recalculation failed", {
          userId: ctx.user.id,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      const rows = await progressForUser(ctx.user.id);
      return rows.map((r) => ({ pairKey: r.pairKey, data: r.data, updatedAt: r.updatedAt }));
    }),
});
