import { describe, expect, it } from 'vitest';
import {
  cleanObjectivePrize,
  OBJECTIVE_BASE,
  OBJECTIVE_REPEAT_PRIZE,
} from '../../src/game/objective';
import { levelConfig } from '../../src/game/levels';

describe('objetivo con premio', () => {
  it('primer completado limpio: base + parejas del nivel', () => {
    // niveles 1..5: 4, 5, 6, 8, 10 parejas → 14, 15, 16, 18, 20 perlas
    expect(cleanObjectivePrize(4, true)).toBe(OBJECTIVE_BASE + 4);
    expect(cleanObjectivePrize(10, true)).toBe(OBJECTIVE_BASE + 10);
  });

  it('premio crece con la dificultad del nivel (parejas)', () => {
    const prizes = [1, 5, 10, 20, 40].map((lv) =>
      cleanObjectivePrize(levelConfig(lv).pairs, true),
    );
    for (let i = 1; i < prizes.length; i++) {
      expect(prizes[i]).toBeGreaterThanOrEqual(prizes[i - 1]);
    }
  });

  it('repetición limpia: premio plano anti-farming, independiente de las parejas', () => {
    expect(cleanObjectivePrize(4, false)).toBe(OBJECTIVE_REPEAT_PRIZE);
    expect(cleanObjectivePrize(12, false)).toBe(OBJECTIVE_REPEAT_PRIZE);
    expect(cleanObjectivePrize(12, false)).toBeLessThan(cleanObjectivePrize(12, true));
  });

  it('valores degenerados: nunca menos de base+1 en el primer limpio', () => {
    expect(cleanObjectivePrize(0, true)).toBe(OBJECTIVE_BASE + 1);
    expect(cleanObjectivePrize(0, false)).toBe(OBJECTIVE_REPEAT_PRIZE);
  });
});
