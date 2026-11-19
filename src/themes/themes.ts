/**
 * Catálogo de Temas visuales MEITIAN.
 * Un tema redecora toda la app vía variables CSS (ver index.css):
 * el id se aplica como <html data-theme="..."> y cada tema redefine
 * la paleta candy + fondos de página.
 *
 * TAREA-01 (Meitian3): el catálogo actual son los 6 temas kawaii del
 * Documento Maestro (§2–§7). Los legacy («biblioteca», «neon») viven en
 * ./_archived/legacyThemes y NO se muestran en la Tienda.
 */
import { LEGACY_THEMES } from './_archived/legacyThemes';

export interface ThemeDef {
  id: string;          // también es el valor de data-theme
  price: number;       // Perlas (0 = gratis / default)
  preview: string;     // imagen de vista previa en la Tienda
}

export const THEME_DEFAULT = 'cielo';

export const THEMES: ThemeDef[] = [
  { id: 'cielo', price: 0, preview: '/images/themes/theme-cielo.jpg' },
  { id: 'playa', price: 700, preview: '/images/themes/theme-playa.jpg' },
  { id: 'dolce', price: 700, preview: '/images/themes/theme-dolce.jpg' },
  { id: 'sakura', price: 900, preview: '/images/themes/theme-sakura.jpg' },
  { id: 'caramelo', price: 900, preview: '/images/themes/theme-caramelo.jpg' },
  { id: 'mares', price: 1100, preview: '/images/themes/theme-mares.jpg' },
];

/** Lookup que incluye los legacy: sus dueños conservan el tema funcional. */
export const THEME_BY_ID: Record<string, ThemeDef> = Object.fromEntries(
  [...THEMES, ...LEGACY_THEMES].map((t) => [t.id, t]),
);

export function isThemeId(id: string): boolean {
  return id in THEME_BY_ID;
}

/** true si el tema es legacy retirado (no comprable, compensable). */
export function isLegacyTheme(id: string): boolean {
  return LEGACY_THEMES.some((t) => t.id === id);
}

/** Aplica el tema al documento (id inválido → default). */
export function applyTheme(id: string): void {
  document.documentElement.dataset.theme = isThemeId(id) ? id : THEME_DEFAULT;
  kickRepaint();
}

/**
 * Bug v22 + TC-FIX-002 (WebView Android): al cambiar solo `data-theme`
 * (variables CSS), algunas capas compuestas de pantallas ya montadas no se
 * invalidan y el tema "solo se ve en la tienda" hasta navegar. Se fuerza una
 * recomposición imperceptible en DOS frentes: reflow síncrono del documento
 * y micro-cambio de opacidad en <html> y <body> (ambos árboles de capas),
 * revertido en el siguiente frame.
 */
function kickRepaint(): void {
  const root = document.documentElement;
  const body = document.body;
  void root.offsetHeight; // reflow síncrono (recalcula vars CSS)
  if (root.style) root.style.opacity = '0.99';
  if (body?.style) body.style.opacity = '0.99';
  // rAF puede no existir en entornos de test stub: caer a setTimeout
  const raf: (cb: () => void) => void =
    typeof requestAnimationFrame === 'function'
      ? (cb) => requestAnimationFrame(() => cb())
      : (cb) => setTimeout(cb, 0);
  raf(() => {
    if (root.style) root.style.opacity = '';
    if (body?.style) body.style.opacity = '';
  });
}

/**
 * TC-FIX-002 §3: precarga los assets visuales de todos los temas (previews y
 * texturas de fondo) para que equipar/probar un tema sea instantáneo y sin
 * parpadeos de carga. Se llama al ENTRAR a la Tienda, no al equipar.
 */
const THEME_ASSETS: string[] = THEMES.flatMap((t) => [
  t.preview,                                       // vista previa en la Tienda
  `/images/themes/bg-${t.id}.jpg`,                 // fondo de página del tema
  `/images/themes/mascot-${t.id}.webp`,            // skin de Meitian del tema
]);
// TAREA-01: los assets legacy (bg-neon.jpg, texture-cyber.jpg, etc.) NO se
// precargan en builds nuevos; solo se cargan si un dueño los tiene equipados.
let preloaded = false;
export function preloadThemeAssets(): void {
  if (preloaded) return;
  preloaded = true;
  for (const src of THEME_ASSETS) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}
