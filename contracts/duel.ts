/**
 * Protocolo del Duelo Online (WebSocket /api/duel).
 * Compartido por cliente y servidor: una sola fuente de verdad.
 */

export const DUEL_PAIRS = 8;
export const DUEL_CHARGE_PER_MATCH = 25; // 4 matches = sabotaje cargado
export const DUEL_SABOTAGE_KINDS = ['freeze', 'fog', 'shuffle'] as const;
export type SabotageKind = (typeof DUEL_SABOTAGE_KINDS)[number];

/** Duración de los sabotajes aplicados al receptor (ms). */
export const SABOTAGE_EFFECT_MS: Record<SabotageKind, number> = {
  freeze: 5000,
  fog: 4000,
  shuffle: 0,
};

/* ---------- Duelo Relámpago (quiz 1v1 PvP cronometrado) ---------- */

export const QUIZ_QUESTIONS = 5;          // preguntas por duelo
export const QUIZ_ANSWER_MS = 15_000;     // tiempo máximo por pregunta
export const QUIZ_REWARD_WIN = 25;        // perlas al ganador
export const QUIZ_REWARD_DRAW = 15;       // perlas en empate
export const QUIZ_REWARD_LOSE = 10;       // perlas por participación

/**
 * Puntuación de una respuesta (LA MISMA fórmula en cliente y servidor):
 * acierto = 100 base + hasta 50 por velocidad (lineal con el tiempo usado).
 */
export function quizPoints(ok: boolean, ms: number): number {
  if (!ok) return 0;
  const clamped = Math.max(0, Math.min(QUIZ_ANSWER_MS, Math.floor(ms)));
  return 100 + Math.round(50 * (1 - clamped / QUIZ_ANSWER_MS));
}

export type DuelMode = 'race' | 'quiz';

export type ClientMsg =
  | { t: 'hello'; token: string }
  | { t: 'create'; level: number; mode?: DuelMode } // sin mode = 'race' (compatible)
  | { t: 'join'; code: string }
  | { t: 'quickmatch'; level: number; mode?: DuelMode } // buscar rival al azar (misma modalidad)
  | { t: 'progress'; pairs: number }
  | { t: 'sabotage'; kind: SabotageKind }
  | { t: 'answer'; q: number; ok: boolean; ms: number } // quiz: respuesta en orden
  | { t: 'rematch' } // revancha en la MISMA sala (ambos deben pedirla)
  | { t: 'leave' };

export type ServerMsg =
  | { t: 'hello'; userId: number; name: string }
  | { t: 'created'; code: string }
  | { t: 'queued' } // en cola de emparejamiento aleatorio
  | { t: 'start'; seed: number; level: number; rival: { name: string }; mode?: DuelMode }
  | { t: 'rival'; pairs: number }
  | { t: 'sabotage'; kind: SabotageKind }
  | { t: 'end'; youWon: boolean; yourPairs: number; rivalPairs: number }
  | { t: 'quizRival'; q: number; score: number } // quiz: progreso del rival
  | { t: 'quizEnd'; youWon: boolean; draw: boolean; yourScore: number; rivalScore: number }
  | { t: 'rematchOffer' } // tu rival quiere revancha (acepta enviando 'rematch')
  | { t: 'rivalLeft' }
  | { t: 'error'; code: DuelErrorCode };

export type DuelErrorCode =
  | 'auth_required'
  | 'bad_message'
  | 'room_not_found'
  | 'room_full'
  | 'already_in_room'
  | 'not_in_room'
  | 'not_playing'
  | 'not_finished'
  | 'charge_not_ready'
  | 'bad_sabotage'
  | 'bad_answer';
