/**
 * Objetivo con premio (upgrade de retención, inspirado en la competencia).
 *
 * El objetivo de CADA nivel es siempre el mismo y se muestra antes de jugar:
 * superar el nivel SIN usar boosters (fan/pista/martillo/tácticos). Es la
 * misma definición de "limpio" que ya alimenta `cleanLevels` y el ranking
 * AC-03, así que hay UNA sola noción de limpieza en toda la app: los boosters
 * ayudan a pasar, pero nunca puntúan ni dan premio.
 *
 * Premio:
 * - Primera vez que superas el nivel limpio: 10 + nº de parejas (14–22 perlas,
 *   escala con el tamaño del tablero).
 * - Rejuegos limpios: premio fijo pequeño (anti-granjas en niveles bajos).
 *
 * Revivir (video/perlas/gratis) NO marca booster — misma neutralidad que ya
 * tenía `cleanLevels` antes de esta feature: se mantiene la consistencia.
 */

export const OBJECTIVE_BASE = 10;
export const OBJECTIVE_REPEAT_PRIZE = 3;

export function cleanObjectivePrize(pairs: number, firstClean: boolean): number {
  if (!firstClean) return OBJECTIVE_REPEAT_PRIZE;
  return OBJECTIVE_BASE + Math.max(1, Math.floor(pairs));
}
