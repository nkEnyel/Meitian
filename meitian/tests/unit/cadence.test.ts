import { describe, it, expect } from 'vitest';
import {
  bossOf,
  isChallenge,
  isDoubleBoss,
  levelConfig,
  hskOfLevel,
  hskSectionStart,
  hskSectionEnd,
  examBeforeLevel,
  CAMPAIGN_LEVELS,
  BOSS_MECHANICS,
  ALBUM_ITEMS,
} from '../../src/game/levels';
import { wordsForLevel, ALL_WORDS } from '../../src/data/vocabulary';

/**
 * TEST 2 (unidad) — Cadencia de niveles a lo largo de TODA la campaña (1–1000).
 * Barrido programático: Desafío cada 10 exactos, Boss cada 15 exactos,
 * Doble Boss del Elefante en las colisiones (30, 60, 90…).
 */
describe('Cadencia de niveles (barrido 1–1000)', () => {
  it('Desafío del Elefante exactamente cada 10 niveles', () => {
    for (let n = 1; n <= CAMPAIGN_LEVELS; n++) {
      expect(isChallenge(n), `isChallenge(${n})`).toBe(n % 10 === 0);
    }
  });

  it('Boss Stage exactamente cada 15 niveles (a partir del 15)', () => {
    for (let n = 1; n <= CAMPAIGN_LEVELS; n++) {
      expect(bossOf(n) !== null, `bossOf(${n})`).toBe(n >= 15 && n % 15 === 0);
    }
  });

  it('nivel 15 = Hielo Profundo (deepIce) y rotación de las 5 mecánicas', () => {
    expect(bossOf(15)).toBe('deepIce');
    expect(bossOf(30)).toBe('lightning');
    expect(bossOf(45)).toBe('iceStorm');
    expect(bossOf(60)).toBe('hidden');
    expect(bossOf(75)).toBe('traps');
    expect(bossOf(90)).toBe('deepIce'); // la rotación vuelve a empezar
    // Todas las mecánicas aparecen en el primer ciclo
    const firstCycle = [15, 30, 45, 60, 75].map((n) => bossOf(n));
    expect(new Set(firstCycle)).toEqual(new Set(BOSS_MECHANICS));
  });

  it('colisión de eventos (30, 60, 90…): Doble Boss del Elefante', () => {
    for (let n = 1; n <= CAMPAIGN_LEVELS; n++) {
      expect(isDoubleBoss(n), `isDoubleBoss(${n})`).toBe(n >= 30 && n % 30 === 0);
    }
    // Los doble boss son a la vez desafío y boss
    for (const n of [30, 60, 90, 300, 990]) {
      const cfg = levelConfig(n);
      expect(cfg.challenge).toBe(true);
      expect(cfg.boss).not.toBeNull();
      expect(cfg.doubleBoss).toBe(true);
    }
    // Niveles normales: ni desafío ni boss
    for (const n of [1, 7, 11, 23, 101]) {
      const cfg = levelConfig(n);
      expect(cfg.challenge).toBe(false);
      expect(cfg.boss).toBeNull();
      expect(cfg.doubleBoss).toBe(false);
    }
  });

  it('la cadencia se mantiene intacta en los bloques HSK altos (101–1000)', () => {
    for (const n of [110, 200, 400, 410, 600, 610, 800, 810, 1000]) {
      expect(isChallenge(n), `desafío en ${n}`).toBe(true);
    }
    for (const n of [105, 405, 615, 810, 990]) {
      expect(bossOf(n), `boss en ${n}`).not.toBeNull();
    }
  });
});

describe('Arquitectura de progresión HSK acumulativa', () => {
  it('bloques: HSK1 1–100, HSK2 101–400, HSK3 401–600, HSK4 601–800, HSK5 801–1000', () => {
    expect(CAMPAIGN_LEVELS).toBe(1000);
    const bounds: Array<[number, number]> = [
      [1, 1], [100, 1], [101, 2], [400, 2], [401, 3], [600, 3], [601, 4], [800, 4], [801, 5], [1000, 5],
    ];
    for (const [level, hsk] of bounds) {
      expect(hskOfLevel(level), `hskOfLevel(${level})`).toBe(hsk);
    }
    expect(hskSectionStart(2)).toBe(101);
    expect(hskSectionEnd(2)).toBe(400);
    expect(hskSectionStart(5)).toBe(801);
    expect(hskSectionEnd(5)).toBe(1000);
  });

  it('examen de acceso al inicio de cada bloque HSK', () => {
    expect(examBeforeLevel(1)).toBe(0);
    expect(examBeforeLevel(100)).toBe(0);
    expect(examBeforeLevel(101)).toBe(1); // examen de HSK 1 antes de entrar a HSK 2
    expect(examBeforeLevel(401)).toBe(2);
    expect(examBeforeLevel(601)).toBe(3);
    expect(examBeforeLevel(801)).toBe(4);
  });

  it('repaso procedural: los niveles HSK 2+ inyectan vocabulario de bloques anteriores', () => {
    // HSK 1: solo vocabulario HSK 1, sin repaso
    const l5 = wordsForLevel(5, 6, 1);
    expect(l5).toHaveLength(6);
    expect(l5.every((w) => (w.hsk ?? 1) === 1)).toBe(true);

    // HSK 2 (nivel 105): mezcla HSK 2 + repaso HSK 1 (~1/3 de las plazas)
    const l105 = wordsForLevel(105, 12, 2);
    expect(l105).toHaveLength(12);
    expect(l105.every((w) => (w.hsk ?? 1) <= 2)).toBe(true);
    expect(l105.filter((w) => (w.hsk ?? 1) === 1).length).toBeGreaterThanOrEqual(3);

    // HSK 3 (nivel 450): acumulativo HSK 1+2
    const l450 = wordsForLevel(450, 12, 3);
    expect(l450).toHaveLength(12);
    expect(l450.every((w) => (w.hsk ?? 1) <= 3)).toBe(true);
    expect(l450.some((w) => (w.hsk ?? 1) < 3)).toBe(true);

    // HSK 5 (nivel 850): repasa TODOS los bloques anteriores
    const l850 = wordsForLevel(850, 12, 5);
    expect(l850).toHaveLength(12);
    expect(l850.every((w) => (w.hsk ?? 1) <= 5)).toBe(true);
    expect(l850.some((w) => (w.hsk ?? 1) < 5)).toBe(true);

    // Sin duplicados en ningún tablero
    for (const words of [l5, l105, l450, l850]) {
      expect(new Set(words.map((w) => w.id)).size).toBe(words.length);
    }
  });

  it('errores pendientes (priorityIds) se inyectan en el tablero', () => {
    const priority = ALL_WORDS.filter((w) => (w.hsk ?? 1) === 1).slice(0, 3).map((w) => w.id);
    const words = wordsForLevel(120, 12, 2, priority);
    expect(words.some((w) => priority.includes(w.id))).toBe(true);
  });
});

describe('Álbum de acuarelas', () => {
  it('contiene al menos 20 ilustraciones con desbloqueo escalonado', () => {
    expect(ALBUM_ITEMS.length).toBeGreaterThanOrEqual(20);
    const unlocks = ALBUM_ITEMS.map((a) => a.unlockAt);
    // Una nueva cada bloque de niveles: orden ascendente dentro de la campaña
    expect([...unlocks].sort((a, b) => a - b)).toEqual(unlocks);
    expect(Math.max(...unlocks)).toBeLessThanOrEqual(CAMPAIGN_LEVELS);
    // Ids únicos
    expect(new Set(ALBUM_ITEMS.map((a) => a.id)).size).toBe(ALBUM_ITEMS.length);
  });
});
