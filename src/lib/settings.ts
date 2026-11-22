// Ajustes locales del dispositivo: música ambiental, efectos de sonido y
// vibración. Se guardan SOLO en localStorage (no se sincronizan con el
// servidor): son preferencias del dispositivo, no del perfil.

export interface Settings {
  music: boolean;
  sfx: boolean;
  vibration: boolean;
}

const KEY = 'meitian-settings-v1';

const DEFAULTS: Settings = { music: true, sfx: true, vibration: true };

let cache: Settings | null = null;
const listeners = new Set<(s: Settings) => void>();

export function getSettings(): Settings {
  if (cache) return cache;
  let stored: Partial<Settings> = {};
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) stored = JSON.parse(raw) as Partial<Settings>;
  } catch {
    stored = {}; // JSON corrupto o sin storage: valores por defecto
  }
  cache = {
    music: typeof stored.music === 'boolean' ? stored.music : DEFAULTS.music,
    sfx: typeof stored.sfx === 'boolean' ? stored.sfx : DEFAULTS.sfx,
    vibration: typeof stored.vibration === 'boolean' ? stored.vibration : DEFAULTS.vibration,
  };
  return cache;
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Settings {
  const next = { ...getSettings(), [key]: value };
  cache = next;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* sin storage: el ajuste vive solo en memoria */
  }
  for (const fn of listeners) fn(next);
  return next;
}

/** Suscripción para componentes React; devuelve la función de baja. */
export function onSettingsChange(fn: (s: Settings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
