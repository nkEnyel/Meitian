import type { SafeUser } from '@contracts/types';

/**
 * Sesión de cuenta MEITIAN en localStorage.
 * El juego funciona sin cuenta (invitado); la sesión solo activa la nube.
 */

const AUTH_KEY = 'meitian-auth';

export type StoredAuth = { token: string; user: SafeUser };

type Listener = (auth: StoredAuth | null) => void;
const listeners = new Set<Listener>();

export function getAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth;
    if (!parsed?.token || !parsed?.user) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setAuth(auth: StoredAuth): void {
  localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  listeners.forEach((fn) => fn(auth));
}

export function clearAuth(): void {
  localStorage.removeItem(AUTH_KEY);
  listeners.forEach((fn) => fn(null));
}

export function onAuthChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function authToken(): string | null {
  return getAuth()?.token ?? null;
}
