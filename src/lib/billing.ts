/**
 * SEC-001 — Cliente de billing. REGLA DE ORO:
 * el cliente NUNCA concede monedas ni Premium por sí mismo. Solo:
 *   1) inicia la compra nativa (plugin de In-App Purchases),
 *   2) envía el purchaseToken al servidor (trpc.billing.verifyPurchase),
 *   3) aplica el beneficio SOLO si el servidor responde granted:true.
 *
 * En web/simulado (sin plugin) la compra se rechaza — la tienda deja de ser
 * una maqueta que regala beneficios.
 */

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
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return "android";
  return "ios";
}

/**
 * Compra nativa. Requiere un plugin de In-App Purchases instalado
 * (paso B4 de TRABAJO_RESTANTE.md: `@capacitor-community/in-app-purchases`
 * fue retirado de npm — el humano decide el sustituto, p.ej. RevenueCat).
 *
 * El especificador es una VARIABLE a propósito: el bundler no puede
 * resolverlo y deja el import dinámico intacto, así el build web funciona
 * sin el plugin instalado. En runtime, sin plugin, el import falla y se
 * captura → la compra se rechaza (nunca se concede nada en local).
 * Cuando se instale el plugin definitivo, cambiar PLUGIN_ID por un import
 * estático para que el bundler lo incluya en la app nativa.
 */
const PLUGIN_ID = "@capacitor-community/in-app-purchases";

async function startNativePurchase(productId: string): Promise<string | null> {
  try {
    const mod = await import(/* @vite-ignore */ PLUGIN_ID);
    const iap = mod.InAppPurchases ?? mod.default;
    if (!iap?.order) return null;
    await iap.order({ productId });
    // El plugin entrega el purchaseToken vía su listener; aquí lo esperamos una vez.
    return await new Promise<string | null>((resolve) => {
      const timeout = setTimeout(() => resolve(null), 60_000);
      const handler = (data: { productId: string; purchaseToken?: string }) => {
        if (data.productId !== productId) return;
        clearTimeout(timeout);
        resolve(data.purchaseToken ?? null);
      };
      if (iap.addListener) iap.addListener("purchaseUpdated", handler);
    });
  } catch {
    return null; // sin plugin (web/dev): la compra no se simula
  }
}
