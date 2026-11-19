import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { THEMES } from '../../src/themes/themes';

/**
 * Integridad de los assets temáticos (v24): cada tema del catálogo debe traer
 * su mascota ilustrada y su set completo de 10 iconos (5 nav + 3 boosters +
 * corazón + estrella). Si mañana se añade un tema, este test exige sus assets.
 */

const ICONS = [
  'nav-minigames', 'nav-shop', 'nav-map', 'nav-album', 'nav-library',
  'booster-fan', 'booster-hint', 'booster-hammer', 'heart', 'star',
];

describe('Assets de temas', () => {
  for (const theme of THEMES) {
    it(`${theme.id}: mascota + ${ICONS.length} iconos presentes en public/`, () => {
      expect(existsSync(`public/images/themes/mascot-${theme.id}.webp`)).toBe(true);
      for (const icon of ICONS) {
        expect(existsSync(`public/images/themes/icons/${theme.id}/${icon}.png`)).toBe(true);
      }
    });
  }

  it('historieta de bienvenida: las 4 viñetas de Meitian presentes en public/', () => {
    for (let n = 1; n <= 4; n++) {
      expect(existsSync(`public/images/intro/intro-${n}.webp`)).toBe(true);
    }
  });

  it('la moneda (Perla) NO tiene variante por tema: es el ancla de marca', () => {
    // Si alguien "tematiza" la perla, este test lo impide (decisión de CEO).
    expect(existsSync('public/images/themes/icons/cielo/pearl.png')).toBe(false);
    expect(existsSync('src/components/Pearl.tsx')).toBe(true);
  });
});
