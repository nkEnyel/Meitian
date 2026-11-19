import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';
import { STRINGS } from '../../src/i18n/translations';

// Espejo de LANGS (src/i18n/index arrastra la store → JSON import no soportado aquí)
const LANGS = ['es', 'en', 'it', 'pt', 'fr', 'de', 'ru', 'ar', 'zh'] as const;

/**
 * QA-LOCALIZACIÓN · TC-LANG-001 — barrido por pantalla en las 9 lenguas.
 * Criterio 4 del documento QA: «toda pantalla visible en TODAS las lenguas de
 * lanzamiento», sin claves crudas (pet.name.x), sin placeholders ({n}) y con
 * dirección RTL correcta en árabe.
 */

// Claves que aparecen como texto visible en cada lengua (muestra representativa
// por pantalla: mapa, tienda, biblioteca, minijuegos, álbum).
const SCREEN_PROBE: Record<string, string[]> = {
  map: ['lobby.calendar'],
  shop: ['shop.pets', 'pet.adopt'],
  library: ['nav.library'],
  minigames: ['nav.minigames'],
  album: ['nav.album'],
};

/** Claves crudas visibles: dos o más segmentos con punto (pet.giftIn…). */
const RAW_KEY_RE = /\b[a-z][a-z0-9]*(?:\.[a-z0-9]+)+\b/g;
/** Tokens legítimos con puntos que no son claves i18n. */
const RAW_KEY_WHITELIST = /^(v\d|www\.|meitian\.app|.*@.*)$/i;

async function scanScreen(page: Page, lang: string, screen: string) {
  const text = await page.evaluate(() => document.body.innerText);
  const rawKeys = [...text.matchAll(RAW_KEY_RE)]
    .map((m) => m[0])
    .filter((tok) => !RAW_KEY_WHITELIST.test(tok) && !/^\d/.test(tok));
  expect(rawKeys, `[${lang}/${screen}] claves crudas visibles`).toEqual([]);
  const placeholders = text.match(/\{[a-zA-Z]+\}/g) ?? [];
  expect(placeholders, `[${lang}/${screen}] placeholders sin resolver`).toEqual([]);
}

test.describe('QA-LOCALIZACIÓN · barrido ×9 lenguas', () => {
  test.setTimeout(120_000);

  for (const lang of LANGS) {
    test(`${lang}: mapa, tienda, biblioteca, minijuegos y álbum sin claves crudas`, async ({ page }) => {
      await seedApp(page, { native: lang, target: 'zh', progress: { maxLevel: 8, coins: 2000 } });
      await page.goto('/');
      await page.waitForTimeout(400);

      // RTL solo para árabe (§localización)
      const dir = await page.evaluate(() => document.documentElement.dir);
      expect(dir, `dir en ${lang}`).toBe(lang === 'ar' ? 'rtl' : 'ltr');
      const docLang = await page.evaluate(() => document.documentElement.lang);
      expect(docLang, `lang en ${lang}`).toBe(lang);

      // Mapa (home)
      await scanScreen(page, lang, 'map');
      await expect(page.getByRole('button', { name: String(STRINGS[lang]['lobby.calendar']) })).toBeVisible();

      // Resto de pestañas: la BottomNav es fija (minijuegos, tienda, mapa, álbum, biblioteca)
      const nav = page.locator('nav button');
      const tabOrder = ['minigames', 'shop', 'album', 'library'] as const; // map ya visitado
      for (const tab of tabOrder) {
        const idx = { minigames: 0, shop: 1, map: 2, album: 3, library: 4 }[tab];
        await nav.nth(idx).click();
        await page.waitForTimeout(350);
        await scanScreen(page, lang, tab);
        // Sonda: texto traducido de la propia pestaña presente
        const probe = SCREEN_PROBE[tab]?.[0];
        if (probe) {
          const txt = await page.evaluate(() => document.body.innerText);
          expect(txt, `[${lang}/${tab}] falta ${probe}`).toContain(String(STRINGS[lang][probe]).split('·')[0].trim().slice(0, 12));
        }
      }
    });
  }
});
