import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { markDirty, onProgressApplied } from './sync';
import { walletOverlay, setWalletCoins } from './wallet';
import { track } from './analytics';
import { auditLog } from './auditLog';
import { testerCheatsEnabled, testerGrantsPowers } from './buildFlags';
import { THEME_BY_ID, THEME_DEFAULT, isLegacyTheme } from '../themes/themes';
import { LEGACY_THEME_BY_ID } from '../themes/_archived/legacyThemes';
import {
  defaultAdaptiveState, recordLevelResult as applyLevelResult,
  applyWordFail, applyWordFirstTry,
  type AdaptiveState, type LevelRecord,
} from '../game/adaptive';
import { applyWeeklyMatch, type WeeklyEventState } from '../game/events';
import {
  defaultPetsState, migrateAvatarsToPets, petHeartsBonus, petRegenFactor, petCoinsFactor,
  giftTick, rollGiftBooster, bondTier, addBondTo, BOND, PETS_BY_ID,
  type PetsState, type BoosterId, type BondTier,
} from '../game/pets';

export interface Profile {
  email: string;
  nativeLang: string;
  targetLang: string;
  createdAt: number;
}

export interface StudyPair {
  native: string;   // idioma nativo / de interfaz
  target: string;   // idioma a aprender
}

/** Recompensa del calendario diario: booster, giros de rueda o perlas. */
export interface DailyReward {
  type: 'hint' | 'hammer' | 'fan' | 'spin' | 'coins';
  n: number;
}

export interface GameState {
  profile: Profile | null;
  hearts: number;
  lastHeartTs: number;      // timestamp del último cambio de vidas (para regenerar)
  coins: number;            // Perlas de Sabiduría
  stars: Record<number, number>;   // nivel del mapa → 1-3 estrellas
  maxLevel: number;                // nivel más alto DESBLOQUEADO (1 = solo el primero)
  cleanLevels: Record<number, true>; // AC-03: niveles completados SIN boosters (base del ranking)
  mastered: string[];              // AC-03: palabras dominadas que salieron del Libro de Repaso
  boosters: { fan: number; hint: number; hammer: number };
  library: string[];               // ids de palabras en orden de descubrimiento
  album: string[];                 // ids de ilustraciones desbloqueadas
  minigameStars: Record<string, number>; // "tone-3" → estrellas
  noAds: boolean;              // Premium: sin anuncios + vidas infinitas + multi-idioma
  adsWatched: number;
  levelsWon: number;           // niveles superados (cadencia del intersticial)
  avatar: string;               // id del avatar equipado
  avatarsOwned: string[];       // ids de avatares comprados
  theme: string;                // tema visual activo (ver src/themes)
  themesOwned: string[];        // ids de temas comprados
  hskUnlocked: number;          // nivel HSK más alto accesible (1-5)
  exams: Record<number, boolean>; // examen de suficiencia HSK aprobado
  spins: number;               // giros disponibles de la Rueda de la Fortuna
  calendar: { streak: number; lastClaim: string }; // check-in diario (YYYY-MM-DD)
  pairs: StudyPair[];          // combinaciones de estudio configuradas
  errors: Record<string, number>; // Biblioteca de Repaso: id palabra → fallos por redimir
  tricky: string[];            // ids marcadas manualmente como "complicadas"
  seenBosses: string[];        // mecánicas de Boss ya presentadas con su tutorial
  tester: boolean;             // Modo Tester (7 toques al elefante): vidas ∞ y minijuegos libres
  adaptive: AdaptiveState;     // §8.1 perfil de habilidad del par activo (ventana móvil)
  wordDiff: Record<string, number>; // §8.2 dificultad_palabra (Elo) por id de palabra
  pets: PetsState;             // Parte IV: mascotas (catálogo, vínculo, regalos, repaso)
  weeklyEvent: WeeklyEventState | null; // Reto semanal temático (null = aún sin inicializar)
}

const SESSION_KEY = 'meitian-session';           // cuenta: perfil, pares, premium, tester
const LEGACY_KEY = 'linguamatch-save-v1';        // partidas anteriores a la marca MEITIAN
/** Progreso aislado por combinación lingüística: cada par tiene su propio localStorage. */
const pairKey = (native: string, target: string) => `meitian-save-${native}-${target}`;
export const MAX_HEARTS = 5;
export const HEART_REGEN_MS = 30 * 60 * 1000; // 1 vida cada 30 minutos

const DEFAULT_STATE: GameState = {
  profile: null,
  hearts: MAX_HEARTS,
  lastHeartTs: Date.now(),
  coins: 120,
  stars: {},
  maxLevel: 1,
  cleanLevels: {},
  mastered: [],
  boosters: { fan: 2, hint: 3, hammer: 1 },
  library: [],
  album: [],
  minigameStars: {},
  noAds: false,
  adsWatched: 0,
  levelsWon: 0,
  avatar: 'default',
  avatarsOwned: ['default'],
  theme: 'cielo',
  themesOwned: ['cielo'],
  hskUnlocked: 1,
  exams: {},
  spins: 1,                      // 1 giro de cortesía al empezar
  calendar: { streak: 0, lastClaim: '' },
  pairs: [],
  errors: {},
  tricky: [],
  seenBosses: [],
  tester: false,
  adaptive: defaultAdaptiveState(),
  wordDiff: {},
  pets: defaultPetsState(),
  weeklyEvent: null,
};

/** Ciclo de 7 días del Calendario de Recompensas Diarias. */
export const DAILY_REWARDS: DailyReward[] = [
  { type: 'hint', n: 2 },
  { type: 'hammer', n: 1 },
  { type: 'fan', n: 1 },
  { type: 'spin', n: 1 },
  { type: 'hint', n: 3 },
  { type: 'hammer', n: 2 },
  { type: 'coins', n: 80 },
];

/** Pares simultáneos permitidos: gratis 1, Premium hasta 4. */
export const maxPairs = (noAds: boolean) => (noAds ? 4 : 1);

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayStr(): string {
  return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
}

/** Datos de cuenta (compartidos entre pares): perfil, combinaciones, Premium y Modo Tester. */
type SessionData = Pick<GameState, 'profile' | 'pairs' | 'noAds' | 'tester'>;

function loadSession(): SessionData {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return { profile: null, pairs: [], noAds: false, tester: false };
    const s = JSON.parse(raw);
    return { profile: s.profile ?? null, pairs: s.pairs ?? [], noAds: !!s.noAds, tester: !!s.tester };
  } catch {
    return { profile: null, pairs: [], noAds: false, tester: false };
  }
}

/** Progreso de un par concreto (niveles, perlas, biblioteca, errores…) con regen de vidas. */
function loadProgress(native: string, target: string): GameState {
  try {
    const raw = localStorage.getItem(pairKey(native, target));
    const rawData = raw ? JSON.parse(raw) : {};
    const parsed = { ...DEFAULT_STATE, ...rawData } as GameState;
    // AC-03: guardados anteriores no registraban niveles limpios. Migración:
    // se asumen limpios los niveles con estrellas ya obtenidas (limitación
    // documentada — imposible saber a posteriori si se usaron boosters).
    if (rawData.cleanLevels === undefined && rawData.stars) {
      parsed.cleanLevels = Object.fromEntries(
        Object.keys(rawData.stars as Record<string, number>)
          .filter((k) => Number(k) > 0 && rawData.stars[k] > 0)
          .map((k) => [k, true]),
      );
    }
    // Parte IV §8.4: migración retroactiva avatar → mascota
    parsed.pets = migrateAvatarsToPets(parsed, parsed.pets);
    // Perlas globales (cuenta): el saldo es UNO para todos los pares; el
    // monedero es la fuente de verdad y migra desde el primer par cargado.
    parsed.coins = walletOverlay(rawData.coins);
    const { hearts, ts } = regenHearts(parsed.hearts, parsed.lastHeartTs, effectiveMaxHearts(parsed.pets), effectiveRegenMs(parsed.pets));
    parsed.hearts = hearts;
    parsed.lastHeartTs = ts;
    return parsed;
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function load(): GameState {
  try {
    // Migración de partidas anteriores (marca LinguaMatch) al modelo por pares MEITIAN
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy && !localStorage.getItem(SESSION_KEY)) {
      const old = JSON.parse(legacy);
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        profile: old.profile ?? null, pairs: old.pairs ?? [], noAds: !!old.noAds, tester: !!old.tester,
      }));
      if (old.profile) localStorage.setItem(pairKey(old.profile.nativeLang, old.profile.targetLang), legacy);
    }
    const sess = loadSession();
    if (!sess.profile) return { ...DEFAULT_STATE, ...sess };
    const prog = loadProgress(sess.profile.nativeLang, sess.profile.targetLang);
    return { ...prog, ...sess };
  } catch {
    return DEFAULT_STATE;
  }
}

export function regenHearts(hearts: number, lastTs: number, maxHearts: number = MAX_HEARTS, regenMs: number = HEART_REGEN_MS): { hearts: number; ts: number } {
  if (hearts >= maxHearts) return { hearts: maxHearts, ts: Date.now() };
  const elapsed = Date.now() - lastTs;
  const gained = Math.floor(elapsed / regenMs);
  if (gained <= 0) return { hearts, ts: lastTs };
  const next = Math.min(maxHearts, hearts + gained);
  return { hearts: next, ts: next >= maxHearts ? Date.now() : lastTs + gained * regenMs };
}

export function msToNextHeart(hearts: number, lastTs: number, maxHearts: number = MAX_HEARTS, regenMs: number = HEART_REGEN_MS): number {
  if (hearts >= maxHearts) return 0;
  return Math.max(0, regenMs - (Date.now() - lastTs));
}

/** Vidas efectivas con la mascota equipada (Parte IV: vidas_extra / vidas_recarga). */
export const effectiveMaxHearts = (pets: PetsState): number => MAX_HEARTS + petHeartsBonus(pets);
export const effectiveRegenMs = (pets: PetsState): number => Math.round(HEART_REGEN_MS * petRegenFactor(pets));

/**
 * Redención de un fallo por acierto (pura, testeable sin React):
 * devuelve el mapa de errores actualizado y si la palabra quedó "dominada"
 * (llegó a 0 y sale del repaso → en el store eso concede +1 vida).
 */
export function applyCorrect(
  errors: Record<string, number>,
  wordId: string,
): { errors: Record<string, number>; mastered: boolean } {
  const cur = errors[wordId] ?? 0;
  if (cur <= 0) return { errors, mastered: false };
  const next = { ...errors };
  if (cur <= 1) {
    delete next[wordId];
    return { errors: next, mastered: true };
  }
  next[wordId] = cur - 1;
  return { errors: next, mastered: false };
}

interface Store {
  state: GameState;
  setProfile: (p: Profile) => void;
  spendHeart: () => boolean;
  addHearts: (n: number) => void;
  addCoins: (n: number) => void;
  spendCoins: (n: number) => boolean;
  completeLevel: (level: number, stars: number, coinReward: number, albumId?: string, opts?: { boostersUsed?: boolean }) => void;
  addToLibrary: (ids: string[]) => void;
  useBooster: (k: 'fan' | 'hint' | 'hammer') => boolean;
  addBooster: (k: 'fan' | 'hint' | 'hammer', n: number) => void;
  setNoAds: () => void;
  watchAd: () => void;
  completeMinigame: (key: string, stars: number, coins: number) => void;
  /** Compra un tema visual con Perlas y lo activa. */
  buyTheme: (id: string, price: number) => boolean;
  /** Activa un tema ya comprado. */
  setTheme: (id: string) => void;
  /**
   * TAREA-01: compensa un tema legacy retirado. 'swap' → cambio gratis por un
   * tema actual de igual o menor precio; 'refund' → reembolso del 100 % en
   * perlas. Todo queda registrado en el log auditable. Devuelve false si la
   * operación no es válida (no poseído, tema destino inválido o más caro).
   */
  compensateLegacyTheme: (legacyId: string, choice: { kind: 'swap'; to: string } | { kind: 'refund' }) => boolean;
  passExam: (hsk: number) => void;
  resetAll: () => void;
  /** Reclama la recompensa diaria; devuelve la recompensa o null si ya se reclamó hoy. */
  claimDaily: () => DailyReward | null;
  addSpins: (n: number) => void;
  spendSpin: () => boolean;
  addPair: (pair: StudyPair) => boolean;
  switchPair: (pair: StudyPair) => void;
  /* ---- Biblioteca de Repaso (errores + complicadas) ---- */
  registerError: (wordId: string) => void;
  registerCorrect: (wordId: string) => void;
  toggleTricky: (wordId: string) => void;
  /** Eventos semanales: registra palabras emparejadas; devuelve el premio en perlas si completa el reto (0 si no). */
  registerWeeklyMatches: (wordIds: string[]) => number;
  /* ---- Dificultad Adaptativa (GDD §8) ---- */
  /** §8.1: registra el resultado de un intento y recalcula nivel_habilidad/escalón. */
  recordLevelResult: (rec: LevelRecord) => void;
  /** §8.2: acierto a la primera → dificultad_palabra −Δ (Elo). */
  registerFirstTry: (wordId: string) => void;
  /* ---- Boss Stages: tutorial obligatorio la 1ª vez de cada mecánica ---- */
  markBossSeen: (bossId: string) => void;
  /* ---- Modo Tester (panel oculto de depuración) ---- */
  togglePremium: () => void;
  toggleTester: () => void;
  unlockAll: () => void;
  fillBoosters: () => void;
  resetCalendar: () => void;
  /* ---- Mascotas (Documento Maestro, Parte IV) ---- */
  /** Compra una mascota con Perlas y la equipa. */
  buyPet: (id: string) => boolean;
  /** Equipa una mascota ya comprada (el vínculo de las demás se conserva). */
  equipPet: (id: string) => void;
  /** Suma puntos de vínculo a la mascota equipada (§IV.6); emite pet_bond_up al subir de nivel. */
  addBond: (points: number) => void;
  /** Acumula regalos con hora del servidor (§IV.8.3); devuelve los disponibles. */
  tickPetGifts: (nowServer: number) => number;
  /** Reclama un regalo de la mascota; devuelve el booster ganado o null. */
  claimPetGift: (nowServer: number) => BoosterId | null;
  /** Prepara el repaso diario de la mascota (palabras a acertar hoy). */
  startRepaso: (wordIds: string[], nowServer: number) => void;
  /** Cierra el repaso diario: +vínculo y maestría de las palabras (sin perlas, §IV.4). */
  finishRepaso: (nowServer: number) => void;
}

const StoreCtx = createContext<Store | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(load);
  const timer = useRef<number | null>(null);
  // Subida de vínculo pendiente de notificar (se emite fuera del updater de setState)
  const bondUpRef = useRef<{ pet: string; tier: BondTier } | null>(null);
  // Lectura síncrona del estado para decisiones "¿puedo pagar?" en el mismo tick
  // del click (los updaters de setState pueden diferirse si hay cola pendiente).
  const stateRef = useRef(state);
  stateRef.current = state;

  // Persistencia dual: sesión (cuenta) + progreso aislado del par activo
  const lastMeaningfulRef = useRef('');
  useEffect(() => {
    const { profile, pairs, noAds, tester, ...progress } = state;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ profile, pairs, noAds, tester }));
    // Perlas globales: cualquier cambio de saldo actualiza el monedero de
    // cuenta, compartido por todos los pares.
    setWalletCoins(state.coins);
    if (profile) {
      localStorage.setItem(pairKey(profile.nativeLang, profile.targetLang), JSON.stringify(progress));
      // Marca el par para sincronizar solo cuando cambia algo significativo
      // (la regeneración de vidas cada 5s NO ensucia el par).
      const { hearts: _h, lastHeartTs: _t, ...meaningful } = progress;
      const sig = JSON.stringify(meaningful);
      if (sig !== lastMeaningfulRef.current) {
        lastMeaningfulRef.current = sig;
        markDirty(`${profile.nativeLang}-${profile.targetLang}`);
      }
    }
  }, [state]);

  // Si la nube trae progreso más nuevo del par activo, recárgalo en caliente.
  // Sin perfil local (dispositivo nuevo tras login), recarga TODO: la sesión
  // pudo ser restaurada desde la nube por restoreSessionFromCloud().
  const reloadFromCloud = useCallback(() => {
    setState((s) => {
      if (!s.profile) return load();
      const prog = loadProgress(s.profile.nativeLang, s.profile.targetLang);
      return { ...s, ...prog };
    });
  }, []);
  useEffect(() => onProgressApplied(reloadFromCloud), [reloadFromCloud]);

  // Regeneración de vidas en vivo
  useEffect(() => {
    timer.current = window.setInterval(() => {
      setState((s) => {
        const { hearts, ts } = regenHearts(s.hearts, s.lastHeartTs);
        if (hearts === s.hearts && ts === s.lastHeartTs) return s;
        return { ...s, hearts, lastHeartTs: ts };
      });
    }, 5000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, []);

  const setProfile = useCallback((p: Profile) =>
    setState((s) => {
      // el progreso arranca desde el guardado propio del par (o desde cero)
      const prog = loadProgress(p.nativeLang, p.targetLang);
      return {
        ...prog,
        profile: p,
        pairs: s.pairs.length ? s.pairs : [{ native: p.nativeLang, target: p.targetLang }],
        noAds: s.noAds,
        tester: s.tester,
      };
    }), []);

  const spendHeart = useCallback(() => {
    if (stateRef.current.noAds || testerGrantsPowers(stateRef.current.tester)) return true; // Premium o Tester (solo debug): vidas infinitas
    if (stateRef.current.hearts <= 0) return false;
    setState((s) => {
      if (s.noAds || testerGrantsPowers(s.tester) || s.hearts <= 0) return s;
      const max = effectiveMaxHearts(s.pets);
      return { ...s, hearts: s.hearts - 1, lastHeartTs: s.hearts >= max ? Date.now() : s.lastHeartTs };
    });
    return true;
  }, []);

  const addHearts = useCallback((n: number) =>
    setState((s) => ({ ...s, hearts: Math.min(effectiveMaxHearts(s.pets), s.hearts + n), lastHeartTs: Date.now() })), []);

  const addCoins = useCallback((n: number) => setState((s) => ({ ...s, coins: s.coins + n })), []);

  const spendCoins = useCallback((n: number) => {
    if (stateRef.current.coins < n) return false;
    setState((s) => (s.coins < n ? s : { ...s, coins: s.coins - n }));
    return true;
  }, []);

  const completeLevel = useCallback((level: number, stars: number, coinReward: number, albumId?: string, opts?: { boostersUsed?: boolean }) => {
    bondUpRef.current = null;
    setState((s) => {
      // Parte IV: economia_perlas de la mascota equipada + vínculo por nivel superado
      const coins = Math.round(coinReward * petCoinsFactor(s.pets));
      return {
        ...s,
        stars: { ...s.stars, [level]: Math.max(s.stars[level] ?? 0, stars) },
        maxLevel: Math.max(s.maxLevel, level + 1),
        // AC-03: solo las completadas SIN boosters alimentan el ranking; una
        // completada limpia posterior no se invalida por rejugar con boosters.
        cleanLevels: opts?.boostersUsed ? s.cleanLevels : { ...s.cleanLevels, [level]: true },
        coins: s.coins + coins,
        levelsWon: s.levelsWon + 1,
        album: albumId && !s.album.includes(albumId) ? [...s.album, albumId] : s.album,
        pets: addBondTo(s.pets, BOND.LEVEL_COMPLETE, bondUpRef),
      };
    });
    if (bondUpRef.current) track('pet_bond_up', bondUpRef.current);
  }, []);

  const addToLibrary = useCallback((ids: string[]) =>
    setState((s) => {
      const fresh = ids.filter((id) => !s.library.includes(id));
      return fresh.length ? { ...s, library: [...s.library, ...fresh] } : s;
    }), []);

  const useBooster = useCallback((k: 'fan' | 'hint' | 'hammer') => {
    if (stateRef.current.boosters[k] <= 0) return false;
    setState((s) => (s.boosters[k] <= 0 ? s : { ...s, boosters: { ...s.boosters, [k]: s.boosters[k] - 1 } }));
    return true;
  }, []);

  const addBooster = useCallback((k: 'fan' | 'hint' | 'hammer', n: number) =>
    setState((s) => ({ ...s, boosters: { ...s.boosters, [k]: s.boosters[k] + n } })), []);

  const setNoAds = useCallback(() =>
    setState((s) => ({ ...s, noAds: true, hearts: MAX_HEARTS, lastHeartTs: Date.now() })), []);
  const watchAd = useCallback(() => setState((s) => ({ ...s, adsWatched: s.adsWatched + 1 })), []);

  const completeMinigame = useCallback((key: string, stars: number, coins: number) =>
    setState((s) => ({
      ...s,
      minigameStars: { ...s.minigameStars, [key]: Math.max(s.minigameStars[key] ?? 0, stars) },
      coins: s.coins + coins,
    })), []);

  const resetAll = useCallback(() => {
    // Borra la sesión y TODOS los progresos por par
    const doomed = Object.keys(localStorage).filter(
      (k) => k === SESSION_KEY || k === LEGACY_KEY || k.startsWith('meitian-save-'),
    );
    doomed.forEach((k) => localStorage.removeItem(k));
    setState({ ...DEFAULT_STATE });
  }, []);

  const buyTheme = useCallback((id: string, price: number) => {
    if (stateRef.current.themesOwned.includes(id) || stateRef.current.coins < price) return false;
    setState((s) => {
      if (s.themesOwned.includes(id) || s.coins < price) return s;
      return { ...s, coins: s.coins - price, themesOwned: [...s.themesOwned, id], theme: id };
    });
    return true;
  }, []);

  const setTheme = useCallback((id: string) =>
    setState((s) => (s.themesOwned.includes(id) ? { ...s, theme: id } : s)), []);

  // TAREA-01: compensación de temas legacy — valida ANTES de mutar con el
  // estado vigente (stateRef) para que el registro auditable refleje solo
  // operaciones realmente aplicadas (StrictMode puede invocar updaters 2×).
  const compensateLegacyTheme = useCallback((legacyId: string, choice: { kind: 'swap'; to: string } | { kind: 'refund' }): boolean => {
    const legacy = LEGACY_THEME_BY_ID[legacyId];
    if (!legacy || !stateRef.current.themesOwned.includes(legacyId)) return false;
    if (choice.kind === 'swap') {
      const target = THEME_BY_ID[choice.to];
      if (!target || isLegacyTheme(choice.to) || target.price > legacy.price) return false;
    }
    setState((s) => {
      if (!s.themesOwned.includes(legacyId)) return s;
      const owned = s.themesOwned.filter((id) => id !== legacyId);
      if (choice.kind === 'swap') {
        const nextOwned = owned.includes(choice.to) ? owned : [...owned, choice.to];
        return { ...s, themesOwned: nextOwned, theme: s.theme === legacyId ? choice.to : s.theme };
      }
      return {
        ...s,
        themesOwned: owned,
        coins: s.coins + legacy.price, // reembolso del 100 %
        theme: s.theme === legacyId ? THEME_DEFAULT : s.theme,
      };
    });
    auditLog('legacy_theme_compensation', {
      legacyId,
      choice: choice.kind,
      ...(choice.kind === 'swap' ? { to: choice.to } : { pearls: legacy.price }),
    });
    return true;
  }, []);

  const passExam = useCallback((hsk: number) =>
    setState((s) => ({
      ...s,
      exams: { ...s.exams, [hsk]: true },
      hskUnlocked: Math.max(s.hskUnlocked, Math.min(5, hsk + 1)),
      coins: s.coins + 150,
    })), []);

  /* ---------- Calendario diario ---------- */

  const claimDaily = useCallback((): DailyReward | null => {
    const cur = stateRef.current;
    const today = todayStr();
    if (cur.calendar.lastClaim === today) return null; // ya reclamado hoy
    const streak = cur.calendar.lastClaim === yesterdayStr() ? cur.calendar.streak + 1 : 1;
    const reward = DAILY_REWARDS[(streak - 1) % DAILY_REWARDS.length];
    bondUpRef.current = null;
    setState((s) => {
      if (s.calendar.lastClaim === today) return s;
      const next: GameState = { ...s, calendar: { streak, lastClaim: today } };
      if (reward.type === 'coins') next.coins = s.coins + reward.n;
      else if (reward.type === 'spin') next.spins = s.spins + reward.n;
      else next.boosters = { ...s.boosters, [reward.type]: s.boosters[reward.type] + reward.n };
      // Parte IV §6: +20 de vínculo por mantener la racha diaria
      if (streak > 1) next.pets = addBondTo(s.pets, BOND.DAILY_STREAK, bondUpRef);
      return next;
    });
    if (bondUpRef.current) track('pet_bond_up', bondUpRef.current);
    return reward;
  }, []);

  /* ---------- Rueda de la Fortuna ---------- */

  const addSpins = useCallback((n: number) => setState((s) => ({ ...s, spins: s.spins + n })), []);

  const spendSpin = useCallback(() => {
    if (stateRef.current.spins <= 0) return false;
    setState((s) => (s.spins <= 0 ? s : { ...s, spins: s.spins - 1 }));
    return true;
  }, []);

  /* ---------- Pares de estudio multiidioma ---------- */

  const addPair = useCallback((pair: StudyPair) => {
    let ok = false;
    setState((s) => {
      if (!s.profile) return s;
      const exists = s.pairs.some((p) => p.native === pair.native && p.target === pair.target);
      if (exists || s.pairs.length >= maxPairs(s.noAds)) return s;
      ok = true;
      return { ...s, pairs: [...s.pairs, pair] };
    });
    return ok;
  }, []);

  const switchPair = useCallback((pair: StudyPair) =>
    setState((s) => {
      if (!s.profile) return s;
      // Aislamiento por par: cargar el progreso propio de la combinación elegida
      const prog = loadProgress(pair.native, pair.target);
      return {
        ...prog,
        profile: { ...s.profile, nativeLang: pair.native, targetLang: pair.target },
        pairs: s.pairs,
        noAds: s.noAds,
        tester: s.tester,
      };
    }), []);

  /* ---------- Biblioteca de Repaso: errores y palabras complicadas ---------- */

  /**
   * Registra un fallo (tope 3 pendientes por palabra).
   * §8.2: todo fallo sube la dificultad_palabra (+Δ Elo) y la palabra entra
   * al Libro de Repaso sin excepción (§11.4).
   */
  const registerError = useCallback((wordId: string) =>
    setState((s) => ({
      ...s,
      errors: { ...s.errors, [wordId]: Math.min(3, (s.errors[wordId] ?? 0) + 1) },
      wordDiff: applyWordFail(s.wordDiff, wordId),
    })), []);

  /** §8.2: acierto a la primera → dificultad_palabra −Δ (Elo). */
  const registerFirstTry = useCallback((wordId: string) =>
    setState((s) => ({ ...s, wordDiff: applyWordFirstTry(s.wordDiff, wordId) })), []);

  /** §8.1: resultado de un intento → ventana móvil + nivel_habilidad + escalón. */
  const recordLevelResult = useCallback((rec: LevelRecord) => {
    const next = applyLevelResult(stateRef.current.adaptive, rec);
    setState((s) => ({ ...s, adaptive: applyLevelResult(s.adaptive, rec) }));
    if (next.step !== stateRef.current.adaptive.step) {
      track('adaptation_adjustment', { from: stateRef.current.adaptive.step, to: next.step, skill: next.skill });
    }
  }, []);

  /**
   * Un acierto redime un fallo; al llegar a 0 la palabra sale del repaso
   * ("dominada"). Fase 3 — economía desacoplada: dominar una palabra del
   * repaso devuelve +1 vida (la pedagogía alimenta la economía, no al revés).
   */
  const registerCorrect = useCallback((wordId: string) => {
    const { mastered } = applyCorrect(stateRef.current.errors, wordId);
    setState((s) => {
      const cur = s.errors[wordId] ?? 0;
      if (cur <= 0) return s;
      const { errors, mastered: done } = applyCorrect(s.errors, wordId);
      // AC-03: la palabra dominada alimenta el ranking (una sola vez).
      const masteredList = done && !s.mastered.includes(wordId) ? [...s.mastered, wordId] : s.mastered;
      if (done && !s.noAds && !testerGrantsPowers(s.tester) && s.hearts < effectiveMaxHearts(s.pets)) {
        return { ...s, errors, mastered: masteredList, hearts: s.hearts + 1, lastHeartTs: Date.now() };
      }
      return { ...s, errors, mastered: masteredList };
    });
    if (mastered) track('review_mastered', { wordId });
  }, []);

  // Eventos semanales: suma las palabras del tema de la semana y devuelve el
  // premio si este registro completa el reto (el llamador hace addCoins).
  const registerWeeklyMatches = useCallback((wordIds: string[]): number => {
    const { next, prize } = applyWeeklyMatch(stateRef.current.weeklyEvent, wordIds);
    setState((s) => {
      const r = applyWeeklyMatch(s.weeklyEvent, wordIds);
      return { ...s, weeklyEvent: r.next };
    });
    if (prize > 0) track('weekly_event_claimed', { topic: next.topic, weekId: next.weekId, prize });
    return prize;
  }, []);

  const toggleTricky = useCallback((wordId: string) =>
    setState((s) => ({
      ...s,
      tricky: s.tricky.includes(wordId) ? s.tricky.filter((id) => id !== wordId) : [...s.tricky, wordId],
    })), []);

  /* ---------- Boss Stages: tutoriales ya vistos ---------- */

  const markBossSeen = useCallback((bossId: string) =>
    setState((s) => (s.seenBosses.includes(bossId) ? s : { ...s, seenBosses: [...s.seenBosses, bossId] })), []);

  /* ---------- Modo Tester (panel oculto) ---------- */

  const togglePremium = useCallback(() =>
    setState((s) => ({ ...s, noAds: !s.noAds, hearts: MAX_HEARTS, lastHeartTs: Date.now() })), []);

  /** Cheat code: vidas infinitas + minijuegos desbloqueados sin tocar Premium/anuncios. */
  const toggleTester = useCallback(() => {
    if (!testerCheatsEnabled()) return;
    setState((s) => ({ ...s, tester: !s.tester, hearts: MAX_HEARTS, lastHeartTs: Date.now() }));
  }, []);

  /** Desbloquea la campaña completa (1000 niveles, HSK 5, exámenes aprobados). */
  const unlockAll = useCallback(() =>
    setState((s) => ({
      ...s,
      maxLevel: 1000,
      hskUnlocked: 5,
      exams: { 1: true, 2: true, 3: true, 4: true, 5: true },
    })), []);

  const fillBoosters = useCallback(() =>
    setState((s) => ({ ...s, boosters: { fan: 99, hint: 99, hammer: 99 } })), []);

  const resetCalendar = useCallback(() =>
    setState((s) => ({ ...s, calendar: { streak: 0, lastClaim: '' } })), []);

  /* ---------- Mascotas (Parte IV) ---------- */

  const buyPet = useCallback((id: string) => {
    const def = PETS_BY_ID[id];
    if (!def || stateRef.current.pets.owned.includes(id) || stateRef.current.coins < def.price) return false;
    setState((s) => {
      if (s.pets.owned.includes(id) || s.coins < def.price) return s;
      return {
        ...s,
        coins: s.coins - def.price,
        pets: { ...s.pets, owned: [...s.pets.owned, id], equipped: id },
      };
    });
    track('pet_equipped', { pet: id, origin: 'compra' });
    return true;
  }, []);

  const equipPet = useCallback((id: string) => {
    if (!stateRef.current.pets.owned.includes(id) || stateRef.current.pets.equipped === id) return;
    setState((s) => (s.pets.owned.includes(id) ? { ...s, pets: { ...s.pets, equipped: id } } : s));
    track('pet_equipped', { pet: id, origin: 'selector' });
  }, []);

  const addBond = useCallback((points: number) => {
    bondUpRef.current = null;
    setState((s) => ({ ...s, pets: addBondTo(s.pets, points, bondUpRef) }));
    if (bondUpRef.current) track('pet_bond_up', bondUpRef.current);
  }, []);

  const tickPetGifts = useCallback((nowServer: number): number => {
    const tick = giftTick(stateRef.current.pets, nowServer);
    if (!tick) return 0;
    setState((s) => {
      const t = giftTick(s.pets, nowServer);
      if (!t || !s.pets.equipped) return s;
      return {
        ...s,
        pets: {
          ...s.pets,
          giftStored: { ...s.pets.giftStored, [s.pets.equipped]: t.stored },
          giftLastTick: { ...s.pets.giftLastTick, [s.pets.equipped]: t.lastTick },
        },
      };
    });
    return tick.stored;
  }, []);

  const claimPetGift = useCallback((nowServer: number): BoosterId | null => {
    const petId = stateRef.current.pets.equipped;
    const def = petId ? PETS_BY_ID[petId] : null;
    if (!petId || !def) return null;
    const tick = giftTick(stateRef.current.pets, nowServer);
    if (!tick || tick.stored <= 0) return null;
    const booster = rollGiftBooster(def);
    setState((s) => ({
      ...s,
      boosters: { ...s.boosters, [booster]: s.boosters[booster] + 1 },
      pets: {
        ...s.pets,
        giftStored: { ...s.pets.giftStored, [petId]: Math.max(0, (s.pets.giftStored[petId] ?? tick.stored) - 1) },
        giftLastTick: { ...s.pets.giftLastTick, [petId]: tick.lastTick },
      },
    }));
    track('pet_gift_claimed', { pet: petId, booster });
    return booster;
  }, []);

  const startRepaso = useCallback((wordIds: string[], nowServer: number) =>
    setState((s) => ({
      ...s,
      pets: { ...s.pets, repaso: { date: new Date(nowServer).toISOString().slice(0, 10), wordIds, correct: 0 } },
    })), []);

  const finishRepaso = useCallback((nowServer: number) => {
    const repaso = stateRef.current.pets.repaso;
    if (!repaso.date || repaso.correct > 0) return; // ya cerrado hoy
    bondUpRef.current = null;
    setState((s) => {
      // Maestría real: cada palabra del quiz redime un fallo del Libro de Repaso
      let errors = s.errors;
      const masteredNow: string[] = [];
      for (const id of s.pets.repaso.wordIds) {
        const r = applyCorrect(errors, id);
        errors = r.errors;
        if (r.mastered) masteredNow.push(id);
      }
      // AC-03: las palabras dominadas en el repaso de la mascota también cuentan.
      const mastered = masteredNow.length
        ? [...s.mastered, ...masteredNow.filter((id) => !s.mastered.includes(id))]
        : s.mastered;
      return {
        ...s,
        errors,
        mastered,
        pets: addBondTo(
          { ...s.pets, repaso: { ...s.pets.repaso, correct: s.pets.repaso.wordIds.length } },
          BOND.REPASO_CORRECT, bondUpRef,
        ),
      };
    });
    if (bondUpRef.current) track('pet_bond_up', bondUpRef.current);
  }, []);

  return (
    <StoreCtx.Provider value={{
      state, setProfile, spendHeart, addHearts, addCoins, spendCoins,
      completeLevel, addToLibrary, useBooster, addBooster, setNoAds, watchAd,
      completeMinigame, buyTheme, setTheme, compensateLegacyTheme, passExam, resetAll,
      claimDaily, addSpins, spendSpin, addPair, switchPair,
      registerError, registerCorrect, toggleTricky, registerWeeklyMatches, recordLevelResult, registerFirstTry, markBossSeen,
      togglePremium, toggleTester, unlockAll, fillBoosters, resetCalendar,
      buyPet, equipPet, addBond, tickPetGifts, claimPetGift, startRepaso, finishRepaso,
    }}>
      {children}
    </StoreCtx.Provider>
  );
}

export function useGame(): Store {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useGame fuera de GameProvider');
  return ctx;
}
