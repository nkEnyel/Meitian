import { test, expect } from '@playwright/test';
import { seedApp, pairKey } from '../helpers';

/**
 * TEST 1 — Aislamiento de idiomas por pares (`meitian-save-{nativo}-{destino}`).
 * es→zh con progreso (Nivel 5 + palabras + estrellas) → de→en arranca
 * estrictamente desde cero → es→zh conserva el progreso intacto.
 */
test.describe('Aislamiento de progreso por combinación de idiomas', () => {
  test('es-zh (Nivel 5) → de-en (cero) → es-zh (progreso intacto)', async ({ page }) => {
    await seedApp(page, {
      native: 'es',
      target: 'zh',
      pairs: [
        { native: 'es', target: 'zh' },
        { native: 'de', target: 'en' },
      ],
      progress: {
        maxLevel: 5,
        coins: 320,
        library: ['nihao', 'wo', 'ta'],
        stars: { 1: 3, 2: 2, 3: 3, 4: 1 },
      },
    });
    await page.goto('/');

    // 1. El par activo (es-zh) carga su progreso: Nivel 5, 320 perlas
    await expect(page.getByText(/Nivel 5 · HSK 1/)).toBeVisible();
    await expect(page.getByRole('button', { name: /perlas/i })).toContainText('320');

    // 2. Cambiar la combinación a Alemán → Inglés
    await page.getByRole('button', { name: 'Mis idiomas' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: /Deutsch → English/ }).click();
    await dialog.getByRole('button', { name: /cerrar|schließen/i }).click();

    // 3. El nuevo par arranca ESTRICTAMENTE desde cero (UI en alemán).
    //    Nivel/estrellas/palabras son por par; las perlas NO: desde v1.5.1
    //    son un monedero global de cuenta (mismo saldo en todos los pares).
    await expect(page.getByText(/Level 1 · A1/)).toBeVisible();
    await expect(page.getByRole('button', { name: /perlen/i })).toContainText('320');

    // 4. Aislamiento estricto en el almacenamiento: estrellas y palabras en cero
    const saves = await page.evaluate(
      ([k1, k2]) => ({
        eszh: localStorage.getItem(k1),
        deen: localStorage.getItem(k2),
      }),
      [pairKey('es', 'zh'), pairKey('de', 'en')],
    );
    expect(saves.eszh, 'el progreso es-zh debe seguir guardado').not.toBeNull();
    const eszh = JSON.parse(saves.eszh!);
    expect(eszh.maxLevel).toBe(5);
    expect(eszh.coins).toBe(320);
    expect(eszh.library).toEqual(['nihao', 'wo', 'ta']);
    expect(Object.keys(eszh.stars)).toHaveLength(4);
    if (saves.deen !== null) {
      const deen = JSON.parse(saves.deen);
      expect(deen.maxLevel, 'de-en debe arrancar en Nivel 1').toBe(1);
      expect(Object.keys(deen.stars ?? {}), 'de-en no debe tener estrellas').toHaveLength(0);
      expect(deen.library ?? [], 'de-en no debe tener palabras').toHaveLength(0);
    }

    // 5. Volver al par original: progreso anterior intacto
    await page.getByRole('button', { name: /meine sprachen/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Español → 中文/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: /schließen|cerrar/i }).click();
    await expect(page.getByText(/Nivel 5 · HSK 1/)).toBeVisible();
    await expect(page.getByRole('button', { name: /perlas/i })).toContainText('320');
    const restored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), pairKey('es', 'zh'));
    expect(restored.library).toEqual(['nihao', 'wo', 'ta']);
    expect(restored.stars).toEqual({ 1: 3, 2: 2, 3: 3, 4: 1 });
  });

  test('jugar en un par no contamina el progreso del otro', async ({ page }) => {
    await seedApp(page, {
      native: 'es',
      target: 'zh',
      pairs: [
        { native: 'es', target: 'zh' },
        { native: 'de', target: 'en' },
      ],
      progress: { maxLevel: 3 },
    });
    await page.goto('/');
    await expect(page.getByText(/Nivel 3 · HSK 1/)).toBeVisible();

    // Cambiar a de-en y simular avance en ese par (ganar niveles)
    await page.getByRole('button', { name: 'Mis idiomas' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Deutsch → English/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: /cerrar|schließen/i }).click();
    await expect(page.getByText(/Level 1 · A1/)).toBeVisible();
    await page.evaluate((k) => {
      const save = JSON.parse(localStorage.getItem(k) ?? '{}');
      localStorage.setItem(k, JSON.stringify({ ...save, maxLevel: 7, coins: 500 }));
    }, pairKey('de', 'en'));

    // El almacenamiento de es-zh permanece intacto mientras tanto
    const eszh = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), pairKey('es', 'zh'));
    expect(eszh.maxLevel).toBe(3);
    expect(eszh.coins).toBe(120);
  });
});
