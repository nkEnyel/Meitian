import { trpcVanilla } from '../providers/trpc';
import { getAuth, onAuthChange } from './auth';
import { onlineCapable } from './apiConfig';
import { mergeProgress, progressEqual, type PairProgress } from './progressMerge';
import { raiseWallet } from './wallet';

/**
 * Motor de sincronización de progreso con la nube (fusión profunda por par).
 *
 * - Cada guardado local marca el par como "dirty" con su timestamp.
 * - Al sincronizar: sube los pares y FUSIONA cada fila del servidor con lo
 *   local (unión/máximo por campo — nunca se pierde progreso aunque dos
 *   dispositivos jueguen offline). Si la fusión añade algo que el servidor
 *   no tiene, el par se re-sube para converger (operaciones idempotentes).
 * - Si el par ACTIVO cambia, avisa al store para que recargue su estado.
 * - Sin sesión o sin backend (APK sin VITE_API_URL) no hace nada: el juego
 *   sigue funcionando offline.
 */

const META_KEY = 'meitian-sync-meta';
const pairStorageKey = (pair: string) => `meitian-save-${pair}`;

type Meta = Record<string, number>;

function getMeta(): Meta {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) ?? '{}') as Meta;
  } catch {
    return {};
  }
}

function setMeta(meta: Meta): void {
  localStorage.setItem(META_KEY, JSON.stringify(meta));
}

/** Marca un par como modificado localmente (llamado por el store al persistir). */
export function markDirty(pair: string, ts = Date.now()): void {
  const meta = getMeta();
  meta[pair] = ts;
  setMeta(meta);
  void scheduleSync();
}

/** Pares con progreso local y su timestamp (los que no tienen ts se suben ya). */
export function localPairs(): string[] {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith('meitian-save-'))
    .map((k) => k.slice('meitian-save-'.length))
    .filter((p) => /^[a-z]{2}-[a-z]{2}$/.test(p));
}

/** Callbacks para recargar el store cuando la nube sobrescribe el par activo. */
const appliedListeners = new Set<() => void>();
export function onProgressApplied(fn: () => void): () => void {
  appliedListeners.add(fn);
  return () => appliedListeners.delete(fn);
}

let syncing = false;
let scheduled = false;

/** Sincronización completa: push de dirty + pull de lo más nuevo. */
export async function syncNow(activePair?: string): Promise<'ok' | 'skip' | 'error'> {
  if (syncing) return 'skip';
  if (!getAuth() || !onlineCapable()) return 'skip';
  syncing = true;
  try {
    const meta = getMeta();
    const dirty = localPairs().filter((p) => meta[p] !== undefined || true); // todos con ts; los sin ts arrancan ahora
    const items = dirty.map((pair) => {
      const ts = meta[pair] ?? Date.now();
      const raw = localStorage.getItem(pairStorageKey(pair));
      return { pairKey: pair, data: raw ? JSON.parse(raw) : {}, updatedAt: new Date(ts) };
    });
    const rows = await trpcVanilla.sync.push.mutate({ items });
    const newMeta = { ...meta };
    let activeChanged = false;
    for (const row of rows) {
      const serverTs = row.updatedAt instanceof Date ? row.updatedAt.getTime() : new Date(row.updatedAt).getTime();
      const localRaw = localStorage.getItem(pairStorageKey(row.pairKey));
      let localData: Partial<PairProgress> = {};
      try { localData = localRaw ? (JSON.parse(localRaw) as Partial<PairProgress>) : {}; } catch { localData = {}; }

      // Fusión profunda: las preferencias (avatar/tema) las manda el lado más reciente.
      const merged = mergeProgress(localData, row.data as Partial<PairProgress>, serverTs > (newMeta[row.pairKey] ?? 0) ? 'b' : 'a');
      // Igualdad por conjuntos en las listas: cada dispositivo conserva su orden
      // de descubrimiento; compararlo estricto causaría re-subidas infinitas.
      if (!progressEqual(merged, localData)) {
        localStorage.setItem(pairStorageKey(row.pairKey), JSON.stringify(merged));
        if (row.pairKey === activePair) activeChanged = true;
      }
      // Perlas globales: el monedero de cuenta sube si la nube trae un saldo
      // mayor en cualquier par (fusión por máximo, nunca baja por un pull).
      raiseWallet((merged as { coins?: unknown }).coins);
      newMeta[row.pairKey] = Math.max(newMeta[row.pairKey] ?? 0, serverTs);
      // El servidor no tiene la fusión completa → re-subir con ts actual para converger.
      if (!progressEqual(merged, row.data)) {
        newMeta[row.pairKey] = Date.now();
      }
    }
    setMeta(newMeta);
    if (activeChanged) appliedListeners.forEach((fn) => fn());
    return 'ok';
  } catch {
    return 'error';
  } finally {
    syncing = false;
  }
}

/**
 * Restaura la sesión de juego desde la nube tras un login en un dispositivo
 * SIN perfil local (app recién instalada): la nube guarda progreso por par
 * pero no el perfil activo, así que se reconstruye a partir de las filas —
 * el par más reciente pasa a ser el activo. Devuelve true si restauró algo
 * y avisa al store para que recargue el estado completo desde localStorage.
 */
export async function restoreSessionFromCloud(): Promise<boolean> {
  if (!getAuth() || !onlineCapable()) return false;
  try {
    const raw = localStorage.getItem('meitian-session');
    const sess = raw
      ? JSON.parse(raw)
      : { profile: null, pairs: [], noAds: false, tester: false };
    if (sess?.profile) return false; // ya hay perfil local: nada que restaurar

    const rows = await trpcVanilla.sync.getAll.query();
    if (!rows.length) return false;

    const sorted = [...rows].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    const meta = getMeta();
    for (const row of sorted) {
      const ts = new Date(row.updatedAt).getTime();
      localStorage.setItem(pairStorageKey(row.pairKey), JSON.stringify(row.data));
      meta[row.pairKey] = Math.max(meta[row.pairKey] ?? 0, ts);
    }
    setMeta(meta);

    const [nativeLang, targetLang] = sorted[0].pairKey.split('-');
    sess.profile = {
      email: getAuth()!.user.email,
      nativeLang,
      targetLang,
      createdAt: Date.now(),
    };
    sess.pairs = sorted.map((r) => {
      const [native, target] = r.pairKey.split('-');
      return { native, target };
    });
    localStorage.setItem('meitian-session', JSON.stringify(sess));
    appliedListeners.forEach((fn) => fn());
    return true;
  } catch {
    return false;
  }
}

/** Debounce ligero: agrupa ráfagas de guardados en una sola sincronización. */
function scheduleSync(): void {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    const session = (() => {
      try {
        const s = JSON.parse(localStorage.getItem('meitian-session') ?? 'null');
        return s?.profile ? `${s.profile.nativeLang}-${s.profile.targetLang}` : undefined;
      } catch {
        return undefined;
      }
    })();
    void syncNow(session);
  }, 4000);
}

/** Arranca la sincronización automática (intervalo + volver a la pestaña + login). */
export function startAutoSync(getActivePair: () => string | undefined): () => void {
  const tick = () => void syncNow(getActivePair());
  const interval = window.setInterval(tick, 45_000);
  const onVis = () => { if (document.visibilityState === 'visible') tick(); };
  document.addEventListener('visibilitychange', onVis);
  const offAuth = onAuthChange((auth) => { if (auth) tick(); });
  tick(); // sincroniza al arrancar si ya había sesión
  return () => {
    window.clearInterval(interval);
    document.removeEventListener('visibilitychange', onVis);
    offAuth();
  };
}
