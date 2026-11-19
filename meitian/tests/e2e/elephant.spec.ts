import { test, expect } from '@playwright/test';
import { seedApp } from '../helpers';

/**
 * FASE 6 — Elefante con personalidad.
 * En el duelo, el Elefante habla: saluda al arrancar y celebra sus sabotajes.
 * Sin backend (dist estático) la cadena de fallback sirve las frases
 * estáticas locales — la personalidad nunca depende de la red.
 */
test.describe('Elefante con personalidad', () => {
  test('saluda al arrancar el duelo y celebra su primer sabotaje', async ({ page }) => {
    await seedApp(page, { native: 'es', target: 'zh', progress: { maxLevel: 5 } });
    await page.goto('/');
    await page.getByRole('navigation').getByRole('button', { name: 'Minijuegos' }).click();
    await page.getByRole('button', { name: 'Duelo del Elefante' }).click();
    await page.getByRole('button', { name: '¡Al duelo!' }).click();

    // Saludo de inicio (fallback estático: una de las dos variantes es)
    const bubble = page.getByTestId('elephant-bubble');
    await expect(bubble).toBeVisible();
    await expect(bubble).toContainText(/¿Me retas\? ¡Qué valiente!|Prepara tu memoria: voy en serio\./);

    // Con un jugador parado, el Elefante se adelanta y se crece (o celebra un
    // sabotaje): tras el saludo inicial aparece una segunda burbuja de picardía.
    await expect(bubble).toContainText(
      /¿Necesitas un mapa\? Voy ganando\.|Trompa arriba: esto ya es mío\.|¡Toma eso!|¿A que duele\? Jejeje\./,
      { timeout: 20_000 },
    );
  });
});
