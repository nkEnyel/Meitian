/**
 * Backfill AC-03 — Scoreboard global por idioma.
 *
 * Rellena `leaderboard_scores` a partir del progreso YA sincronizado en la
 * nube, para los usuarios que sincronizaron antes de desplegar el scoreboard
 * (los que sincronizan después ya se recalculan solos en sync.putProgress).
 *
 * Es IDEMPOTENTE y deriva todo en servidor: repetirlo con el mismo progreso
 * produce las mismas filas, sin duplicar puntos (recalculateUserScores +
 * upsertScore ya garantizan esa propiedad, cubierta por tests).
 *
 * Uso (producción, vía workflow manual "Activar ranking AC-03"):
 *   railway run --service app -- npm run backfill:leaderboard
 * `railway run` inyecta las variables del servicio sin mostrar valores.
 *
 * Por lotes de 200 usuarios, secuencial a propósito: es un trabajo de una
 * sola vez y no debe competir con el tráfico en vivo.
 */
import { asc, gt } from "drizzle-orm";
import { getDb } from "../api/queries/connection";
import { recalculateUserScores } from "../api/queries/leaderboard";
import { users } from "@db/schema";

const BATCH = 200;

async function main(): Promise<void> {
  const db = getDb();
  let lastId = 0;
  let usersDone = 0;
  let langsWritten = 0;
  const startedAt = Date.now();

  for (;;) {
    const batch = await db
      .select({ id: users.id })
      .from(users)
      .where(gt(users.id, lastId))
      .orderBy(asc(users.id))
      .limit(BATCH);
    if (batch.length === 0) break;

    for (const { id } of batch) {
      langsWritten += await recalculateUserScores(id);
      usersDone += 1;
      lastId = id;
    }
    console.log(
      JSON.stringify({
        level: "info",
        msg: "backfill ranking: progreso",
        usersDone,
        langsWritten,
        lastId,
      }),
    );
  }

  console.log(
    JSON.stringify({
      level: "info",
      msg: "backfill ranking: completo",
      usersDone,
      langsWritten,
      durationMs: Date.now() - startedAt,
    }),
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "backfill ranking: fallo (seguro reintentar, es idempotente)",
      error: String(err),
    }),
  );
  process.exit(1);
});
