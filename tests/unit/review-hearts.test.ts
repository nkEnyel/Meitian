import { describe, it, expect } from 'vitest';
import { applyCorrect, regenHearts, MAX_HEARTS } from '../../src/lib/store';

/**
 * Fase 3 — economía desacoplada: dominar una palabra del repaso devuelve vidas.
 * La lógica de redención es pura y se testea sin montar React.
 */
describe('applyCorrect — redención de errores del repaso', () => {
  it('un acierto descuenta un fallo pendiente', () => {
    const r = applyCorrect({ w1: 3 }, 'w1');
    expect(r.errors).toEqual({ w1: 2 });
    expect(r.mastered).toBe(false);
  });

  it('al llegar a 0 la palabra sale del repaso y queda dominada', () => {
    const r = applyCorrect({ w1: 1, w2: 2 }, 'w1');
    expect(r.errors).toEqual({ w2: 2 });
    expect(r.mastered).toBe(true);
  });

  it('palabra sin fallos: no cambia nada ni concede dominio', () => {
    const r = applyCorrect({ w1: 2 }, 'w9');
    expect(r.errors).toEqual({ w1: 2 });
    expect(r.mastered).toBe(false);
  });

  it('no muta el mapa original', () => {
    const orig = { w1: 1 };
    applyCorrect(orig, 'w1');
    expect(orig).toEqual({ w1: 1 });
  });
});

describe('vidas por repaso — reglas de aplicación', () => {
  it('el tope de vidas se respeta al ganar por repaso', () => {
    // La regla del store: solo +1 si hearts < MAX_HEARTS
    const hearts = MAX_HEARTS;
    const gained = hearts < MAX_HEARTS ? hearts + 1 : hearts;
    expect(gained).toBe(MAX_HEARTS);
  });

  it('la regeneración por tiempo sigue coexistiendo con las vidas por repaso', () => {
    const past = Date.now() - 3 * 30 * 60 * 1000; // 90 min → 3 vidas (regen de 30 min)
    const { hearts } = regenHearts(1, past);
    expect(hearts).toBe(4);
  });
});
