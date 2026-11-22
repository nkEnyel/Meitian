/**
 * AC-03 — Scoreboard global por idioma: contratos compartidos cliente/servidor.
 *
 * La puntuación se calcula SOLO en servidor a partir del progreso sincronizado;
 * el cliente nunca envía una puntuación (si la envía, se ignora).
 */

/** Fila pública del ranking (nunca incluye email ni datos privados). */
export type LeaderboardEntry = {
  rank: number;
  name: string;        // nombre público de la cuenta
  avatar: string;      // id de mascota/avatar equipado ('default' = elefante)
  score: number;
  maxLevel: number;    // nivel máximo completado SIN boosters
  band: number;        // banda 1..5 → HSK n (zh) o CEFR A1..C1 (resto)
  isYou: boolean;
};

/** Posición propia (incluso fuera del Top 100). */
export type LeaderboardMe = {
  rank: number | null; // null si no tiene puntuación en ese idioma
  score: number;
  /** true si el jugador no aparece públicamente (menor, sin edad u oculto). */
  hidden: boolean;
} | null;

export type LeaderboardTopResult = {
  lang: string;
  entries: LeaderboardEntry[];
  totalParticipants: number;
  me: LeaderboardMe;
};

/** Ajustes de privacidad del ranking (AC-03, Paso 3). */
export type RankingPrivacy = {
  birthYear: number | null;
  hideFromRanking: boolean;
  /** Derivado en servidor: menor de edad → siempre oculto, no puede optar. */
  isMinor: boolean;
};
