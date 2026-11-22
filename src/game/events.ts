/**
 * Eventos semanales: cada semana ISO un tema del vocabulario es protagonista.
 * Emparejar palabras de ese tema (en cualquier nivel, sin alterar qué
 * palabras salen — la dificultad adaptativa y las ligas no se tocan) suma
 * para un reto: WEEKLY_GOAL parejas del tema → WEEKLY_PRIZE perlas, una vez
 * por semana (por par de idiomas, como el calendario de rachas).
 *
 * La rotación es determinista (semana ISO % nº de temas): no necesita
 * servidor, y todos los jugadores ven el mismo tema la misma semana.
 */

import { topicOf, type TopicId } from '../data/vocab-topics';

export const WEEKLY_GOAL = 15;
export const WEEKLY_PRIZE = 25;

export interface WeeklyEventState {
  weekId: string;      // p. ej. '2026-W47'
  topic: TopicId;
  count: number;       // parejas del tema emparejadas esta semana (tope WEEKLY_GOAL)
  claimed: boolean;    // premio ya cobrado esta semana
}

/** Orden de rotación semanal (mezcla temas fáciles y avanzados). */
export const WEEKLY_ROTATION: readonly TopicId[] = [
  'comida',
  'naturaleza',
  'viajes',
  'familia',
  'escuela',
  'tiempo',
  'vida',
  'basico',
  'mente',
];

/** Semana ISO 8601 ('YYYY-Www'). El lunes empieza la semana. */
export function isoWeekId(d: Date): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (date.getUTCDay() + 6) % 7; // lunes = 0
  date.setUTCDate(date.getUTCDate() - day + 3); // jueves de esta semana
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const fd = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fd + 3);
  const week = 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Nº de semana desde el epoch (para la rotación determinista). */
function weekNumber(weekId: string): number {
  const [y, w] = weekId.split('-W').map(Number);
  // lunes de la semana 1 ISO del año y
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const day = (jan4.getUTCDay() + 6) % 7;
  const mondayW1 = new Date(jan4);
  mondayW1.setUTCDate(jan4.getUTCDate() - day);
  const monday = mondayW1.getTime() + (w - 1) * 7 * 86400000;
  return Math.floor(monday / (7 * 86400000));
}

/** Evento vigente en un instante dado. */
export function weeklyEvent(now: Date = new Date()): { weekId: string; topic: TopicId } {
  const weekId = isoWeekId(now);
  const topic = WEEKLY_ROTATION[Math.abs(weekNumber(weekId)) % WEEKLY_ROTATION.length];
  return { weekId, topic };
}

/**
 * Estado del reto para "ahora": si el guardado es de otra semana, se reinicia
 * (tema nuevo, contador a cero, premio disponible otra vez).
 */
export function normalizeWeeklyEvent(
  saved: WeeklyEventState | null | undefined,
  now: Date = new Date(),
): WeeklyEventState {
  const ev = weeklyEvent(now);
  if (saved && saved.weekId === ev.weekId && saved.topic === ev.topic) {
    return { ...saved, count: Math.min(Math.max(0, Math.floor(saved.count)), WEEKLY_GOAL) };
  }
  return { weekId: ev.weekId, topic: ev.topic, count: 0, claimed: false };
}

export interface WeeklyMatchResult {
  next: WeeklyEventState;
  added: number;   // cuántas de las palabras emparejadas eran del tema
  prize: number;   // perlas a cobrar AHORA (0 si no se alcanzó el reto o ya estaba cobrado)
}

/**
 * Registra palabras emparejadas: suma las del tema (tope WEEKLY_GOAL) y, al
 * llegar al reto por primera vez en la semana, devuelve el premio.
 */
export function applyWeeklyMatch(
  saved: WeeklyEventState | null | undefined,
  matchedWordIds: string[],
  now: Date = new Date(),
): WeeklyMatchResult {
  const cur = normalizeWeeklyEvent(saved, now);
  const added = matchedWordIds.filter((id) => topicOf(id) === cur.topic).length;
  if (added === 0) return { next: cur, added: 0, prize: 0 };
  const count = Math.min(cur.count + added, WEEKLY_GOAL);
  const prize = !cur.claimed && count >= WEEKLY_GOAL ? WEEKLY_PRIZE : 0;
  return { next: { ...cur, count, claimed: cur.claimed || prize > 0 }, added, prize };
}
