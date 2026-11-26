import { test, expect } from '@playwright/test';

/**
 * Historieta de bienvenida (v27): tras elegir idioma nativo y de aprendizaje,
 * el jugador ve la intro de 4 viñetas de Meitian (saltable) ANTES de entrar
 * al mapa. Flujo: login invitado → nativo es → destino zh → historieta → mapa.
 */

test.describe('Historieta de Meitian (intro)', () => {
  test('flujo completo: 4 viñetas y botón final ¡Vamos a jugar!', async ({ page }) => {
    await page.goto('/');

    // Onboarding: entrar como invitado
    await page.getByRole('button', { name: /13/ }).first().click();
    await page.getByRole('button', { name: /invitado|guest/i }).click();
    // Idioma nativo: Español → Continuar
    await page.getByRole('button', { name: /Español/ }).click();
    await page.getByRole('button', { name: /Continuar|Continue/i }).click();
    // Idioma destino → ¡A jugar!
    await page.getByRole('button', { name: /A jugar|play/i }).click();

    // Viñeta 1: se presenta Meitian con sus Fichas del Conocimiento
    await expect(page.getByText(/Soy Meitian/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Saltar/ })).toBeVisible();

    // Viñeta 2: tropiezo y Viento del Olvido
    await page.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page.getByText(/Viento del Olvido/)).toBeVisible();

    // Viñeta 3: petición de ayuda
    await page.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page.getByText(/Me ayudas a recuperarlas/)).toBeVisible();

    // Viñeta 4: mecánica principal (unir palabra con significado) + CTA final
    await page.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page.getByText(/Une cada palabra con su significado/)).toBeVisible();
    const playBtn = page.getByRole('button', { name: /Vamos a jugar/ });
    await expect(playBtn).toBeVisible();
    // En la última viñeta ya no se puede saltar
    await expect(page.getByRole('button', { name: /Saltar/ })).toHaveCount(0);

    // Termina la historieta → llega al mapa con el perfil creado
    await playBtn.click();
    await expect(page.getByText(/Ruta de la Sabiduría/)).toBeVisible();
  });

  test('Saltar desde la primera viñeta lleva directo al mapa', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /13/ }).first().click();
    await page.getByRole('button', { name: /invitado|guest/i }).click();
    await page.getByRole('button', { name: /Español/ }).click();
    await page.getByRole('button', { name: /Continuar|Continue/i }).click();
    await page.getByRole('button', { name: /A jugar|play/i }).click();

    await expect(page.getByText(/Soy Meitian/)).toBeVisible();
    await page.getByRole('button', { name: /Saltar/ }).click();
    await expect(page.getByText(/Ruta de la Sabiduría/)).toBeVisible();
  });

  test('la historieta respeta el idioma nativo elegido (English)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /13/ }).first().click();
    await page.getByRole('button', { name: /invitado|guest/i }).click();
    await page.getByRole('button', { name: /English/ }).click();
    await page.getByRole('button', { name: /Continue/ }).click();
    await page.getByRole('button', { name: /play/i }).click();

    await expect(page.getByText(/I'm Meitian/)).toBeVisible();
    await page.getByRole('button', { name: /Skip/ }).click();
    await expect(page.getByText(/Path of Wisdom|Wisdom/i).first()).toBeVisible();
  });
});
