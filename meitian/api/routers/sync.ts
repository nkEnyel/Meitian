import { z } from "zod";
import { createRouter } from "../middleware";
import { authedProcedure } from "../authMiddleware";
import { progressForUser, putProgress } from "../queries/users";

const pairItem = z.object({
  pairKey: z.string().regex(/^[a-z]{2}-[a-z]{2}$/, "pairKey inválido"),
  data: z.unknown(),
  updatedAt: z.date(),
});

export const syncRouter = createRouter({
  /** Todo el progreso en la nube del usuario. */
  getAll: authedProcedure.query(async ({ ctx }) => {
    const rows = await progressForUser(ctx.user.id);
    return rows.map((r) => ({ pairKey: r.pairKey, data: r.data, updatedAt: r.updatedAt }));
  }),

  /**
   * Sincronización bidireccional: sube los pares que el cliente tiene más
   * nuevos y devuelve el estado completo del servidor tras aplicar
   * (last-write-wins por par, comparando updatedAt).
   */
  push: authedProcedure
    .input(z.object({ items: z.array(pairItem).max(50) }))
    .mutation(async ({ ctx, input }) => {
      for (const item of input.items) {
        await putProgress(ctx.user.id, item.pairKey, item.data, item.updatedAt);
      }
      const rows = await progressForUser(ctx.user.id);
      return rows.map((r) => ({ pairKey: r.pairKey, data: r.data, updatedAt: r.updatedAt }));
    }),
});
