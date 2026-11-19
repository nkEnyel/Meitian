import { describe, it, expect } from 'vitest';
import {
  ADAPTIVE, isAdaptiveEnabled, defaultAdaptiveState, computeSkill, stepForSkill,
  recordLevelResult, recentAccuracy, relativeSpeed, persistenceScore,
  baseWordDifficulty, applyWordFirstTry, applyWordFail,
  pickAdaptiveWords, adaptiveLevelConfig, antiFrustrationAction, shouldGrantFreeBooster,
  isReturningPlayer, effectiveStep, type AdaptiveSnapshot, type LevelRecord,
} from '../../src/game/adaptive';
import { levelConfig, hskOfLevel } from '../../src/game/levels';
import { ALL_WORDS } from '../../src/data/vocabulary';

/**
 * Dificultad Adaptativa (GDD §8, prioritaria y vinculante):
 *  §8.1 nivel_habilidad (media móvil 5 niveles) · §8.2 Elo por palabra
 *  §8.3 config por escalón + mezcla de vocabulario · §11 criterios de aceptación.
 */

const snap = (over: Partial<AdaptiveSnapshot> = {}): AdaptiveSnapshot => ({
  step: 0, reviewIds: [], wordDiff: {}, seenIds: [], failsOnLevel: {}, lastPlayedAt: 0, ...over,
});

const rec = (over: Partial<LevelRecord> = {}): LevelRecord => ({
  level: 10, won: true, hits: 8, attempts: 8, seconds: 30, pairs: 8, retried: false, boostersUsed: false, ...over,
});

describe('§11.1 Parámetros en configuración externa (JSON)', () => {
  it('los pesos de nivel_habilidad son los del GDD §8.1', () => {
    const w = ADAPTIVE.skill.weights;
    expect(w.accuracy).toBe(0.4);
    expect(w.speed).toBe(0.3);
    expect(w.streak).toBe(0.2);
    expect(w.persistence).toBe(0.1);
    expect(w.accuracy + w.speed + w.streak + w.persistence).toBeCloseTo(1);
  });

  it('ventana móvil de 5 niveles y deltas Elo del GDD §8.2', () => {
    expect(ADAPTIVE.skill.windowSize).toBe(5);
    expect(ADAPTIVE.wordElo.firstTryDelta).toBe(0.15);
    expect(ADAPTIVE.wordElo.failDelta).toBe(0.25);
  });

  it('la tabla de escalones §8.3 existe con mezcla por escalón', () => {
    expect(ADAPTIVE.steps.ranges).toHaveLength(3);
    const [aprendiz, progreso, avanzado] = ADAPTIVE.steps.ranges;
    expect(aprendiz.traps).toBe(0);
    expect(progreso.traps).toBe(1);
    expect(avanzado.traps).toBeGreaterThanOrEqual(2);
    // Regla de oro 60/25/15 en avanzado
    expect(avanzado.mix.current).toBeCloseTo(0.6);
    expect(avanzado.mix.review).toBeCloseTo(0.25);
    expect(avanzado.mix.newIntro).toBeCloseTo(0.15);
    // Aprendiz: 70% ya vistas (solo 30% de introducción nueva)
    expect(aprendiz.mix.newIntro).toBeCloseTo(0.3);
  });
});

describe('§8.1 Perfil de habilidad', () => {
  it('jugador perfecto, rápido y persistente acerca nivel_habilidad a 1', () => {
    const window = Array.from({ length: 5 }, () => rec({ seconds: 20, retried: true }));
    const skill = computeSkill(window, 5);
    expect(skill).toBeGreaterThan(0.95);
  });

  it('jugador perfecto sin persistencia se queda en 0.9 (peso 0.1)', () => {
    const window = Array.from({ length: 5 }, () => rec({ seconds: 20 }));
    expect(computeSkill(window, 5)).toBeCloseTo(0.9);
  });

  it('jugador que falla mucho y va lento tiene habilidad baja', () => {
    const window = Array.from({ length: 5 }, () =>
      rec({ won: false, hits: 3, attempts: 15, seconds: 200 }));
    const skill = computeSkill(window, 0);
    expect(skill).toBeLessThan(0.3);
    expect(stepForSkill(skill)).toBe(0);
  });

  it('la ventana móvil descarta niveles antiguos (una mala racha no castiga)', () => {
    let s = defaultAdaptiveState();
    for (let i = 0; i < 5; i++) s = recordLevelResult(s, rec({ level: i + 1, won: false, hits: 2, attempts: 14, seconds: 180 }));
    const malo = s.skill;
    for (let i = 0; i < 5; i++) s = recordLevelResult(s, rec({ level: i + 6, seconds: 25 }));
    expect(s.window).toHaveLength(5);
    expect(s.skill).toBeGreaterThan(malo);
  });

  it('persistencia cuenta reintentos sin abandonar dentro de la ventana', () => {
    expect(persistenceScore([rec({ retried: true }), rec()])).toBeCloseTo(1 / ADAPTIVE.skill.persistenceCap);
    expect(recentAccuracy([rec({ hits: 4, attempts: 8 })])).toBeCloseTo(0.5);
    expect(relativeSpeed([rec({ pairs: 8, seconds: 8 * ADAPTIVE.skill.secondsPerPair * 2 })])).toBeCloseTo(0.5);
  });

  it('los fallos por nivel se acumulan y se limpian al ganar', () => {
    let s = defaultAdaptiveState();
    s = recordLevelResult(s, rec({ level: 7, won: false }));
    s = recordLevelResult(s, rec({ level: 7, won: false }));
    expect(s.failsOnLevel[7]).toBe(2);
    s = recordLevelResult(s, rec({ level: 7 }));
    expect(s.failsOnLevel[7]).toBeUndefined();
    expect(s.winStreak).toBe(1);
  });
});

describe('§8.5.3 Regla dura: la dificultad nunca sube dos escalones de golpe', () => {
  it('de aprendiz a avanzado solo se sube un escalón por nivel', () => {
    let s = defaultAdaptiveState();
    expect(s.step).toBe(0);
    s = recordLevelResult(s, rec({ seconds: 10 }));
    expect(s.skill).toBeGreaterThanOrEqual(0.6); // rendimiento perfecto
    expect(s.step).toBe(1); // no salta a 2
    s = recordLevelResult(s, rec({ seconds: 10 }));
    expect(s.step).toBe(2); // ahora sí
  });

  it('bajar de escalón sí es inmediato', () => {
    let s = { ...defaultAdaptiveState(), step: 2 as const, winStreak: 4 };
    for (let i = 0; i < 5; i++) s = recordLevelResult(s, rec({ won: false, hits: 1, attempts: 16, seconds: 300 }));
    expect(s.step).toBe(0);
  });
});

describe('§8.2 Dificultad por palabra (Elo)', () => {
  it('base por nivel HSK (≈ CEFR: A1 bajo … B2 alto)', () => {
    const hsk1 = ALL_WORDS.find((w) => (w.hsk ?? 1) === 1)!;
    const hsk4 = ALL_WORDS.find((w) => (w.hsk ?? 1) === 4);
    expect(baseWordDifficulty(hsk1.id)).toBeCloseTo(0.2);
    if (hsk4) expect(baseWordDifficulty(hsk4.id)).toBeGreaterThan(baseWordDifficulty(hsk1.id));
  });

  it('acierto a la primera resta 0.15 con suelo 0', () => {
    const id = ALL_WORDS[0].id;
    let m = applyWordFirstTry({}, id);
    expect(m[id]).toBeCloseTo(baseWordDifficulty(id) - 0.15);
    m = applyWordFirstTry({ [id]: 0.1 }, id);
    expect(m[id]).toBe(0);
  });

  it('fallo suma 0.25 con techo 1 (y el store lo manda al Libro de Repaso §11.4)', () => {
    const id = ALL_WORDS[0].id;
    let m = applyWordFail({}, id);
    expect(m[id]).toBeCloseTo(baseWordDifficulty(id) + 0.25);
    m = applyWordFail({ [id]: 0.9 }, id);
    expect(m[id]).toBe(1);
  });
});

describe('§8.3 Generación de nivel adaptativa', () => {
  const hsk = hskOfLevel(20); // nivel regular post-tutorial

  it('aprendiz: tablero pequeño, ≤1 obstáculo, sin trampas, límites generosos', () => {
    const base = levelConfig(22); // nivel regular: ni Desafío ni Boss ni tutorial
    const cfg = adaptiveLevelConfig(22, [], snap({ step: 0 }), true);
    expect(cfg.pairs).toBeGreaterThanOrEqual(ADAPTIVE.steps.ranges[0].pairs[0]);
    expect(cfg.pairs).toBeLessThanOrEqual(ADAPTIVE.steps.ranges[0].pairs[1]);
    expect(cfg.frozen + cfg.chained).toBeLessThanOrEqual(1);
    expect(cfg.traps).toBe(0);
    expect(cfg.movesLimit).toBeGreaterThan(base.movesLimit);
    expect(cfg.timeLimit).toBeGreaterThan(base.timeLimit);
  });

  it('avanzado: banda 12–16 pares, 2–3 obstáculos y trampas si §4 lo permite', () => {
    const base = levelConfig(62); // nivel regular: ni Desafío ni Boss ni tutorial
    const cfg = adaptiveLevelConfig(62, [], snap({ step: 2 }), true);
    expect(cfg.pairs).toBeGreaterThanOrEqual(12);
    expect(cfg.pairs).toBeLessThanOrEqual(16);
    expect(cfg.frozen + cfg.chained).toBeGreaterThanOrEqual(2);
    expect(cfg.frozen + cfg.chained).toBeLessThanOrEqual(3);
    if (cfg.frozen > 0 && cfg.chained > 0) expect(cfg.traps).toBe(0); // §4: máx 2 tipos antes del mundo 3
    expect(cfg.timeLimit).toBeLessThan(base.timeLimit); // objetivo más exigente
  });

  it('niveles tutorial (1-5) conservan su configuración guionizada', () => {
    for (const lvl of [1, 3, 5]) {
      const base = levelConfig(lvl);
      const cfg = adaptiveLevelConfig(lvl, [], snap({ step: 2 }), true);
      expect(cfg.pairs).toBe(base.pairs);
      expect(cfg.frozen).toBe(base.frozen);
      expect(cfg.traps).toBe(base.traps);
    }
  });

  it('Boss y Desafío conservan su set piece (solo cambia el vocabulario)', () => {
    for (const lvl of [10, 15, 30]) {
      const base = levelConfig(lvl);
      const cfg = adaptiveLevelConfig(lvl, [], snap({ step: 2 }), true);
      expect(cfg.pairs).toBe(base.pairs);
      expect(cfg.frozen).toBe(base.frozen);
      expect(cfg.chained).toBe(base.chained);
      expect(cfg.traps).toBe(base.traps);
      expect(cfg.boss).toBe(base.boss);
      expect(cfg.challenge).toBe(base.challenge);
    }
  });

  it('mezcla 60/25/15: el Libro de Repaso entra primero por dificultad Elo', () => {
    const reviewIds = ALL_WORDS.slice(0, 6).map((w) => w.id);
    const wordDiff = { [reviewIds[5]]: 1, [reviewIds[4]]: 0.9 };
    const words = pickAdaptiveWords(20, 12, hsk, snap({ step: 2, reviewIds, wordDiff }));
    expect(words).toHaveLength(12);
    expect(new Set(words.map((w) => w.id)).size).toBe(12); // sin duplicados
    const nReview = Math.round(12 * 0.25);
    expect(words.slice(0, nReview).map((w) => w.id)).toEqual([reviewIds[5], reviewIds[4], reviewIds[0]]);
  });

  it('introducción nueva: palabras no vistas del bloque actual o siguiente', () => {
    const seenIds = ALL_WORDS.filter((w) => (w.hsk ?? 1) <= hsk).map((w) => w.id);
    const words = pickAdaptiveWords(20, 10, hsk, snap({ step: 2, seenIds }));
    const nNew = Math.round(10 * 0.15);
    const fresh = words.filter((w) => !seenIds.includes(w.id));
    expect(fresh.length).toBeGreaterThanOrEqual(Math.min(nNew, 1));
  });
});

describe('§11.2 Flag A/B', () => {
  it('desactivado: devuelve exactamente la configuración base', () => {
    for (const lvl of [6, 20, 60]) {
      const base = levelConfig(lvl);
      const cfg = adaptiveLevelConfig(lvl, [], snap({ step: 2 }), false);
      expect(cfg).toEqual(base);
    }
  });

  it('el flag local sobrescribe la config (solo si enabled=true)', () => {
    expect(isAdaptiveEnabled(() => '0')).toBe(false);
    expect(isAdaptiveEnabled(() => '1')).toBe(true);
    expect(isAdaptiveEnabled(() => null)).toBe(true);
  });
});

describe('§8.7 Aislamiento de boosters', () => {
  it('los niveles con boosters no cuentan para aciertos ni velocidad', () => {
    const clean = rec({ hits: 8, attempts: 8, seconds: 30 });
    const boosted = rec({ hits: 2, attempts: 16, seconds: 400, boostersUsed: true });
    expect(recentAccuracy([clean, boosted])).toBeCloseTo(1); // solo el limpio
    expect(relativeSpeed([clean, boosted])).toBeCloseTo(relativeSpeed([clean]));
  });

  it('los niveles con boosters SÍ cuentan para persistencia', () => {
    const boostedRetry = rec({ retried: true, boostersUsed: true });
    expect(persistenceScore([boostedRetry, boostedRetry, boostedRetry, boostedRetry, boostedRetry])).toBe(1);
  });

  it('sin niveles elegibles en la ventana se usa el valor neutro configurado', () => {
    const boosted = rec({ boostersUsed: true });
    const neutral = ADAPTIVE.boosterIsolation.neutralWhenNoEligible;
    expect(recentAccuracy([boosted, boosted])).toBe(neutral);
    expect(relativeSpeed([boosted, boosted])).toBe(neutral);
  });

  it('registros antiguos sin el campo (undefined) se tratan como elegibles', () => {
    const legacy = { ...rec(), boostersUsed: undefined } as unknown as LevelRecord;
    expect(recentAccuracy([legacy])).toBeCloseTo(1);
  });
});

describe('§8.5 Anti-frustración', () => {
  it('regla 1: 2 fallos → booster gratis (una sola vez por racha)', () => {
    expect(shouldGrantFreeBooster(1)).toBe(false);
    expect(shouldGrantFreeBooster(2)).toBe(true);
    expect(shouldGrantFreeBooster(3)).toBe(false); // ya se regaló
    expect(antiFrustrationAction(2)).toBe('freeBooster');
  });

  it('regla 2: 3+ fallos → sugerir repaso (sin bloquear)', () => {
    expect(antiFrustrationAction(3)).toBe('suggestReview');
    expect(antiFrustrationAction(7)).toBe('suggestReview');
  });

  it('regla 1: el escalón efectivo baja 1 tras 2 fallos en el nivel', () => {
    const s = snap({ step: 2, failsOnLevel: { 22: 2 } });
    expect(effectiveStep(s, 22)).toBe(1);
    expect(effectiveStep(s, 23)).toBe(2); // otro nivel no se ve afectado
    expect(effectiveStep(snap({ step: 0, failsOnLevel: { 22: 4 } }), 22)).toBe(0); // mínimo 0
  });

  it('regla 4: tras 7+ días sin jugar el nivel sale en escalón 0', () => {
    const now = 1_800_000_000_000;
    const s = snap({ step: 2, lastPlayedAt: now - 8 * 86_400_000 });
    expect(isReturningPlayer(s.lastPlayedAt, now)).toBe(true);
    expect(effectiveStep(s, 22, now)).toBe(0);
    const active = snap({ step: 2, lastPlayedAt: now - 2 * 86_400_000 });
    expect(isReturningPlayer(active.lastPlayedAt, now)).toBe(false);
    expect(effectiveStep(active, 22, now)).toBe(2);
  });

  it('el reingreso usa la mezcla de repaso configurada (returnMix)', () => {
    const now = 1_800_000_000_000;
    const reviewIds = ALL_WORDS.slice(0, 10).map((w) => w.id);
    const s = snap({ step: 2, reviewIds, lastPlayedAt: now - 8 * 86_400_000 });
    const cfg = adaptiveLevelConfig(22, reviewIds, s, true, now);
    const nReview = cfg.words.filter((w) => reviewIds.includes(w.id)).length;
    expect(nReview).toBeGreaterThanOrEqual(Math.round(cfg.pairs * ADAPTIVE.antiFrustration.returnMix.review) - 1);
  });

  it('recordLevelResult guarda lastPlayedAt', () => {
    const now = 1_800_000_000_000;
    const s = recordLevelResult(defaultAdaptiveState(), rec(), now);
    expect(s.lastPlayedAt).toBe(now);
  });
});
