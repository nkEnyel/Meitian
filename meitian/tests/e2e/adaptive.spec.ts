import { test, expect } from '@playwright/test';
import { seedApp, pairKey } from '../helpers';
import { ALL_WORDS, wMeaning, wTarget } from '../../src/data/vocabulary';

// Espejo de AB_FLAG_KEY (src/game/adaptive.ts): no se importa porque el loader
// de Playwright no admite el JSON de config sin import attributes.
const AB_FLAG_KEY = 'meitian-ab-adaptive';

/**
 * TEST — Dificultad Adaptativa (GDD §8, prioritaria y vinculante):
 *  1) Cableado real: ganar un nivel registra el intento en la ventana móvil,
 *     recalcula nivel_habilidad y aplica el Elo −0.15 a los aciertos a la 1ª.
 *  2) §8.3 visible: en aprendiz (step 0) un nivel alto se suaviza (8 parejas).
 *  3) §11.2: con el flag A/B desactivado, el nivel usa la configuración base.
 */

const SAVE = pairKey('es', 'zh');

test.describe('Dificultad Adaptativa §8', () => {
  test('ganar un nivel alimenta el perfil de habilidad y el Elo de palabras', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');
    await page.getByRole('button', { name: 'Nivel 1', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();

    const grid = page.locator('.grid').first();
    await expect(grid.getByRole('button').first()).toBeVisible();
    const meaningOf = new Map(ALL_WORDS.map((w) => [wTarget(w, 'zh'), wMeaning(w, 'es')]));

    // Empareja las 4 parejas del nivel 1, todas a la primera
    for (let done = 0; done < 4; done++) {
      const labels = await grid.getByRole('button').evaluateAll((bs) =>
        bs.filter((b) => !(b as HTMLButtonElement).disabled)
          .map((b) => b.getAttribute('aria-label') ?? ''));
      const hanzi = labels.find((l) => meaningOf.has(l))!;
      await grid.getByRole('button', { name: hanzi, exact: true }).click();
      await grid.getByRole('button', { name: meaningOf.get(hanzi)!, exact: true }).click();
      await page.waitForTimeout(200);
    }
    await expect(page.getByText('¡Nivel superado!')).toBeVisible({ timeout: 5000 });

    // El guardado del par refleja §8.1 (ventana + habilidad) y §8.2 (Elo −Δ)
    await expect.poll(async () => page.evaluate(
      (key) => (JSON.parse(localStorage.getItem(key) ?? '{}') as { adaptive?: { window: unknown[] } })
        .adaptive?.window.length ?? 0,
      SAVE,
    )).toBe(1);
    const save = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? '{}') as {
        adaptive: { winStreak: number; skill: number };
        wordDiff: Record<string, number>;
      },
      SAVE,
    );
    expect(save.adaptive.winStreak).toBe(1);
    expect(save.adaptive.skill).toBeGreaterThan(0);
    expect(Object.keys(save.wordDiff).length).toBe(4); // 4 aciertos a la primera
    for (const d of Object.values(save.wordDiff)) expect(d).toBeLessThan(0.9);
  });

  test('§8.3 aprendiz: el nivel 22 se suaviza a 8 parejas (16 fichas)', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 25 } });
    await page.goto('/');
    await page.getByRole('button', { name: 'Nivel 22', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();
    const grid = page.locator('.grid').first();
    await expect(grid.getByRole('button').first()).toBeVisible();
    // Base del nivel 22 = 12 parejas; aprendiz (step 0) lo acota a la banda 6–8
    await expect.poll(async () => grid.getByRole('button').count()).toBe(16);
  });

  test('§11.2 flag A/B desactivado: configuración base intacta (24 fichas)', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 25 } });
    await page.addInitScript((key) => localStorage.setItem(key, '0'), AB_FLAG_KEY);
    await page.goto('/');
    await page.getByRole('button', { name: 'Nivel 22', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();
    const grid = page.locator('.grid').first();
    await expect(grid.getByRole('button').first()).toBeVisible();
    // Sin adaptación: levelConfig puro del nivel 22 = 12 parejas = 24 fichas
    await expect.poll(async () => grid.getByRole('button').count()).toBe(24);
  });
});
