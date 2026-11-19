import { describe, it, expect } from 'vitest';
import { ALL_WORDS, wMeaning, wGrammar, wExample } from '../../src/data/vocabulary';
import { STRINGS } from '../../src/i18n/translations';
import { englishHits } from '../helpers';
import { spanishHits } from '../spanish-guard';

/**
 * TEST 3 (unidad) — Localización ESTRICTA de la Biblioteca.
 * Barrido completo del vocabulario: con lengua materna Alemán, NINGÚN texto de
 * ayuda/gramática/ejemplo puede contener palabras en inglés NI en español
 * (cero filtraciones, ni por traducción errónea ni por fallback).
 * Con Italiano se valida la ausencia de inglés (el español comparte léxico
 * con el italiano y haría el guardián poco fiable).
 */
describe.each([
  { lang: 'de' as const, name: 'Alemán', guardEs: true },
  { lang: 'it' as const, name: 'Italiano', guardEs: false },
])('Biblioteca 100% lengua materna: $name', ({ lang, guardEs }) => {
  it('significado, gramática y ejemplo de TODAS las palabras sin filtraciones', () => {
    const failures: string[] = [];
    for (const w of ALL_WORDS) {
      const fields: Array<[string, string]> = [
        ['meaning', wMeaning(w, lang)],
        ['grammar', wGrammar(w, lang)],
        ['example', wExample(w, lang)],
      ];
      for (const [field, text] of fields) {
        const en = [...new Set(englishHits(text))];
        if (en.length > 0) {
          failures.push(`${w.id}.${field} (${lang}) EN: [${en.join(', ')}] en "${text.slice(0, 90)}…"`);
        }
        if (guardEs) {
          const es = [...new Set(spanishHits(text))];
          if (es.length > 0) {
            failures.push(`${w.id}.${field} (${lang}) ES: [${es.join(', ')}] en "${text.slice(0, 90)}…"`);
          }
        }
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('los textos de la interfaz de la Biblioteca tampoco contienen filtraciones', () => {
    const libKeys = Object.keys(STRINGS[lang]).filter(
      (k) => k.startsWith('lib.') || k.startsWith('nav.') || k.startsWith('common.'),
    );
    expect(libKeys.length).toBeGreaterThan(0);
    const failures: string[] = [];
    for (const key of libKeys) {
      const raw = STRINGS[lang][key];
      const text = typeof raw === 'string' ? raw : Object.values(raw).join(' ');
      const en = [...new Set(englishHits(text))];
      if (en.length > 0) failures.push(`${key} (${lang}) EN: [${en.join(', ')}] en "${text}"`);
      if (guardEs) {
        const es = [...new Set(spanishHits(text))];
        if (es.length > 0) failures.push(`${key} (${lang}) ES: [${es.join(', ')}] en "${text}"`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
});
