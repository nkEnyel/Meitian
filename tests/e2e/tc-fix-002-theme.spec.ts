import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TC-FIX-002 (Meitian3 BUG-02): equipar un tema lo aplica a TODAS las pantallas
 * en la primera visita, sin recargar (estado global reactivo + variables CSS en
 * :root), y persiste sin "flash" del tema anterior al reabrir.
 */

const htmlTheme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);

/** Fondo computado del lienzo de la pantalla actual (clase redefinida por tema). */
const canvasBg = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector('.bg-candy-sky');
    return el ? getComputedStyle(el).backgroundImage : '(sin .bg-candy-sky)';
  });

// Navegación por nombre accesible (robusta ante nuevas pestañas, p. ej. Ranking AC-03)
const navTo = (page: Page, name: string | RegExp) =>
  page.locator('nav').getByRole('button', { name }).click();

test.describe('TC-FIX-002 · el tema se aplica en todas las ventanas (BUG-02)', () => {
  test.setTimeout(90_000);

  test('equipar Playa → Home, Mapa, Tablero, Tienda, Álbum, Biblioteca y Minijuegos la muestran sin recargar', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { coins: 5000, themesOwned: ['cielo', 'playa'], theme: 'cielo', maxLevel: 3 },
    });
    await page.goto('/');
    expect(await htmlTheme(page)).toBe('cielo');
    expect(await canvasBg(page)).not.toContain('bg-playa');

    // Equipar Playa en la Tienda (FEAT-01: la sección Temas es un acordeón)
    await page.getByRole('button', { name: 'Tienda' }).click();
    await page.getByRole('button', { name: /^Temas\s/ }).click();
    await page.locator('img[alt="Playa Tropical"]').locator('xpath=..').getByRole('button', { name: 'Usar' }).click();
    expect(await htmlTheme(page)).toBe('playa');
    expect(await canvasBg(page)).toContain('bg-playa');

    // Recorrido SIN recargar: cada pantalla debe pintar el tema en la 1ª visita
    await navTo(page, 'Inicio');
    await page.waitForTimeout(300);
    expect(await canvasBg(page), 'mapa con tema residual').toContain('bg-playa');

    await navTo(page, 'Álbum');
    await page.waitForTimeout(300);
    expect(await canvasBg(page), 'álbum con tema residual').toContain('bg-playa');

    await navTo(page, 'Biblioteca');
    await page.waitForTimeout(300);
    expect(await canvasBg(page), 'biblioteca con tema residual').toContain('bg-playa');

    await navTo(page, 'Minijuegos');
    await page.waitForTimeout(300);
    expect(await canvasBg(page), 'minijuegos con tema residual').toContain('bg-playa');

    // Tablero (nivel 1) también respeta el tema
    await navTo(page, 'Inicio');
    await page.getByRole('button', { name: 'Nivel 1', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();
    await page.locator('.grid').first().getByRole('button').first().waitFor();
    expect(await canvasBg(page), 'tablero con tema residual').toContain('bg-playa');
    expect(await htmlTheme(page)).toBe('playa');
  });

  test('persistencia sin flash: al reabrir, data-theme ya está en el primer render', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { coins: 5000, themesOwned: ['cielo', 'playa'], theme: 'playa', maxLevel: 2 },
    });
    // El script inline de index.html aplica el tema ANTES del primer render
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(await htmlTheme(page)).toBe('playa');
    expect(await canvasBg(page)).toContain('bg-playa');
  });
});
