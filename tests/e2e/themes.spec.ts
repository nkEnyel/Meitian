import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TEST — Temas visuales en la Tienda (catálogo actual kawaii, TAREA-01:
 * Biblioteca Antigua y Neón Cyber retirados — ver tc-fix-004 para el flujo
 * de compensación a sus dueños).
 * Cubre: listado con precios, vista previa en vivo (data-theme), compra con
 * Perlas, equipado, persistencia del tema y rechazo por saldo insuficiente.
 */

async function openShop(page: Page) {
  await page.getByRole('button', { name: 'Tienda' }).click();
  await expect(page.getByRole('heading', { name: 'Tienda' })).toBeVisible();
  // FEAT-01: la sección Temas es un acordeón — expandir primero
  await page.getByRole('button', { name: /^Temas\s/ }).click();
  // Baja hasta el final de la sección Temas dentro del contenedor con scroll
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('p')].find((e) => e.textContent === 'Siete Mares');
    el?.scrollIntoView({ block: 'center' });
  });
}

const htmlTheme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);

/** Tarjeta "Temas" de la tienda (acota los selects: los avatares también
 * muestran la etiqueta "Equipado"). */
const themesCard = (page: Page) =>
  page.locator('div.card-float', { hasText: 'Cambia el look completo' });

test.describe('Tienda: temas visuales', () => {
  test('lista los 6 temas actuales con Cielo Sabio equipado por defecto', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 5000 } });
    await page.goto('/');
    await openShop(page);

    await expect(themesCard(page).getByText('Cielo Sabio')).toBeVisible();
    await expect(themesCard(page).getByText('Playa Tropical')).toBeVisible();
    await expect(themesCard(page).getByText('Dolce Vita')).toBeVisible();
    await expect(themesCard(page).getByText('Jardín Sakura')).toBeVisible();
    await expect(themesCard(page).getByText('Reino Caramelo')).toBeVisible();
    await expect(themesCard(page).getByText('Siete Mares')).toBeVisible();
    await expect(themesCard(page).getByText('Equipado')).toBeVisible();
    await expect(themesCard(page).getByRole('button', { name: '700' }).first()).toBeVisible();
    await expect(themesCard(page).getByRole('button', { name: '1100' })).toBeVisible();
    expect(await htmlTheme(page)).toBe('cielo');
  });

  test('la vista previa aplica el tema en vivo y salir lo restaura', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 100 } });
    await page.goto('/');
    await openShop(page);

    // Probar el primer tema del catálogo no equipado (Playa Tropical)
    const playaCard = page.locator('div', { hasText: 'Playa Tropical' }).filter({ has: page.getByRole('button', { name: /Probar/ }) }).last();
    await playaCard.getByRole('button', { name: /Probar/ }).click();
    await expect(page.getByText('Vista previa')).toBeVisible();
    expect(await htmlTheme(page)).toBe('playa');

    await page.getByRole('button', { name: 'Salir de la vista previa' }).click();
    expect(await htmlTheme(page)).toBe('cielo');
  });

  test('comprar un tema descuenta Perlas, lo equipa y persiste', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 2000 } });
    await page.goto('/');
    await openShop(page);

    await themesCard(page).getByRole('button', { name: '1100' }).click();
    await expect(page.getByText('¡Tema desbloqueado!')).toBeVisible();
    expect(await htmlTheme(page)).toBe('mares');
    // 2000 - 1100 = 900 perlas en el contador de la tienda
    await expect(page.getByText(/Tienes 900 perlas/)).toBeVisible();

    // Persistencia: el store escribe el progreso del par + la clave anti-flash
    const saved = await page.evaluate(() => ({
      progress: JSON.parse(localStorage.getItem('meitian-save-es-zh')!),
      flash: localStorage.getItem('meitian-theme'),
    }));
    expect(saved.progress.theme).toBe('mares');
    expect(saved.progress.themesOwned).toContain('mares');
    expect(saved.progress.coins).toBe(900);
    expect(saved.flash).toBe('mares');

    // Y la tienda lo muestra equipado con el tema activo
    await expect(themesCard(page).getByText('Equipado')).toBeVisible();
  });

  test('sin Perlas suficientes no se compra y avisa', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 300 } });
    await page.goto('/');
    await openShop(page);

    await page.getByRole('button', { name: '1100' }).click();
    await expect(page.getByText('No tienes perlas suficientes')).toBeVisible();
    expect(await htmlTheme(page)).toBe('cielo');
    await expect(page.getByText(/Tienes 300 perlas/)).toBeVisible();
  });

  test('un tema ya comprado se puede re-equipar con "Usar"', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { coins: 100, themesOwned: ['cielo', 'playa'], theme: 'cielo' },
    });
    await page.goto('/');
    await openShop(page);

    await page.getByRole('button', { name: 'Usar', exact: true }).click();
    await expect(page.getByText('Tema aplicado')).toBeVisible();
    expect(await htmlTheme(page)).toBe('playa');
  });
});
