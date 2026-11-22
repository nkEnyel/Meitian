import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';
import { weeklyEvent, WEEKLY_GOAL } from '../../src/game/events';

/**
 * Captura visual (revisión manual) del reto semanal:
 * 1. intro del nivel con la fila del tema de la semana y su progreso,
 * 2. HUD con el chip del reto durante la partida.
 * Se siembra el estado del reto de la semana ISO vigente (rotación
 * determinista) a mitad de camino. Capturas en /tmp/weekly/*.png.
 */
test('captura: reto semanal (intro y HUD)', async ({ page }) => {
  const ev = weeklyEvent(new Date());
  await seedApp(page, {
    native: 'es',
    target: 'en',
    progress: {
      maxLevel: 11,
      theme: 'cielo',
      themesOwned: ['cielo'],
      weeklyEvent: { weekId: ev.weekId, topic: ev.topic, count: 7, claimed: false },
    },
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nivel 11', exact: true }).click();

  // 1) Intro: fila del reto con el tema y el progreso 7/15
  const intro = page.getByTestId('weekly-intro');
  await expect(intro).toBeVisible();
  await expect(intro).toContainText(`7/${WEEKLY_GOAL}`);
  await page.screenshot({ path: '/tmp/weekly/intro.png', fullPage: true });

  await page.getByRole('button', { name: /¡Jugar!/ }).click();
  await page.waitForSelector('.tile-3d');

  // 2) HUD: chip del reto vivo junto al objetivo
  const hud = page.getByTestId('weekly-hud');
  await expect(hud).toBeVisible();
  await expect(hud).toContainText(`7/${WEEKLY_GOAL}`);
  await page.screenshot({ path: '/tmp/weekly/hud.png', fullPage: true });
});

test('captura: reto semanal completado (HUD con check)', async ({ page }) => {
  const ev = weeklyEvent(new Date());
  await seedApp(page, {
    native: 'es',
    target: 'en',
    progress: {
      maxLevel: 11,
      theme: 'cielo',
      themesOwned: ['cielo'],
      weeklyEvent: { weekId: ev.weekId, topic: ev.topic, count: WEEKLY_GOAL, claimed: true },
    },
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nivel 11', exact: true }).click();
  await page.getByRole('button', { name: /¡Jugar!/ }).click();
  await page.waitForSelector('.tile-3d');

  // HUD: meta alcanzada — chip atenuado con check y contador lleno
  const hud = page.getByTestId('weekly-hud');
  await expect(hud).toBeVisible();
  await expect(hud).toContainText(`${WEEKLY_GOAL}/${WEEKLY_GOAL}`);
  await expect(hud.locator('svg').nth(1)).toBeVisible(); // icono Check
  await page.screenshot({ path: '/tmp/weekly/done.png', fullPage: true });
});
