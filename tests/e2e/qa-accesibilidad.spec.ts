import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * QA-ACCESIBILIDAD — puerta de calidad del documento QA:
 *  · objetivos táctiles ≥ 44×44 px (Apple HIG / WCAG 2.5.8 AA en la práctica)
 *  · contraste de texto principal ≥ 4.5:1 (WCAG AA) y ≥ 3:1 en texto grande/UI
 */

/** Luminancia relativa WCAG a partir de rgb(r,g,b). */
function luminance(r: number, g: number, b: number) {
  const f = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(l1: number, l2: number) { return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
function parseRgb(css: string): [number, number, number, number] {
  const m = css.match(/rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\)/);
  return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : [0, 0, 0, 1];
}

test.describe('QA-ACCESIBILIDAD', () => {
  test.setTimeout(120_000);

  test('objetivos táctiles ≥ 44px en mapa, tienda y tablero', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 8, coins: 500 } });
    await page.goto('/');
    const checkTargets = async (screen: string) => {
      await page.waitForTimeout(300);
      const small = await page.evaluate(() => {
        const els = [...document.querySelectorAll('button, a, [role="button"]')]
          .filter((b) => b.offsetParent !== null && !(b as HTMLButtonElement).disabled);
        return els
          .map((b) => {
            const r = b.getBoundingClientRect();
            return { w: r.width, h: r.height, name: (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 30) };
          })
          .filter((b) => b.w > 0 && (b.w < 44 || b.h < 44));
      });
      expect(small, `${screen}: objetivos < 44px`).toEqual([]);
    };
    await checkTargets('mapa');
    await page.locator('nav button').nth(1).click();
    await checkTargets('tienda');
    await page.locator('nav button').nth(2).click();
    await page.getByRole('button', { name: 'Nivel 2', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();
    await checkTargets('tablero');
  });

  test('contraste WCAG AA del texto principal y botones primarios', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 8 } });
    await page.goto('/');
    await page.waitForTimeout(400);
    const samples = await page.evaluate(() => {
      const out: { label: string; fg: string; bg: string; size: number; weight: string }[] = [];
      const grab = (el: Element | null, label: string) => {
        if (!el) return;
        const cs = getComputedStyle(el);
        // fondo efectivo: subir hasta un color opaco
        let node: Element | null = el;
        let bg = 'rgba(0,0,0,0)';
        while (node) {
          const c = getComputedStyle(node).backgroundColor;
          if (c && !c.includes('rgba(0, 0, 0, 0)') && c !== 'transparent') { bg = c; break; }
          node = node.parentElement;
        }
        out.push({ label, fg: cs.color, bg, size: parseFloat(cs.fontSize), weight: cs.fontWeight });
      };
      grab(document.querySelector('h2'), 'título mapa');
      grab(document.querySelector('main p'), 'subtítulo mapa');
      const cta = [...document.querySelectorAll('button')].find((b) => /¡Jugar!|Jugar/.test(b.textContent ?? ''));
      grab(cta ?? null, 'botón primario');
      const navLabel = document.querySelector('nav button span');
      grab(navLabel ?? null, 'etiqueta nav');
      return out;
    });
    // Cálculo directo por muestra
    const report: string[] = [];
    for (const s of samples) {
      const [fr, fgC, fb, fa] = parseRgb(s.fg);
      const [br, bgC, bb] = parseRgb(s.bg);
      const comp = (f: number, b: number) => Math.round(f * fa + b * (1 - fa));
      const L1 = luminance(comp(fr, br), comp(fgC, bgC), comp(fb, bb));
      const L2 = luminance(br, bgC, bb);
      const r = ratio(L1, L2);
      const large = s.size >= 18.66 || (s.size >= 14 && parseInt(s.weight) >= 700);
      const min = large ? 3 : 4.5;
      report.push(`${s.label}: ${r.toFixed(2)}:1 (mín ${min}:1, ${s.size}px w${s.weight})`);
      expect(r, `${s.label} contraste ${r.toFixed(2)} < ${min}`).toBeGreaterThanOrEqual(min);
    }
    console.log('CONTRASTE', report.join(' | '));
  });
});
