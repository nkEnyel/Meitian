import { test, expect } from '@playwright/test';
import { seedApp, englishHits } from '../helpers';
import { spanishHits } from '../spanish-guard';

/**
 * TEST 3 — Localización ESTRICTA de la Biblioteca y lengua materna.
 * Con lengua materna Alemán: gramática, descripciones de uso y títulos se
 * renderizan en alemán y NO existen cadenas sueltas en inglés NI en español
 * (cero filtraciones). Con Italiano: cero filtraciones de inglés.
 */
const LIB_WORDS = ['nihao', 'xiexie', 'zaijian', 'wo', 'ni', 'ta'];

for (const { lang, label, guardEs } of [
  { lang: 'de', label: 'Alemán', guardEs: true },
  { lang: 'it', label: 'Italiano', guardEs: false },
] as const) {
  test.describe(`Biblioteca con lengua materna: ${label}`, () => {
    test('textos de ayuda y gramática sin filtraciones', async ({ page }) => {
      await seedApp(page, {
        native: lang,
        target: 'zh',
        progress: {
          library: LIB_WORDS,
          tricky: ['nihao'],
          errors: { nihao: 3, wo: 1 },
        },
      });
      await page.goto('/');

      // Abrir la Biblioteca desde la barra de navegación
      await page.getByRole('button', { name: /bibliot|librer/i }).click();
      await expect(page.getByRole('tab', { name: /bibliot|librer/i })).toBeVisible();

      const check = (text: string, where: string) => {
        const en = [...new Set(englishHits(text))];
        expect(en, `${where}: filtración de INGLÉS (${lang}): ${en.join(', ')}`).toEqual([]);
        if (guardEs) {
          const es = [...new Set(spanishHits(text))];
          expect(es, `${where}: filtración de ESPAÑOL (${lang}): ${es.join(', ')}\n---\n${text.slice(0, 400)}`).toEqual([]);
        }
      };

      // 1. Interfaz de la pantalla (pestañas, contadores, estados)
      check(await page.locator('body').innerText(), 'Interfaz de Biblioteca');

      // 2. Pestaña de Repaso Inteligente (errores) — también localizada
      await page.getByRole('tab', { name: /repaso|wiederhol|ripasso/i }).click();
      check(await page.locator('body').innerText(), 'Pestaña de Repaso');

      // 3. Ficha de detalle de cada palabra: significado, gramática y ejemplo
      await page.getByRole('tab', { name: /bibliot|librer/i }).click();
      for (const wordId of LIB_WORDS.slice(0, 3)) {
        await page.locator(`[data-word-id="${wordId}"]`).first().click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        // El pinyin es romanización del idioma meta (chino), no una filtración:
        // se excluye del análisis mediante el marcador data-pinyin.
        const detailText = await dialog.evaluate((el) => {
          const clone = el.cloneNode(true) as HTMLElement;
          clone.querySelectorAll('[data-pinyin]').forEach((n) => n.remove());
          return clone.textContent ?? '';
        });
        check(detailText, `Ficha de "${wordId}"`);
        await dialog.getByRole('button', { name: /schließen|chiudi|cerrar|close/i }).click();
      }
    });
  });
}
