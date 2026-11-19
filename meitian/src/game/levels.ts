import type { Word } from '../data/vocabulary';
import { wordsForLevel } from '../data/vocabulary';

export interface LevelConfig {
  level: number;
  pairs: number;
  cols: number;          // columnas del tablero
  mode: 'moves' | 'time';
  movesLimit: number;    // si mode = moves
  timeLimit: number;     // segundos, si mode = time
  frozen: number;        // nº de fichas congeladas
  chained: number;       // nº de fichas encadenadas
  words: Word[];
  isMilestone: boolean;  // cada 10 → Desafío del Elefante + ilustración del álbum
  unlocksMinigames: boolean; // cada 20 → desbloquea tanda de minijuegos
  challenge: boolean;    // Desafío al Elefante (cada 10 exactos)
  boss: BossMechanic | null; // Boss Stage cada 15 niveles
  doubleBoss: boolean;       // colisión 10∩15: Doble Boss del Elefante
  hiddenMeanings: boolean;   // boss "Palabras Ocultas": traducciones tapadas
  traps: number;             // boss "Fichas Trampa": nº de señuelos sin pareja
}

/** Boss Stages cada 15 niveles exactos (15, 30, 45…): 5 mecánicas en rotación (20 bosses hasta el 300). */
export const BOSS_MECHANICS = ['deepIce', 'lightning', 'iceStorm', 'hidden', 'traps'] as const;
export type BossMechanic = (typeof BOSS_MECHANICS)[number];

/** Nivel a partir del cual se habilita cada booster (cada uno se introduce en su stage tutorial). */
export const BOOSTER_UNLOCK = {
  hint: 3,   // tutorial 3: "Este nivel exige usar la Pista"
  hammer: 5, // tutorial 5: "Usa el Martillo que te regalamos"
  fan: 6,    // primer nivel post-tutorial: tablero libre, Ventilador disponible
} as const;
export type BoosterKind = keyof typeof BOOSTER_UNLOCK;

export function bossOf(level: number): BossMechanic | null {
  if (level < 15 || level % 15 !== 0) return null;
  return BOSS_MECHANICS[(Math.floor(level / 15) - 1) % BOSS_MECHANICS.length];
}

/** Desafío al Elefante cada 10 niveles exactos (10, 20, 30, 40…). */
export function isChallenge(level: number): boolean {
  return level % 10 === 0;
}

/** Colisión 10∩15 (30, 60, 90…): "Doble Boss del Elefante" — Hard Stage con temática de la mascota. */
export function isDoubleBoss(level: number): boolean {
  return bossOf(level) !== null && level % 10 === 0;
}

export function levelConfig(level: number, priorityIds: string[] = []): LevelConfig {
  const pairs = Math.min(4 + Math.floor(level / 2), 12);
  const cols = pairs * 2 <= 12 ? 4 : pairs * 2 <= 20 ? 5 : 6;
  let mode: LevelConfig['mode'] = level % 3 === 0 ? 'time' : 'moves';
  const movesLimit = Math.round(pairs * 2.6);
  let timeLimit = 40 + pairs * 6;
  let frozen = level >= 4 ? Math.min(1 + Math.floor((level - 4) / 3), 4) : 0;
  let chained = level >= 8 ? Math.min(1 + Math.floor((level - 8) / 4), 3) : 0;
  const hsk = hskOfLevel(level);
  const boss = bossOf(level);

  // Mecánicas de Boss: modifican los parámetros base del tablero
  if (boss === 'deepIce') frozen = Math.min(frozen * 2 + 2, 8);
  if (boss === 'iceStorm') { frozen = Math.min(frozen + 3, 8); chained = Math.min(chained + 2, 5); }
  if (boss === 'lightning') { mode = 'time'; timeLimit = Math.max(25, Math.round(timeLimit * 0.55)); }

  return {
    level,
    pairs,
    cols,
    mode,
    movesLimit,
    timeLimit,
    frozen,
    chained,
    words: wordsForLevel(level, pairs, hsk, priorityIds),
    isMilestone: level % 10 === 0,
    unlocksMinigames: level % 20 === 0,
    challenge: isChallenge(level),
    boss,
    doubleBoss: isDoubleBoss(level),
    hiddenMeanings: boss === 'hidden',
    traps: boss === 'traps' ? 2 : 0,
  };
}

/* ---------- Estructura HSK 1–5: macro-ruta de 1000 niveles ----------
 * HSK 1: niveles 1-100 (base) · HSK 2: 101-400 (300 stages con repaso HSK 1)
 * HSK 3: 401-600 · HSK 4: 601-800 · HSK 5: 801-1000 (acumulativo 1+2+3+…).
 * Cadencia intacta en toda la ruta: Desafío cada 10, Boss cada 15. */
export const HSK_BLOCKS: Array<{ hsk: number; start: number; end: number }> = [
  { hsk: 1, start: 1, end: 100 },
  { hsk: 2, start: 101, end: 400 },
  { hsk: 3, start: 401, end: 600 },
  { hsk: 4, start: 601, end: 800 },
  { hsk: 5, start: 801, end: 1000 },
];
export const CAMPAIGN_LEVELS = HSK_BLOCKS[HSK_BLOCKS.length - 1].end; // 1000
export const HSK_MAX = 5;

/** Nivel HSK al que pertenece un nivel del mapa. */
export function hskOfLevel(level: number): number {
  for (const b of HSK_BLOCKS) if (level >= b.start && level <= b.end) return b.hsk;
  return level < 1 ? 1 : HSK_MAX;
}

/** Primer nivel del mapa de una sección HSK. */
export function hskSectionStart(hsk: number): number {
  return HSK_BLOCKS[hsk - 1]?.start ?? 1;
}

/** Último nivel del mapa de una sección HSK. */
export function hskSectionEnd(hsk: number): number {
  return HSK_BLOCKS[hsk - 1]?.end ?? CAMPAIGN_LEVELS;
}

/** ¿El nivel está tras una puerta de examen aún no superada? */
export function isExamGate(level: number, hskUnlocked: number): boolean {
  return hskOfLevel(level) > hskUnlocked;
}

/** Examen pendiente justo antes de este nivel (0 si no hay). */
export function examBeforeLevel(level: number): number {
  const hsk = hskOfLevel(level);
  if (level === hskSectionStart(hsk) && level > 1) return hsk - 1;
  return 0;
}

/** Minijuegos desbloqueados: llegar al nivel 20 del mapa abre los minijuegos 1-10, al 40 los 11-20... */
export function minigameLevelsUnlocked(maxLevelCompleted: number): number {
  return Math.floor(maxLevelCompleted / 20) * 10;
}

/** Álbum de Acuarelas: 20 ilustraciones temáticas, una nueva cada 25 niveles. */
export const ALBUM_ITEMS = [
  { id: 'panda', src: '/images/album-panda.jpg', unlockAt: 25 },
  { id: 'lanterns', src: '/images/album-lanterns.jpg', unlockAt: 50 },
  { id: 'wall', src: '/images/album-wall.jpg', unlockAt: 75 },
  { id: 'dragon', src: '/images/album-dragon.jpg', unlockAt: 100 },
  { id: 'tea', src: '/images/album-tea.jpg', unlockAt: 125 },
  { id: 'moon', src: '/images/album-moon.jpg', unlockAt: 150 },
  { id: 'bamboo', src: '/images/album-bamboo.jpg', unlockAt: 175 },
  { id: 'temple', src: '/images/album-temple.jpg', unlockAt: 200 },
  { id: 'terracotta', src: '/images/album-terracotta.jpg', unlockAt: 225 },
  { id: 'koi', src: '/images/album-koi.jpg', unlockAt: 250 },
  { id: 'pagoda', src: '/images/album-pagoda.jpg', unlockAt: 275 },
  { id: 'lotus', src: '/images/album-lotus.jpg', unlockAt: 300 },
  { id: 'crane', src: '/images/album-crane.jpg', unlockAt: 325 },
  { id: 'tiger', src: '/images/album-tiger.jpg', unlockAt: 350 },
  { id: 'mountains', src: '/images/album-mountains.jpg', unlockAt: 375 },
  { id: 'bridge', src: '/images/album-bridge.jpg', unlockAt: 400 },
  { id: 'market', src: '/images/album-market.jpg', unlockAt: 425 },
  { id: 'fireworks', src: '/images/album-fireworks.jpg', unlockAt: 450 },
  { id: 'boat', src: '/images/album-boat.jpg', unlockAt: 475 },
  { id: 'opera', src: '/images/album-opera.jpg', unlockAt: 500 },
];

/** Idiomas nativos seleccionables (9): la UI completa se traduce al elegido. Con bandera oficial. */
export const NATIVE_LANGS = [
  { code: 'es', name: 'Español', flag: '🇪🇸' },
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'it', name: 'Italiano', flag: '🇮🇹' },
  { code: 'pt', name: 'Português', flag: '🇵🇹' },
  { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
  { code: 'ru', name: 'Русский', flag: '🇷🇺' },
  { code: 'ar', name: 'العربية', flag: '🇸🇦' },
  { code: 'zh', name: '中文', flag: '🇨🇳' },
];

/**
 * Idiomas a aprender (9): cruce total con cualquier idioma nativo.
 * El chino muestra hanzi + pinyin; el resto usa la palabra traducida del vocabulario.
 * (Se excluye en el selector el idioma nativo elegido.)
 */
export const TARGET_LANGS = [
  { code: 'zh', name: '中文 · Chino', glyph: '中', flag: '🇨🇳' },
  { code: 'en', name: 'English', glyph: 'EN', flag: '🇬🇧' },
  { code: 'es', name: 'Español', glyph: 'ES', flag: '🇪🇸' },
  { code: 'it', name: 'Italiano', glyph: 'IT', flag: '🇮🇹' },
  { code: 'pt', name: 'Português', glyph: 'PT', flag: '🇵🇹' },
  { code: 'fr', name: 'Français', glyph: 'FR', flag: '🇫🇷' },
  { code: 'de', name: 'Deutsch', glyph: 'DE', flag: '🇩🇪' },
  { code: 'ru', name: 'Русский · Ruso', glyph: 'RU', flag: '🇷🇺' },
  { code: 'ar', name: 'العربية · Árabe', glyph: 'AR', flag: '🇸🇦' },
];

export const MINIGAMES = [
  { id: 'millionaire', color: 'from-slate-600 to-candy-choco', shadow: 'shadow-slate-300' },
  { id: 'memory', color: 'from-candy-grape to-slate-500', shadow: 'shadow-slate-200' },
  { id: 'placas', color: 'from-candy-blueberry to-blue-500', shadow: 'shadow-blue-200' },
  { id: 'espinas', color: 'from-candy-mint to-candy-mintdark', shadow: 'shadow-sky-200' },
  { id: 'truefalse', color: 'from-candy-gold to-slate-400', shadow: 'shadow-slate-200' },
  { id: 'tone', color: 'from-candy-mint to-emerald-400', shadow: 'shadow-emerald-200' },
  { id: 'sentence', color: 'from-candy-blueberry to-blue-400', shadow: 'shadow-blue-200' },
  { id: 'blitz', color: 'from-candy-gold to-candy-orange', shadow: 'shadow-slate-200' },
];

// TAREA-02 (Meitian3): el sistema de Avatares se fusionó con Mascotas —
// el avatar del jugador ES la mascota equipada (ver src/game/pets.ts).
// Los campos avatar/avatarsOwned del save se conservan SOLO como fuente de
// la migración retroactiva §IV.8.4 (migrateAvatarsToPets).
