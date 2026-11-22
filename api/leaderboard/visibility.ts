/**
 * AC-03 — Visibilidad pública del ranking (Paso 3).
 *
 * Reglas del proyecto: los menores están ocultos del ranking por defecto y
 * cualquier usuario puede ocultarse desde Ajustes. Como el juego no pedía la
 * edad hasta AC-03, la edad NO declarada se trata como menor a efectos del
 * ranking (privacidad por defecto): el jugador aparece en cuanto declara su
 * mayoría de edad, salvo que además se haya ocultado manualmente.
 */

export const RANKING_MIN_AGE = 18;

/** true si a efectos del ranking debe tratarse como menor (incluye sin declarar). */
export function isMinor(birthYear: number | null | undefined, now: Date = new Date()): boolean {
  if (birthYear == null || !Number.isInteger(birthYear)) return true;
  return now.getFullYear() - birthYear < RANKING_MIN_AGE;
}

/** true si la fila puede mostrarse públicamente en el ranking. */
export function canAppearInRanking(
  user: { birthYear: number | null | undefined; hideFromRanking: boolean | null | undefined },
  now: Date = new Date(),
): boolean {
  if (user.hideFromRanking) return false;
  return !isMinor(user.birthYear, now);
}

/** Año de corte para el filtro SQL: nacidos en este año o antes son adultos. */
export function adultCutoffYear(now: Date = new Date()): number {
  return now.getFullYear() - RANKING_MIN_AGE;
}
