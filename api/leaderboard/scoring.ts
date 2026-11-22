/**
 * AC-03 — Puntuación del scoreboard global por idioma (SOLO servidor).
 *
 * puntuación = nivel_máximo × 1000 + palabras_dominadas × 10 + estrellas × 3 − penalización
 *
 * Reglas del Plan de Acción:
 * - nivel_máximo y estrellas cuentan SOLO niveles completados SIN boosters
 *   (los boosters no puntúan; completar el nivel limpio más tarde lo rehabilita).
 *   El cliente registra `cleanLevels` (nivel → true si se completó sin
 *   boosters). Filas de progreso sincronizadas por clientes antiguos no llevan
 *   ese campo: cuentan todos sus niveles con estrellas (ver limitación abajo).
 * - palabras_dominadas: palabras que salieron del Libro de Repaso (errores a 0).
 * - Desempate: mayor nivel_habilidad; si persiste, quien alcanzó antes la
 *   puntuación (se resuelve en SQL con achieved_at; aquí va el comparador puro).
 * - Penalización por inactividad (>30 días): importe NO especificado en el
 *   documento → configurable (LEADERBOARD_PENALTY_POINTS), 0 = desactivada.
 *   No se inventa ningún valor.
 * - Idempotencia: la función es pura sobre el progreso; recalcular dos veces
 *   el mismo estado produce exactamente la misma fila (nunca suma).
 * - Cualquier campo `score` enviado por el cliente se IGNORA: solo se leen
 *   los hechos de progreso (estrellas, niveles limpios, dominadas, habilidad).
 *
 * LIMITACIÓN DOCUMENTADA (auditoría Paso 1): las partidas anteriores a AC-03
 * no registraban qué niveles se completaron con boosters ni qué palabras se
 * dominaron (solo existe la ventana móvil de §8.1). El histórico se recalcula
 * tratando los niveles con estrellas como limpios y 0 palabras dominadas;
 * los clientes AC-03 rellenan `cleanLevels` al cargar el guardado y el dato
 * es exacto desde entonces. No se inventa progreso histórico.
 */

export const INACTIVITY_DAYS = 30;
const DAY_MS = 24 * 3600 * 1000;

export interface ScoreBreakdown {
  score: number;
  maxLevel: number;       // nivel máximo completado sin boosters
  masteredWords: number;  // palabras dominadas del Libro de Repaso
  stars: number;          // estrellas de niveles limpios
  skill: number;          // nivel_habilidad ×1000 (0..1000)
  penalty: number;        // penalización aplicada (0 salvo configuración)
  avatar: string;         // avatar/mascota equipada (dato público del ranking)
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

type Dict = Record<string, unknown>;

/** ids de niveles completados sin boosters (mapa nivel→true del cliente). */
function cleanSet(raw: unknown): Set<number> {
  const out = new Set<number>();
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Dict)) {
      const n = Number(k);
      if (v === true && Number.isInteger(n) && n > 0) out.add(n);
    }
  }
  return out;
}

/**
 * Calcula el desglose de puntuación a partir del progreso sincronizado de UN
 * par de idiomas. `penaltyPoints` viene de configuración (0 = desactivada).
 */
export function computeScore(
  data: unknown,
  opts: { penaltyPoints?: number; now?: number } = {},
): ScoreBreakdown {
  const d: Dict = data && typeof data === "object" ? (data as Dict) : {};
  const now = opts.now ?? Date.now();
  const penaltyPoints = Math.max(0, Math.floor(opts.penaltyPoints ?? 0));

  // Sin campo cleanLevels → progreso sincronizado por un cliente anterior a
  // AC-03: sus niveles con estrellas cuentan como limpios (limitación doc.).
  const hasCleanTracking = d.cleanLevels !== undefined;
  const clean = cleanSet(d.cleanLevels);

  // Estrellas por nivel: solo niveles limpios; valores válidos 1..3.
  let maxLevel = 0;
  let stars = 0;
  const rawStars = d.stars && typeof d.stars === "object" ? (d.stars as Dict) : {};
  for (const [k, v] of Object.entries(rawStars)) {
    const level = Number(k);
    const s = typeof v === "number" ? Math.floor(v) : 0;
    if (!Number.isInteger(level) || level <= 0 || s <= 0) continue;
    if (hasCleanTracking && !clean.has(level)) continue; // boosters no puntúan
    maxLevel = Math.max(maxLevel, level);
    stars += Math.min(3, s);
  }

  // Palabras dominadas: lista de ids únicos que salieron del Libro de Repaso.
  const mastered = Array.isArray(d.mastered)
    ? new Set(d.mastered.filter((x): x is string => typeof x === "string")).size
    : 0;

  // nivel_habilidad (§8.1): 0..1 → 0..1000 para desempate entero.
  const adaptive = d.adaptive && typeof d.adaptive === "object" ? (d.adaptive as Dict) : {};
  const rawSkill = typeof adaptive.skill === "number" ? adaptive.skill : 0;
  const skill = Math.round(clamp01(rawSkill) * 1000);

  // Penalización por inactividad: desactivada salvo configuración explícita.
  const lastPlayedAt = typeof adaptive.lastPlayedAt === "number" ? adaptive.lastPlayedAt : 0;
  const inactive = lastPlayedAt > 0 && now - lastPlayedAt > INACTIVITY_DAYS * DAY_MS;
  const penalty = penaltyPoints > 0 && inactive ? penaltyPoints : 0;

  const score = Math.max(0, maxLevel * 1000 + mastered * 10 + stars * 3 - penalty);

  const avatar = typeof d.avatar === "string" && d.avatar.length > 0 && d.avatar.length <= 40
    ? d.avatar
    : "default";

  return { score, maxLevel, masteredWords: mastered, stars, skill, penalty, avatar };
}

export interface RankedRow {
  score: number;
  skill: number;
  achievedAt: Date | number;
}

/**
 * Desempate del ranking (Paso 2): más puntos → más nivel_habilidad → quien
 * alcanzó ANTES la puntuación. Devuelve <0 si `a` va delante de `b`.
 * Debe coincidir con el ORDER BY de SQL (score DESC, skill DESC, achieved ASC).
 */
export function compareRankings(a: RankedRow, b: RankedRow): number {
  if (a.score !== b.score) return b.score - a.score;
  if (a.skill !== b.skill) return b.skill - a.skill;
  const ta = a.achievedAt instanceof Date ? a.achievedAt.getTime() : a.achievedAt;
  const tb = b.achievedAt instanceof Date ? b.achievedAt.getTime() : b.achievedAt;
  return ta - tb;
}
