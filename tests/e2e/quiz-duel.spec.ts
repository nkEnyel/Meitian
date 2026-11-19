import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TEST — Duelo Relámpago (quiz 1v1 PvP, Fase 3; antes llamado «Duelo del Elefante»).
 * El flujo realtime se cubre en tests/unit/quiz-rooms.test.ts (máquina de
 * estados pura); aquí se verifica la entrada desde Minijuegos, la petición
 * de cuenta sin sesión y la pista de vidas-por-repaso en la Biblioteca.
 */
test.describe('Duelo Relámpago: entrada', () => {
  test('tarjeta 1 VS 1 en Minijuegos abre el lobby y pide cuenta sin sesión', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');

    await page.getByRole('navigation').getByRole('button', { name: 'Minijuegos' }).click();
    const card = page.getByRole('button', { name: 'Duelo Relámpago' });
    await expect(card).toBeVisible();
    await expect(card.getByText('1 VS 1', { exact: true })).toBeVisible();
    await card.click();

    // Lobby: sin sesión pide cuenta (no hay botón de crear sala)
    await expect(page.getByRole('heading', { name: 'Duelo Relámpago' })).toBeVisible();
    await expect(page.getByText(/Inicia sesión con tu correo/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Ir a mi cuenta/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Crear sala' })).toHaveCount(0);
  });

  test('la pestaña de repaso muestra la pista de vidas por repaso', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { maxLevel: 5, errors: { nihao: 2 }, library: ['nihao'] },
    });
    await page.goto('/');

    await page.getByRole('navigation').getByRole('button', { name: 'Biblioteca' }).click();
    await page.getByRole('tab', { name: /Repaso/i }).click();
    await expect(page.getByText(/Domina palabras del repaso para ganar vidas/i)).toBeVisible();
    // La palabra con errores aparece en la parrilla de repaso
    await expect(page.locator('[data-word-id="nihao"]')).toBeVisible();
  });
});
