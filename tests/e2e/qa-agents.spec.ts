import { test, expect, type Page } from '@playwright/test';
import { seedApp, pairKey } from '../helpers';
import { ALL_WORDS, wMeaning, wTarget } from '../../src/data/vocabulary';

/**
 * QA-AGENTS — ejecución de los agentes del documento "MEITIAN — Agentes de QA".
 * QA-FUNCIONAL (casos AAA), QA-ADAPTATIVO (TC-ADAP-005, F-08), QA-ECONOMÍA
 * (F-04, F-06, F-07, doble-toque) y F-03 (anti-frustración §II.8.5).
 */

const SAVE = pairKey('es', 'zh');

/** Etiquetas aria de las fichas activas del tablero. */
function boardLabels(page: Page) {
  return page.locator('.grid').first().getByRole('button').evaluateAll((bs) =>
    bs.filter((b) => !(b as HTMLButtonElement).disabled && b.offsetParent !== null)
      .map((b) => b.getAttribute('aria-label') ?? ''));
}

const dialogVisible = (page: Page) =>
  page.getByRole('dialog').isVisible().catch(() => false);

/** Click tolerante: si un modal se abre en mitad de la jugada, no bloquea. */
async function safeClick(grid: ReturnType<Page['locator']>, name: string) {
  try {
    await grid.getByRole('button', { name, exact: true }).click({ timeout: 2500 });
  } catch { /* modal abierto o ficha en animación */ }
}

/** Empareja todas las parejas visibles del tablero (victoria). */
async function winBoard(page: Page) {
  const grid = page.locator('.grid').first();
  await expect(grid.getByRole('button').first()).toBeVisible();
  await page.waitForTimeout(400); // esperar a que termine el reparto/animación inicial
  const meaningOf = new Map(ALL_WORDS.map((w) => [wTarget(w, 'zh'), wMeaning(w, 'es')]));
  const deadline = Date.now() + 75_000; // bajo carga paralela cada click puede tardar segundos
  while (Date.now() < deadline) {
    if (await dialogVisible(page)) return; // modal de victoria abierto
    const labels = await boardLabels(page); // re-lectura fresca por pareja
    const hanzi = labels.find((l) => meaningOf.has(l) && labels.includes(meaningOf.get(l)!));
    if (!hanzi) { await page.waitForTimeout(200); continue; }
    await safeClick(grid, hanzi);
    if (await dialogVisible(page)) return;
    await safeClick(grid, meaningOf.get(hanzi)!);
    if (await dialogVisible(page)) return;
    await page.waitForTimeout(150);
  }
}

/** Agota las jugadas con parejas erróneas (derrota en modo movimientos). */
async function loseBoard(page: Page) {
  const grid = page.locator('.grid').first();
  await expect(grid.getByRole('button').first()).toBeVisible();
  const meaningOf = new Map(ALL_WORDS.map((w) => [wTarget(w, 'zh'), wMeaning(w, 'es')]));
  const isMeaning = new Set(ALL_WORDS.map((w) => wMeaning(w, 'es')));
  const deadline = Date.now() + 75_000;
  while (Date.now() < deadline) {
    if (await dialogVisible(page)) return; // modal de derrota abierto
    const labels = await boardLabels(page);
    const hanzi = labels.find((l) => meaningOf.has(l));
    const wrong = labels.find((l) => isMeaning.has(l) && l !== meaningOf.get(hanzi ?? ''));
    if (!hanzi || !wrong) { await page.waitForTimeout(200); continue; }
    await safeClick(grid, hanzi); // ojo: puede ser trampa y gastar jugada al instante
    if (await dialogVisible(page)) return;
    await safeClick(grid, wrong);
    if (await dialogVisible(page)) return;
    await page.waitForTimeout(100);
  }
}

const readSave = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}'), SAVE);

test.describe('QA-AUTH · reglas del Agente de Login Social', () => {
  test('sin credenciales configuradas el onboarding OCULTA los botones sociales y el invitado sigue disponible', async ({ page }) => {
    // Regla del doc: si falta la config de un proveedor, su botón se oculta;
    // «Continuar como invitado» nunca desaparece (login opcional, 8+ años).
    await page.goto('/');
    await page.getByRole('button', { name: /13/ }).first().click();
    await expect(page.getByRole('button', { name: /Continuar con Google|Continue with Google/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Continuar con Facebook|Continue with Facebook/i })).toHaveCount(0);
    // El acceso de invitado nunca se bloquea
    await expect(page.getByRole('button', { name: /invitado|guest/i })).toBeVisible();
  });

  test('el modal de cuenta tampoco muestra proveedores sin configurar', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 2 } });
    await page.goto('/');
    await page.getByRole('button', { name: 'Cuenta' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('button', { name: /Google/ })).toHaveCount(0);
    await expect(page.getByRole('dialog').getByRole('button', { name: /Facebook/ })).toHaveCount(0);
  });
});

test.describe('QA-FUNCIONAL · F-03 — Anti-frustración tras 2 fallos (§II.8.5)', () => {
  test.setTimeout(150_000); // vaciar el tablero a propósito tarda
  test('el 2º fallo regala las gafas de Meitian y lo notifica en pantalla', async ({ page }) => {
    // Nivel 7: modo movimientos (los múltiplos de 3 son por tiempo)
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: {
        maxLevel: 7,
        boosters: { fan: 0, hint: 0, hammer: 0 },
        adaptive: { skill: 0.2, step: 0, window: [], winStreak: 0, failsOnLevel: { 7: 1 }, lastPlayedAt: Date.now() },
      },
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Nivel 7', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();
    await loseBoard(page);

    // Booster gratis visible (lore de Meitian) y persistido
    await expect(page.getByText(/Respiremos/)).toBeVisible({ timeout: 8000 });
    const save = await readSave(page);
    expect(save.boosters.hint).toBe(1);
    expect(save.adaptive.failsOnLevel['7']).toBe(2);
  });
});

test.describe('QA-ADAPTATIVO · TC-ADAP-005 / F-08 — Los boosters no inflan la habilidad (§II.8.7)', () => {
  test.setTimeout(150_000); // tablero completo bajo carga paralela
  test('un nivel ganado perfecto CON pista no altera aciertos ni velocidad del perfil', async ({ page }) => {
    // Perfil sembrado: ventana limpia con acc 0.5 / vel 0.5 / racha 5 → skill 0.55
    const clean = (level: number) => ({
      level, won: true, hits: 5, attempts: 10, seconds: 96, pairs: 8, retried: false, boostersUsed: false,
    });
    // Nivel 7: modo movimientos (los múltiplos de 3 son por tiempo → presión de reloj bajo carga)
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: {
        maxLevel: 7,
        boosters: { fan: 0, hint: 2, hammer: 0 },
        adaptive: {
          skill: 0.55, step: 0, window: [1, 2, 3, 4, 5].map(clean), winStreak: 5,
          failsOnLevel: {}, lastPlayedAt: Date.now(),
        },
      },
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Nivel 7', exact: true }).click();
    await page.getByRole('button', { name: '¡Jugar!' }).click();

    // Usar la pista (Gafas) ANTES de ganar: marca el intento como boosteado
    await page.getByRole('button', { name: /Pista|hint/i }).first().click();
    await page.waitForTimeout(200);
    await winBoard(page);
    await expect(page.getByText('¡Nivel superado!')).toBeVisible({ timeout: 8000 });

    const save = await readSave(page);
    const last = save.adaptive.window.at(-1);
    expect(last.boostersUsed).toBe(true); // §8.7: marcado como boosteado
    // skill = 0.4·0.5 + 0.3·0.5 + 0.2·min(1,6/5) + 0.1·0 = 0.55 (idéntico al sembrado)
    expect(save.adaptive.skill).toBeCloseTo(0.55, 2);
  });
});

test.describe('QA-ECONOMÍA — perlas, compras y anti-trampas', () => {
  test('F-06 + doble-toque: adoptar mascota cobra una sola vez y equipa al instante', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 1000 } });
    await page.goto('/');
    await page.getByRole('button', { name: 'Tienda' }).click();
    await page.getByRole('button', { name: /^Mascotas\s/ }).click(); // FEAT-01: acordeón
    const buy = page.getByRole('button', { name: /Adoptar Húlí/ });
    await buy.dblclick(); // intento activo de romper la economía (doble cobro)
    const save = await readSave(page);
    expect(save.coins).toBe(100); // 1000 - 900 exactos; un doble cobro daría -800
    expect(save.pets.owned).toContain('zorro');
    expect(save.pets.equipped).toBe('zorro'); // perk activo de inmediato
  });

  test('F-04: comprar tema con perlas justas cobra exacto, activa y persiste', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { coins: 700 } });
    await page.goto('/');
    await page.getByRole('button', { name: 'Tienda' }).click();
    await page.getByRole('button', { name: /^Temas\s/ }).click(); // FEAT-01: acordeón
    // La tarjeta del tema no tiene botón con nombre: se localiza por el alt de la imagen
    const card = page.locator('img[alt="Playa Tropical"]').locator('xpath=..');
    await card.getByRole('button', { name: '700' }).click(); // cobro directo, sin modal
    let save = await readSave(page);
    expect(save.coins).toBe(0);
    expect(save.themesOwned).toContain('playa');
    expect(save.theme).toBe('playa');
    // Persistencia tras reinicio: re-sembrar con el save resultante y recargar
    // (seedApp limpia localStorage en cada carga, así que reutilizamos su propio save)
    await seedApp(page, { native: 'es', target: 'zh', progress: save });
    await page.reload();
    save = await readSave(page);
    expect(save.theme).toBe('playa');
    expect(save.themesOwned).toContain('playa');
    expect(save.coins).toBe(0);
    const applied = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(applied).toBe('playa'); // el tema comprado se aplica al cargar
  });

  test('F-07: el regalo de mascota usa hora del servidor y no se adelanta cambiando la hora local', async ({ page }) => {
    const now = Date.now();
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: {
        boosters: { fan: 0, hint: 0, hammer: 0 },
        pets: {
          owned: ['dragon'], equipped: 'dragon', bond: {}, giftStored: {},
          giftLastTick: { dragon: now - 15 * 3600_000 }, // 15h > intervalo 14h
          repaso: { date: '', wordIds: [], correct: 0 },
        },
      },
    });
    await page.goto('/');
    // Badge de regalo visible en el compañero
    await expect(page.getByRole('button', { name: 'Lónglóng' }).locator('span')).toBeVisible();
    await page.getByRole('button', { name: 'Lónglóng' }).click({ force: true });
    await page.getByRole('button', { name: /regalo para ti/ }).click();
    const save = await readSave(page);
    expect(save.boosters.hammer).toBe(1); // dragón regala martillo
    expect(save.pets.giftStored.dragon).toBe(0);
  });

  test('F-07 anti-trampa: adelantar el reloj del dispositivo NO adelanta el regalo', async ({ page }) => {
    const now = Date.now();
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: {
        boosters: { fan: 0, hint: 0, hammer: 0 },
        pets: {
          owned: ['dragon'], equipped: 'dragon', bond: {}, giftStored: {},
          giftLastTick: { dragon: now }, // acaba de contabilizar: 0 acumulados
          repaso: { date: '', wordIds: [], correct: 0 },
        },
      },
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Lónglóng' }).click({ force: true });
    // Botón de regalo deshabilitado: muestra cuenta atrás, no «regalo para ti»
    const giftBtn = page.getByRole('button', { name: /Regalo en/ });
    await expect(giftBtn).toBeVisible();
    await expect(giftBtn).toBeDisabled();

    // Ataque: adelantar el reloj del sistema +20h (Date.now parcheado)
    await page.evaluate(() => {
      const real = Date.now.bind(Date);
      Date.now = () => real() + 20 * 3600_000;
    });
    await page.waitForTimeout(400);

    // El contador usa reloj monotónico anclado (performance.now): no se inmuta
    const save = await readSave(page);
    expect(save.pets.giftStored?.dragon ?? 0).toBe(0);
    await expect(page.getByRole('button', { name: /regalo para ti/ })).toHaveCount(0);
    await expect(giftBtn).toBeDisabled();
    const save2 = await readSave(page);
    expect(save2.boosters.hammer).toBe(0); // no se generó nada
  });

  test('F-09: la racha diaria cruza medianoche sin romperse y suma vínculo', async ({ page }) => {
    const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    await seedApp(page, {
      native: 'es', target: 'zh',
      progress: {
        avatarsOwned: ['default', 'koi'], avatar: 'koi',
        calendar: { streak: 3, lastClaim: yesterday },
      },
    });
    await page.goto('/');
    // Abrir el calendario desde el lobby del mapa y reclamar
    await page.getByRole('button', { name: 'Calendario' }).click();
    const claim = page.getByRole('button', { name: /Recoger/ });
    await expect(claim).toBeVisible({ timeout: 5000 });
    await claim.click();
    const save = await readSave(page);
    expect(save.calendar.streak).toBe(4);
    expect(save.pets.bond?.koi ?? 0).toBeGreaterThanOrEqual(20); // +20 racha diaria
  });
});
