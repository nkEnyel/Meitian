import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TC-FIX-006 (Meitian3 FEAT-01): «Temas» y «Mascotas» son secciones acordeón.
 * Verifica: cabecera siempre visible con título/cantidad/preview, exclusividad
 * (una abierta a la vez), animación 250–300 ms, chevron rotatorio, estado
 * persistente entre sesiones, aria-expanded y área de toque ≥ 48 px.
 */

const ACC_KEY = 'meitian-ui-shop-acc';

async function openShop(page: Page) {
  await seedApp(page, {
    native: 'es', target: 'zh',
    progress: { coins: 5000, themesOwned: ['cielo', 'playa'], theme: 'cielo' },
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Tienda' }).click();
}

const themesHeader = (page: Page) => page.getByRole('button', { name: /^Temas\s/ });
const petsHeader = (page: Page) => page.getByRole('button', { name: /^Mascotas\s/ });
/** Altura real del cuerpo del acordeón (0 cuando está colapsado: 0fr + overflow). */
const accHeight = (page: Page, id: string) =>
  page.locator(`#acc-${id}`).evaluate((el) => el.getBoundingClientRect().height);

test.describe('TC-FIX-006 · acordeones de Tienda (FEAT-01)', () => {
  test.setTimeout(90_000);

  test('cabeceras visibles con contenido colapsado, exclusividad y persistencia', async ({ page }) => {
    await openShop(page);

    // 1) Cabeceras siempre visibles, colapsadas por defecto, con aria-expanded
    await expect(themesHeader(page)).toBeVisible();
    await expect(petsHeader(page)).toBeVisible();
    await expect(themesHeader(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(petsHeader(page)).toHaveAttribute('aria-expanded', 'false');
    // …con cantidad y preview mini en la cabecera (6 temas actuales, TAREA-01)
    await expect(themesHeader(page)).toContainText('6');
    expect(await themesHeader(page).locator('img').count()).toBeGreaterThan(0);
    // Contenido colapsado: el cuerpo queda a altura 0 (0fr + overflow hidden)
    await expect.poll(() => accHeight(page, 'themes')).toBe(0);
    await expect.poll(() => accHeight(page, 'pets')).toBe(0);

    // 2) Área de toque ≥ 48 px en ambas cabeceras
    for (const h of [themesHeader(page), petsHeader(page)]) {
      const box = await h.boundingBox();
      expect(box!.height, 'cabecera < 48 px').toBeGreaterThanOrEqual(48);
    }

    // 3) Animación 250–300 ms declarada en el cuerpo del acordeón
    const dur = await page.locator('#acc-themes').evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(dur)).toBeGreaterThanOrEqual(0.25);
    expect(parseFloat(dur)).toBeLessThanOrEqual(0.3);

    // 4) Abrir Temas: aria-expanded=true, chevron rota, cuerpo con altura real
    await themesHeader(page).click();
    await expect(themesHeader(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(themesHeader(page).locator('svg').last()).toHaveClass(/rotate-180/);
    await expect(page.locator('img[alt="Playa Tropical"]')).toBeVisible();
    await expect.poll(() => accHeight(page, 'themes')).toBeGreaterThan(100); // espera al fin de la animación (280 ms)

    // 5) Exclusividad: abrir Mascotas colapsa Temas
    await petsHeader(page).click();
    await expect(petsHeader(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(themesHeader(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('button', { name: /Adoptar/ }).first()).toBeVisible();
    await expect.poll(() => accHeight(page, 'themes')).toBe(0);
    await expect.poll(() => accHeight(page, 'pets')).toBeGreaterThan(100);

    // 6) Persistencia: cerrar y reabrir la app (página nueva del mismo
    //    contexto = mismo dispositivo; seedApp limpia storage en page 1, así
    //    que la reapertura se hace en una página sin script de sembrado)
    const page2 = await page.context().newPage();
    await page2.goto('/');
    await page2.getByRole('button', { name: 'Tienda' }).click();
    await expect(petsHeader(page2)).toHaveAttribute('aria-expanded', 'true');
    await expect(themesHeader(page2)).toHaveAttribute('aria-expanded', 'false');
    const saved = await page2.evaluate((k) => localStorage.getItem(k), ACC_KEY);
    expect(saved).toBe('pets');

    // 7) Colapsar todo también persiste
    await petsHeader(page2).click();
    await expect(petsHeader(page2)).toHaveAttribute('aria-expanded', 'false');
    const page3 = await page.context().newPage();
    await page3.goto('/');
    await page3.getByRole('button', { name: 'Tienda' }).click();
    await expect(petsHeader(page3)).toHaveAttribute('aria-expanded', 'false');
    await expect(themesHeader(page3)).toHaveAttribute('aria-expanded', 'false');
  });

  test('«Probar 10s»: vista previa con cuenta atrás que se revierte sola', async ({ page }) => {
    await openShop(page);
    await themesHeader(page).click();

    // Equipar Cielo (ya equipado por defecto) y probar un tema NO comprado
    const dolceCard = page.locator('img[alt="Dolce Vita"]').locator('xpath=..');
    await dolceCard.getByRole('button', { name: /Probar/ }).click();

    // Vista previa activa con cuenta atrás visible
    await expect(page.getByText(/Vista previa/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dolce');

    // A los ~10 s se revierte sola al tema equipado
    await expect(page.getByText(/Vista previa/)).toBeHidden({ timeout: 12_000 });
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('cielo');
    // Y no se compró nada
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('meitian-save-es-zh')!));
    expect(save.themesOwned).not.toContain('dolce');
    expect(save.coins).toBe(5000);
  });
});
