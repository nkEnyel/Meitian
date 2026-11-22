import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';
import { ALL_WORDS, wMeaning } from '../../src/data/vocabulary';

/**
 * Captura visual (revisión manual) del objetivo con premio:
 * 1. intro con la fila ámbar del objetivo y su premio,
 * 2. HUD con la tira del objetivo viva durante la partida,
 * 3. pantalla de victoria con la insignia de perlas ganadas.
 * Las capturas se guardan en /tmp/objective/*.png.
 *
 * Nivel 2 (guionizado, sin obstáculos ni adaptativo): 5 parejas → premio 10+5=15.
 * El tablero se resuelve emparejando por wordId: la ficha de destino muestra
 * wMeaning(w,'en') y la nativa wMeaning(w,'es') (aria-label).
 */
test('captura: objetivo con premio (intro, HUD, victoria)', async ({ page }) => {
  await seedApp(page, {
    native: 'es',
    target: 'en',
    progress: { maxLevel: 6, theme: 'cielo', themesOwned: ['cielo'] },
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nivel 2', exact: true }).click();

  // 1) Intro: la fila del objetivo debe mostrar el premio del nivel
  const intro = page.getByTestId('objective-intro');
  await expect(intro).toBeVisible();
  await expect(intro).toContainText('+15');
  await page.screenshot({ path: '/tmp/objective/intro.png', fullPage: true });

  await page.getByRole('button', { name: /¡Jugar!/ }).click();
  await page.waitForSelector('.tile-3d');

  // 2) HUD: objetivo vivo con el premio visible
  const hud = page.getByTestId('objective-hud');
  await expect(hud).toBeVisible();
  await expect(hud).toContainText('+15');
  await page.screenshot({ path: '/tmp/objective/hud.png', fullPage: true });

  // Mapas texto → wordIds candidatos (puede haber homónimos entre palabras)
  const en2ids = new Map<string, string[]>();
  const es2ids = new Map<string, string[]>();
  for (const w of ALL_WORDS) {
    const en = wMeaning(w, 'en');
    const es = wMeaning(w, 'es');
    en2ids.set(en, [...(en2ids.get(en) ?? []), w.id]);
    es2ids.set(es, [...(es2ids.get(es) ?? []), w.id]);
  }

  // 3) Resolver: emparejar fichas cuyo wordId coincida.
  // OJO: una ficha emparejada PIERDE la clase tile-3d (queda scale-0), así que
  // los índices se desplazan tras cada acierto: hay que re-leer el tablero en
  // cada iteración.
  test.setTimeout(90000);
  const board = page.locator('div[style*="grid-template-columns"]');
  const tiles = board.locator('button.tile-3d');
  expect(await tiles.count(), 'nivel 2: 5 parejas = 10 fichas').toBe(10);

  for (let round = 0; round < 12; round++) {
    const n = await tiles.count();
    if (n === 0) break; // tablero completo (se desmonta al ganar)
    const cand: Array<{ idx: number; ids: string[] }> = [];
    for (let i = 0; i < n; i++) {
      const label = (await tiles.nth(i).getAttribute('aria-label')) ?? '';
      const cls = (await tiles.nth(i).getAttribute('class')) ?? '';
      // Ficha nativa → significado en idioma nativo; si no, palabra de destino.
      const ids = (cls.includes('match-tile-native')
        ? es2ids.get(label)
        : en2ids.get(label)) ?? [];
      cand.push({ idx: i, ids });
    }
    const byWord = new Map<string, number[]>();
    for (const c of cand) for (const id of c.ids) byWord.set(id, [...(byWord.get(id) ?? []), c.idx]);
    const pair = [...byWord.values()].find((idxs) => idxs.length === 2);
    expect(pair, `ronda ${round}: pareja identificable en el tablero`).toBeTruthy();
    const [a, b] = pair!;
    await tiles.nth(a).click();
    await tiles.nth(b).click();
    // acierto confirmado: ambas fichas salen del selector tile-3d
    await expect
      .poll(() => tiles.count(), { timeout: 3000 })
      .toBeLessThan(n);
  }
  expect(await tiles.count(), 'tablero resuelto por completo').toBe(0);

  // Victoria limpia (sin boosters): insignia de premio cobrado
  const won = page.getByTestId('objective-won');
  await expect(won).toBeVisible({ timeout: 15000 });
  await expect(won).toContainText('15');
  await page.screenshot({ path: '/tmp/objective/won.png', fullPage: true });
});
