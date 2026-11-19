import { test, expect } from '@playwright/test';

/**
 * FASE 7 — Reto por enlace (duelo fantasma).
 * El invitado abre /?reto=CODIGO SIN perfil ni cuenta, ve quién le reta,
 * juega el mismo tablero contra el fantasma y al ganar puede encadenar.
 * La API se simula con page.route (la web e2e se sirve estática).
 */

const RUN = {
  code: 'ABC123',
  creatorName: 'Carlos',
  level: 3,
  seed: 12345,
  pairs: 2,
  creatorPairs: 2,
  timeline: [[30000, 1], [60000, 2]],
  durationMs: 90000,
  nativeLang: 'es',
  targetLang: 'zh',
  plays: 3,
  expiresAt: '2027-01-01T00:00:00.000Z',
  attempts: [{ name: 'Ana', pairs: 2, won: true, durationMs: 45000 }],
  attemptCount: 1,
};

const okBody = (data: unknown) =>
  JSON.stringify([{ result: { data: { json: data, meta: { values: { expiresAt: ['Date'] } } } } }]);

async function mockGhostApi(page: import('@playwright/test').Page) {
  await page.route('**/api/trpc/ghost.get**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: okBody(RUN) }));
  await page.route('**/api/trpc/ghost.attempt**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ result: { data: { json: { rank: 1, attemptCount: 2 } } } }]),
    }));
}

test.describe('Reto por enlace (invitado)', () => {
  // Sin perfil, la UI sigue el idioma del navegador → fijamos español
  test.use({ locale: 'es-ES' });

  test('flujo completo: intro → tablero → victoria → encadenar reto', async ({ page }) => {
    await mockGhostApi(page);
    await page.goto('/?reto=ABC123');

    // Intro: quién reta, marcador previo y formulario de nombre
    await expect(page.getByText(/¡Carlos te ha retado!/)).toBeVisible();
    await expect(page.getByText('Ana')).toBeVisible();
    await expect(page.getByText(/Jugado 3 veces/)).toBeVisible();

    await page.getByPlaceholder(/Cómo te llamas/).fill('Invitado');
    await page.getByRole('button', { name: /Aceptar el reto/ }).click();

    // Tablero: 2 parejas = 4 fichas con data-word-id emparejable
    const board = page.getByTestId('ghost-board');
    await expect(board.locator('button')).toHaveCount(4);

    const ids = await board.locator('button').evaluateAll((els) =>
      els.map((e) => ({ id: e.getAttribute('data-word-id')!, kind: e.getAttribute('data-kind')! })),
    );
    const unique = [...new Set(ids.map((x) => x.id))];
    expect(unique).toHaveLength(2);
    for (const id of unique) {
      await board.locator(`button[data-word-id="${id}"][data-kind="target"]`).click();
      await board.locator(`button[data-word-id="${id}"][data-kind="native"]`).click();
    }

    // Victoria contra el fantasma + opciones de cadena y CTA
    await expect(page.getByText(/¡Le ganaste a Carlos!/)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Puesto #1 de 2/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Reta a otro amigo/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Jugar MEITIAN gratis/ })).toBeVisible();

    // Encadenar: abre el modal de compartir con el nombre ya puesto
    await page.getByRole('button', { name: /Reta a otro amigo/ }).click();
    await expect(page.getByText(/Desafiar a un amigo/)).toBeVisible();
    await expect(page.locator('input[maxlength="24"]')).toHaveValue('Invitado');
  });

  test('reto inexistente o caducado → pantalla amable con salida al inicio', async ({ page }) => {
    await page.route('**/api/trpc/ghost.get**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          error: { json: { code: -32004, message: 'reto no encontrado o caducado', data: { code: 'NOT_FOUND', httpStatus: 404, path: 'ghost.get' } } },
        }]),
      }));
    await page.goto('/?reto=ZZZ999');

    await expect(page.getByText(/Este reto ya no existe/)).toBeVisible();
    const cta = page.getByRole('button', { name: /Jugar MEITIAN gratis/ });
    await expect(cta).toBeVisible();
    await cta.click();
    await page.waitForURL('**/');
    expect(new URL(page.url()).search).not.toContain('reto=');
  });
});
