/**
 * AC-03 — Router tRPC del scoreboard global por idioma.
 *
 * Endpoints autenticados: el ranking solo muestra datos públicos (nombre,
 * avatar, puntuación, banda CEFR/HSK); nunca email ni datos privados.
 */
import { z } from "zod";
import { createRouter } from "../middleware";
import { authedProcedure } from "../authMiddleware";
import {
  getRankingPrivacy,
  positionForUser,
  recalculateUserScores,
  setRankingPrivacy,
  topForLang,
  totalForLang,
} from "../queries/leaderboard";
import type { LeaderboardEntry, LeaderboardTopResult } from "@contracts/leaderboard";

const langCode = z.string().regex(/^[a-z]{2}$/, "código de idioma inválido");

/** Banda 1..5 del nivel (mismas franjas que la campaña: HSK para zh, CEFR resto). */
function bandOfLevel(level: number): number {
  if (level <= 100) return 1;
  if (level <= 400) return 2;
  if (level <= 600) return 3;
  if (level <= 800) return 4;
  return 5;
}

export const leaderboardRouter = createRouter({
  /**
   * Top 100 del idioma + posición propia (aunque esté fuera del Top 100) +
   * total de participantes visibles.
   */
  top: authedProcedure
    .input(z.object({ lang: langCode }))
    .query(async ({ ctx, input }): Promise<LeaderboardTopResult> => {
      const [rows, total, me] = await Promise.all([
        topForLang(input.lang, 100),
        totalForLang(input.lang),
        positionForUser(ctx.user.id, input.lang),
      ]);
      const entries: LeaderboardEntry[] = rows.map((r, i) => ({
        rank: i + 1,
        name: r.name,
        avatar: r.avatar,
        score: r.score,
        maxLevel: r.maxLevel,
        band: bandOfLevel(r.maxLevel),
        isYou: r.userId === ctx.user.id,
      }));
      return { lang: input.lang, entries, totalParticipants: total, me };
    }),

  /** Ajustes → privacidad del ranking (año de nacimiento / ocultarse). */
  getPrivacy: authedProcedure.query(async ({ ctx }) => {
    return getRankingPrivacy(ctx.user.id);
  }),

  setPrivacy: authedProcedure
    .input(
      z.object({
        birthYear: z
          .number()
          .int()
          .min(1900)
          .max(new Date().getFullYear())
          .optional(),
        hideFromRanking: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return setRankingPrivacy(ctx.user.id, input);
    }),

  /**
   * Recálculo manual de mis puntuaciones (reparación / primer arranque tras
   * el despliegue). Idempotente: deriva del progreso ya sincronizado.
   */
  recalculate: authedProcedure.mutation(async ({ ctx }) => {
    const languages = await recalculateUserScores(ctx.user.id);
    return { ok: true as const, languages };
  }),
});
