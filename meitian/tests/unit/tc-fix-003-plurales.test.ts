import { describe, it, expect } from 'vitest';
import { translate, LANGS, type Lang } from '../../src/i18n/index';
import { STRINGS } from '../../src/i18n/translations';

/**
 * TC-FIX-003 (Meitian3 BUG-03): los contadores renderizan gramaticalmente
 * correctos en cada idioma de lanzamiento (reglas de plural CLDR vía
 * Intl.PluralRules). Caso origen: "Repaso diario: 1 palabras".
 */

describe('TC-FIX-003 · pluralización CLDR de contadores', () => {
  it('es: "Repaso diario" singular/plural correcto (el bug original)', () => {
    expect(translate('es', 'pet.perk.repaso_diario', { n: 1 })).toBe('Repaso diario: 1 palabra');
    expect(translate('es', 'pet.perk.repaso_diario', { n: 0 })).toBe('Repaso diario: 0 palabras');
    expect(translate('es', 'pet.perk.repaso_diario', { n: 2 })).toBe('Repaso diario: 2 palabras');
    expect(translate('es', 'pet.perk.repaso_diario', { n: 15 })).toBe('Repaso diario: 15 palabras');
  });

  it('es: perlas / vidas / jugadas / veces en singular y plural', () => {
    expect(translate('es', 'match.winCoins', { n: 1 })).toBe('+1 perla');
    expect(translate('es', 'match.winCoins', { n: 40 })).toBe('+40 perlas');
    expect(translate('es', 'lives.some', { n: 1 })).toBe('Te queda 1 vida');
    expect(translate('es', 'lives.some', { n: 4 })).toBe('Te quedan 4 vidas');
    expect(translate('es', 'match.introMoves', { n: 1 })).toBe('Tienes 1 jugada');
    expect(translate('es', 'ghost.plays', { n: 1 })).toBe('Jugado 1 vez');
    expect(translate('es', 'ghost.plays', { n: 7 })).toBe('Jugado 7 veces');
  });

  it('ru: categorías one/few/many (1 слово · 2 слова · 5 слов)', () => {
    expect(translate('ru', 'lib.count', { n: 1 })).toBe('1 слово');
    expect(translate('ru', 'lib.count', { n: 2 })).toBe('2 слова');
    expect(translate('ru', 'lib.count', { n: 5 })).toBe('5 слов');
    expect(translate('ru', 'lib.count', { n: 21 })).toBe('21 слово');
  });

  it('ar: zero/one/two/few/many', () => {
    expect(translate('ar', 'lib.count', { n: 1 })).toBe('كلمة واحدة');
    expect(translate('ar', 'lib.count', { n: 2 })).toBe('كلمتان');
    expect(translate('ar', 'lib.count', { n: 3 })).toBe('3 كلمات');
    expect(translate('ar', 'lib.count', { n: 11 })).toBe('11 كلمة');
  });

  it('zh/en/de: formas invariantes o one/other según corresponda', () => {
    expect(translate('zh', 'lib.count', { n: 1 })).toBe('1个单词');
    expect(translate('zh', 'lib.count', { n: 5 })).toBe('5个单词');
    expect(translate('en', 'match.introPairs', { n: 1 })).toContain('1 word');
    expect(translate('en', 'match.introPairs', { n: 5 })).toContain('5 words');
    expect(translate('de', 'match.winCoins', { n: 1 })).toBe('+1 Perle');
    expect(translate('de', 'match.winCoins', { n: 9 })).toBe('+9 Perlen');
  });

  it('los objetos de plurales NUNCA dejan {n} sin resolver en ninguna lengua', () => {
    for (const lang of LANGS) {
      for (const [k, v] of Object.entries(STRINGS[lang as Lang])) {
        if (typeof v === 'string') continue;
        for (const n of [0, 1, 2, 3, 5, 11, 21, 100]) {
          const out = translate(lang as Lang, k, { n, m: 2, score: '1:00' });
          expect(out, `${lang}[${k}] n=${n}`).not.toContain('{n}');
          expect(out, `${lang}[${k}] no vacío n=${n}`).not.toBe(k);
        }
      }
    }
  });

  it('translate() sin vars en clave plural: usa n=0 y no rompe', () => {
    const out = translate('es', 'lib.count');
    expect(out).toContain('palabras');
  });
});
