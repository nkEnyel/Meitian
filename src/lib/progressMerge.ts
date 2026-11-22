import { regenHearts, type GameState } from './store';
import type { AdaptiveState, LevelRecord } from '../game/adaptive';
import { defaultPetsState, type PetsState } from '../game/pets';

/**
 * Fusión profunda del progreso de un par de idiomas (Fase 3 — plataforma).
 *
 * El sync clásico era "último escritor gana" sobre el blob completo: si dos
 * dispositivos jugaban offline, uno perdía TODA su partida al sincronizar.
 * Aquí cada campo se fusiona con semántica de no-pérdida:
 *
 * - Escalares de progreso (perlas, maxLevel, giros…): máximo.
 * - Mapas por clave (estrellas por nivel, exámenes, errores…): máximo por clave.
 * - Listas de colección (biblioteca, álbum, avatares, temas…): unión sin duplicados.
 * - Vidas: máximo tras aplicar la regeneración a ambos lados (justo con el reloj).
 * - Preferencias (avatar equipado, tema activo): las del lado más reciente.
 *
 * Todas las operaciones son idempotentes y conmutativas: dos dispositivos que
 * se fusionan mutuamente convergen al mismo estado (estilo CRDT), y fusionar
 * con uno mismo nunca cambia nada.
 */

/** Progreso persistido por par = GameState sin los datos de cuenta/sesión. */
export type PairProgress = Omit<GameState, 'profile' | 'pairs' | 'noAds' | 'tester'>;

type Dict = Record<string, unknown>;

const num = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

/** Máximo por clave de un mapa numérico. */
function mergeNumRecord(a: Dict, b: Dict): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    out[k] = Math.max(num(a[k]), num(b[k]));
  }
  return out;
}

/** OR por clave de un mapa booleano (exámenes HSK aprobados). */
function mergeBoolRecord(a: Dict, b: Dict): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    out[k] = !!(a[k] || b[k]);
  }
  return out;
}

/** Unión estable: conserva el orden de `a` y añade las novedades de `b`. */
function unionList(a: unknown, b: unknown): string[] {
  const la = Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : [];
  const lb = Array.isArray(b) ? b.filter((x): x is string => typeof x === 'string') : [];
  const seen = new Set(la);
  const out = [...la];
  for (const item of lb) {
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

/**
 * Fusiona dos versiones del progreso de un par.
 * `prefSide` decide de dónde salen las preferencias (avatar/tema): el lado
 * cuyo `updatedAt` sea más reciente según el sync.
 */
export function mergeProgress(
  a: Partial<PairProgress>,
  b: Partial<PairProgress>,
  prefSide: 'a' | 'b' = 'a',
): PairProgress {
  const da = a as Dict;
  const db = b as Dict;
  const pref = prefSide === 'a' ? da : db;

  // Vidas: gana el lado con más vidas TRAS regenerar con el reloj actual,
  // pero se persisten los valores ORIGINALES del lado ganador (regenHearts
  // normaliza el ts a "ahora" cuando está lleno y rompería la idempotencia).
  const ra = regenHearts(num(da.hearts, 0), num(da.lastHeartTs, Date.now()));
  const rb = regenHearts(num(db.hearts, 0), num(db.lastHeartTs, Date.now()));
  const heartWinner = ra.hearts >= rb.hearts ? da : db;
  const hearts = { hearts: num(heartWinner.hearts, 0), ts: num(heartWinner.lastHeartTs, Date.now()) };

  // Calendario: racha máxima; último claim el más reciente (fechas ISO comparan como texto).
  const ca = (da.calendar ?? {}) as Dict;
  const cb = (db.calendar ?? {}) as Dict;

  // Reto semanal: semana distinta → gana la más reciente (weekId compara como
  // texto); misma semana → progreso máximo y premio cobrado si lo cobró
  // cualquiera de los dos dispositivos (evita doble cobro).
  const ea = (da.weeklyEvent ?? null) as { weekId?: string; topic?: string; count?: number; claimed?: boolean } | null;
  const eb = (db.weeklyEvent ?? null) as { weekId?: string; topic?: string; count?: number; claimed?: boolean } | null;
  const weeklyEvent = (() => {
    if (!ea) return eb ?? null;
    if (!eb) return ea;
    if (str(ea.weekId) !== str(eb.weekId)) return str(ea.weekId) >= str(eb.weekId) ? ea : eb;
    return {
      weekId: str(ea.weekId),
      topic: str(ea.topic || eb.topic),
      count: Math.max(num(ea.count), num(eb.count)),
      claimed: !!(ea.claimed || eb.claimed),
    };
  })();

  const ba = (da.boosters ?? {}) as Dict;
  const bb = (db.boosters ?? {}) as Dict;

  // Perfil adaptativo §8.1: gana el lado con más historial (ventana más larga);
  // racha y fallos por nivel se fusionan por máximo (semántica de no-pérdida).
  const aa = (da.adaptive ?? {}) as Dict;
  const ab = (db.adaptive ?? {}) as Dict;
  const wa = Array.isArray(aa.window) ? aa.window.length : 0;
  const wb = Array.isArray(ab.window) ? ab.window.length : 0;
  const aw = wa >= wb ? aa : ab;
  const aStep = num(aw.step);
  const adaptive: AdaptiveState = {
    skill: num(aw.skill),
    step: (aStep >= 2 ? 2 : aStep === 1 ? 1 : 0),
    window: (Array.isArray(aw.window) ? aw.window : []) as LevelRecord[],
    winStreak: Math.max(num(aa.winStreak), num(ab.winStreak)),
    failsOnLevel: mergeNumRecord((aa.failsOnLevel ?? {}) as Dict, (ab.failsOnLevel ?? {}) as Dict) as Record<number, number>,
    lastPlayedAt: Math.max(num(aa.lastPlayedAt), num(ab.lastPlayedAt)),
  };

  // Parte IV Mascotas: unión de propiedad, vínculo por máximo; repaso gana el más reciente.
  const pa = (da.pets ?? {}) as Dict;
  const pb = (db.pets ?? {}) as Dict;
  const repA = (pa.repaso ?? {}) as Dict;
  const repB = (pb.repaso ?? {}) as Dict;
  const ownedPets = unionList(pa.owned, pb.owned);
  const pets: PetsState = {
    ...defaultPetsState(),
    owned: ownedPets,
    equipped: (ownedPets.includes(str(pa.equipped)) ? str(pa.equipped) : null)
      ?? (ownedPets.includes(str(pb.equipped)) ? str(pb.equipped) : null),
    bond: mergeNumRecord((pa.bond ?? {}) as Dict, (pb.bond ?? {}) as Dict),
    giftStored: mergeNumRecord((pa.giftStored ?? {}) as Dict, (pb.giftStored ?? {}) as Dict),
    giftLastTick: mergeNumRecord((pa.giftLastTick ?? {}) as Dict, (pb.giftLastTick ?? {}) as Dict),
    repaso: str(repA.date) >= str(repB.date)
      ? { date: str(repA.date), wordIds: Array.isArray(repA.wordIds) ? repA.wordIds as string[] : [], correct: num(repA.correct) }
      : { date: str(repB.date), wordIds: Array.isArray(repB.wordIds) ? repB.wordIds as string[] : [], correct: num(repB.correct) },
  };

  return {
    hearts: hearts.hearts,
    lastHeartTs: hearts.ts,
    coins: Math.max(num(da.coins), num(db.coins)),
    stars: mergeNumRecord((da.stars ?? {}) as Dict, (db.stars ?? {}) as Dict) as Record<number, number>,
    // AC-03: niveles completados SIN boosters (OR por clave: basta un
    // dispositivo que lo completara limpio). Es la base del ranking.
    cleanLevels: mergeBoolRecord((da.cleanLevels ?? {}) as Dict, (db.cleanLevels ?? {}) as Dict) as Record<number, true>,
    // AC-03: palabras dominadas del Libro de Repaso (unión sin duplicados).
    mastered: unionList(da.mastered, db.mastered),
    maxLevel: Math.max(num(da.maxLevel, 1), num(db.maxLevel, 1)),
    boosters: {
      fan: Math.max(num(ba.fan), num(bb.fan)),
      hint: Math.max(num(ba.hint), num(bb.hint)),
      hammer: Math.max(num(ba.hammer), num(bb.hammer)),
    },
    library: unionList(da.library, db.library),
    album: unionList(da.album, db.album),
    minigameStars: mergeNumRecord((da.minigameStars ?? {}) as Dict, (db.minigameStars ?? {}) as Dict),
    adsWatched: Math.max(num(da.adsWatched), num(db.adsWatched)),
    levelsWon: Math.max(num(da.levelsWon), num(db.levelsWon)),
    avatar: str(pref.avatar, 'default'),
    avatarsOwned: unionList(da.avatarsOwned, db.avatarsOwned),
    theme: str(pref.theme, 'cielo'),
    themesOwned: unionList(da.themesOwned, db.themesOwned),
    hskUnlocked: Math.max(num(da.hskUnlocked, 1), num(db.hskUnlocked, 1)),
    exams: mergeBoolRecord((da.exams ?? {}) as Dict, (db.exams ?? {}) as Dict) as Record<number, boolean>,
    spins: Math.max(num(da.spins), num(db.spins)),
    calendar: {
      streak: Math.max(num(ca.streak), num(cb.streak)),
      lastClaim: str(ca.lastClaim) >= str(cb.lastClaim) ? str(ca.lastClaim) : str(cb.lastClaim),
    },
    errors: mergeNumRecord((da.errors ?? {}) as Dict, (db.errors ?? {}) as Dict),
    tricky: unionList(da.tricky, db.tricky),
    seenBosses: unionList(da.seenBosses, db.seenBosses),
    adaptive,
    wordDiff: mergeNumRecord((da.wordDiff ?? {}) as Dict, (db.wordDiff ?? {}) as Dict),
    pets,
    weeklyEvent: weeklyEvent as PairProgress['weeklyEvent'],
  };
}

/**
 * JSON canónico (claves ordenadas en profundidad): Postgres JSONB no conserva
 * el orden de las claves, así que las comparaciones de igualdad entre el blob
 * local y el del servidor deben hacerse con esta forma normalizada o se
 * detectarían "cambios" fantasma en cada sincronización.
 */
export function canonicalJson(value: unknown): string {
  const norm = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(norm);
    if (v !== null && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      return Object.fromEntries(Object.keys(o).sort().map((k) => [k, norm(o[k])]));
    }
    return v;
  };
  return JSON.stringify(norm(value));
}

/**
 * Igualdad de progreso para el sync: como canonicalJson pero las LISTAS de ids
 * (biblioteca, álbum, avatares…) comparan como conjuntos. El orden de
 * descubrimiento es cosmético y cada dispositivo conserva el suyo; compararlo
 * estrictamente causaría re-subidas infinitas entre dispositivos (ping-pong).
 */
export function progressEqual(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      return { __set: v.map((x) => canonicalJson(norm(x))).sort() };
    }
    if (v !== null && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      return Object.fromEntries(Object.keys(o).sort().map((k) => [k, norm(o[k])]));
    }
    return v;
  };
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}
