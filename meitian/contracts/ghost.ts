/**
 * Reto por enlace (duelo fantasma): contrato compartido cliente/servidor.
 *
 * Flujo viral: un jugador termina un duelo y genera un enlace `/reto/CODIGO`.
 * Su amigo lo abre SIN cuenta, juega el MISMO tablero (misma semilla) contra
 * el "fantasma" (la grabación de parejas del retador) y al terminar puede
 * encadenar su propio reto. La cuenta solo se pide después, para la revancha.
 */

/** Alfabeto sin caracteres ambiguos (sin 0/O ni 1/I/L). */
export const GHOST_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const GHOST_CODE_LENGTH = 6;
export const GHOST_TTL_DAYS = 7;
export const GHOST_MAX_PAIRS = 16;
export const GHOST_MAX_TIMELINE = 40;
export const GHOST_MAX_DURATION_MS = 15 * 60 * 1000;
export const GHOST_NAME_MAX = 24;
/** Ventana de idempotencia: re-tap en "Desafiar" no duplica retos. */
export const GHOST_CREATE_IDEMPOTENT_MS = 10 * 60 * 1000;

/** [msTranscurridos, parejasAcumuladas] — un punto del replay del fantasma. */
export type GhostTimelineEntry = [number, number];

/** Datos de la partida que se convierte en reto. */
export interface GhostCreateInput {
  level: number;
  seed: number;
  pairs: number;
  creatorPairs: number;
  timeline: GhostTimelineEntry[];
  durationMs: number;
  name: string;
  nativeLang: string;
  targetLang: string;
  installId: string;
}

/** Intento de un invitado, tal como se muestra en el marcador público. */
export interface GhostAttemptPublic {
  name: string;
  pairs: number;
  won: boolean;
  durationMs: number;
}

/** Vista pública de un reto (lo que recibe el invitado al abrir el enlace). */
export interface GhostPublic {
  code: string;
  creatorName: string;
  level: number;
  seed: number;
  pairs: number;
  creatorPairs: number;
  timeline: GhostTimelineEntry[];
  durationMs: number;
  nativeLang: string;
  targetLang: string;
  plays: number;
  expiresAt: Date;
  attempts: GhostAttemptPublic[]; // mejores 3
  attemptCount: number;
}

/** Resultado de registrar un intento. */
export interface GhostAttemptResult {
  rank: number; // 1 = mejor de todos los que lo intentaron
  attemptCount: number;
}
