import { describe, it, expect } from 'vitest';
import { THEMES, THEME_BY_ID, THEME_DEFAULT, isThemeId, isLegacyTheme, applyTheme } from '../../src/themes/themes';
import { LEGACY_THEMES, LEGACY_THEME_BY_ID } from '../../src/themes/_archived/legacyThemes';

/**
 * Catálogo de temas visuales: integridad de ids, precios en Perlas y
 * aplicación del atributo data-theme (con stub de document en node).
 * TAREA-01 (Meitian3): catálogo actual = 6 temas kawaii; «biblioteca» y
 * «neon» retirados a _archived (conservados por sus dueños, no comprables).
 */

describe('Catálogo de temas', () => {
  it('hay 6 temas actuales con ids únicos (1 gratis + 5 del doc Temas UI)', () => {
    expect(THEMES).toHaveLength(6);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(6);
  });

  it('los temas legacy NO están en el catálogo de la Tienda', () => {
    expect(THEMES.some((t) => t.id === 'biblioteca')).toBe(false);
    expect(THEMES.some((t) => t.id === 'neon')).toBe(false);
    expect(isLegacyTheme('biblioteca')).toBe(true);
    expect(isLegacyTheme('neon')).toBe(true);
    expect(isLegacyTheme('cielo')).toBe(false);
    expect(LEGACY_THEMES).toHaveLength(2);
  });

  it('el tema por defecto es gratuito y existe', () => {
    expect(THEME_BY_ID[THEME_DEFAULT]).toBeDefined();
    expect(THEME_BY_ID[THEME_DEFAULT].price).toBe(0);
  });

  it('los precios siguen la tabla de economía del doc Temas UI (§8)', () => {
    // Playa/Dolce = primera compra accesible (700); Sakura/Caramelo raros (900);
    // Siete Mares épico (1100). Legacy archivados: Biblioteca 1200, Neón 1500.
    const expected: Record<string, number> = {
      cielo: 0, playa: 700, dolce: 700, sakura: 900, caramelo: 900, mares: 1100,
    };
    for (const t of THEMES) {
      expect(t.price, `precio de ${t.id}`).toBe(expected[t.id]);
    }
    expect(LEGACY_THEME_BY_ID['biblioteca'].price).toBe(1200);
    expect(LEGACY_THEME_BY_ID['neon'].price).toBe(1500);
  });

  it('cada tema tiene imagen de vista previa bajo /images/themes/', () => {
    for (const t of THEMES) {
      expect(t.preview).toMatch(/^\/images\/themes\/.+\.(jpg|png|webp)$/);
    }
  });

  it('isThemeId valida ids del catálogo Y de los legacy (dueños conservan su tema)', () => {
    expect(isThemeId('cielo')).toBe(true);
    expect(isThemeId('neon')).toBe(true);
    expect(isThemeId('biblioteca')).toBe(true);
    expect(isThemeId('hacker')).toBe(false);
    expect(isThemeId('')).toBe(false);
  });
});

describe('applyTheme', () => {
  it('escribe data-theme en <html> y cae al default con ids inválidos', () => {
    const dataset: Record<string, string> = {};
    const original = (globalThis as Record<string, unknown>).document;
    (globalThis as Record<string, unknown>).document = { documentElement: { dataset } };
    try {
      applyTheme('biblioteca');
      expect(dataset.theme).toBe('biblioteca');
      applyTheme('no-existe');
      expect(dataset.theme).toBe(THEME_DEFAULT);
    } finally {
      if (original === undefined) delete (globalThis as Record<string, unknown>).document;
      else (globalThis as Record<string, unknown>).document = original;
    }
  });

  it('fuerza el repintado (bug WebView v22): toca opacity de <body> y la restaura por rAF', () => {
    const dataset: Record<string, string> = {};
    const style: Record<string, string> = {};
    const rafQueue: Array<(t: number) => void> = [];
    const g = globalThis as Record<string, unknown>;
    const originalDoc = g.document;
    const originalRaf = g.requestAnimationFrame;
    g.document = { documentElement: { dataset, offsetHeight: 800 }, body: { style } };
    g.requestAnimationFrame = (cb: (t: number) => void) => { rafQueue.push(cb); return rafQueue.length; };
    try {
      applyTheme('neon');
      expect(dataset.theme).toBe('neon');
      expect(style.opacity).toBe('0.99'); // kick de composición aplicado
      while (rafQueue.length) rafQueue.shift()!(0); // drena los dos frames anidados
      expect(style.opacity).toBe(''); // y se restaura: nada queda "atascado"
    } finally {
      if (originalDoc === undefined) delete g.document; else g.document = originalDoc;
      if (originalRaf === undefined) delete g.requestAnimationFrame; else g.requestAnimationFrame = originalRaf;
    }
  });
});
