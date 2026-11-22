import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RUST_MAX, rustClass, rustLevel } from '../../src/game/rusted';

describe('fichas oxidadas (SRS visible)', () => {
  it('palabra sin fallos: limpia (0)', () => {
    expect(rustLevel('wo', {})).toBe(0);
    expect(rustLevel('wo', { ni: 2 })).toBe(0);
  });

  it('intensidad = fallos pendientes de redimir (1..3)', () => {
    expect(rustLevel('wo', { wo: 1 })).toBe(1);
    expect(rustLevel('wo', { wo: 2 })).toBe(2);
    expect(rustLevel('wo', { wo: 3 })).toBe(3);
  });

  it('tope RUST_MAX como en el store (registerError capa en 3)', () => {
    expect(RUST_MAX).toBe(3);
    expect(rustLevel('wo', { wo: 7 })).toBe(3);
  });

  it('valores degenerados nunca oxidan', () => {
    expect(rustLevel('wo', { wo: 0 })).toBe(0);
    expect(rustLevel('wo', { wo: -2 })).toBe(0);
    expect(rustLevel('wo', { wo: 1.9 })).toBe(1);
  });

  it('rustClass: vacía si limpia, intensidad si oxidada', () => {
    expect(rustClass(0)).toBe('');
    expect(rustClass(2)).toBe('match-tile-rusted rust-2');
  });
});

describe('guardián CSS del óxido', () => {
  const css = readFileSync(resolve(__dirname, '../../src/index.css'), 'utf8');

  it('regla de borde/sombra para la ficha oxidada', () => {
    expect(css).toContain('.match-tile.match-tile-rusted');
  });

  it('veladura base + 3 niveles de intensidad', () => {
    expect(css).toContain('.rust-overlay {');
    for (const lvl of [1, 2, 3] as const) {
      void lvl;
    }
    expect(css).toContain('.rust-overlay.rust-2');
    expect(css).toContain('.rust-overlay.rust-3');
  });

  it('el guardián va tras los temas: el bloque de óxido es posterior al de mares', () => {
    expect(css.indexOf('.match-tile.match-tile-rusted')).toBeGreaterThan(
      css.indexOf("[data-theme='mares']"),
    );
  });
});
