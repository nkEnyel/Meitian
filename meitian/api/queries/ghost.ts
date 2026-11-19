import { and, desc, eq, gt, sql } from "drizzle-orm";
import {
  ghostAttempts,
  ghostRuns,
  type GhostAttemptRow,
  type GhostRunRow,
} from "@db/schema";
import { getDb } from "./connection";

/** Persistencia de los retos por enlace (duelo fantasma). */

export type NewGhostRun = typeof ghostRuns.$inferInsert;
export type NewGhostAttempt = typeof ghostAttempts.$inferInsert;

export async function findRunByCode(code: string): Promise<GhostRunRow | undefined> {
  return getDb().query.ghostRuns.findFirst({ where: eq(ghostRuns.code, code) });
}

/** Idempotencia: mismo dispositivo + misma partida dentro de la ventana. */
export async function findRecentRun(
  installId: string,
  seed: number,
  level: number,
  windowMs: number,
): Promise<GhostRunRow | undefined> {
  return getDb().query.ghostRuns.findFirst({
    where: and(
      eq(ghostRuns.creatorInstallId, installId),
      eq(ghostRuns.seed, seed),
      eq(ghostRuns.level, level),
      gt(ghostRuns.createdAt, new Date(Date.now() - windowMs)),
    ),
  });
}

export async function insertRun(row: NewGhostRun): Promise<number> {
  const ids = await getDb().insert(ghostRuns).values(row).$returningId();
  return Number(ids[0].id);
}

export async function bumpPlays(id: number): Promise<void> {
  await getDb()
    .update(ghostRuns)
    .set({ plays: sql`${ghostRuns.plays} + 1` })
    .where(eq(ghostRuns.id, id));
}

/** Intentos de un reto, del mejor al peor: ganadores por duración, luego parejas. */
export async function attemptsFor(ghostId: number): Promise<GhostAttemptRow[]> {
  return getDb()
    .select()
    .from(ghostAttempts)
    .where(eq(ghostAttempts.ghostId, ghostId))
    .orderBy(desc(ghostAttempts.won), desc(ghostAttempts.pairs), ghostAttempts.durationMs);
}

export async function insertAttempt(row: NewGhostAttempt): Promise<number> {
  const ids = await getDb().insert(ghostAttempts).values(row).$returningId();
  return Number(ids[0].id);
}
