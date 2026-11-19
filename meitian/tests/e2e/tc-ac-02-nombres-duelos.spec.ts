import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';
import { STRINGS, type Lang } from '../../src/i18n/translations';

/**
 * TC-AC-02 — Corrección de nombres de minijuegos (Plan de Acción, AC-02).
 * En TODOS los idiomas:
 *   · "Duelo del Elefante" (duel.title) abre el modo vs IA (intro con duel.play).
 *   · "Duelo Relámpago" (quiz.title) abre el lobby PvP de sala con código.
 * Los títulos esperados se leen de STRINGS: si alguien toca una traducción,
 * el test sigue verificando el ENRUTADO, no una cadena congelada.
 */

const LANGS: Lang[] = ['es', 'en', 'it', 'pt', 'fr', 'de', 'ru', 'ar', 'zh'];

function str(lang: Lang, key: string): string {
  const v = STRINGS[lang][key];
  if (typeof v !== 'string') throw new Error(`${lang}.${key} no es string`);
  return v;
}

for (const lang of LANGS) {
  test(`AC-02 [${lang}]: Elefante abre vs IA · Relámpago abre sala PvP`, async ({ page }) => {
    const elephantName = str(lang, 'duel.title');   // nombre del modo vs IA
    const lightningTitle = str(lang, 'quiz.title'); // nombre del modo PvP
    const navLabel = str(lang, 'nav.minigames');
    const playLabel = str(lang, 'duel.play');
    const needAccount = str(lang, 'online.needAccount');
    const openAccount = str(lang, 'online.openAccount');
    const createRoom = str(lang, 'online.create');

    // Sanidad: los nombres deben ser distintos (si no, el swap no existe)
    expect(elephantName).not.toBe(lightningTitle);

    await seedApp(page, {
      native: lang,
      target: lang === 'zh' ? 'en' : 'zh',
      progress: { maxLevel: 5 },
    });
    await page.goto('/');
    await page.getByRole('navigation').getByRole('button', { name: navLabel }).click();

    // 1) "Duelo del Elefante" → intro del duelo contra la IA (botón jugar + rival)
    await page.getByRole('button', { name: elephantName }).click();
    await expect(page.getByRole('heading', { name: elephantName })).toBeVisible();
    await expect(page.getByRole('button', { name: playLabel })).toBeVisible();
    await expect(page.getByText(needAccount)).toHaveCount(0); // no es el lobby PvP
    await page.getByRole('button', { name: str(lang, 'common.back') }).click();

    // 2) "Duelo Relámpago" → lobby PvP de sala con código. Sin sesión pide
    //    cuenta (Crear sala queda tras el login): es la pantalla de sala PvP.
    await page.getByRole('button', { name: lightningTitle }).click();
    await expect(page.getByRole('heading', { name: lightningTitle })).toBeVisible();
    await expect(page.getByText(needAccount)).toBeVisible();
    await expect(page.getByRole('button', { name: openAccount })).toBeVisible();
    await expect(page.getByRole('button', { name: createRoom })).toHaveCount(0); // tras login
    await expect(page.getByRole('button', { name: playLabel })).toHaveCount(0); // no es el vs IA
  });
}
