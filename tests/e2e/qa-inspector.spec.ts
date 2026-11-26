import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * QA-INSPECTOR — barrido visual del inventario de pantallas (§3.2) con
 * checklist automatizable por pantalla:
 *  1. renderiza sin error boundary
 *  2. textos sin claves crudas ni placeholders
 *  3. todo botón visible tiene nombre accesible
 *  4. sin callejones sin salida (modales con cierre / tabs navegables)
 * Evidencia: screenshot por pantalla en /tmp/mtqa/shots/.
 */

const SHOTS = '/tmp/mtqa/shots';
const RAW_KEY_RE = /\b[a-z][a-z0-9]*(?:\.[a-z0-9]+)+\b/g;
const WHITELIST = /^(v\d|www\.|.*@.*|meitian\.app|gmail\.com)$/i;

interface CheckResult { screen: string; rawKeys: string[]; placeholders: string[]; unnamedButtons: number; buttons: number }
const results: CheckResult[] = [];

async function checkScreen(page: Page, screen: string, shot: string) {
  await page.waitForTimeout(350);
  const text = await page.evaluate(() => document.body.innerText);
  const rawKeys = [...text.matchAll(RAW_KEY_RE)].map((m) => m[0]).filter((t) => !WHITELIST.test(t) && !/^\d/.test(t));
  const placeholders = text.match(/\{[a-zA-Z]+\}/g) ?? [];
  // Botones sin nombre accesible (criterio 3: feedback + accesibilidad)
  const { unnamed, total } = await page.evaluate(() => {
    const bs = [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
    const unnamed = bs.filter((b) => !(b.getAttribute('aria-label') ?? b.textContent ?? '').trim()).length;
    return { unnamed, total: bs.length };
  });
  results.push({ screen, rawKeys, placeholders, unnamedButtons: unnamed, buttons: total });
  await page.screenshot({ path: `${SHOTS}/${shot}.png` });
  expect(rawKeys, `${screen}: claves crudas`).toEqual([]);
  expect(placeholders, `${screen}: placeholders`).toEqual([]);
  expect(unnamed, `${screen}: botones sin nombre`).toBe(0);
}

test.describe('QA-INSPECTOR · inventario de pantallas', () => {
  test.setTimeout(180_000);

  test('barrido completo con evidencia visual', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: {
        maxLevel: 8, coins: 2000, spins: 1,
        avatarsOwned: ['default', 'dragon'], avatar: 'dragon',
        pets: {
          owned: ['dragon'], equipped: 'dragon', bond: { dragon: 120 }, giftStored: {},
          giftLastTick: { dragon: Date.now() - 15 * 3600_000 },
          repaso: { date: '', wordIds: [], correct: 0 },
        },
      },
    });
    await page.goto('/');

    // 1. Mapa / Ruta de la Sabiduría
    await checkScreen(page, 'Mapa (Ruta)', '01-mapa');

    // 2-5. Pestañas: minijuegos, tienda, álbum, biblioteca
    const nav = page.locator('nav button');
    await nav.nth(0).click(); await checkScreen(page, 'Minijuegos', '02-minijuegos');
    await nav.nth(1).click(); await checkScreen(page, 'Tienda', '03-tienda');
    await nav.nth(3).click(); await checkScreen(page, 'Álbum', '04-album');
    await nav.nth(4).click(); await checkScreen(page, 'Biblioteca', '05-biblioteca');
    await nav.nth(2).click(); // volver al mapa

    // 6. Calendario diario (modal) — y cierre sin callejón
    await page.getByRole('button', { name: 'Calendario' }).click();
    await checkScreen(page, 'Calendario diario', '06-calendario');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // 7. Ruleta (modal) — y cierre
    await page.getByRole('button', { name: 'Rueda' }).click();
    await checkScreen(page, 'Ruleta', '07-ruleta');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // 8. Panel de mascota (modal) — y cierre
    await page.getByRole('button', { name: 'Lónglóng' }).click({ force: true });
    await checkScreen(page, 'Panel de mascota', '08-mascota');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // 9. Cuenta (modal TopBar) — y cierre
    await page.getByRole('button', { name: 'Cuenta' }).click();
    await checkScreen(page, 'Cuenta', '09-cuenta');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // 10. Escritura (minijuego de trazos)
    await nav.nth(0).click();
    await page.getByText('Escritura').first().click();
    await checkScreen(page, 'Escritura', '10-escritura');
    await page.getByRole('button', { name: /Volver|Atrás|Minijuegos/ }).first().click().catch(() => nav.nth(2).click());

    // 11-12. Nivel: intro + tablero — y salida sin callejón
    await nav.nth(2).click();
    await page.getByRole('button', { name: 'Nivel 2', exact: true }).click();
    await checkScreen(page, 'Intro de nivel', '11-nivel-intro');
    await page.getByRole('button', { name: '¡Jugar!' }).click();
    await checkScreen(page, 'Tablero de juego', '12-tablero');
    await page.getByRole('button', { name: 'Al mapa' }).click();
    await expect(page.getByText('Ruta de la Sabiduría')).toBeVisible();

    // Resumen legible para el informe
    console.log('QA-INSPECTOR RESUMEN', JSON.stringify(results, null, 1));
  });

  test('onboarding renderiza limpio (primera ejecución)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /13/ }).first().click();
    await page.waitForTimeout(300);
    await checkScreen(page, 'Onboarding', '00-onboarding');
  });

  test('privacidad pública renderiza limpio (requisito Google Play)', async ({ page }) => {
    // Query param: el servidor estático de tests no tiene fallback SPA para /privacidad
    await seedApp(page, { native: 'es', target: 'zh' });
    await page.goto('/?privacidad=1');
    await page.waitForTimeout(400);
    await expect(page.getByRole('heading', { name: /Privacidad/ })).toBeVisible();
    await checkScreen(page, 'Privacidad', '13-privacidad');
  });
});
