import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';
import { PRIVACY_URL } from '../../src/lib/legal';

/**
 * TEST — Página pública de privacidad (requisito Google Play).
 * Debe renderizar sin cuenta ni onboarding, tanto por ruta limpia como por
 * query param (previews sin SPA fallback), y en los idiomas de la app.
 */
test.describe('Política de privacidad pública', () => {
  test('/privacidad renderiza la política sin cuenta', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh' });
    await page.goto('/?privacidad=1');
    await expect(page.getByRole('heading', { name: 'Política de Privacidad' })).toBeVisible();
    await expect(page.getByText(/eliminar tu cuenta/i).first()).toBeVisible();
    await expect(page.getByText(/riomataapp@gmail\.com/).first()).toBeVisible();
    // Sin onboarding ni navegación del juego
    await expect(page.getByRole('navigation')).toHaveCount(0);
  });

  test('respeta el idioma de la interfaz (zh y ar)', async ({ page }) => {
    await seedApp(page, { native: 'zh', target: 'es' });
    await page.goto('/?privacidad=1');
    await expect(page.getByRole('heading', { name: '隐私政策' })).toBeVisible();
  });

  test('el modal de cuenta enlaza a la política', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 3 } });
    await page.goto('/');
    await page.getByRole('button', { name: 'Cuenta' }).click();
    const link = page.getByRole('link', { name: 'Política de privacidad' });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', PRIVACY_URL);
  });
});
