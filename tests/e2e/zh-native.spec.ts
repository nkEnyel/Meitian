import { test, expect } from '@playwright/test';
import { seedApp, pairKey } from '../helpers';
import { ALL_WORDS, wMeaning, wTarget } from '../../src/data/vocabulary';

/**
 * FASE 5 — Chino como lengua materna.
 * Un nativo chino (zh) que aprende español (es):
 *  · Toda la UI en chino (mapa, intro, boosters).
 *  · El tablero muestra las palabras en ESPAÑOL (idioma que aprende, con audio)
 *    y las empareja con su significado en HANZI (su lengua).
 *  · El progreso zh→es está aislado de zh→en (misma lengua materna, distinto destino).
 */
const HANZI = /[\u4e00-\u9fff]/;
const LATIN = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'¡! ]+$/;

test.describe('Chino como lengua materna (zh→X)', () => {
  test('zh→es: UI en chino y tablero español↔hanzi con parejas correctas', async ({ page }) => {
    await seedApp(page, { native: 'zh', target: 'es', progress: { maxLevel: 1 } });
    await page.goto('/');

    // UI completamente en chino
    await expect(page.getByText(/第1关 · A1/)).toBeVisible();

    // Entrar al nivel: botón del mapa e intro en chino
    await page.getByRole('button', { name: '第1关', exact: true }).click();
    await page.getByRole('button', { name: '开始玩！' }).click();

    // El tablero tiene fichas en español (objetivo) y en hanzi (significado nativo)
    const labels = await page.locator('.tile-3d').evaluateAll((els) =>
      els.map((e) => e.getAttribute('aria-label') ?? ''),
    );
    const hanziTiles = labels.filter((l) => HANZI.test(l));
    const spanishTiles = labels.filter((l) => LATIN.test(l) && !HANZI.test(l));
    expect(hanziTiles.length, 'fichas con hanzi (lengua materna)').toBeGreaterThanOrEqual(3);
    expect(spanishTiles.length, 'fichas en español (idioma a aprender)').toBeGreaterThanOrEqual(3);

    // Cada ficha española existe en el vocabulario y su pareja hanzi está en el tablero
    for (const label of spanishTiles) {
      const word = ALL_WORDS.find((w) => wTarget(w, 'es') === label);
      expect(word, `«${label}» debe ser una palabra del vocabulario`).toBeTruthy();
      const pair = wMeaning(word!, 'zh');
      expect(pair).toBe(word!.hanzi);
      expect(hanziTiles, `la pareja hanzi de «${label}» (${pair}) debe estar en el tablero`).toContain(pair);
    }

    // Emparejar de verdad: tocar una ficha española y su traducción hanzi → match
    const first = spanishTiles[0];
    const word = ALL_WORDS.find((w) => wTarget(w, 'es') === first)!;
    await page.locator(`.tile-3d[aria-label="${first}"]`).first().click();
    await page.locator(`.tile-3d[aria-label="${word.hanzi}"]`).first().click();
    // La pareja queda emparejada: pierde la clase .tile-3d y queda deshabilitada
    await expect(page.locator(`button[aria-label="${first}"]`)).toBeDisabled();
    await expect(page.locator(`button[aria-label="${word.hanzi}"]`)).toBeDisabled();
    await expect(page.locator(`.tile-3d[aria-label="${first}"]`)).toHaveCount(0);
  });

  test('aislamiento zh→es (Nivel 4) ↔ zh→en (cero) y vuelta sin pérdida', async ({ page }) => {
    await seedApp(page, {
      native: 'zh',
      target: 'es',
      pairs: [
        { native: 'zh', target: 'es' },
        { native: 'zh', target: 'en' },
      ],
      progress: { maxLevel: 4, coins: 300, stars: { 1: 3, 2: 3, 3: 2 } },
    });
    await page.goto('/');

    // Par activo zh→es: Nivel 4 y 300 perlas, UI en chino
    await expect(page.getByText(/第4关 · A1/)).toBeVisible();
    await expect(page.getByRole('button', { name: /珍珠/ })).toContainText('300');

    // Cambiar a zh→en desde "Mis idiomas" (我的语言)
    await page.getByRole('button', { name: '我的语言' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: /中文 → English/ }).click();
    await dialog.getByRole('button', { name: '关闭' }).click();

    // El nuevo par arranca ESTRICTAMENTE desde cero (UI sigue en chino).
    // Nivel/estrellas/palabras son por par; las perlas son globales (v1.5.1).
    await expect(page.getByText(/第1关 · A1/)).toBeVisible();
    await expect(page.getByRole('button', { name: /珍珠/ })).toContainText('300');

    // Aislamiento estricto en localStorage
    const saves = await page.evaluate(
      ([k1, k2]) => ({
        zhes: localStorage.getItem(k1),
        zhen: localStorage.getItem(k2),
      }),
      [pairKey('zh', 'es'), pairKey('zh', 'en')],
    );
    expect(saves.zhes, 'el progreso zh→es debe seguir guardado').not.toBeNull();
    expect(JSON.parse(saves.zhes!).maxLevel).toBe(4);

    // Volver a zh→es: progreso intacto
    await page.getByRole('button', { name: '我的语言' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /中文 → Español/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: '关闭' }).click();
    await expect(page.getByText(/第4关 · A1/)).toBeVisible();
    await expect(page.getByRole('button', { name: /珍珠/ })).toContainText('300');
  });
});
