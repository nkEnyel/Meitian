import { test } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * Captura visual (revisión manual): el tablero con cada uno de los 6 temas
 * del catálogo. Verifica que las fichas juegan con el tema equipado
 * (fondo, borde, símbolo de esquina), no solo la página.
 * Las capturas se guardan en /tmp/themed-tiles/<tema>.png.
 */
const THEME_IDS = ['cielo', 'playa', 'dolce', 'sakura', 'caramelo', 'mares'] as const;

for (const theme of THEME_IDS) {
  test(`captura: tablero nivel 11 con tema ${theme}`, async ({ page }) => {
    await seedApp(page, {
      native: 'es',
      target: 'en',
      progress: { maxLevel: 11, theme, themesOwned: ['cielo', theme] },
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Nivel 11', exact: true }).click();
    await page.getByRole('button', { name: /¡Jugar!/ }).click();
    await page.waitForSelector('.tile-3d');
    // Una selección para ver el estado match-tile-sel con el tema
    await page.locator('.tile-3d').nth(0).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `/tmp/themed-tiles/${theme}.png`, fullPage: true });
  });
}
