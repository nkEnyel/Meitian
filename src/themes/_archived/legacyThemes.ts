/**
 * TEMAS LEGACY RETIRADOS — TAREA-01 (Meitian3).
 *
 * «Biblioteca Antigua» (fantasía oscura) y «Neón Cyber» (cyberpunk) son de la
 * generación de mockups iniciales y NO comparten la estética kawaii actual
 * (Documento Maestro Parte III). Retirados de la Tienda en v1.5:
 *
 *  - NO comprables: la Tienda solo muestra el catálogo actual (THEMES).
 *  - Quien YA los compró los CONSERVA (nunca quitar algo pagado) y recibe la
 *    oferta de compensación (cambio gratis o reembolso 100 % — ver
 *    LegacyThemeCompensation.tsx). Por eso sus definiciones y su CSS
 *    (index.css, bloques data-theme="biblioteca"/"neon") siguen activos.
 *  - Se mantienen aquí 2 versiones por si hay rollback; después se borran.
 */
import type { ThemeDef } from '../themes';

export const LEGACY_THEMES: ThemeDef[] = [
  { id: 'biblioteca', price: 1200, preview: '/images/themes/theme-biblioteca.jpg' },
  { id: 'neon', price: 1500, preview: '/images/themes/theme-neon.jpg' },
];

export const LEGACY_THEME_BY_ID: Record<string, ThemeDef> = Object.fromEntries(
  LEGACY_THEMES.map((t) => [t.id, t]),
);

export const LEGACY_THEME_IDS: string[] = LEGACY_THEMES.map((t) => t.id);
