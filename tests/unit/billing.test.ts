import { describe, it, expect } from 'vitest';
import { grantForProduct, settlementFor } from '../../api/routers/billing';
import { BILLING_PRODUCTS, productIdFor } from '../../src/lib/billing';

/**
 * SEC-001 — mapeo productId → grant y coherencia cliente/servidor.
 * Lógica pura: no toca base de datos ni las APIs de Google/Apple.
 */
describe('Billing: grantForProduct (servidor)', () => {
  it('mapea los packs de monedas de la tienda', () => {
    expect(grantForProduct('coins_500')).toEqual({ grantKind: 'coins', grantAmount: 500 });
    expect(grantForProduct('coins_1500')).toEqual({ grantKind: 'coins', grantAmount: 1500 });
    expect(grantForProduct('coins_5000')).toEqual({ grantKind: 'coins', grantAmount: 5000 });
  });

  it('mapea premium_noads', () => {
    expect(grantForProduct('premium_noads')).toEqual({ grantKind: 'noads', grantAmount: 0 });
  });

  it('rechaza productIds desconocidos', () => {
    expect(() => grantForProduct('coins_abc')).toThrow();
    expect(() => grantForProduct('premium_total')).toThrow();
    expect(() => grantForProduct('')).toThrow();
  });
});

describe('Billing: catálogo del cliente coherente con el servidor', () => {
  it('todo producto del catálogo tiene grant válido y cantidad consistente', () => {
    for (const p of BILLING_PRODUCTS) {
      const grant = grantForProduct(p.id);
      expect(grant.grantKind).toBe(p.kind);
      if (p.kind === 'coins') expect(grant.grantAmount).toBe(p.coins);
    }
  });

  it('productIdFor devuelve el id del pack o lanza si no existe', () => {
    expect(productIdFor('noads')).toBe('premium_noads');
    expect(productIdFor('coins', 1500)).toBe('coins_1500');
    expect(() => productIdFor('coins', 999999)).toThrow();
  });
});

describe('Billing: liquidación en Play', () => {
  it('consume los packs de perlas y reconoce Premium', () => {
    expect(settlementFor('coins_500')).toBe('consume');
    expect(settlementFor('coins_1500')).toBe('consume');
    expect(settlementFor('coins_5000')).toBe('consume');
    expect(settlementFor('premium_noads')).toBe('acknowledge');
  });

  it('no liquida un productId desconocido', () => {
    expect(() => settlementFor('premium_total')).toThrow();
  });
});
