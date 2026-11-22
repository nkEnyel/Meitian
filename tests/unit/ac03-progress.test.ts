import { describe, it, expect } from 'vitest';
import { mergeProgress } from '../../src/lib/progressMerge';

/**
 * TC-AC-03 — Los campos del scoreboard (cleanLevels, mastered) se fusionan
 * entre dispositivos con semántica de no-pérdida, igual que el resto del
 * progreso: OR por clave y unión sin duplicados (idempotente y conmutativo).
 */
describe('TC-AC-03 · fusión de cleanLevels y mastered entre dispositivos', () => {
  it('un nivel limpio en un dispositivo sobrevive a la fusión con otro que no lo tiene', () => {
    const a = mergeProgress(
      { cleanLevels: { 3: true }, mastered: ['w1'], stars: { 3: 2 } },
      { cleanLevels: {}, mastered: [], stars: {} },
    );
    expect(a.cleanLevels[3]).toBe(true);
    expect(a.mastered).toEqual(['w1']);
    // conmutativo
    const b = mergeProgress(
      { cleanLevels: {}, mastered: [], stars: {} },
      { cleanLevels: { 3: true }, mastered: ['w1'], stars: { 3: 2 } },
    );
    expect(b.cleanLevels[3]).toBe(true);
    expect(b.mastered).toEqual(['w1']);
  });

  it('fusionar consigo mismo no cambia nada (idempotente, sin duplicados)', () => {
    const p = { cleanLevels: { 1: true, 2: true }, mastered: ['a', 'b'], stars: { 1: 3, 2: 1 } };
    const m = mergeProgress(p, p);
    expect(m.cleanLevels).toEqual({ 1: true, 2: true });
    expect(m.mastered).toEqual(['a', 'b']);
  });

  it('dominar la misma palabra en dos dispositivos la cuenta una vez', () => {
    const m = mergeProgress({ mastered: ['a', 'b'] }, { mastered: ['b', 'c'] });
    expect(m.mastered).toEqual(['a', 'b', 'c']);
  });

  it('partidas antiguas sin los campos AC-03 fusionan sin romperse', () => {
    const m = mergeProgress({ stars: { 1: 3 } }, { stars: { 1: 2 } });
    expect(m.cleanLevels).toEqual({});
    expect(m.mastered).toEqual([]);
    expect(m.stars[1]).toBe(3);
  });
});
