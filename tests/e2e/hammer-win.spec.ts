import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';
import { ALL_WORDS, wMeaning, wTarget } from '../../src/data/vocabulary';

/**
 * TEST — Regresiones de bugs v22 reportados desde dispositivo:
 *  1) El Martillo cerraba el tablero SIN disparar la victoria (había que
 *     salir y rejugar el nivel). Ahora la rama del martillo evalúa la misma
 *     condición de victoria que el emparejamiento normal.
 *  2) En Neón las fichas de significado quedaban invisibles (degradado claro
 *     fijo NATIVE_TILE sin override). Ahora se pintan oscuras con texto claro.
 */

test.describe('Martillo: victoria al cerrar el tablero', () => {
  test('romper la última pareja con el Martillo dispara la victoria', async ({ page }) => {
    // Nivel 1 (4 parejas, sin obstáculos) con maxLevel 5 → martillo desbloqueado
    // y sin tutorial (tutorial = nivel solo si level === maxLevel).
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { maxLevel: 5, boosters: { fan: 2, hint: 3, hammer: 1 } },
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Nivel 1', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();

    const grid = page.locator('.grid').first();
    await expect(grid.getByRole('button').first()).toBeVisible();

    // Mapa hanzi → significado desde el vocabulario real
    const meaningOf = new Map(ALL_WORDS.map((w) => [wTarget(w, 'zh'), wMeaning(w, 'es')]));

    const openTiles = () =>
      grid.getByRole('button').evaluateAll((bs) =>
        bs.filter((b) => !(b as HTMLButtonElement).disabled)
          .map((b) => b.getAttribute('aria-label') ?? ''),
      );

    // Empareja 3 de las 4 parejas
    for (let done = 0; done < 3; done++) {
      const labels = await openTiles();
      const hanzi = labels.find((l) => meaningOf.has(l))!;
      await grid.getByRole('button', { name: hanzi, exact: true }).click();
      await grid.getByRole('button', { name: meaningOf.get(hanzi)!, exact: true }).click();
      await page.waitForTimeout(200);
    }

    // Queda 1 pareja: armar el martillo y romperla → DEBE ganar el nivel
    expect((await openTiles()).length).toBe(2);
    await page.getByRole('button', { name: 'Martillo', exact: true }).click();
    const last = (await openTiles()).find((l) => meaningOf.has(l))!;
    await grid.getByRole('button', { name: last, exact: true }).click();

    await expect(page.getByText('¡Nivel superado!')).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Neón: fichas de significado legibles', () => {
  test('la ficha de significado es oscura con texto claro (no degradado sky-100)', async ({ page }) => {
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: { maxLevel: 2, theme: 'neon', themesOwned: ['cielo', 'neon'] },
    });
    await page.goto('/');
    // TAREA-01: neon es legacy — posponer la oferta de compensación
    await page.getByRole('button', { name: 'Más tarde' }).click();
    await page.getByRole('button', { name: 'Nivel 1', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();

    // Ficha de significado = botón del tablero con el degradado NATIVE_TILE
    const tile = page.locator('.grid button.from-sky-100').first();
    await expect(tile).toBeVisible();
    const probe = await tile.evaluate((el) => {
      const cs = getComputedStyle(el);
      const span = el.querySelector('span');
      return { bg: cs.backgroundImage, color: span ? getComputedStyle(span).color : '' };
    });

    // Degradado oscuro del tema (nunca el claro sky-100 rgb(224,242,254))
    expect(probe.bg).toContain('rgb(26, 38, 80)');
    expect(probe.bg).not.toContain('rgb(224, 242, 254)');
    // Texto claro (luminancia alta) legible sobre la ficha oscura
    const m = probe.color.match(/[\d.]+/g)!.map(Number);
    const luminance = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    expect(luminance).toBeGreaterThan(120);
  });
});
