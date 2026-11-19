import { describe, it, expect } from 'vitest';
import { STRINGS } from '../../src/i18n/translations';
import { LANGS, translate, type Lang } from '../../src/i18n/index';

/**
 * QA-LOCALIZACIÓN — paridad estática de las 9 lenguas de lanzamiento.
 * Criterio del documento QA: ninguna pantalla puede mostrar claves crudas,
 * placeholders sin resolver ni texto en otro idioma (fallback silencioso a es).
 * Regla especial: traducción incorrecta = P0.
 */

/** Extrae las variables {nombre} (sin duplicar) de una cadena o de TODAS las
 * formas de un plural. */
const varsOf = (v: string | Record<string, string>) =>
  [...new Set(
    [...(typeof v === 'string' ? v : Object.values(v).join(' ')).matchAll(/\{([a-zA-Z]+)\}/g)]
      .map((m) => m[1]),
  )].sort();

const CLDR_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];

/** Texto de todas las formas (strings simples = una sola). */
const formsOf = (v: string | Record<string, string>): string[] =>
  typeof v === 'string' ? [v] : Object.values(v);

describe('QA-LOCALIZACIÓN · paridad de claves ×9 lenguas', () => {
  const esKeys = Object.keys(STRINGS.es).sort();

  for (const lang of LANGS) {
    it(`${lang}: cubre exactamente las ${esKeys.length} claves de es (sin fallback silencioso)`, () => {
      const keys = Object.keys(STRINGS[lang as Lang]).sort();
      const missing = esKeys.filter((k) => !(k in STRINGS[lang as Lang]));
      const extra = keys.filter((k) => !(k in STRINGS.es));
      expect(missing, `claves ausentes en ${lang}`).toEqual([]);
      expect(extra, `claves huérfanas en ${lang}`).toEqual([]);
      expect(keys.length).toBe(esKeys.length);
    });

    it(`${lang}: ninguna traducción vacía ni placeholder roto`, () => {
      for (const k of esKeys) {
        const v = STRINGS[lang as Lang][k];
        // mismas variables que la fuente (agregando formas de plural):
        // si falta {n}, el usuario vería "{n}" literal
        expect(varsOf(v), `${lang}[${k}] variables`).toEqual(varsOf(STRINGS.es[k]));
        for (const f of formsOf(v)) {
          expect(f.trim().length, `${lang}[${k}] forma vacía`).toBeGreaterThan(0);
        }
      }
    });

    it(`${lang}: los objetos de plurales son CLDR-válidos (other presente, formas conocidas, mismas vars en cada forma)`, () => {
      for (const k of esKeys) {
        const v = STRINGS[lang as Lang][k];
        if (typeof v === 'string') continue;
        const forms = Object.keys(v);
        expect(forms, `${lang}[${k}] sin 'other'`).toContain('other');
        for (const f of forms) {
          expect(CLDR_FORMS, `${lang}[${k}] forma desconocida '${f}'`).toContain(f);
        }
        const base = varsOf(v.other as string);
        for (const f of forms) {
          // cada forma puede usar IGUAL o MENOS variables que el agregado (p. ej. ar 'one' sin número)
          const fv = varsOf((v as Record<string, string>)[f]);
          expect(fv.every((x) => base.includes(x)), `${lang}[${k}].${f} vars fuera del conjunto`).toBe(true);
        }
      }
    });

    it(`${lang}: translate() nunca devuelve la clave cruda para claves conocidas`, () => {
      for (const k of esKeys) {
        expect(translate(lang as Lang, k), `${lang}[${k}]`).not.toBe(k);
      }
    });
  }

  it('translate() interpola variables en todas las lenguas', () => {
    for (const lang of LANGS) {
      const s = translate(lang as Lang, 'pet.bondPts', { n: 42 });
      expect(s).toContain('42');
      expect(s).not.toContain('{n}');
    }
  });
});
