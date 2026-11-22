import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { THEMES } from '../../src/themes/themes';

/**
 * Guardián del upgrade visual del tablero: TODO tema del catálogo debe
 * decorar las fichas (.match-tile), no solo el fondo de página. Nació del
 * hueco detectado en 2026-11: solo Cielo tenía fichas temáticas y los 5
 * temas comprables dejaban el tablero genérico blanco.
 * Los legacy (biblioteca/neon) están archivados y no son obligatorios.
 */

const css = readFileSync('src/index.css', 'utf8');

describe('Fichas temáticas del tablero', () => {
  for (const theme of THEMES) {
    describe(`tema ${theme.id}`, () => {
      it('decora la ficha base (fondo + borde propios)', () => {
        expect(css).toContain(`html[data-theme="${theme.id}"] .match-tile:not(.match-tile-sel)`);
      });
      it('distingue la ficha de lengua nativa', () => {
        expect(css).toContain(`html[data-theme="${theme.id}"] .match-tile-native:not(.match-tile-sel)`);
      });
      it('tiene símbolos de esquina rotando por posición (4)', () => {
        for (const n of ['4n+1', '4n+2', '4n+3', '4n+4']) {
          expect(css).toContain(`html[data-theme="${theme.id}"] .match-tile:nth-child(${n})::after`);
        }
      });
      it('mantiene el contraste AA del pinyin (tonos 1-4 y neutro)', () => {
        for (const tone of ['tone-1', 'tone-2', 'tone-3', 'tone-4', 'tone-0']) {
          expect(css).toContain(`html[data-theme="${theme.id}"] .match-tile .${tone}`);
        }
      });
    });
  }
});
