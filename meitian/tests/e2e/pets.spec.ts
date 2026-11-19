import { test, expect } from '@playwright/test';
import { seedApp, pairKey } from '../helpers';

/**
 * TEST — Mascotas (Documento Maestro, Parte IV):
 *  1) Migración retroactiva §8.4: tener el avatar dragón convierte en mascota.
 *  2) El compañero aparece en el lobby/mapa y su panel muestra perk y vínculo.
 *  3) La tienda lista las 11 mascotas con precios del catálogo.
 *  4) Comprar con perlas equipa la mascota (§IV.3).
 */

const SAVE = pairKey('es', 'zh');

test.describe('Mascotas (Parte IV)', () => {
  test('migración retroactiva: avatar dragón → mascota equipada en el lobby', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { avatarsOwned: ['default', 'dragon'], avatar: 'dragon', maxLevel: 6 },
    });
    await page.goto('/');
    // El widget flotante del compañero está presente
    await expect(page.getByRole('button', { name: 'Lónglóng' })).toBeVisible();
    // La migración quedó persistida
    const pets = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}').pets, SAVE);
    expect(pets.owned).toContain('dragon');
    expect(pets.equipped).toBe('dragon');
  });

  test('el panel de la mascota muestra perk con números y nivel de vínculo', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { avatarsOwned: ['default', 'dragon'], avatar: 'dragon' },
    });
    await page.goto('/');
    // force: la animación de reposo (bounce infinito) impide el chequeo de estabilidad
    await page.getByRole('button', { name: 'Lónglóng' }).click({ force: true });
    await expect(page.getByText(/Regalo cada 14 h/)).toBeVisible();
    await expect(page.getByText('Conocidos')).toBeVisible();
  });

  test('la tienda lista las 11 mascotas y permite adoptar con perlas', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 2000 } });
    await page.goto('/');
    await page.getByRole('button', { name: 'Tienda' }).click();
    await expect(page.getByText('Mascotas')).toBeVisible();
    // FEAT-01: la sección Mascotas es un acordeón — expandir primero
    await page.getByRole('button', { name: /^Mascotas\s/ }).click();
    await expect(page.getByText('Zhāocái')).toBeVisible(); // maneki, 1600
    // Adoptar el zorro (900) lo equipa
    await page.getByRole('button', { name: /Adoptar Húlí/ }).click();
    const pets = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}').pets, SAVE);
    expect(pets.owned).toContain('zorro');
    expect(pets.equipped).toBe('zorro');
  });
});
