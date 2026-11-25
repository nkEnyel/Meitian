import { useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * The 7-tap tester cheat (infinite lives, Premium, pearls) is a debug tool.
 * Release / production builds leave it off, even if a previous debug session
 * saved `tester: true` on the device.
 */
interface AdsBuildPlugin {
  isDebuggable(): Promise<{ debuggable: boolean }>;
}

const AdsBuild = registerPlugin<AdsBuildPlugin>('AdsBuild');

let cheats = import.meta.env.DEV;
const listeners = new Set<() => void>();
let pending: Promise<void> | null = null;

function publish(next: boolean) {
  if (cheats === next) return;
  cheats = next;
  listeners.forEach((fn) => fn());
}

export function testerCheatsEnabled(): boolean {
  return cheats;
}

/** Pure check so release builds ignore a persisted tester flag. */
export function testerGrantsPowers(testerFlag: boolean, cheatsEnabled = testerCheatsEnabled()): boolean {
  return cheatsEnabled && testerFlag;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useTesterCheats(): boolean {
  return useSyncExternalStore(subscribe, testerCheatsEnabled, () => false);
}

/** Debug APKs report FLAG_DEBUGGABLE. Vite dev is on immediately. Production web and release AABs stay off. */
export function initBuildFlags(): Promise<void> {
  if (pending) return pending;
  pending = (async () => {
    if (import.meta.env.DEV) {
      publish(true);
      return;
    }
    if (!Capacitor.isNativePlatform()) {
      publish(false);
      return;
    }
    try {
      const result = await AdsBuild.isDebuggable();
      publish(result.debuggable === true);
    } catch {
      publish(false);
    }
  })();
  return pending;
}
