/**
 * Dificultad Adaptativa — GDD §8 (sistema prioritario y vinculante).
 *
 * §8.1 Perfil de habilidad: `nivel_habilidad` (0..1) por combinación lingüística,
 *      media móvil de los últimos N niveles (ventana de adaptive.config.json).
 * §8.2 Dificultad por palabra (tipo Elo): acierto a la primera −Δ, fallo +Δ y
 *      la palabra entra al Libro de Repaso (el fallo ya lo registra el store §11.4).
 * §8.3 Reglas de generación: configuración del nivel y mezcla de vocabulario
 *      según el escalón de habilidad (aprendiz / en progreso / avanzado).
 *
 * Todos los parámetros viven en adaptive.config.json (§11.1) y el sistema puede
 * desactivarse para pruebas A/B (§11.2). Funciones puras: testeables sin React.
 */
import rawConfig from './adaptive.config.json';
import type { Word } from '../data/vocabulary';
import { ALL_WORDS } from '../data/vocabulary';
import { levelConfig, hskOfLevel, type LevelConfig } from './levels';

/* ---------- Configuración externa (§11.1) ---------- */

interface SkillWeights { accuracy: number; speed: number; streak: number; persistence: number }
interface StepRange {
  step: number;
  skillMin: number;
  skillMax: number;
  pairs: [number, number];
  obstacles: [number, number];
  traps: number;
  timeFactor: number;
  movesFactor: number;
  mix: { current: number; review: number; newIntro: number };
}
export interface AdaptiveConfig {
  enabled: boolean;
  skill: {
    weights: SkillWeights;
    windowSize: number;
    secondsPerPair: number;
    streakCap: number;
    persistenceCap: number;
  };
  wordElo: { firstTryDelta: number; failDelta: number; baseByHsk: Record<string, number> };
  steps: { maxStepJump: number; tutorialLevels: number; ranges: StepRange[] };
  obstacleRules: { maxObstacleTypesEarly: number; maxObstacleTypesLate: number; lateFromLevel: number };
  boosterIsolation: { neutralWhenNoEligible: number };
  antiFrustration: {
    dropStepAfterFails: number;
    suggestReviewAfterFails: number;
    returnEasyAfterDays: number;
    freeBooster: string;
    returnMix: { current: number; review: number; newIntro: number };
  };
}

export const ADAPTIVE: AdaptiveConfig = rawConfig as unknown as AdaptiveConfig;

/** Clave localStorage del flag A/B (§11.2): '0' desactiva el sistema adaptativo. */
export const AB_FLAG_KEY = 'meitian-ab-adaptive';

/** ¿Sistema adaptativo activo? Config + override A/B local (§11.2). */
export function isAdaptiveEnabled(getItem?: (k: string) => string | null): boolean {
  if (!ADAPTIVE.enabled) return false;
  const get = getItem ?? ((k: string) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(k)));
  return get(AB_FLAG_KEY) !== '0';
}

/** Fija el override A/B local (panel Tester). null = volver a la config. */
export function setAdaptiveOverride(off: boolean | null): void {
  if (typeof localStorage === 'undefined') return;
  if (off === null) localStorage.removeItem(AB_FLAG_KEY);
  else localStorage.setItem(AB_FLAG_KEY, off ? '0' : '1');
}

/* ---------- §8.1 Perfil de habilidad ---------- */

/** Registro de un intento de nivel (ventana móvil). */
export interface LevelRecord {
  level: number;
  won: boolean;
  hits: number;      // parejas acertadas
  attempts: number;  // intentos de pareja (aciertos + fallos)
  seconds: number;   // duración real del intento
  pairs: number;     // pares del tablero
  retried: boolean;  // el jugador reintentaba tras un fallo (persistencia)
  boostersUsed: boolean; // §8.7: cualquier booster activo (tienda, mascota, regalo)
}

export interface AdaptiveState {
  skill: number;                       // nivel_habilidad calculado tras el último nivel
  step: 0 | 1 | 2;                     // escalón aplicado (nunca sube 2 de golpe §8.5.3)
  window: LevelRecord[];               // últimos N niveles (media móvil)
  winStreak: number;                   // niveles ganados consecutivos
  failsOnLevel: Record<number, number>; // fallos consecutivos por nivel (reintentos)
  lastPlayedAt: number;                // ms epoch del último intento (0 = nunca) §8.5.4
}

export function defaultAdaptiveState(): AdaptiveState {
  return { skill: 0, step: 0, window: [], winStreak: 0, failsOnLevel: {}, lastPlayedAt: 0 };
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** §8.7 — niveles elegibles para métricas de habilidad: sin boosters activos. */
const eligible = (window: LevelRecord[]): LevelRecord[] => window.filter((r) => r.boostersUsed !== true);

/** Tasa de aciertos reciente: media de (aciertos / intentos) en la ventana elegible (§8.7). */
export function recentAccuracy(window: LevelRecord[]): number {
  const pool = eligible(window);
  if (pool.length === 0) return window.length > 0 ? ADAPTIVE.boosterIsolation.neutralWhenNoEligible : 0;
  const sum = pool.reduce((acc, r) => acc + (r.attempts > 0 ? r.hits / r.attempts : 0), 0);
  return clamp01(sum / pool.length);
}

/** Velocidad relativa: tiempo esperado (pares × s/par) vs. tiempo real, cap 1 (§8.7). */
export function relativeSpeed(window: LevelRecord[]): number {
  const pool = eligible(window);
  if (pool.length === 0) return window.length > 0 ? ADAPTIVE.boosterIsolation.neutralWhenNoEligible : 0;
  const sum = pool.reduce((acc, r) => {
    const expected = Math.max(1, r.pairs * ADAPTIVE.skill.secondsPerPair);
    return acc + Math.min(1, expected / Math.max(1, r.seconds));
  }, 0);
  return clamp01(sum / pool.length);
}

/** Persistencia: reintentos sin abandonar dentro de la ventana (cuentan TODOS, §8.7). */
export function persistenceScore(window: LevelRecord[]): number {
  const retried = window.filter((r) => r.retried).length;
  return clamp01(retried / ADAPTIVE.skill.persistenceCap);
}

/**
 * nivel_habilidad = 0.4·aciertos + 0.3·velocidad + 0.2·racha + 0.1·persistencia
 * (pesos en adaptive.config.json → skill.weights).
 */
export function computeSkill(window: LevelRecord[], winStreak: number): number {
  const w = ADAPTIVE.skill.weights;
  const streak = clamp01(winStreak / ADAPTIVE.skill.streakCap);
  return clamp01(
    w.accuracy * recentAccuracy(window)
    + w.speed * relativeSpeed(window)
    + w.streak * streak
    + w.persistence * persistenceScore(window),
  );
}

/** Escalón objetivo (0/1/2) para un nivel_habilidad dado (tabla §8.3). */
export function stepForSkill(skill: number): 0 | 1 | 2 {
  for (const r of ADAPTIVE.steps.ranges) {
    if (skill >= r.skillMin && skill < r.skillMax) return r.step as 0 | 1 | 2;
  }
  return 2;
}

/**
 * Actualiza el perfil tras un intento (ganado o perdido):
 * ventana móvil, racha, fallos por nivel y escalón con subida gradual (§8.5.3).
 */
export function recordLevelResult(state: AdaptiveState, rec: LevelRecord, now: number = Date.now()): AdaptiveState {
  const window = [...state.window, rec].slice(-ADAPTIVE.skill.windowSize);
  const winStreak = rec.won ? state.winStreak + 1 : 0;
  const failsOnLevel = { ...state.failsOnLevel };
  if (rec.won) delete failsOnLevel[rec.level];
  else failsOnLevel[rec.level] = (failsOnLevel[rec.level] ?? 0) + 1;

  const skill = computeSkill(window, winStreak);
  const target = stepForSkill(skill);
  // Regla dura §8.5.3: nunca subir dos escalones de golpe (bajar sí es inmediato)
  const jump = Math.min(ADAPTIVE.steps.maxStepJump, target - state.step);
  const step = (target > state.step ? state.step + jump : target) as 0 | 1 | 2;
  return { skill, step, window, winStreak, failsOnLevel, lastPlayedAt: now };
}

/* ---------- §8.5 Anti-frustración ---------- */

export type AntiFrustrationAction = 'none' | 'freeBooster' | 'suggestReview';

/**
 * Acción anti-frustración tras un fallo (§8.5):
 *  - Regla 1: 2 fallos seguidos en el mismo nivel → booster gratis (una vez por racha de fallos).
 *  - Regla 2: 3+ fallos → sugerir repaso (sin bloquear nunca).
 */
export function antiFrustrationAction(fails: number): AntiFrustrationAction {
  if (fails >= ADAPTIVE.antiFrustration.suggestReviewAfterFails) return 'suggestReview';
  if (fails >= ADAPTIVE.antiFrustration.dropStepAfterFails) return 'freeBooster';
  return 'none';
}

/** ¿Toca booster gratis? Solo al alcanzar exactamente el umbral (una vez por racha). */
export const shouldGrantFreeBooster = (fails: number): boolean =>
  fails === ADAPTIVE.antiFrustration.dropStepAfterFails;

/** §8.5.4 — ¿vuelve tras una pausa larga? (primer nivel fácil + repaso). */
export function isReturningPlayer(lastPlayedAt: number, now: number = Date.now()): boolean {
  return lastPlayedAt > 0 && now - lastPlayedAt >= ADAPTIVE.antiFrustration.returnEasyAfterDays * 86_400_000;
}

/* ---------- §8.2 Dificultad por palabra (tipo Elo) ---------- */

const wordById = (id: string): Word | undefined => ALL_WORDS.find((w) => w.id === id);

/** Dificultad base por frecuencia/nivel (HSK ↔ CEFR: A1 0.1–0.3 … B2 0.7–0.9). */
export function baseWordDifficulty(wordId: string): number {
  const hsk = wordById(wordId)?.hsk ?? 1;
  return ADAPTIVE.wordElo.baseByHsk[String(hsk)] ?? 0.5;
}

/** Acierto a la primera: dificultad −Δ (mín. 0). */
export function applyWordFirstTry(map: Record<string, number>, wordId: string): Record<string, number> {
  const cur = map[wordId] ?? baseWordDifficulty(wordId);
  return { ...map, [wordId]: Math.max(0, +(cur - ADAPTIVE.wordElo.firstTryDelta).toFixed(4)) };
}

/** Fallo: dificultad +Δ (máx. 1). La entrada al Libro de Repaso la hace el store. */
export function applyWordFail(map: Record<string, number>, wordId: string): Record<string, number> {
  const cur = map[wordId] ?? baseWordDifficulty(wordId);
  return { ...map, [wordId]: Math.min(1, +(cur + ADAPTIVE.wordElo.failDelta).toFixed(4)) };
}

/* ---------- §8.3 Generación de nivel adaptativa ---------- */

export interface AdaptiveSnapshot {
  step: 0 | 1 | 2;
  reviewIds: string[];                 // Libro de Repaso: errores pendientes + complicadas
  wordDiff: Record<string, number>;    // dificultad_palabra por jugador
  seenIds: string[];                   // palabras ya vistas (Biblioteca)
  failsOnLevel: Record<number, number>; // §8.5: fallos consecutivos por nivel
  lastPlayedAt: number;                // §8.5.4: ms epoch del último intento (0 = nunca)
}

export function stepRange(step: 0 | 1 | 2): StepRange {
  return ADAPTIVE.steps.ranges.find((r) => r.step === step) ?? ADAPTIVE.steps.ranges[0];
}

/**
 * Escalón efectivo para un nivel concreto (§8.5):
 *  - Regla 4: tras ≥N días sin jugar → escalón 0 (nivel fácil de reingreso).
 *  - Regla 1: 2+ fallos seguidos en este nivel → 1 escalón menos (mín. 0).
 */
export function effectiveStep(snap: AdaptiveSnapshot, level: number, now: number = Date.now()): 0 | 1 | 2 {
  if (isReturningPlayer(snap.lastPlayedAt, now)) return 0;
  const fails = snap.failsOnLevel[level] ?? 0;
  if (fails >= ADAPTIVE.antiFrustration.dropStepAfterFails) return Math.max(0, snap.step - 1) as 0 | 1 | 2;
  return snap.step;
}

/**
 * Mezcla de vocabulario del nivel (§8.3): % de objetivo actual / Libro de
 * Repaso / introducción nueva según el escalón (regla de oro 60/25/15 en
 * avanzado). Determinista: rotación por nivel, sin aleatoriedad.
 */
export function pickAdaptiveWords(
  level: number,
  count: number,
  hsk: number,
  snap: AdaptiveSnapshot,
  step: 0 | 1 | 2 = snap.step,
  mixOverride?: { current: number; review: number; newIntro: number },
): Word[] {
  const mix = mixOverride ?? stepRange(step).mix;
  const picked: Word[] = [];
  const has = (w: Word) => picked.some((p) => p.id === w.id);

  // 1) Libro de Repaso: primero las más difíciles para este jugador
  const reviewPool = snap.reviewIds
    .map((id) => wordById(id))
    .filter((w): w is Word => !!w)
    .sort((a, b) => (snap.wordDiff[b.id] ?? baseWordDifficulty(b.id)) - (snap.wordDiff[a.id] ?? baseWordDifficulty(a.id)));
  const nReview = Math.min(Math.round(count * mix.review), reviewPool.length);
  for (let i = 0; i < nReview; i++) picked.push(reviewPool[i]);

  // 2) Introducción nueva: palabras del bloque actual (o el siguiente) no vistas
  const seen = new Set(snap.seenIds);
  const newPool = ALL_WORDS.filter((w) => {
    const wh = w.hsk ?? 1;
    return (wh === hsk || wh === hsk + 1) && !seen.has(w.id) && !has(w);
  });
  const nNew = Math.min(Math.round(count * mix.newIntro), newPool.length);
  const nStart = (level * 11) % Math.max(1, newPool.length);
  for (let i = 0; i < nNew; i++) picked.push(newPool[(nStart + i) % newPool.length]);

  // 3) Objetivo actual: rotación del bloque HSK del nivel (curva de campaña)
  const main = ALL_WORDS.filter((w) => (w.hsk ?? 1) === hsk);
  const base = main.length > 0 ? main : ALL_WORDS;
  const start = ((level - 1) * 3) % base.length;
  for (let i = 0; picked.length < count && i < base.length * 2; i++) {
    const w = base[(start + i) % base.length];
    if (!has(w)) picked.push(w);
  }
  return picked;
}

/**
 * levelConfig + capa adaptativa §8.3. Si el sistema está desactivado (A/B),
 * devuelve la configuración base intacta (§11.2). Boss y Desafío conservan su
 * diseño guionizado (set pieces); solo su vocabulario se adapta. Los niveles
 * tutorial (1..N) no se tocan. Nunca viola las reglas de combinación de
 * obstáculos §4 (§11.3).
 */
export function adaptiveLevelConfig(
  level: number,
  priorityIds: string[],
  snap: AdaptiveSnapshot,
  enabled: boolean = isAdaptiveEnabled(),
  now: number = Date.now(),
): LevelConfig {
  const base = levelConfig(level, priorityIds);
  if (!enabled) return base;

  // §8.5 — escalón efectivo (anti-frustración) y mezcla de reingreso
  const effStep = effectiveStep(snap, level, now);
  const returning = isReturningPlayer(snap.lastPlayedAt, now);
  const mixOverride = returning ? ADAPTIVE.antiFrustration.returnMix : undefined;

  // Qué palabras aparecen se adapta en TODOS los niveles (§8.3 mezcla)
  const words = pickAdaptiveWords(level, base.pairs, hskOfLevel(level), snap, effStep, mixOverride);

  // Cómo se configura el nivel: solo niveles regulares post-tutorial
  const scripted = level <= ADAPTIVE.steps.tutorialLevels || base.boss !== null || base.challenge;
  if (scripted) return { ...base, words };

  const range = stepRange(effStep);

  // Pares dentro de la banda del escalón, respetando la curva de campaña
  const pairs = Math.max(range.pairs[0], Math.min(range.pairs[1], base.pairs));
  const cols = pairs * 2 <= 12 ? 4 : pairs * 2 <= 20 ? 5 : 6;

  // Obstáculos totales (congeladas + encadenadas) dentro de la banda
  let frozen = base.frozen;
  let chained = base.chained;
  while (frozen + chained > range.obstacles[1]) {
    if (chained > 0) chained -= 1;
    else frozen -= 1;
  }
  while (frozen + chained < range.obstacles[0]) frozen += 1;

  // Trampas del escalón, sin violar el máximo de tipos de obstáculo (§4/§11.3)
  const maxTypes = level >= ADAPTIVE.obstacleRules.lateFromLevel
    ? ADAPTIVE.obstacleRules.maxObstacleTypesLate
    : ADAPTIVE.obstacleRules.maxObstacleTypesEarly;
  const types = (frozen > 0 ? 1 : 0) + (chained > 0 ? 1 : 0);
  const traps = types < maxTypes ? range.traps : 0;

  return {
    ...base,
    pairs,
    cols,
    movesLimit: Math.max(pairs + 2, Math.round(base.movesLimit * range.movesFactor)),
    timeLimit: Math.max(20, Math.round(base.timeLimit * range.timeFactor)),
    frozen,
    chained,
    traps,
    words: pickAdaptiveWords(level, pairs, hskOfLevel(level), snap, effStep, mixOverride),
  };
}
