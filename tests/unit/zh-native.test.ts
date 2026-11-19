import { describe, it, expect } from 'vitest';
import { ALL_WORDS, wMeaning, wGrammar, wExample, wTarget } from '../../src/data/vocabulary';
import { STRINGS, type Lang } from '../../src/i18n/translations';
import { LANGS, langCode } from '../../src/i18n';
import { NATIVE_LANGS, TARGET_LANGS } from '../../src/game/levels';

/**
 * Fase 5 — Chino como lengua materna (dirección inversa zh→X).
 * El contenido del juego es chino-céntrico: para un nativo chino el "significado"
 * es el propio hanzi y la ficha objetivo muestra la palabra en el idioma destino.
 */
describe('Chino como lengua materna', () => {
  it('wMeaning devuelve el hanzi para TODAS las palabras (nativo zh)', () => {
    for (const w of ALL_WORDS) {
      expect(wMeaning(w, 'zh'), `wMeaning(${w.id}, zh)`).toBe(w.hanzi);
    }
  });

  it('wGrammar usa el puente en inglés para nativo zh (nunca vacío)', () => {
    for (const w of ALL_WORDS) {
      const g = wGrammar(w, 'zh');
      expect(g.length, `wGrammar(${w.id}, zh)`).toBeGreaterThan(0);
      // Si existe gramática inglesa, es la que se muestra
      if (w.i18n?.en?.grammar) expect(g).toBe(w.i18n.en.grammar);
    }
  });

  it('wExample devuelve la frase china original para nativo zh', () => {
    for (const w of ALL_WORDS) {
      expect(wExample(w, 'zh'), `wExample(${w.id}, zh)`).toBe(w.example.zh);
    }
  });

  it('tablero zh→es: ficha objetivo en español, ficha significado en hanzi (nunca iguales)', () => {
    for (const w of ALL_WORDS) {
      const target = wTarget(w, 'es');     // lo que se escucha y se toca primero
      const native = wMeaning(w, 'zh');    // su traducción para el nativo chino
      expect(target, `wTarget(${w.id}, es)`).toBe(w.meaning);
      expect(native).toBe(w.hanzi);
      expect(target).not.toBe(native);
    }
  });

  it('tablero zh→en: ficha objetivo en inglés', () => {
    const withEn = ALL_WORDS.filter((w) => w.i18n?.en?.meaning);
    expect(withEn.length).toBeGreaterThan(0);
    for (const w of withEn) {
      expect(wTarget(w, 'en')).toBe(w.i18n!.en!.meaning);
      expect(wMeaning(w, 'zh')).toBe(w.hanzi);
    }
  });

  it('paridad total de claves UI: zh cubre exactamente las mismas que es', () => {
    const esKeys = Object.keys(STRINGS.es);
    const zhKeys = Object.keys(STRINGS.zh);
    expect(zhKeys.length).toBe(esKeys.length);
    for (const k of esKeys) {
      const v = STRINGS.zh[k];
      expect(v, `STRINGS.zh[${k}]`).toBeTruthy();
      // TC-FIX-003: strings simples u objetos de plural CLDR con 'other'
      if (typeof v === 'string') expect(v.length).toBeGreaterThan(0);
      else expect(typeof v.other === 'string' && v.other.length > 0, `STRINGS.zh[${k}].other`).toBe(true);
    }
  });

  it('zh está registrado en LANGS, langCode y NATIVE_LANGS', () => {
    expect(LANGS).toContain('zh');
    expect(langCode('zh')).toBe('zh');
    expect(langCode('中文')).toBe('zh');
    expect(langCode('Chinese')).toBe('zh');
    expect(langCode('zhongwen')).toBe('zh');
    expect(langCode('Chino')).toBe('zh');
    const nat = NATIVE_LANGS.find((l) => l.code === 'zh');
    expect(nat).toBeTruthy();
    expect(nat!.name).toBe('中文');
  });

  it('un nativo zh puede aprender cualquier idioma destino distinto de zh', () => {
    const targets = TARGET_LANGS.filter((l) => l.code !== 'zh').map((l) => l.code);
    expect(targets.length).toBeGreaterThanOrEqual(8);
    for (const t of targets) {
      // el tablero siempre tiene texto objetivo no vacío
      for (const w of ALL_WORDS.slice(0, 50)) {
        expect(wTarget(w, t).length, `wTarget(${w.id}, ${t})`).toBeGreaterThan(0);
      }
    }
  });

  it('los nombres y lore de las 11 mascotas existen en zh (TAREA-02: avatares fusionados)', async () => {
    const { STRINGS } = await import('../../src/i18n/translations');
    const { PETS } = await import('../../src/game/pets');
    const zh = STRINGS['zh' as Lang];
    for (const p of PETS) {
      expect(zh[`pet.name.${p.id}`], `pet.name.${p.id} en zh`).toBeTruthy();
      expect(zh[`pet.lore.${p.id}`], `pet.lore.${p.id} en zh`).toBeTruthy();
    }
  });
});
