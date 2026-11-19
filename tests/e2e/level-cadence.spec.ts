import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TEST 2 — Cadencia de niveles (10 y 15).
 * Avanzar por la Ruta de la Sabiduría: nivel 10 → modal "Desafío del Elefante";
 * nivel 15 → "Boss Stage de Hielo Profundo" con su tutorial obligatorio;
 * nivel 30 → colisión de eventos = "Doble Boss del Elefante".
 */
test.describe('Cadencia de la Ruta de la Sabiduría', () => {
  test('nivel 10: salta el modal del Desafío del Elefante', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 10 } });
    await page.goto('/');

    await page.getByRole('button', { name: 'Nivel 10', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: '¡Desafío del Elefante!' }),
    ).toBeVisible();
  });

  test('nivel 15: Boss Stage de Hielo Profundo con tutorial obligatorio', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 15, seenBosses: [] } });
    await page.goto('/');

    await page.getByRole('button', { name: 'Nivel 15', exact: true }).click();

    // Tutorial de la nueva mecánica de boss
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('¡Nueva mecánica de Boss!')).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Hielo Profundo' })).toBeVisible();
    await expect(
      dialog.getByText(/doble de fichas congeladas/i),
    ).toBeVisible();
    // El tutorial explica la mecánica de hielo
    await expect(dialog.getByText(/rompe el hielo|romper el hielo/i).first()).toBeVisible();
  });

  test('nivel 30 (colisión 10/15): Doble Boss del Elefante', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 30, seenBosses: ['deepIce'] } });
    await page.goto('/');

    await page.getByRole('button', { name: 'Nivel 30', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: '¡Doble Boss del Elefante!' }),
    ).toBeVisible();
  });

  test('nivel 11 (ni 10 ni 15): entra directo al tablero, sin modal especial', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 15, seenBosses: ['deepIce'] } });
    await page.goto('/');

    await page.getByRole('button', { name: 'Nivel 11', exact: true }).click();

    // HUD de partida visible…
    await expect(page.getByRole('button', { name: 'Al mapa' })).toBeVisible();
    // …y ningún modal de evento
    await expect(page.getByRole('heading', { name: '¡Desafío del Elefante!' })).toHaveCount(0);
    await expect(page.getByText('¡Nueva mecánica de Boss!')).toHaveCount(0);
  });
});
