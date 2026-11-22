/**
 * Fichas oxidadas (SRS visible): una palabra con fallos pendientes de redimir
 * en la Biblioteca de Repaso aparece "oxidada" en el tablero. La intensidad
 * del óxido es el nº de fallos pendientes (1..3, tope RUST_MAX como en el
 * store: registerError capa en 3). Al redimirse (registerCorrect llega a 0)
 * la ficha vuelve a su aspecto normal.
 *
 * Reglas de producto:
 * - Es solo identidad visual: no cambia puntuación, dificultad ni recompensas.
 * - "Complicadas" manuales (tricky) NO oxidan: el óxido significa "fallada y
 *   pendiente de redimir", no "marcada".
 */

export const RUST_MAX = 3;

export type RustLevel = 0 | 1 | 2 | 3;

/** Nivel de óxido de una palabra: 0 = limpia, 1..3 = fallos pendientes. */
export function rustLevel(wordId: string, errors: Record<string, number>): RustLevel {
  const n = Math.floor(errors[wordId] ?? 0);
  if (n <= 0) return 0;
  return (n > RUST_MAX ? RUST_MAX : n) as RustLevel;
}

/** Clase CSS de intensidad para una ficha oxidada ('' si está limpia). */
export function rustClass(level: RustLevel): string {
  return level > 0 ? `match-tile-rusted rust-${level}` : '';
}
