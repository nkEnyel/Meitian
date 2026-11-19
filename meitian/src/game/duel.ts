import type { Word } from '../data/vocabulary';
import { wordsForHsk } from '../data/vocabulary';
import { hskOfLevel } from './levels';

/**
 * Duelo del Elefante — carrera de velocidad con sabotajes (vs IA).
 * Misma palabra, mismo tablero: gana quien empareja las 8 parejas primero.
 * La lógica es pura (sin React) para testeo y para reutilizarla en el PvP online.
 */

export interface DuelConfig {
  pairs: number;          // parejas del tablero (idénticas para ambos)
  rivalPaceMs: number;    // ritmo medio del rival por pareja
  rivalJitterMs: number;  // variación del ritmo
  rivalFirstMs: number;   // cadencia de los sabotajes del rival
  rivalSabotageEveryMs: number;
  chargePerMatch: number; // % de carga de sabotaje por pareja propia
  rivalFreezeMs: number;  // duración de tu sabotaje 'freeze' sobre el rival
  rivalFogPenalty: number; // parejas que retrocede el rival con 'fog'
  rivalShuffleMs: number; // pausa del rival con 'shuffle'
}

export const SABOTAGES = ['freeze', 'fog', 'shuffle'] as const;
export type Sabotage = (typeof SABOTAGES)[number];

/** Duración de los sabotajes DEL rival sobre tu tablero. */
export const SABOTAGE_ON_PLAYER_MS: Record<Sabotage, number> = {
  freeze: 5000,  // 2 fichas tuyas congeladas
  fog: 4000,     // traducciones ocultas
  shuffle: 0,    // instantáneo: baraja tu tablero
};

export function duelConfig(playerLevel: number): DuelConfig {
  const lv = Math.max(1, Math.min(Math.floor(playerLevel) || 1, 1000));
  return {
    pairs: 8,
    rivalPaceMs: Math.max(1500, 2800 - lv * 4),          // rival más rápido a mayor nivel
    rivalJitterMs: 900,
    rivalFirstMs: 8000,
    rivalSabotageEveryMs: Math.max(9000, 14000 - lv * 5),
    chargePerMatch: 25,                                   // 4 parejas = sabotaje listo
    rivalFreezeMs: 4000,
    rivalFogPenalty: 1,
    rivalShuffleMs: 2500,
  };
}

/**
 * Palabras del duelo: del HSK/tier actual del jugador. Una sola baraja para
 * ambos contendientes (juego limpio: mismo tablero, misma dificultad).
 */
export function duelWords(playerLevel: number, count: number, rng: () => number = Math.random): Word[] {
  const pool = wordsForHsk(hskOfLevel(playerLevel));
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.max(1, Math.min(count, a.length)));
}

/** IA: ms hasta la siguiente pareja del rival (ritmo ± jitter, nunca negativo). */
export function nextRivalMatchMs(cfg: DuelConfig, rng: () => number = Math.random): number {
  const v = cfg.rivalPaceMs + (rng() * 2 - 1) * cfg.rivalJitterMs;
  return Math.max(600, Math.round(v));
}

/** Sabotaje aleatorio del rival hacia tu tablero. */
export function pickSabotage(rng: () => number = Math.random): Sabotage {
  return SABOTAGES[Math.min(SABOTAGES.length - 1, Math.floor(rng() * SABOTAGES.length))];
}

/** Estrellas del duelo según el margen de victoria (parejas del rival al ganar). */
export function duelStars(won: boolean, rivalPairsLeft: number): number {
  if (!won) return 0;
  if (rivalPairsLeft >= 4) return 3;
  if (rivalPairsLeft >= 2) return 2;
  return 1;
}

/** Perlas del resultado: victoria generosa, derrota con consuelo. */
export function duelCoins(won: boolean, stars: number): number {
  return won ? 30 + stars * 10 : 10;
}
