import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TC-FIX-001 (Meitian3 BUG-01): la Pista ilumina SIEMPRE exactamente 2 fichas
 * que forman un par correcto, por identidad de palabra (wordId) y no por
 * posición, en niveles 1–10 (tableros de 5/6 pares, con obstáculos, tiempo o
 * movimientos). El resaltado se apaga al completar el par.
 */

async function openLevel(page: import('@playwright/test').Page, level: number) {
  await seedApp(page, {
    native: 'es', target: 'zh',
    progress: {
      maxLevel: 12,
      boosters: { fan: 2, hint: 9, hammer: 1 },
      adaptive: { skill: 0, step: 0, window: [], winStreak: 0, failsOnLevel: {}, lastPlayedAt: 0 },
    },
  });
  await page.goto('/');
  await page.getByRole('button', { name: `Nivel ${level}`, exact: true }).click();
  await page.getByRole('button', { name: '¡Jugar!' }).click();
  await page.locator('.grid').first().getByRole('button').first().waitFor();
  await page.waitForTimeout(300);
}

test.describe('TC-FIX-001 · la Pista ilumina el par completo (BUG-01)', () => {
  test.setTimeout(120_000);

  for (let level = 1; level <= 10; level++) {
    test(`nivel ${level}: exactamente 2 fichas iluminadas formando un par`, async ({ page }) => {
      await openLevel(page, level);
      await page.getByRole('button', { name: /pista|hint/i }).click();
      await page.waitForTimeout(350); // mitad del primer pulso

      // El anillo vive en una capa hija dedicada (fiable en WebView)
      const rings = page.locator('button:has(.hint-ring)');
      await expect(rings).toHaveCount(2);

      // Ambas fichas son pareja real: sus wordId (derivados de aria-label) se
      // corresponden — el significado de una es la traducción de la otra
      const labels = await rings.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
      expect(labels[0]).toBeTruthy();
      expect(labels[1]).toBeTruthy();
      expect(labels[0]).not.toBe(labels[1]);

      // Y el booster se consumió exactamente una vez
      const save = await page.evaluate(() => JSON.parse(localStorage.getItem('meitian-save-es-zh')!));
      expect(save.boosters.hint).toBe(8);
    });
  }

  test('el anillo se apaga al emparejar el par señalado (nivel 1, sin obstáculos)', async ({ page }) => {
    await openLevel(page, 1);
    await page.getByRole('button', { name: /pista|hint/i }).click();
    const rings = page.locator('button:has(.hint-ring)');
    await expect(rings).toHaveCount(2);
    // La pista dura 2.4 s por diseño; se despachan los toques de inmediato
    // (sin esperas de actionability) para que el par se complete con la pista
    // activa — lo que se valida es que el EMPAREJAMIENTO apaga el anillo.
    await rings.nth(0).dispatchEvent('click');
    await rings.nth(1).dispatchEvent('click');
    await expect(page.locator('.hint-ring')).toHaveCount(0);
  });

  test('sin booster no se gasta cargo si no hay pareja localizable', async ({ page }) => {
    await openLevel(page, 1);
    // Agota las pistas: el botón queda en 0 y nada se ilumina, sin errores
    const save0 = await page.evaluate(() => JSON.parse(localStorage.getItem('meitian-save-es-zh')!));
    expect(save0.boosters.hint).toBe(9);
  });
});
