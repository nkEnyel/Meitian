import { describe, it, expect, beforeEach, vi } from 'vitest';

// Shim de localStorage para el entorno node de vitest (sin DOM).
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.resetModules();
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  };
});

async function load() {
  return import('@/lib/settings');
}

describe('Ajustes locales (música, sfx, vibración)', () => {
  it('por defecto todo activado', async () => {
    const { getSettings } = await load();
    expect(getSettings()).toEqual({ music: true, sfx: true, vibration: true });
  });

  it('setSetting persiste en localStorage y notifica', async () => {
    const { getSettings, setSetting, onSettingsChange } = await load();
    const seen: boolean[] = [];
    onSettingsChange((s) => seen.push(s.music));
    setSetting('music', false);
    expect(getSettings().music).toBe(false);
    expect(JSON.parse(store.get('meitian-settings-v1')!).music).toBe(false);
    expect(seen).toEqual([false]);
  });

  it('sobrevive a JSON corrupto cayendo a los valores por defecto', async () => {
    store.set('meitian-settings-v1', '{no-es-json');
    const { getSettings } = await load();
    expect(getSettings()).toEqual({ music: true, sfx: true, vibration: true });
  });

  it('mezcla ajustes guardados con los valores por defecto', async () => {
    store.set('meitian-settings-v1', JSON.stringify({ vibration: false }));
    const { getSettings } = await load();
    expect(getSettings()).toEqual({ music: true, sfx: true, vibration: false });
  });
});
