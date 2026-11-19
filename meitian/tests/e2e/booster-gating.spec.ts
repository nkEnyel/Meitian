import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TEST 5 — Gating de boosters por stage (feedback de QA en dispositivo).
 * Regla: cada booster se habilita SOLO a partir del stage que lo introduce:
 *   · Pista     → nivel 3 (tutorial 3 la exige)
 *   · Martillo  → nivel 5 (tutorial 5 lo regala)
 *   · Ventilador → nivel 6 (primer nivel post-tutorial)
 * Antes de ese stage, el booster aparece bloqueado (candado + "NvX") y no
 * responde al toque. Además: la Pista DEBE iluminar visiblemente la pareja.
 */

async function enterLevel(page: Page, level: number) {
  await page.getByRole('button', { name: `Nivel ${level}`, exact: true }).click();
  await page.getByRole('button', { name: '¡Jugar!' }).click();
  await expect(page.getByRole('button', { name: /Ventilador/ })).toBeVisible();
}

test.describe('Boosters: habilitación por stage', () => {
  test('nivel 2: los 3 boosters bloqueados con su nivel de desbloqueo', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 2 } });
    await page.goto('/');
    await enterLevel(page, 2);

    const fan = page.getByRole('button', { name: /Ventilador · Se desbloquea en el nivel 6/ });
    const hint = page.getByRole('button', { name: /Pista · Se desbloquea en el nivel 3/ });
    const hammer = page.getByRole('button', { name: /Martillo · Se desbloquea en el nivel 5/ });
    await expect(fan).toBeDisabled();
    await expect(hint).toBeDisabled();
    await expect(hammer).toBeDisabled();
    // Insignia "NvX" en lugar del contador
    await expect(fan.getByText('Nv6')).toBeVisible();
    await expect(hint.getByText('Nv3')).toBeVisible();
    await expect(hammer.getByText('Nv5')).toBeVisible();
  });

  test('nivel 3: la Pista se habilita (el stage la exige) y el resto sigue bloqueado', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 3 } });
    await page.goto('/');
    await enterLevel(page, 3);

    await expect(page.getByRole('button', { name: 'Pista', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: /Ventilador · / })).toBeDisabled();
    await expect(page.getByRole('button', { name: /Martillo · / })).toBeDisabled();
  });

  test('nivel 3: al usar la Pista se ILUMINA una pareja correcta', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 3 } });
    await page.goto('/');
    await enterLevel(page, 3);

    await expect(page.locator('.anim-hint')).toHaveCount(0);
    await page.getByRole('button', { name: 'Pista', exact: true }).click();
    // Dos fichas (hanzi + traducción) brillan con el anillo de pista
    await expect(page.locator('.anim-hint')).toHaveCount(2);
  });

  test('nivel 5: Martillo habilitado; Ventilador aún bloqueado', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');
    await enterLevel(page, 5);

    await expect(page.getByRole('button', { name: 'Pista', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Martillo', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: /Ventilador · / })).toBeDisabled();
  });

  test('nivel 6+: los 3 boosters habilitados con sus contadores', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 6 } });
    await page.goto('/');
    await enterLevel(page, 6);

    await expect(page.getByRole('button', { name: 'Ventilador', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Pista', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Martillo', exact: true })).toBeEnabled();
    // Nada de insignias de bloqueo
    await expect(page.getByText(/^Nv[356]$/)).toHaveCount(0);
  });
});
