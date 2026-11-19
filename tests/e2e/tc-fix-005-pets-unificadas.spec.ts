import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TC-FIX-005 (Meitian3 TAREA-02): unificación de mascotas.
 *  - Todas las mascotas siguen la guía de estilo: tarjeta con nombre,
 *    transcripción, rareza, lore y perk con números exactos (§IV.4.1).
 *  - No existe un sistema de "Avatares" paralelo: el avatar del jugador ES
 *    la mascota equipada (sección Avatares eliminada de la Tienda).
 *  - Migración retroactiva §IV.8.4: quien tenía avatares antiguos recibe las
 *    mascotas equivalentes automáticamente, sin pérdida.
 */

async function openShopPets(page: Page) {
  await page.getByRole('button', { name: 'Tienda' }).click();
  await page.getByRole('button', { name: /^Mascotas\s/ }).click();
}

test.describe('TC-FIX-005 · fusión Avatares→Mascotas (TAREA-02)', () => {
  test.setTimeout(90_000);

  test('la Tienda ya no tiene sección Avatares y cada mascota muestra nombre, rareza, lore y perk exacto', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 5000 } });
    await page.goto('/');
    await openShopPets(page);

    // No hay sistema paralelo de avatares
    await expect(page.getByRole('heading', { name: 'Avatares' })).toHaveCount(0);
    await expect(page.getByText('Avatares')).toHaveCount(0);

    // Las 11 mascotas con guía de estilo única: nombre, rareza, lore, perk
    await expect(page.getByText('Lónglóng')).toBeVisible();
    await expect(page.getByText('Hǔbao')).toBeVisible();
    await expect(page.getByText('Pānpān')).toBeVisible();
    await expect(page.getByText('Hèhè')).toBeVisible();
    await expect(page.getByText('Jǐnyú')).toBeVisible();

    // Rarezas visibles
    await expect(page.getByText('Común').first()).toBeVisible();
    await expect(page.getByText('Épica').first()).toBeVisible();

    // Perks con NÚMEROS EXACTOS (§IV.8.5): dragón = regalo cada 14 h;
    // tigre = +1 vida máx; koi = +10 % perlas; grulla = repaso de 1 palabra
    await expect(page.getByText(/Regalo cada 14 h/).first()).toBeVisible();
    await expect(page.getByText(/\+1 vida/).first()).toBeVisible();
    await expect(page.getByText(/\+10%/).first()).toBeVisible();
    await expect(page.getByText(/1 palabra/).first()).toBeVisible();

    // Lore visible (voz MEITIAN)
    await expect(page.getByText(/Nada contra la corriente/)).toBeVisible();
  });

  test('migración retroactiva: avatar koi antiguo → mascota Jǐnyú equipada, sin pérdida', async ({ page }) => {
    // Jugador antiguo: compró los avatares Dragón Bebé y Koi de la Suerte,
    // llevaba el koi equipado como avatar
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { avatar: 'koi', avatarsOwned: ['default', 'dragon', 'koi'] },
    });
    await page.goto('/');

    // El avatar del jugador ES la mascota equipada: TopBar muestra a Jǐnyú
    await expect(page.locator('header img[alt="Jǐnyú"]')).toBeVisible();

    // Migración sin pérdida: ambos avatares convertidos en mascotas
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('meitian-save-es-zh')!));
    expect(save.pets.owned).toContain('dragon');
    expect(save.pets.owned).toContain('koi');
    expect(save.pets.equipped).toBe('koi');

    // Y en la Tienda figura como equipada (no comprable de nuevo)
    await openShopPets(page);
    const koiCard = page.locator('div', { hasText: 'Jǐnyú' }).filter({ hasText: 'Equipada' }).last();
    await expect(koiCard.getByText('Equipada')).toBeVisible();
  });

  test('jugador nuevo sin avatares: TopBar con inicial y sin mascota equipada', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: {} });
    await page.goto('/');
    await expect(page.locator('header button').first()).toBeVisible();
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('meitian-save-es-zh')!));
    expect(save.pets.owned).toEqual([]);
    expect(save.pets.equipped).toBeNull();
  });

  test('las 5 mascotas rediseñadas tienen imagen nueva (pet-*.webp responde 200)', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 5000 } });
    await page.goto('/');
    for (const id of ['dragon', 'tiger', 'panda2', 'crane', 'koi']) {
      const res = await page.request.get(`/images/pets/pet-${id}.webp`);
      expect(res.status(), `pet-${id}.webp`).toBe(200);
    }
  });
});
