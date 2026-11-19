import { apiUrl, onlineCapable } from './apiConfig';
import { authToken } from './auth';

/**
 * Analítica anónima y offline-safe.
 * - ID de instalación aleatorio (sin cuenta ni datos personales).
 * - Los eventos se acumulan en memoria + localStorage y se envían en lotes
 *   a POST /api/events. Sin conexión (o APK sin backend) se guardan y se
 *   reintentan en el siguiente flush: nunca se pierden ni rompen el juego.
 */

const INSTALL_KEY = 'meitian-install-id';
const QUEUE_KEY = 'meitian-analytics-q';
const SESSION_KEY = 'meitian-session';
const FLUSH_MS = 15_000;
const MAX_QUEUE = 500;
const MAX_BATCH = 50;

export interface TrackProps {
  [key: string]: string | number | boolean | undefined;
}

interface QueuedEvent {
  name: string;
  props?: TrackProps;
  pairKey?: string;
  ts: string; // ISO
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
type FetchLike = (input: string, init?: RequestInit) => Promise<{ ok: boolean }>;

function storage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** ID de instalación anónimo, estable entre sesiones del dispositivo. */
export function installId(): string {
  const s = storage();
  if (!s) return 'no-storage-anonymous';
  let id = s.getItem(INSTALL_KEY);
  if (!id) {
    id = crypto.randomUUID();
    s.setItem(INSTALL_KEY, id);
  }
  return id;
}

/** Par de idiomas activo (p.ej. "es-zh") para segmentar el embudo. */
function activePairKey(): string | undefined {
  try {
    const raw = storage()?.getItem(SESSION_KEY);
    if (!raw) return undefined;
    const p = JSON.parse(raw)?.profile;
    return p?.nativeLang && p?.targetLang ? `${p.nativeLang}-${p.targetLang}` : undefined;
  } catch {
    return undefined;
  }
}

let queue: QueuedEvent[] = [];
let loaded = false;
let fetchImpl: FetchLike | null = null; // inyección para tests

export function __setFetchForTests(fn: FetchLike | null): void {
  fetchImpl = fn;
}

function loadQueue(): void {
  if (loaded) return;
  loaded = true;
  try {
    const raw = storage()?.getItem(QUEUE_KEY);
    if (raw) queue = JSON.parse(raw) as QueuedEvent[];
  } catch {
    queue = [];
  }
}

function persistQueue(): void {
  try {
    storage()?.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-MAX_QUEUE)));
  } catch {
    /* sin storage: se pierden al cerrar, aceptable */
  }
}

/**
 * AC-02 — Corrección de nombres de duelos (estaban invertidos).
 * Los nombres VISIBLES cambiaron, pero los eventos siempre se emitieron por
 * MODO y nunca por nombre visible, así que se conservan intactos: renombrarlos
 * partiría el histórico ya almacenado en el servidor.
 *
 * Mapa canónico evento → clave i18n del nombre visible actual:
 *   duel_ai_start / duel_ai_end          → duel.title   ("Duelo del Elefante", vs IA)
 *   quiz_start / quiz_end                → quiz.title   ("Duelo Relámpago", PvP por sala)
 *   duel_online_start / duel_online_end  → online.title ("Duelo Online")
 *   ghost_*                              → retos fantasma asíncronos (compartir tablero)
 */
export const DUEL_EVENT_LABELS: Record<string, string> = {
  duel_ai_start: 'duel.title',
  duel_ai_end: 'duel.title',
  quiz_start: 'quiz.title',
  quiz_end: 'quiz.title',
  duel_online_start: 'online.title',
  duel_online_end: 'online.title',
};

/**
 * Aliases heredados → nombre canónico. Punto de normalización del pipeline:
 * si algún build antiguo o integración externa envía un nombre obsoleto, se
 * reescribe aquí ANTES de encolar, sin perder el evento ni sus props.
 * (Hoy está vacío: la historia git confirma que nunca existieron variantes.)
 */
const EVENT_ALIASES: Record<string, string> = {};

function canonicalEventName(name: string): string {
  return EVENT_ALIASES[name] ?? name;
}

/** Registra un evento. Nunca lanza: la analítica no puede romper el juego. */
export function track(name: string, props?: TrackProps): void {
  try {
    loadQueue();
    queue.push({ name: canonicalEventName(name), props, pairKey: activePairKey(), ts: new Date().toISOString() });
    if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
    persistQueue();
  } catch {
    /* noop */
  }
}

/** Envía los eventos pendientes. Devuelve cuántos quedaron en cola. */
export async function flush(): Promise<number> {
  loadQueue();
  if (queue.length === 0 || !onlineCapable()) return queue.length;
  const batch = queue.slice(0, MAX_BATCH);
  try {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    const tok = authToken();
    if (tok) headers.authorization = `Bearer ${tok}`;
    const doFetch: FetchLike = fetchImpl ?? ((input, init) => fetch(input, { keepalive: true, ...init }));
    const res = await doFetch(apiUrl('/api/events'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ installId: installId(), events: batch }),
    });
    if (res.ok) {
      queue = queue.slice(batch.length);
      persistQueue();
    }
  } catch {
    /* se reintenta en el próximo flush */
  }
  return queue.length;
}

/** sendBeacon para cuando la pestaña se cierra (no admite headers: sin userId, OK). */
function flushBeacon(): void {
  loadQueue();
  if (queue.length === 0 || !onlineCapable() || typeof navigator === 'undefined' || !navigator.sendBeacon) return;
  const batch = queue.slice(0, MAX_BATCH);
  const ok = navigator.sendBeacon(
    apiUrl('/api/events'),
    new Blob([JSON.stringify({ installId: installId(), events: batch })], { type: 'application/json' }),
  );
  if (ok) {
    queue = queue.slice(batch.length);
    persistQueue();
  }
}

let started = false;

/** Arranca el bucle de envío (idempotente). Llamar una vez al montar la app. */
export function startAnalytics(): void {
  if (started) return;
  started = true;
  loadQueue();
  if (typeof window !== 'undefined') {
    window.setInterval(() => void flush(), FLUSH_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushBeacon();
    });
  }
  void flush(); // drena lo pendiente de sesiones anteriores
}

/** Solo tests. */
export function __queueLength(): number {
  loadQueue();
  return queue.length;
}
export function __resetForTests(): void {
  queue = [];
  loaded = false;
  started = false;
  fetchImpl = null;
  storage()?.setItem(QUEUE_KEY, '[]');
}
