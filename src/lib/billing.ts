/**
 * SEC-001 — Cliente de billing. REGLA DE ORO:
 * el cliente NUNCA concede monedas ni Premium por sí mismo. Solo:
 *   1) inicia la compra nativa (Google Play Billing),
 *   2) envía el purchaseToken al servidor (trpc.billing.verifyPurchase),
 *   3) aplica el beneficio SOLO si el servidor responde granted.
 *
 * Sin plugin, sin Android o sin productos de Play, no hay compra: la tienda
 * muestra «no disponible» y no simula un cargo.
 */

import { Capacitor } from '@capacitor/core';

export type BillingProduct = { id: string; kind: "coins" | "noads"; coins?: number };

export const BILLING_PRODUCTS: BillingProduct[] = [
  { id: "coins_500", kind: "coins", coins: 500 },
  { id: "coins_1500", kind: "coins", coins: 1500 },
  { id: "coins_5000", kind: "coins", coins: 5000 },
  { id: "premium_noads", kind: "noads" },
];

export function productIdFor(kind: "coins" | "noads", coins?: number): string {
  if (kind === "noads") return "premium_noads";
  const found = BILLING_PRODUCTS.find((p) => p.kind === "coins" && p.coins === coins);
  if (!found) throw new Error(`pack de monedas no definido: ${coins}`);
  return found.id;
}

/** Resultado de una compra verificada por el servidor. */
export type VerifiedGrant = { kind: "coins" | "noads"; amount: number; duplicated: boolean };

export function playBillingAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/**
 * Precios localizados de Play (priceString). null si no hay tienda configurada:
 * web, iOS sin productos, o Play no devolvió los SKU.
 */
export async function loadPlayPrices(): Promise<Record<string, string> | null> {
  if (!playBillingAvailable()) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await import('@capgo/native-purchases');
    const support = await NativePurchases.isBillingSupported();
    if (!support?.isBillingSupported) return null;
    const { products } = await NativePurchases.getProducts({
      productIdentifiers: BILLING_PRODUCTS.map((p) => p.id),
      productType: PURCHASE_TYPE.INAPP,
    });
    const prices: Record<string, string> = {};
    for (const product of products ?? []) {
      if (product.identifier && product.priceString) prices[product.identifier] = product.priceString;
    }
    return Object.keys(prices).length > 0 ? prices : null;
  } catch {
    return null;
  }
}

/**
 * Ejecuta el flujo completo de compra y devuelve el grant verificado.
 * verifyFn: wrapper del cliente tRPC (ctx.billing.verifyPurchase).
 * Lanza Error si no hay plugin nativo o el servidor rechaza.
 */
export async function purchaseAndVerify(
  productId: string,
  verifyFn: (input: { platform: "android" | "ios"; productId: string; purchaseToken: string }) => Promise<VerifiedGrant>,
): Promise<VerifiedGrant> {
  const platform = getPlatform();
  const purchaseToken = await startNativePurchase(productId);
  if (!purchaseToken) throw new Error("compra no completada o sin plugin de billing nativo");
  const grant = await verifyFn({ platform, productId, purchaseToken });
  if (!grant || grant.kind == null) throw new Error("el servidor no verificó la compra");
  return grant;
}

function getPlatform(): "android" | "ios" {
  return Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
}

async function startNativePurchase(productId: string): Promise<string | null> {
  if (!playBillingAvailable()) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await import('@capgo/native-purchases');
    // No consumir ni reconocer en el cliente: el servidor lo hace tras verificar
    // el token con la Play Developer API. isConsumable true lo consumiría antes.
    const tx = await NativePurchases.purchaseProduct({
      productIdentifier: productId,
      productType: PURCHASE_TYPE.INAPP,
      isConsumable: false,
      autoAcknowledgePurchases: false,
    });
    return tx.purchaseToken || tx.transactionId || null;
  } catch {
    return null;
  }
}
