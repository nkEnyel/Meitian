import { describe, it, expect } from 'vitest';
import {
  buildPrompt, needsRefill, parseGeneratedLines, pickFromPool, POOL_REFILL_THRESHOLD,
} from '../../api/elephant/lines';
import { ELEPHANT_CONTEXTS } from '../../contracts/elephant';

/** Lógica pura del Elefante con personalidad (sin red ni BD). */
describe('Elefante: parseo de frases generadas', () => {
  it('limpia numeración, viñetas y comillas', () => {
    const raw = [
      '1. "¡Hola, valiente!"',
      '2) ¿Me retas? 🐘',
      '- Trompa arriba.',
      '•  Voy en serio…  ',
      '«Sin miedo»',
    ].join('\n');
    expect(parseGeneratedLines(raw)).toEqual([
      '¡Hola, valiente!',
      '¿Me retas? 🐘',
      'Trompa arriba.',
      'Voy en serio…',
      'Sin miedo',
    ]);
  });

  it('descarta líneas demasiado cortas o largas y deduplica sin distinguir mayúsculas', () => {
    const raw = ['ok', '  ', 'Una frase correcta.', 'UNA FRASE CORRECTA.', 'x'.repeat(141)].join('\n');
    expect(parseGeneratedLines(raw)).toEqual(['Una frase correcta.']);
  });

  it('como máximo 8 frases por generación', () => {
    const raw = Array.from({ length: 12 }, (_, i) => `Frase número ${i + 1}.`).join('\n');
    expect(parseGeneratedLines(raw)).toHaveLength(8);
  });
});

describe('Elefante: selección desde la pool', () => {
  it('pool vacía → null (el cliente usa el fallback estático)', () => {
    expect(pickFromPool([])).toBeNull();
  });

  it('pool con una frase la devuelve siempre', () => {
    expect(pickFromPool(['única'], Math.random)).toBe('única');
  });

  it('evita repetir la última frase servida cuando hay variedad', () => {
    const pool = ['a', 'b', 'c'];
    for (let i = 0; i < 20; i++) {
      expect(pickFromPool(pool, Math.random, 'b')).not.toBe('b');
    }
  });

  it('respeta los límites del generador aleatorio', () => {
    expect(pickFromPool(['a', 'b', 'c'], () => 0)).toBe('a');
    expect(pickFromPool(['a', 'b', 'c'], () => 0.9999)).toBe('c');
  });
});

describe('Elefante: prompt y umbral de regeneración', () => {
  it('el prompt pide la lengua materna del jugador', () => {
    expect(buildPrompt('start', 'es')).toContain('Spanish');
    expect(buildPrompt('lose', 'zh')).toContain('Simplified Chinese');
    expect(buildPrompt('win', 'ar')).toContain('Arabic');
  });

  it('cada contexto produce un prompt distinto', () => {
    const prompts = ELEPHANT_CONTEXTS.map((c) => buildPrompt(c, 'en'));
    expect(new Set(prompts).size).toBe(ELEPHANT_CONTEXTS.length);
  });

  it('regenera solo cuando la pool escasea', () => {
    expect(needsRefill(POOL_REFILL_THRESHOLD - 1)).toBe(true);
    expect(needsRefill(POOL_REFILL_THRESHOLD)).toBe(false);
    expect(needsRefill(0)).toBe(true);
  });
});
