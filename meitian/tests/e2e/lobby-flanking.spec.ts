import { test, expect, type Page } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * TEST 4 — Comportamiento del Lobby: flanqueo lateral de botones.
 * Los 4 accesos rápidos (Premium, Rueda, Calendario, Minijuegos) deben
 * flanquear el stage activo ANCLADOS A LOS BORDES de la pantalla (feedback
 * del usuario: el cluster junto al nodo era demasiado pegado): 2 en el borde
 * izquierdo, 2 en el borde derecho, a la altura del nodo, sin solaparlo ni
 * amontonarse en la parte superior.
 * Se valida en los dos carriles extremos del camino (izquierdo y derecho).
 */

interface Box { x: number; y: number; width: number; height: number }
const cx = (b: Box) => b.x + b.width / 2;
const cy = (b: Box) => b.y + b.height / 2;
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function flankBoxes(page: Page) {
  const left = page.getByTestId('lobby-flank-left');
  const right = page.getByTestId('lobby-flank-right');
  await expect(left).toBeVisible();
  await expect(right).toBeVisible();
  const leftBtns = left.getByRole('button');
  const rightBtns = right.getByRole('button');
  await expect(leftBtns).toHaveCount(2);
  await expect(rightBtns).toHaveCount(2);
  const boxes: Box[] = [];
  for (const loc of [...(await leftBtns.all()), ...(await rightBtns.all())]) {
    const b = await loc.boundingBox();
    expect(b, 'todo botón flanqueante debe tener geometría').not.toBeNull();
    boxes.push(b!);
  }
  return { boxes, leftBtns, rightBtns };
}

async function assertFlanking(page: Page, level: number) {
  const node = page.getByRole('button', { name: `Nivel ${level}`, exact: true });
  const nodeBox = await node.boundingBox();
  expect(nodeBox).not.toBeNull();
  const { boxes, leftBtns, rightBtns } = await flankBoxes(page);

  const leftBoxes = boxes.slice(0, 2);
  const rightBoxes = boxes.slice(2, 4);
  const vw = page.viewportSize()!.width;

  // 1. Columnas ANCLADAS A LOS BORDES: izquierda en el cuarto izquierdo de la
  //    pantalla, derecha en el cuarto derecho — nunca pegadas al nodo
  for (const b of leftBoxes) {
    expect(b.x + b.width, 'botón izquierdo debe estar anclado al borde izquierdo').toBeLessThanOrEqual(vw * 0.25);
  }
  for (const b of rightBoxes) {
    expect(b.x, 'botón derecho debe estar anclado al borde derecho').toBeGreaterThanOrEqual(vw * 0.75);
  }

  // 2. Ningún botón puede tapar el stage activo (con margen de respiro)
  for (const b of boxes) {
    expect(overlaps(b, nodeBox!), 'ningún botón puede tapar el stage activo').toBe(false);
  }

  // 3. Simetría: ambas columnas a la misma distancia de su borde (tolerancia 16px)
  const marginLeft = Math.min(...leftBoxes.map((b) => b.x));
  const marginRight = vw - Math.max(...rightBoxes.map((b) => b.x + b.width));
  expect(Math.abs(marginLeft - marginRight), `márgenes asimétricos (izq ${marginLeft}px / der ${marginRight}px)`).toBeLessThanOrEqual(16);

  // 3. Flanqueo VERTICAL del stage: botones centrados a la altura del nodo,
  //    no amontonados en la parte superior de la pantalla
  for (const b of boxes) {
    expect(Math.abs(cy(b) - cy(nodeBox!)), 'botón desalineado verticalmente del stage').toBeLessThanOrEqual(56);
    expect(b.y, 'los accesos rápidos no deben amontonarse arriba').toBeGreaterThan(60);
  }

  // 4. Sin solapamientos entre los propios botones ni desbordes de pantalla
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(overlaps(boxes[i], boxes[j]), `botones ${i} y ${j} solapados`).toBe(false);
    }
    expect(boxes[i].x, 'botón dentro del viewport (izq)').toBeGreaterThanOrEqual(0);
    expect(boxes[i].x + boxes[i].width, 'botón dentro del viewport (der)').toBeLessThanOrEqual(vw + 1);
  }

  // 5. Identidad de los 4 accesos rápidos
  await expect(leftBtns.nth(0)).toHaveAttribute('aria-label', 'Premium');
  await expect(leftBtns.nth(1)).toHaveAttribute('aria-label', 'Rueda');
  await expect(rightBtns.nth(0)).toHaveAttribute('aria-label', 'Calendario');
  await expect(rightBtns.nth(1)).toHaveAttribute('aria-label', 'Minijuegos');
}

test.describe('Lobby: flanqueo lateral de los accesos rápidos', () => {
  test('stage activo en carril izquierdo (Nivel 11)', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 11 } });
    await page.goto('/');
    await assertFlanking(page, 11);
  });

  test('stage activo en carril derecho (Nivel 15)', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 15 } });
    await page.goto('/');
    await assertFlanking(page, 15);
  });

  test('stage activo en carril central (Nivel 13)', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 13 } });
    await page.goto('/');
    await assertFlanking(page, 13);
  });
});
