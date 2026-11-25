import type { Page } from '@playwright/test';

/**
 * Helpers de sembrado para los tests E2E de MEITIAN.
 * Replican el modelo de almacenamiento de src/lib/store.tsx:
 *  - `meitian-session`        → datos de cuenta (perfil, pares, noAds, tester)
 *  - `meitian-save-{n}-{t}`   → progreso AISLADO por combinación nativo→destino
 */

export const SESSION_KEY = 'meitian-session';
export const pairKey = (native: string, target: string) => `meitian-save-${native}-${target}`;

/** Progreso por defecto de un par nuevo (espejo de DEFAULT_STATE del store). */
export function baseProgress(overrides: Record<string, unknown> = {}) {
  return {
    hearts: 5,
    coins: 120,
    stars: {},
    maxLevel: 1,
    cleanLevels: {} as Record<number, true>,
    mastered: [] as string[],
    boosters: { fan: 2, hint: 3, hammer: 1 },
    library: [] as string[],
    album: [] as string[],
    minigameStars: {},
    adsWatched: 0,
    levelsWon: 0,
    avatar: 'default',
    avatarsOwned: ['default'],
    hskUnlocked: 5,
    exams: {},
    spins: 1,
    calendar: { streak: 0, lastClaim: '' },
    errors: {} as Record<string, number>,
    tricky: [] as string[],
    seenBosses: [] as string[],
    // §8 Dificultad Adaptativa (espejo de DEFAULT_STATE del store)
    adaptive: { skill: 0, step: 0, window: [], winStreak: 0, failsOnLevel: {}, lastPlayedAt: 0 },
    wordDiff: {} as Record<string, number>,
    pets: {
      owned: [] as string[], equipped: null, bond: {} as Record<string, number>,
      giftStored: {} as Record<string, number>, giftLastTick: {} as Record<string, number>,
      repaso: { date: '', wordIds: [] as string[], correct: 0 },
    },
    ...overrides,
  };
}

export interface SeedOptions {
  native: string;
  target: string;
  /** Combinaciones configuradas; por defecto solo la activa. */
  pairs?: Array<{ native: string; target: string }>;
  /** Overrides del progreso del par activo. */
  progress?: Record<string, unknown>;
  /** Progreso de otros pares: clave `nativo-destino` → overrides. */
  otherSaves?: Record<string, Record<string, unknown>>;
}

/**
 * Siembra localStorage ANTES de que cargue la app (addInitScript) para que el
 * juego arranque directamente en el mapa con el estado deseado, sin onboarding.
 */
export async function seedApp(page: Page, opts: SeedOptions): Promise<void> {
  const pairs = opts.pairs ?? [{ native: opts.native, target: opts.target }];
  const payload = {
    sessionKey: SESSION_KEY,
    session: {
      profile: {
        name: 'QA Bot',
        avatar: 'default',
        nativeLang: opts.native,
        targetLang: opts.target,
      },
      pairs,
      noAds: true,   // sin anuncios en los tests
      tester: true,  // sin bloqueos de examen HSK
    },
    activeKey: pairKey(opts.native, opts.target),
    activeSave: baseProgress(opts.progress),
    otherSaves: Object.fromEntries(
      Object.entries(opts.otherSaves ?? {}).map(([pair, over]) => {
        const [n, t] = pair.split('-');
        return [pairKey(n, t), baseProgress(overrides)];
      }),
    ),
  };

  await page.addInitScript((data) => {
    // Evita falsos negativos por SW/caché de builds anteriores
    navigator.serviceWorker?.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()));
    window.caches?.keys().then((ks) => ks.forEach((k) => caches.delete(k)));
    localStorage.clear();
    localStorage.setItem('meitian-age-cohort', '13plus');
    localStorage.setItem(data.sessionKey, JSON.stringify(data.session));
    const withTs = (save: Record<string, unknown>) =>
      JSON.stringify({ ...save, lastHeartTs: Date.now() });
    localStorage.setItem(data.activeKey, withTs(data.activeSave));
    for (const [key, save] of Object.entries(data.otherSaves)) {
      localStorage.setItem(key, withTs(save as Record<string, unknown>));
    }
  }, payload);
}

/** Palabras inglesas inequívocas: no aparecen en español/alemán/italiano correctos
 * ni en pinyin con marcas de tono. Base del test de localización de la Biblioteca. */
export const ENGLISH_TOKENS = [
  'the', 'and', 'with', 'noun', 'adjective', 'pronoun',
  'before', 'after', 'means', 'used', 'sentence',
  'this', 'that', 'these', 'those', 'what', 'when', 'how', 'very',
  'more', 'most', 'word', 'words', 'using', 'are', 'were',
  'you', 'your', 'they', 'them', 'then', 'than', 'but', 'not',
  'goes', 'like', 'want', 'need', 'have', 'has', 'from', 'into',
  'about', 'between', 'through', 'only', 'just', 'some', 'any',
  'each', 'other', 'such', 'here', 'there', 'where', 'which', 'who',
  'why', 'because', 'however', 'therefore', 'even', 'never', 'always',
  'often', 'usually', 'really', 'quite', 'rather', 'too', 'enough',
  'should', 'would', 'could', 'shall', 'can', 'must', 'may', 'might',
  'does', 'did', 'done', 'make', 'makes', 'made', 'take', 'takes',
];

/** Fronteras de palabra Unicode-aware: "ü" cuenta como letra, así palabras
 * alemanas como "Müde" no casan con el token "de", ni "nǐ" con tokens ASCII. */
export const ENGLISH_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(${ENGLISH_TOKENS.join('|')})(?![\\p{L}\\p{N}])`,
  'iu',
);

/** Devuelve las coincidencias inglesas encontradas en un texto (para mensajes de error claros). */
export function englishHits(text: string): string[] {
  return [...text.matchAll(new RegExp(ENGLISH_RE.source, 'giu'))].map((m) => m[0].toLowerCase());
}
