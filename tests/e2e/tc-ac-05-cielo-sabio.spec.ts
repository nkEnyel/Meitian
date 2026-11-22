import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TC-AC-05 (Plan de Acción, AC-05) — Cielo Sabio 2.0.
 * a) El tema por defecto usa el MISMO sistema de tokens/assets que los temas
 *    de pago: fondo ilustrado, capa de burbujas animada, fichas crema con
 *    borde dorado y símbolo de esquina, HUD en cápsula translúcida.
 * b) El tablero mantiene legibilidad AA (contraste ≥ 4.5 en ambas fichas).
 * c) Paridad visual: captura lado a lado contra Reino Caramelo (900 perlas).
 */

/* ---------- utilidades WCAG ---------- */
function parseRgb(s: string): [number, number, number, number] {
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) throw new Error(`color no parseable: ${s}`);
  return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
}
function luminance([r, g, b]: [number, number, number]): number {
  const f = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function flatten(fg: [number, number, number, number], bg: [number, number, number]): [number, number, number] {
  const [r, g, b, a] = fg;
  return [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a)];
}
function contrastRatio(fg: [number, number, number], bg: [number, number, number]): number {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
function parseToken(s: string): [number, number, number] {
  const rgb = s.trim().split(/\s+/).map(Number);
  if (rgb.length !== 3 || rgb.some(Number.isNaN)) throw new Error(`token no parseable: ${s}`);
  return rgb as [number, number, number];
}

const SKY_MID: [number, number, number] = [164, 184, 243]; // #A4B8F3 ≈ punto medio #7FB8F5→#C9B8F0

async function openBoard(page: import('@playwright/test').Page, theme: string) {
  await seedApp(page, {
    native: 'es', target: 'zh',
    progress: { maxLevel: 3, theme, themesOwned: ['cielo', 'caramelo'] },
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nivel 1', exact: true }).click();
  await page.getByRole('button', { name: '¡Jugar!' }).click();
  await page.locator('.grid').first().getByRole('button').first().waitFor();
  await page.waitForTimeout(400);
}

test.describe('TC-AC-05 · Cielo Sabio 2.0', () => {
  test('tokens de pago: fondo ilustrado, burbujas, fichas crema-oro, HUD translúcido', async ({ page }) => {
    await openBoard(page, 'cielo');

    // Fondo ilustrado (mismo mecanismo asset que los temas de pago)
    const sky = await page.locator('.bg-candy-sky').first().evaluate((el) => {
      const cs = getComputedStyle(el);
      const before = getComputedStyle(el, '::before');
      return { bg: cs.backgroundImage, bubbleAnim: before.animationName, bubbleContent: before.content };
    });
    expect(sky.bg).toContain('bg-cielo.jpg');
    expect(sky.bg).toContain('linear-gradient'); // degradado de respaldo
    expect(sky.bubbleAnim).toBe('cielo-bubble-drift'); // burbujas flotantes lentas
    expect(sky.bubbleContent).not.toBe('none');

    // Fichas: crema + borde dorado suave + símbolo de esquina
    const tile = await page.locator('.match-tile').first().evaluate((el) => {
      const cs = getComputedStyle(el);
      const after = getComputedStyle(el, '::after');
      return { border: cs.borderTopColor, sym: after.backgroundImage };
    });
    const [br, bg_, bb] = parseRgb(tile.border);
    expect(br).toBeGreaterThan(180); // dorado suave (no gris pizarra)
    expect(bg_).toBeGreaterThan(140);
    expect(bb).toBeLessThan(130);
    expect(tile.sym).toContain('data:image/svg'); // flor/hoja/sol/ola

    // HUD: cápsula translúcida con desenfoque
    const hud = await page.locator('.card-float').first().evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, blur: cs.backdropFilter };
    });
    expect(hud.blur).toContain('blur');
    const [, , , ha] = parseRgb(hud.bg);
    expect(ha).toBeGreaterThan(0.7);
    expect(ha).toBeLessThan(1); // translúcida, no opaca
  });

  test('legibilidad AA en el tablero (ambas clases de ficha)', async ({ page }) => {
    await openBoard(page, 'cielo');

    for (const selector of ['.match-tile:not(.match-tile-native)', '.match-tile-native']) {
      const probe = await page.locator(selector).first().evaluate((el) => {
        const cs = getComputedStyle(el);
        return { color: cs.color, bg: cs.backgroundColor };
      });
      const fg = parseRgb(probe.color);
      const bg = parseRgb(probe.bg);
      // Aplana el crema semitransparente sobre el punto medio del cielo
      const flatBg = flatten(bg, SKY_MID);
      const flatFg = fg[3] < 1 ? flatten(fg, flatBg) : ([fg[0], fg[1], fg[2]] as [number, number, number]);
      const ratio = contrastRatio(flatFg, flatBg);
      expect(ratio).toBeGreaterThanOrEqual(4.5); // WCAG AA texto normal
    }
  });

  test('AA también en pinyin, ficha seleccionada y etiquetas de boosters', async ({ page }) => {
    await openBoard(page, 'cielo');

    // Los cinco tonos se miden sobre la ficha real, aunque no coincidan todos
    // en las cuatro palabras del nivel 1.
    const tones = await page.locator('.match-tile:not(.match-tile-native)').first().evaluate((el) => {
      const bg = getComputedStyle(el).backgroundColor;
      return [0, 1, 2, 3, 4].map((tone) => {
        const probe = document.createElement('span');
        probe.className = `tone-${tone}`;
        el.appendChild(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return { tone, color, bg };
      });
    });
    for (const probe of tones) {
      const bg = flatten(parseRgb(probe.bg), SKY_MID);
      const fg = flatten(parseRgb(probe.color), bg);
      expect(contrastRatio(fg, bg), `pinyin tono ${probe.tone}`).toBeGreaterThanOrEqual(4.5);
    }

    const booster = await page.getByRole('button', { name: 'Pista', exact: true }).locator(':scope > span').nth(1).evaluate((el) => {
      const card = el.closest('.card-float');
      if (!card) throw new Error('HUD de boosters no encontrado');
      return { fg: getComputedStyle(el).color, bg: getComputedStyle(card).backgroundColor };
    });
    const boosterBg = flatten(parseRgb(booster.bg), SKY_MID);
    const boosterFg = flatten(parseRgb(booster.fg), boosterBg);
    expect(contrastRatio(boosterFg, boosterBg)).toBeGreaterThanOrEqual(4.5);

    await page.locator('.match-tile:not(.match-tile-native)').first().click();
    const selected = await page.locator('.match-tile-sel .font-display').first().evaluate(
      (el) => getComputedStyle(el).color,
    );
    const tokens = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      return [cs.getPropertyValue('--candy-gold'), cs.getPropertyValue('--candy-orange')];
    });
    const selectedFg = flatten(parseRgb(selected), [255, 255, 255]);
    for (const token of tokens) {
      expect(contrastRatio(selectedFg, parseToken(token))).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('paridad visual: captura lado a lado contra Reino Caramelo', async ({ page }, testInfo) => {
    await openBoard(page, 'cielo');
    await page.screenshot({ path: testInfo.outputPath('tablero-cielo.png') });

    await openBoard(page, 'caramelo');
    const sky = await page.locator('.bg-candy-sky').first().evaluate(
      (el) => getComputedStyle(el).backgroundImage,
    );
    expect(sky).toContain('bg-caramelo.jpg'); // sin regresión en el tema de pago
    await page.screenshot({ path: testInfo.outputPath('tablero-caramelo.png') });
  });
});
