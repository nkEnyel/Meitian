/**
 * AC-03 — Persistencia del scoreboard: recálculo idempotente y consultas del
 * Top 100. Toda puntuación se deriva en servidor del progreso sincronizado.
 */
import { and, asc, desc, eq, isNotNull, lte, sql } from "drizzle-orm";
import { getDb } from "./connection";
import { leaderboardScores, users, type LeaderboardScoreRow } from "@db/schema";
import { computeScore, compareRankings, type ScoreBreakdown } from "../leaderboard/scoring";
import { adultCutoffYear, isMinor } from "../leaderboard/visibility";
import { env } from "../lib/env";
import { progressForUser } from "./users";

/** Condición SQL de visibilidad pública (adulto declarado y no oculto). */
function visibleCondition() {
  return and(
    eq(users.hideFromRanking, false),
    isNotNull(users.birthYear),
    lte(users.birthYear, adultCutoffYear()),
  );
}

/**
 * Upsert idempotente de la puntuación de un usuario en un idioma.
 * - Mismo score y misma habilidad → solo se toca computed_at (achieved_at se
 *   conserva: el desempate premia a quien llegó primero a ESA puntuación).
 * - Score o habilidad distintos → achieved_at = ahora.
 */
export async function upsertScore(
  userId: number,
  targetLang: string,
  b: ScoreBreakdown,
): Promise<void> {
  const db = getDb();
  const existing = await db.query.leaderboardScores.findFirst({
    where: and(
      eq(leaderboardScores.userId, userId),
      eq(leaderboardScores.targetLang, targetLang),
    ),
  });
  const now = new Date();
  if (!existing) {
    await db.insert(leaderboardScores).values({
      userId,
      targetLang,
      score: b.score,
      maxLevel: b.maxLevel,
      masteredWords: b.masteredWords,
      stars: b.stars,
      skill: b.skill,
      avatar: b.avatar,
      achievedAt: now,
      computedAt: now,
    });
    return;
  }
  const samePoints = existing.score === b.score && existing.skill === b.skill;
  await db
    .update(leaderboardScores)
    .set({
      score: b.score,
      maxLevel: b.maxLevel,
      masteredWords: b.masteredWords,
      stars: b.stars,
      skill: b.skill,
      avatar: b.avatar,
      achievedAt: samePoints ? existing.achievedAt : now,
      computedAt: now,
    })
    .where(
      and(
        eq(leaderboardScores.userId, userId),
        eq(leaderboardScores.targetLang, targetLang),
      ),
    );
}

/**
 * Recalcula TODAS las puntuaciones del usuario a partir de su progreso en la
 * nube. Idempotente y derivado: repetirlo con el mismo progreso no cambia
 * nada (ni duplica puntos). Si un usuario estudia el mismo idioma desde dos
 * lenguas maternas, puntúa la mejor combinación (evita doble cómputo).
 */
export async function recalculateUserScores(userId: number): Promise<number> {
  const rows = await progressForUser(userId);
  const bestByLang = new Map<string, ScoreBreakdown>();
  for (const row of rows) {
    const target = row.pairKey.split("-")[1];
    if (!target) continue;
    const b = computeScore(row.data, { penaltyPoints: env.leaderboardPenaltyPoints });
    const prev = bestByLang.get(target);
    if (!prev || b.score > prev.score || (b.score === prev.score && b.skill > prev.skill)) {
      bestByLang.set(target, b);
    }
  }
  for (const [lang, b] of bestByLang) {
    await upsertScore(userId, lang, b);
  }
  return bestByLang.size;
}

export interface PublicScoreRow extends LeaderboardScoreRow {
  name: string;
}

/** Top N visible de un idioma: score ↓, nivel_habilidad ↓, achieved_at ↑. */
export async function topForLang(lang: string, limit = 100): Promise<PublicScoreRow[]> {
  return getDb()
    .select({
      userId: leaderboardScores.userId,
      targetLang: leaderboardScores.targetLang,
      score: leaderboardScores.score,
      maxLevel: leaderboardScores.maxLevel,
      masteredWords: leaderboardScores.masteredWords,
      stars: leaderboardScores.stars,
      skill: leaderboardScores.skill,
      avatar: leaderboardScores.avatar,
      achievedAt: leaderboardScores.achievedAt,
      computedAt: leaderboardScores.computedAt,
      name: users.name,
    })
    .from(leaderboardScores)
    .innerJoin(users, eq(users.id, leaderboardScores.userId))
    .where(and(eq(leaderboardScores.targetLang, lang), visibleCondition()))
    .orderBy(
      desc(leaderboardScores.score),
      desc(leaderboardScores.skill),
      asc(leaderboardScores.achievedAt),
    )
    .limit(limit);
}

/** Total de participantes VISIBLES del idioma. */
export async function totalForLang(lang: string): Promise<number> {
  const rows = await getDb()
    .select({ n: sql<number>`count(*)` })
    .from(leaderboardScores)
    .innerJoin(users, eq(users.id, leaderboardScores.userId))
    .where(and(eq(leaderboardScores.targetLang, lang), visibleCondition()));
  return Number(rows[0]?.n ?? 0);
}

/**
 * Posición real del usuario aunque esté fuera del Top 100: cuenta cuántos
 * participantes VISIBLES van por delante con el mismo criterio de desempate.
 * Si el propio usuario está oculto/menor, devuelve su puntuación con
 * `hidden: true` y sin rango público.
 */
export async function positionForUser(
  userId: number,
  lang: string,
): Promise<{ rank: number | null; score: number; hidden: boolean } | null> {
  const db = getDb();
  const mine = await db.query.leaderboardScores.findFirst({
    where: and(
      eq(leaderboardScores.userId, userId),
      eq(leaderboardScores.targetLang, lang),
    ),
    with: { user: true },
  });
  if (!mine) return null;
  const hidden = mine.user.hideFromRanking || isMinor(mine.user.birthYear);
  if (hidden) return { rank: null, score: mine.score, hidden: true };

  const visible = await db.query.leaderboardScores.findMany({
    where: eq(leaderboardScores.targetLang, lang),
    with: { user: true },
  });
  const ahead = visible.filter(
    (r) =>
      r.userId !== userId &&
      !r.user.hideFromRanking &&
      !isMinor(r.user.birthYear) &&
      compareRankings(r, mine) < 0,
  ).length;
  return { rank: ahead + 1, score: mine.score, hidden: false };
}

/**
 * Ajustes de privacidad del ranking (Ajustes → Cuenta). Un menor declarado
 * queda SIEMPRE oculto: el servidor fuerza hide_from_ranking a true aunque el
 * cliente pida lo contrario.
 */
export async function setRankingPrivacy(
  userId: number,
  input: { birthYear?: number; hideFromRanking?: boolean },
): Promise<{ birthYear: number | null; hideFromRanking: boolean; isMinor: boolean }> {
  const db = getDb();
  const me = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!me) throw new Error("user not found");
  const birthYear = input.birthYear ?? me.birthYear ?? null;
  let hide = input.hideFromRanking ?? me.hideFromRanking;
  const minor = isMinor(birthYear);
  if (minor) hide = true; // menores ocultos por defecto y sin opción
  await db
    .update(users)
    .set({ birthYear, hideFromRanking: hide })
    .where(eq(users.id, userId));
  return { birthYear, hideFromRanking: hide, isMinor: minor };
}

/** Estado actual de privacidad del usuario (para pintar Ajustes). */
export async function getRankingPrivacy(
  userId: number,
): Promise<{ birthYear: number | null; hideFromRanking: boolean; isMinor: boolean } | null> {
  const me = await getDb().query.users.findFirst({ where: eq(users.id, userId) });
  if (!me) return null;
  return {
    birthYear: me.birthYear ?? null,
    hideFromRanking: me.hideFromRanking,
    isMinor: isMinor(me.birthYear),
  };
}
