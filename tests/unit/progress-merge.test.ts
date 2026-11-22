import { describe, it, expect } from 'vitest';
import { mergeProgress, canonicalJson, progressEqual, type PairProgress } from '../../src/lib/progressMerge';

/** Blob completo de referencia (todos los campos del progreso por par). */
function base(over: Partial<PairProgress> = {}): PairProgress {
  return {
    hearts: 5,
    lastHeartTs: 1_700_000_000_000,
    coins: 100,
    stars: { 1: 3 },
    maxLevel: 1,
    cleanLevels: { 1: true },
    mastered: [],
    boosters: { fan: 1, hint: 1, hammer: 1 },
    library: [],
    album: [],
    minigameStars: {},
    adsWatched: 0,
    levelsWon: 0,
    avatar: 'default',
    avatarsOwned: ['default'],
    theme: 'cielo',
    themesOwned: ['cielo'],
    hskUnlocked: 1,
    exams: {},
    spins: 1,
    calendar: { streak: 0, lastClaim: '' },
    errors: {},
    tricky: [],
    seenBosses: [],
    adaptive: { skill: 0, step: 0, window: [], winStreak: 0, failsOnLevel: {}, lastPlayedAt: 0 },
    wordDiff: {},
    weeklyEvent: null,
    pets: {
      owned: [], equipped: null, bond: {}, giftStored: {}, giftLastTick: {},
      repaso: { date: '', wordIds: [], correct: 0 },
    },
    ...over,
  };
}

describe('mergeProgress — fusión profunda sin pérdida', () => {
  it('fusiona estrellas por nivel con el máximo (dispositivos con niveles distintos)', () => {
    const a = base({ stars: { 1: 3, 2: 2 } });
    const b = base({ stars: { 2: 1, 3: 3 } });
    const m = mergeProgress(a, b);
    expect(m.stars).toEqual({ 1: 3, 2: 2, 3: 3 });
  });

  it('escalares al máximo: perlas, maxLevel, giros, niveles ganados', () => {
    const a = base({ coins: 500, maxLevel: 12, spins: 3, levelsWon: 40 });
    const b = base({ coins: 250, maxLevel: 7, spins: 0, levelsWon: 55 });
    const m = mergeProgress(a, b);
    expect(m.coins).toBe(500);
    expect(m.maxLevel).toBe(12);
    expect(m.spins).toBe(3);
    expect(m.levelsWon).toBe(55);
  });

  it('uniones de colecciones sin duplicados conservando el orden', () => {
    const a = base({ library: ['w1', 'w2'], avatarsOwned: ['default', 'dragon'], seenBosses: ['ice'] });
    const b = base({ library: ['w2', 'w3'], avatarsOwned: ['dragon', 'tigre'], seenBosses: [] });
    const m = mergeProgress(a, b);
    expect(m.library).toEqual(['w1', 'w2', 'w3']);
    expect(m.avatarsOwned).toEqual(['default', 'dragon', 'tigre']);
    expect(m.seenBosses).toEqual(['ice']);
  });

  it('las compras hechas en cualquier dispositivo sobreviven (avatars + perlas máximas)', () => {
    const a = base({ coins: 100, avatarsOwned: ['default', 'dragon'] }); // compró dragon
    const b = base({ coins: 900 }); // el otro dispositivo aún no la tiene
    const m = mergeProgress(a, b);
    expect(m.avatarsOwned).toContain('dragon');
    expect(m.coins).toBe(900);
  });

  it('preferencias (avatar/tema) del lado indicado como más reciente', () => {
    const a = base({ avatar: 'dragon', theme: 'neon' });
    const b = base({ avatar: 'tigre', theme: 'biblioteca' });
    expect(mergeProgress(a, b, 'a').avatar).toBe('dragon');
    expect(mergeProgress(a, b, 'b').avatar).toBe('tigre');
    expect(mergeProgress(a, b, 'b').theme).toBe('biblioteca');
  });

  it('exámenes HSK: OR por nivel (aprobado en cualquier dispositivo cuenta)', () => {
    const a = base({ exams: { 1: true } });
    const b = base({ exams: { 2: true } });
    const m = mergeProgress(a, b);
    expect(m.exams).toEqual({ 1: true, 2: true });
  });

  it('errores y estrellas de minijuegos: máximo por clave', () => {
    const a = base({ errors: { w1: 3, w2: 1 }, minigameStars: { 'tone-1': 2 } });
    const b = base({ errors: { w1: 1, w3: 2 }, minigameStars: { 'tone-1': 3 } });
    const m = mergeProgress(a, b);
    expect(m.errors).toEqual({ w1: 3, w2: 1, w3: 2 });
    expect(m.minigameStars).toEqual({ 'tone-1': 3 });
  });

  it('calendario: racha máxima y último claim más reciente', () => {
    const a = base({ calendar: { streak: 7, lastClaim: '2026-11-10' } });
    const b = base({ calendar: { streak: 3, lastClaim: '2026-11-17' } });
    const m = mergeProgress(a, b);
    expect(m.calendar).toEqual({ streak: 7, lastClaim: '2026-11-17' });
  });

  it('vidas: gana el lado con más vidas y conserva sus valores originales', () => {
    const a = base({ hearts: 5, lastHeartTs: 111 });
    const b = base({ hearts: 2, lastHeartTs: 222 });
    const m = mergeProgress(a, b);
    expect(m.hearts).toBe(5);
    expect(m.lastHeartTs).toBe(111);
  });

  it('idempotente: fusionar un blob consigo mismo no cambia nada', () => {
    const x = base({
      coins: 321, stars: { 1: 3, 5: 2 }, library: ['w1'], hearts: 3,
      exams: { 1: true }, calendar: { streak: 4, lastClaim: '2026-11-01' },
    });
    const m = mergeProgress(x, x);
    expect(canonicalJson(m)).toBe(canonicalJson(x));
  });

  it('conmutativo en contenido: el orden de los lados no cambia lo fusionado', () => {
    const a = base({ coins: 500, stars: { 1: 3 }, library: ['w1'], hearts: 4, lastHeartTs: 100 });
    const b = base({ coins: 200, stars: { 2: 3 }, library: ['w2'], hearts: 4, lastHeartTs: 100 });
    // Mismo lado de preferencia físico (b es el más reciente en ambos casos).
    // El ORDEN de las listas puede seguir al primer lado (es cosmético); el
    // contenido converge — por eso el sync compara con progressEqual.
    const m1 = mergeProgress(a, b, 'b');
    const m2 = mergeProgress(b, a, 'a');
    expect(progressEqual(m1, m2)).toBe(true);
    expect(m1.stars).toEqual(m2.stars);
    expect(m1.coins).toBe(m2.coins);
  });

  it('tolera blobs parciales o vacíos sin perder los datos del otro lado', () => {
    const full = base({ coins: 777, library: ['w9'] });
    const m = mergeProgress({}, full);
    expect(m.coins).toBe(777);
    expect(m.library).toEqual(['w9']);
    expect(m.hearts).toBe(5); // lado con datos gana las vidas
  });
});

describe('canonicalJson', () => {
  it('ignora el orden de las claves (JSONB del servidor no lo conserva)', () => {
    const x = { b: 1, a: { d: 2, c: [1, { f: 3, e: 4 }] } };
    const y = { a: { c: [1, { e: 4, f: 3 }], d: 2 }, b: 1 };
    expect(canonicalJson(x)).toBe(canonicalJson(y));
  });

  it('distingue contenido realmente distinto', () => {
    expect(canonicalJson({ a: 1 })).not.toBe(canonicalJson({ a: 2 }));
  });
});

describe('progressEqual — comparación del sync', () => {
  it('listas con mismo contenido y distinto orden son iguales (evita ping-pong)', () => {
    const a = base({ library: ['w1', 'w2'] });
    const b = base({ library: ['w2', 'w1'] });
    expect(progressEqual(a, b)).toBe(true);
  });

  it('una lista con un id nuevo NO es igual (hay que escribir y re-subir)', () => {
    const a = base({ library: ['w1', 'w2'] });
    const b = base({ library: ['w1'] });
    expect(progressEqual(a, b)).toBe(false);
  });

  it('ignora el orden de claves pero detecta cambios de valores', () => {
    const a = base({ coins: 500 });
    const shuffled = JSON.parse(
      `{"seenBosses":[],"tricky":[],"errors":{},"calendar":{"lastClaim":"","streak":0},` +
      `"spins":1,"exams":{},"hskUnlocked":1,"themesOwned":["cielo"],"theme":"cielo",` +
      `"avatarsOwned":["default"],"avatar":"default","levelsWon":0,"adsWatched":0,` +
      `"minigameStars":{},"album":[],"library":[],"boosters":{"hammer":1,"hint":1,"fan":1},` +
      `"adaptive":{"failsOnLevel":{},"lastPlayedAt":0,"skill":0,"step":0,"winStreak":0,"window":[]},"weeklyEvent":null,"wordDiff":{},` +
      `"pets":{"bond":{},"equipped":null,"giftLastTick":{},"giftStored":{},"owned":[],` +
      `"repaso":{"correct":0,"date":"","wordIds":[]}},` +
      `"maxLevel":1,"stars":{"1":3},"cleanLevels":{"1":true},"mastered":[],"coins":500,"lastHeartTs":1700000000000,"hearts":5}`,
    );
    expect(progressEqual(a, shuffled)).toBe(true);
    expect(progressEqual(a, { ...shuffled, coins: 501 })).toBe(false);
  });
});
