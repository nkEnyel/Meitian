import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TEST 6 — Duelo del Elefante (carrera de velocidad vs Elefante Sabio, IA).
 * Carrera de velocidad sobre el mismo tablero con sabotajes que interrumpen
 * al rival: congelar, niebla y terremoto. Base del futuro PvP online.
 */

test.describe('Duelo del Elefante', () => {
  test('entrada destacada en Minijuegos: intro, tablero y panel del rival', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');

    // Tarjeta destacada en el hub de Minijuegos
    await page.getByRole('navigation').getByRole('button', { name: 'Minijuegos' }).click();
    await page.getByRole('button', { name: 'Duelo del Elefante' }).click();
    await expect(page.getByRole('heading', { name: 'Duelo del Elefante' })).toBeVisible();
    await expect(page.getByText(/contra el Elefante Sabio/i)).toBeVisible();

    // Arranca el duelo: 16 fichas (8 parejas) + panel del rival + sabotajes al 0%
    await page.getByRole('button', { name: '¡Al duelo!' }).click();
    await expect(page.getByTestId('duel-board').getByRole('button')).toHaveCount(16);
    await expect(page.getByTestId('duel-rival-panel')).toBeVisible();
    for (const sab of ['Congelar', 'Niebla', 'Terremoto']) {
      await expect(page.getByRole('button', { name: sab })).toBeDisabled();
    }
  });

  test('cada match carga el sabotaje; a los 4 matches se habilitan los 3 sabotajes', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');
    await page.getByRole('navigation').getByRole('button', { name: 'Minijuegos' }).click();
    await page.getByRole('button', { name: 'Duelo del Elefante' }).click();
    await page.getByRole('button', { name: '¡Al duelo!' }).click();

    // Empareja 4 parejas agrupando las fichas por data-word-id
    for (let pair = 0; pair < 4; pair++) {
      const unmatched = page.locator('[data-kind="target"]:not([disabled])');
      const wordId = await unmatched.first().getAttribute('data-word-id');
      await page.locator(`[data-word-id="${wordId}"][data-kind="target"]`).click();
      await page.locator(`[data-word-id="${wordId}"][data-kind="native"]`).click();
    }
    await expect(page.getByText('100%')).toBeVisible();
    for (const sab of ['Congelar', 'Niebla', 'Terremoto']) {
      await expect(page.getByRole('button', { name: sab })).toBeEnabled();
    }

    // Congelar interrumpe al rival: se consume la carga y avisa en el registro
    await page.getByRole('button', { name: 'Congelar' }).click();
    await expect(page.getByRole('status')).toHaveText(/Congelaste al rival/i);
    await expect(page.getByText('0%')).toBeVisible();
    await expect(page.getByText(/Rival detenido por tu sabotaje/i)).toBeVisible();
  });

  test('Niebla se aplica SOBRE el rival: panel nublado, retrocede y tu tablero intacto', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');
    await page.getByRole('navigation').getByRole('button', { name: 'Minijuegos' }).click();
    await page.getByRole('button', { name: 'Duelo del Elefante' }).click();
    await page.getByRole('button', { name: '¡Al duelo!' }).click();

    // Carga el sabotaje con 4 matches
    for (let pair = 0; pair < 4; pair++) {
      const unmatched = page.locator('[data-kind="target"]:not([disabled])');
      const wordId = await unmatched.first().getAttribute('data-word-id');
      await page.locator(`[data-word-id="${wordId}"][data-kind="target"]`).click();
      await page.locator(`[data-word-id="${wordId}"][data-kind="native"]`).click();
    }
    await expect(page.getByText('100%')).toBeVisible();

    // Espera a que el rival tenga al menos 1 pareja para poder ver el retroceso
    const rivalCount = page.getByTestId('duel-rival-panel').getByText(/^\d+\/8$/);
    await expect(rivalCount).not.toHaveText('0/8', { timeout: 15000 });
    const before = parseInt((await rivalCount.textContent())!.split('/')[0], 10);

    // Al lanzar Niebla: el RIVAL se nubla (indicador + registro), NO el jugador
    await page.getByRole('button', { name: 'Niebla' }).click();
    await expect(page.getByTestId('duel-rival-fog')).toBeVisible();
    await expect(page.getByRole('status')).toHaveText(/Nublaste al rival/i);
    await expect(rivalCount).toHaveText(`${Math.max(0, before - 1)}/8`);

    // El tablero del jugador NO se nubla con su propio sabotaje
    await expect(page.getByTestId('duel-board').locator('.blur-sm')).toHaveCount(0);
  });

  test('ganar las 8 parejas antes que el rival da victoria, estrellas y perlas', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');
    await page.getByRole('navigation').getByRole('button', { name: 'Minijuegos' }).click();
    await page.getByRole('button', { name: 'Duelo del Elefante' }).click();
    await page.getByRole('button', { name: '¡Al duelo!' }).click();

    // El jugador empareja las 8 parejas a máxima velocidad (el rival tarda ~3s/pareja)
    for (let pair = 0; pair < 8; pair++) {
      const unmatched = page.locator('[data-kind="target"]:not([disabled])');
      const wordId = await unmatched.first().getAttribute('data-word-id');
      await page.locator(`[data-word-id="${wordId}"][data-kind="target"]`).click();
      await page.locator(`[data-word-id="${wordId}"][data-kind="native"]`).click();
    }

    await expect(page.getByRole('heading', { name: '¡Victoria aplastante!' })).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(/\+\d+ Perlas/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Revancha' })).toBeVisible();

    // Revancha reinicia el tablero completo
    await page.getByRole('button', { name: 'Revancha' }).click();
    await expect(page.getByTestId('duel-board').getByRole('button')).toHaveCount(16);
  });
});
