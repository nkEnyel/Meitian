/**
 * Monedero de Perlas de Sabiduría a nivel de CUENTA.
 *
 * Antes las perlas vivían dentro del progreso de cada par lingüístico:
 * al cambiar de italiano→chino a italiano→inglés el saldo cambiaba.
 * Ahora hay UN solo saldo compartido por todos los pares del dispositivo,
 * que se sincroniza con la nube a través de los blobs de progreso (las
 * perlas viajan dentro de cada par y convergen por máximo, igual que antes).
 *
 * Reglas:
 * - El monedero es la fuente de verdad local; cada escritura de `coins` en
 *   el store lo actualiza, y cada carga de par lee el valor del monedero.
 * - Migración: si no existe monedero (primera apertura tras la actualización),
 *   arranca con las perlas del primer par que se cargue (el activo).
 * - Fusión multi-dispositivo por MÁXIMO (misma semántica documentada que
 *   antes): ganar perlas en dos dispositivos a la vez conserva el mayor
 *   saldo; nunca se duplican.
 */

const KEY = 'meitian-wallet-v1';

interface WalletBlob {
  coins: number;
  updatedAt: number;
}

function sanitize(n: unknown): number | null {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

/** Perlas actuales del monedero, o null si aún no existe (pre-migración). */
export function getWalletCoins(): number | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const blob = JSON.parse(raw) as WalletBlob;
    return sanitize(blob?.coins);
  } catch {
    return null;
  }
}

/** Fija el saldo del monedero (solo se ignora lo que no sea un número válido). */
export function setWalletCoins(coins: number): void {
  const clean = sanitize(coins);
  if (clean === null) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ coins: clean, updatedAt: Date.now() } satisfies WalletBlob));
  } catch { /* almacenamiento lleno o bloqueado: el monedero es caché local */ }
}

/**
 * Valor de perlas para un par que se está cargando.
 * - Con monedero: manda el monedero (saldo global).
 * - Sin monedero: migra con las perlas del par y crea el monedero.
 */
export function walletOverlay(pairCoins: unknown): number {
  const wallet = getWalletCoins();
  if (wallet !== null) return wallet;
  const legacy = sanitize(pairCoins) ?? 0;
  setWalletCoins(legacy);
  return legacy;
}

/** Tras una fusión con la nube: el monedero nunca baja por un pull (máximo). */
export function raiseWallet(coins: unknown): void {
  const incoming = sanitize(coins);
  if (incoming === null) return;
  const wallet = getWalletCoins();
  if (wallet === null || incoming > wallet) setWalletCoins(incoming);
}
