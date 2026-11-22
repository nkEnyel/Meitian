import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Monedero global de perlas (cuenta): un solo saldo para todos los pares,
 * migración desde el par activo y fusión por máximo con la nube.
 */

const mem = new Map<string, string>();
const localStorageShim = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};

vi.stubGlobal('localStorage', localStorageShim);

beforeEach(() => {
  mem.clear();
  vi.resetModules();
});

describe('Monedero de perlas global (cuenta)', () => {
  it('sin monedero: migra con las perlas del primer par cargado', async () => {
    const { walletOverlay, getWalletCoins } = await import('@/lib/wallet');
    expect(getWalletCoins()).toBeNull();
    expect(walletOverlay(500)).toBe(500); // primer par: migra
    expect(getWalletCoins()).toBe(500);
  });

  it('con monedero: todos los pares ven el mismo saldo', async () => {
    const { walletOverlay, setWalletCoins } = await import('@/lib/wallet');
    setWalletCoins(800);
    // Los pares con saldos históricos distintos convergen al monedero
    expect(walletOverlay(500)).toBe(800);
    expect(walletOverlay(1200)).toBe(800); // incluso si el par tenía más
    expect(walletOverlay(0)).toBe(800);
  });

  it('las ganancias se acumulan y el gasto reduce el saldo global', async () => {
    const { walletOverlay, setWalletCoins, getWalletCoins } = await import('@/lib/wallet');
    walletOverlay(120); // migración inicial (estado por defecto)
    setWalletCoins(getWalletCoins()! + 80); // gana 80 en el par A
    expect(walletOverlay(120)).toBe(200); // el par B ve el saldo acumulado
    setWalletCoins(getWalletCoins()! - 50); // gasta 50 en el par B
    expect(walletOverlay(200)).toBe(150); // al volver al par A: 150
  });

  it('raiseWallet nunca baja el saldo (fusión por máximo con la nube)', async () => {
    const { raiseWallet, setWalletCoins, getWalletCoins } = await import('@/lib/wallet');
    setWalletCoins(300);
    raiseWallet(250);
    expect(getWalletCoins()).toBe(300); // un pull viejo no baja el saldo
    raiseWallet(450);
    expect(getWalletCoins()).toBe(450); // la nube con más perlas sí sube
  });

  it('ignora valores corruptos sin romper', async () => {
    const { setWalletCoins, getWalletCoins, walletOverlay } = await import('@/lib/wallet');
    mem.set('meitian-wallet-v1', '{json roto');
    expect(getWalletCoins()).toBeNull();
    expect(walletOverlay(77)).toBe(77); // migra de nuevo sin explotar
    setWalletCoins(NaN);
    setWalletCoins(-5);
    expect(getWalletCoins()).toBe(77); // escrituras inválidas se ignoran
  });
});
