import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * Tests unitarios de lógica de juego (cadencia, progresión HSK, vocabulario,
 * localización) e integración de la API contra MySQL real.
 * Entorno node, sin DOM.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': r('./src'),
      '@contracts': r('./contracts'),
      '@db': r('./db'),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
