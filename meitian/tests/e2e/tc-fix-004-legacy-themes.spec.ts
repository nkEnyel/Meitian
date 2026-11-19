import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TC-FIX-004 (Meitian3 TAREA-01): los temas legacy («Biblioteca Antigua» y
 * «Neón Cyber», generación fantasía oscura / cyberpunk) se retiran de la
 * Tienda; nadie pierde un tema comprado sin compensación (cambio gratis a
 * tema actual de igual o menor precio, o reembolso 100 % en perlas); todo
 * queda en el log auditable; los assets legacy no se cargan en builds nuevos.
 */

const AUDIT_KEY = 'meitian-audit-log';

async function openShopWithThemes(page: Page) {
  await page.getByRole('button', { name: 'Tienda' }).click();
  await page.getByRole('button', { name: /^Temas\s/ }).click();
}

test.describe('TC-FIX-004 · retirada de temas legacy (TAREA-01)', () => {
  test.setTimeout(90_000);

  test('la Tienda solo muestra el catálogo actual y no precarga assets legacy', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requestsPush(requests, r.url()));
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 5000 } });
    await page.goto('/');
    await openShopWithThemes(page);

    // Los 6 temas actuales sí; los legacy NO aparecen en la Tienda
    for (const name of ['Cielo Sabio', 'Playa Tropical', 'Dolce Vita', 'Jardín Sakura', 'Reino Caramelo', 'Siete Mares']) {
      await expect(page.getByText(name, { exact: true })).toBeVisible();
    }
    await expect(page.getByText('Biblioteca Antigua')).toBeHidden();
    await expect(page.getByText('Neón Cyber')).toBeHidden();

    // Ningún asset legacy solicitado (precarga solo del catálogo actual)
    expect(requests.filter((u) => /biblioteca|neon|texture-parchment|texture-cyber/.test(u))).toEqual([]);
  });

  test('dueño de tema legacy: el tema sigue funcionando y el reembolso es del 100 %', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { coins: 100, themesOwned: ['cielo', 'neon'], theme: 'neon' },
    });
    await page.goto('/');

    // El tema equipado se conserva y se sigue aplicando
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('neon');

    // Oferta de compensación visible
    await expect(page.getByText('Hemos renovado los temas')).toBeVisible();
    await expect(page.getByText('Neón Cyber')).toBeVisible();

    // Reembolso del 100 %: 1500 perlas
    await page.getByRole('button', { name: /Reembolso de 1500 perlas/ }).click();

    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('meitian-save-es-zh')!));
    expect(save.coins).toBe(1600);              // 100 + 1500
    expect(save.themesOwned).not.toContain('neon');
    expect(save.themesOwned).toEqual(['cielo']);
    expect(save.theme).toBe('cielo');           // tema activo vuelve al default
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('cielo');

    // Log auditable con la compensación
    const audit = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]'), AUDIT_KEY);
    const entry = audit.find((e: { type: string }) => e.type === 'legacy_theme_compensation');
    expect(entry).toBeTruthy();
    expect(entry.detail).toMatchObject({ legacyId: 'neon', choice: 'refund', pearls: 1500 });
  });

  test('dueño de tema legacy: cambio gratis a tema actual de igual o menor precio', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { coins: 50, themesOwned: ['cielo', 'biblioteca'], theme: 'biblioteca' },
    });
    await page.goto('/');
    await expect(page.getByText('Hemos renovado los temas')).toBeVisible();

    // Elegir cambio → selector con temas actuales ≤ 1200 (los 5 de pago)
    await page.getByRole('button', { name: 'Cambiar gratis' }).click();
    await expect(page.getByText('Elige tu nuevo tema')).toBeVisible();
    await page.getByRole('button', { name: /Siete Mares/ }).click(); // 1100 ≤ 1200

    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('meitian-save-es-zh')!));
    expect(save.themesOwned).toContain('mares');
    expect(save.themesOwned).not.toContain('biblioteca');
    expect(save.theme).toBe('mares');           // se equipa el tema elegido
    expect(save.coins).toBe(50);                // cambio gratis: no descuenta
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('mares');

    // Log auditable con el cambio
    const audit = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]'), AUDIT_KEY);
    const entry = audit.find((e: { type: string }) => e.type === 'legacy_theme_compensation');
    expect(entry).toBeTruthy();
    expect(entry.detail).toMatchObject({ legacyId: 'biblioteca', choice: 'swap', to: 'mares' });
  });

  test('«Más tarde» pospone la decisión sin perder el tema', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { coins: 0, themesOwned: ['cielo', 'neon'], theme: 'cielo' },
    });
    await page.goto('/');
    await expect(page.getByText('Hemos renovado los temas')).toBeVisible();
    await page.getByRole('button', { name: 'Más tarde' }).click();
    await expect(page.getByText('Hemos renovado los temas')).toBeHidden();

    // Nada cambió: sigue poseyendo el tema, sin cargo ni baja
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('meitian-save-es-zh')!));
    expect(save.themesOwned).toContain('neon');
    expect(save.coins).toBe(0);
  });
});

function requestsPush(arr: string[], url: string) {
  arr.push(url);
}
