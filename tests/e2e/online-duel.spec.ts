import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TEST 7 — Duelo Online (entrada y degradación elegante).
 * El flujo realtime se cubre en integración ws (tests/unit/duel-ws.test.ts);
 * aquí se verifica la entrada desde Minijuegos y el comportamiento sin sesión:
 * la app pide cuenta en vez de romperse.
 */
test.describe('Duelo Online: entrada', () => {
  test('tarjeta ONLINE en Minijuegos abre el lobby y pide cuenta sin sesión', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');

    await page.getByRole('navigation').getByRole('button', { name: 'Minijuegos' }).click();
    const card = page.getByRole('button', { name: 'Duelo Online' });
    await expect(card).toBeVisible();
    await expect(card.getByText('ONLINE', { exact: true })).toBeVisible();
    await card.click();

    // Lobby: sin sesión activa pide cuenta (el botón de crear sala no aparece)
    await expect(page.getByRole('heading', { name: 'Duelo Online' })).toBeVisible();
    await expect(page.getByText(/Inicia sesión con tu correo/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Ir a mi cuenta/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Crear sala' })).toHaveCount(0);

    // El botón de cuenta abre el modal de registro/login
    await page.getByRole('button', { name: /Ir a mi cuenta/i }).click();
    await expect(page.getByRole('dialog').getByText(/Correo electrónico/i)).toBeVisible();
  });
});
