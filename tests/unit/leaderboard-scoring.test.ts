import { describe, it, expect } from 'vitest';
import {
  computeScore,
  compareRankings,
  INACTIVITY_DAYS,
} from '../../api/leaderboard/scoring';
import { isMinor, canAppearInRanking, adultCutoffYear } from '../../api/leaderboard/visibility';

/**
 * TC-AC-03 — Puntuación del scoreboard global por idioma (Plan de Acción).
 * puntuación = nivel_máximo × 1000 + palabras_dominadas × 10 + estrellas × 3 − penalización
 */
describe('TC-AC-03 · computeScore (fórmula del servidor)', () => {
  it('aplica la fórmula: nivel×1000 + dominadas×10 + estrellas×3', () => {
    const b = computeScore({
      stars: { 1: 3, 2: 3, 3: 2 },          // máx 3, 8 estrellas
      cleanLevels: { 1: true, 2: true, 3: true },
      mastered: ['w1', 'w2', 'w3', 'w4'],   // 4 dominadas
      adaptive: { skill: 0.5 },
    });
    expect(b.maxLevel).toBe(3);
    expect(b.stars).toBe(8);
    expect(b.masteredWords).toBe(4);
    expect(b.skill).toBe(500);
    expect(b.score).toBe(3 * 1000 + 4 * 10 + 8 * 3);
  });

  it('los niveles completados con boosters no puntúan (ni nivel ni estrellas)', () => {
    const b = computeScore({
      stars: { 1: 3, 2: 3, 3: 3 },          // nivel 3 solo con boosters
      cleanLevels: { 1: true, 2: true },
      mastered: [],
    });
    expect(b.maxLevel).toBe(2);
    expect(b.stars).toBe(6);
    expect(b.score).toBe(2 * 1000 + 6 * 3);
  });

  it('completar limpio más tarde rehabilita el nivel', () => {
    const b = computeScore({
      stars: { 5: 3 },
      cleanLevels: { 5: true },             // rejugado limpio
      mastered: [],
    });
    expect(b.maxLevel).toBe(5);
    expect(b.score).toBe(5000 + 9);
  });

  it('ignora cualquier puntuación enviada por el cliente', () => {
    const b = computeScore({
      score: 999999999,                     // intento de manipulación
      stars: { 1: 1 },
      cleanLevels: { 1: true },
      mastered: [],
    });
    expect(b.score).toBe(1003);
  });

  it('las dominadas se cuentan una sola vez (ids únicos)', () => {
    const b = computeScore({ stars: {}, cleanLevels: {}, mastered: ['a', 'a', 'b'] });
    expect(b.masteredWords).toBe(2);
    expect(b.score).toBe(20);
  });

  it('es idempotente: mismo progreso → misma puntuación', () => {
    const data = {
      stars: { 1: 3, 2: 1 },
      cleanLevels: { 1: true, 2: true },
      mastered: ['x'],
      adaptive: { skill: 0.25, lastPlayedAt: 1000 },
    };
    const a = computeScore(data, { now: 5000 });
    const c = computeScore(data, { now: 2000 });
    expect(a).toEqual(c);
  });

  it('penalización desactivada por defecto (0) aunque haya inactividad', () => {
    const data = {
      stars: { 1: 3 }, cleanLevels: { 1: true }, mastered: [],
      adaptive: { skill: 0, lastPlayedAt: 0 }, // nunca jugó → sin penalización
    };
    expect(computeScore(data).penalty).toBe(0);
    const inactivo = {
      ...data,
      adaptive: { skill: 0, lastPlayedAt: Date.now() - 40 * 24 * 3600 * 1000 },
    };
    expect(computeScore(inactivo).penalty).toBe(0); // sin configurar, no penaliza
  });

  it('penalización configurada: solo tras 30 días de inactividad y sin bajar de 0', () => {
    const dayMs = 24 * 3600 * 1000;
    const now = Date.now();
    const inactivo = {
      stars: { 1: 3 }, cleanLevels: { 1: true }, mastered: [],
      adaptive: { skill: 0, lastPlayedAt: now - (INACTIVITY_DAYS + 1) * dayMs },
    };
    const b = computeScore(inactivo, { penaltyPoints: 500, now });
    expect(b.penalty).toBe(500);
    expect(b.score).toBe(1009 - 500);
    const activo = { ...inactivo, adaptive: { skill: 0, lastPlayedAt: now - 2 * dayMs } };
    expect(computeScore(activo, { penaltyPoints: 500, now }).penalty).toBe(0);
    const bajo = computeScore(
      { stars: { 1: 1 }, cleanLevels: { 1: true }, mastered: [], adaptive: { lastPlayedAt: now - 60 * dayMs } },
      { penaltyPoints: 99999, now },
    );
    expect(bajo.score).toBe(0); // nunca negativo
  });

  it('progreso legado (sin cleanLevels) cuenta sus estrellas como limpias', () => {
    const b = computeScore({ stars: { 1: 3, 2: 2 }, mastered: [] }); // sin tracking AC-03
    expect(b.maxLevel).toBe(2);
    expect(b.score).toBe(2000 + (3 + 2) * 3);
  });

  it('entrada vacía o corrupta → puntuación 0 sin explotar', () => {
    for (const data of [null, undefined, 42, 'x', [], { stars: 'no' }]) {
      const b = computeScore(data);
      expect(b.score).toBe(0);
      expect(b.maxLevel).toBe(0);
    }
  });
});

describe('TC-AC-03 · desempates (compareRankings)', () => {
  const row = (score: number, skill: number, t: number) => ({ score, skill, achievedAt: t });

  it('gana la mayor puntuación', () => {
    expect(compareRankings(row(100, 0, 0), row(50, 1000, 0)) < 0).toBe(true);
  });

  it('a igual puntuación gana mayor nivel_habilidad', () => {
    expect(compareRankings(row(100, 900, 5), row(100, 100, 0)) < 0).toBe(true);
  });

  it('a igual puntuación y habilidad gana quien la alcanzó primero', () => {
    expect(compareRankings(row(100, 900, 1000), row(100, 900, 2000)) < 0).toBe(true);
    expect(compareRankings(row(100, 900, 2000), row(100, 900, 1000)) > 0).toBe(true);
  });
});

describe('TC-AC-03 · visibilidad (menores y perfiles ocultos)', () => {
  const now = new Date('2026-06-01T12:00:00Z');

  it('menor de 18 → oculto por defecto', () => {
    expect(isMinor(now.getFullYear() - 17, now)).toBe(true);
    expect(isMinor(now.getFullYear() - 18, now)).toBe(false);
  });

  it('sin edad declarada → tratado como menor (oculto por defecto)', () => {
    expect(isMinor(null, now)).toBe(true);
    expect(isMinor(undefined, now)).toBe(true);
  });

  it('adulto declarado y no oculto → visible', () => {
    expect(canAppearInRanking({ birthYear: 1990, hideFromRanking: false }, now)).toBe(true);
  });

  it('oculto desde Ajustes → no aparece aunque sea adulto', () => {
    expect(canAppearInRanking({ birthYear: 1990, hideFromRanking: true }, now)).toBe(false);
  });

  it('menor no puede aparecer aunque pida mostrarse', () => {
    expect(canAppearInRanking({ birthYear: now.getFullYear() - 15, hideFromRanking: false }, now)).toBe(false);
  });

  it('el corte de año SQL coincide con isMinor', () => {
    expect(adultCutoffYear(now)).toBe(now.getFullYear() - 18);
  });
});
