import { test } from '@playwright/test';
import { seedApp, pairKey } from '../helpers';

/** Captura visual del tablero tras el rediseño de colores (revisión manual). */
test('captura: tablero nivel 11 con colores unificados', async ({ page }) => {
  await seedApp(page, { native: 'es', target: 'en', progress: { maxLevel: 11 } });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nivel 11', exact: true }).click();
  await page.getByRole('button', { name: /¡Jugar!/ }).click();
  await page.waitForSelector('.tile-3d');
  // Simula un toque (foco) y una selección para ver los estados
  const tiles = page.locator('.tile-3d');
  await tiles.nth(0).click();
  await tiles.nth(5).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/board-new-colors.png', fullPage: true });
});
