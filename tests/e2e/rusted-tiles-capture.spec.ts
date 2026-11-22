import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * Captura visual (revisión manual) de las fichas oxidadas:
 * nivel 10 (Desafío al Elefante), cuyo tablero se construye desde la
 * Biblioteca de Repaso. Sembramos 3 palabras con 1, 2 y 3 fallos
 * pendientes → se ven las 3 intensidades de óxido a la vez.
 * La captura se guarda en /tmp/rusted/board.png.
 */
test('captura: fichas oxidadas en el Desafío (3 intensidades)', async ({ page }) => {
  await seedApp(page, {
    native: 'es',
    target: 'en',
    progress: {
      maxLevel: 10,
      theme: 'cielo',
      themesOwned: ['cielo'],
      errors: { wo: 1, ni: 2, ta: 3 }, // fallos por redimir → óxido 1/2/3
    },
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nivel 10', exact: true }).click();
  await page.getByRole('button', { name: /¡Jugar!/ }).click();
  await page.waitForSelector('.tile-3d');

  // Las 3 intensidades presentes, en ficha de destino y nativa (2 por nivel)
  for (const lvl of [1, 2, 3]) {
    await expect(page.getByTestId(`tile-rust-${lvl}`)).toHaveCount(2);
  }
  await expect(page.locator('.rust-overlay').first()).toBeVisible();
  await page.screenshot({ path: '/tmp/rusted/board.png', fullPage: true });
});
