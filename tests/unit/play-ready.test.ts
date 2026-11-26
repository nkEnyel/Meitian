import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { AGE_STORAGE_KEY, isChildDirected, readAgeCohort, writeAgeCohort } from '../../src/lib/age';
import { DELETE_ACCOUNT_URL, PRIVACY_URL } from '../../src/lib/legal';
import { HEART_REGEN_MS } from '../../src/lib/store';
import { testerGrantsPowers } from '../../src/lib/buildFlags';

describe('age gate', () => {
  it('stores under-13 and 13+ and treats only under-13 as child-directed', () => {
    const mem = new Map<string, string>();
    viStore(mem);
    expect(readAgeCohort()).toBeNull();
    expect(isChildDirected()).toBe(false);
    writeAgeCohort('under13');
    expect(mem.get(AGE_STORAGE_KEY)).toBe('under13');
    expect(isChildDirected()).toBe(true);
    writeAgeCohort('13plus');
    expect(readAgeCohort()).toBe('13plus');
    expect(isChildDirected()).toBe(false);
  });
});

describe('legal urls', () => {
  it('points privacy and account deletion at the public Railway site', () => {
    expect(PRIVACY_URL).toBe('https://app-production-f4c54ae2.up.railway.app/privacidad');
    expect(DELETE_ACCOUNT_URL).toBe('https://app-production-f4c54ae2.up.railway.app/eliminar-cuenta');
  });
});

describe('app-ads.txt', () => {
  const line = 'google.com, pub-8321358262163540, DIRECT, f08c47fec0942fa0';
  it('is the AdMob line in public/ and on the server route', () => {
    expect(readFileSync('public/app-ads.txt', 'utf8').trim()).toBe(line);
    expect(readFileSync('api/boot.ts', 'utf8')).toContain(line);
  });
});

describe('release build contract', () => {
  const gradle = readFileSync('android/app/build.gradle', 'utf8');
  it('ships 1.5.6 / versionCode 156 with signing outside aaptOptions', () => {
    expect(gradle).toContain('versionName "1.5.6"');
    expect(gradle).toContain('versionCode 156');
    const aapt = gradle.slice(gradle.indexOf('aaptOptions'), gradle.indexOf('signingConfigs'));
    expect(aapt).not.toContain('signingConfigs');
    expect(gradle).toContain('ANDROID_KEYSTORE_PATH');
    expect(gradle).toContain('Refusing to build an unsigned release');
  });
  it('regenerates one heart every 30 minutes', () => {
    expect(HEART_REGEN_MS).toBe(30 * 60 * 1000);
  });
  it('does not grant tester powers unless the build allows cheats', () => {
    expect(testerGrantsPowers(true, false)).toBe(false);
    expect(testerGrantsPowers(false, true)).toBe(false);
    expect(testerGrantsPowers(true, true)).toBe(true);
  });
});

function viStore(mem: Map<string, string>) {
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  };
  vi.stubGlobal('localStorage', storage);
}
