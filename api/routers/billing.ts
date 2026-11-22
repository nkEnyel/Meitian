import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { createRouter } from "../middleware";
import { authedProcedure } from "../authMiddleware";
import { getDb } from "../queries/connection";
import { purchases } from "@db/schema";
import { log } from "../lib/logger";

/**
 * SEC-001 (auditoría v1.1): BILLING REAL CON AUTORIDAD DE SERVIDOR.
 *
 * Flujo: el cliente inicia la compra con el plugin nativo (Google Play /
 * App Store), recibe un purchaseToken, y llama a verifyPurchase. El
 * SERVIDOR valida el recibo con la API de la plataforma, y solo entonces
 * responde {granted:true}. El cliente aplica el beneficio local tras el OK.
 *
 * Antes: Shop.tsx ejecutaba addCoins()/setNoAds() localmente sin pagar —
 * la tienda era una maqueta. Este router es el único camino legítimo.
 *
 * Idempotencia: purchaseToken es UNIQUE. Reenviar el mismo token devuelve el
 * grant ya otorgado sin duplicar.
 *
 * Configuración (variables de entorno):
 *  - GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: service account de Google Cloud con
 *    permiso "View financial data" en Play Console. Se usa para firmar un JWT
 *    y obtener un access token de la Google Play Developer API.
 *  - (opcional) GOOGLE_PLAY_PACKAGE_NAME: packageName (por defecto el de la app).
 */
export const billingRouter = createRouter({
  verifyPurchase: authedProcedure
    .input(
      z.object({
        platform: z.enum(["android", "ios", "web"]),
        productId: z.string().min(3).max(64),
        purchaseToken: z.string().min(8).max(512),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      // 1) Idempotencia: si ya vimos este token, devolvemos el grant previo.
      const existing = await db.query.purchases.findFirst({
        where: eq(purchases.purchaseToken, input.purchaseToken),
      });
      if (existing) {
        if (existing.userId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN", message: "token ya utilizado" });
        }
        return { granted: true as const, kind: existing.grantKind, amount: existing.grantAmount, duplicated: true };
      }

      // 2) Validar el recibo con la plataforma. Solo el servidor habla con
      //    Google/Apple — el cliente jamás marca una compra como válida.
      let grantKind: "coins" | "noads";
      let grantAmount = 0;

      if (input.platform === "android") {
        const product = await verifyGooglePlayPurchase(input.productId, input.purchaseToken);
        if (product.productId !== input.productId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "productId no coincide con el recibo" });
        }
        ({ grantKind, grantAmount } = grantForProduct(product.productId));
      } else if (input.platform === "ios") {
        // App Store: validación con shared secret vía verifyReceipt (legacy) o
        // App Store Server API. Requiere IOS_SHARED_SECRET / credenciales ASC.
        const ok = await verifyAppStorePurchase(input.productId, input.purchaseToken);
        if (!ok) throw new TRPCError({ code: "BAD_REQUEST", message: "recibo de App Store inválido" });
        ({ grantKind, grantAmount } = grantForProduct(input.productId));
      } else {
        throw new TRPCError({ code: "BAD_REQUEST", message: "plataforma web: use un entorno de prueba nativo" });
      }

      // 3) Persistir el grant verificado (UNIQUE evita carreras de doble gasto).
      try {
        await db.insert(purchases).values({
          userId: ctx.user.id,
          productId: input.productId,
          purchaseToken: input.purchaseToken,
          platform: input.platform,
          grantKind,
          grantAmount,
        });
      } catch (err) {
        if (err instanceof Error && /duplicate|1062/i.test(err.message)) {
          return { granted: true as const, kind: grantKind, amount: grantAmount, duplicated: true };
        }
        throw err;
      }
      log.info("purchase verified", { userId: ctx.user.id, productId: input.productId, kind: grantKind, amount: grantAmount });
      return { granted: true as const, kind: grantKind, amount: grantAmount, duplicated: false };
    }),
});

/** Mapea productIds de tienda a grants. Debe coincidir 1:1 con la consola. */
export function grantForProduct(productId: string): { grantKind: "coins" | "noads"; grantAmount: number } {
  const coinsMatch = /^coins_(\d+)$/.exec(productId);
  if (coinsMatch) return { grantKind: "coins", grantAmount: Number(coinsMatch[1]) };
  if (productId === "premium_noads") return { grantKind: "noads", grantAmount: 0 };
  throw new TRPCError({ code: "BAD_REQUEST", message: `productId desconocido: ${productId}` });
}

/* ---------------------------------------------------------------------------
 * Google Play: OAuth2 con service account (JWT firmado con la clave privada).
 * Sin dependencias extra: se firma el JWT con node:crypto.
 * ------------------------------------------------------------------------- */
async function verifyGooglePlayPurchase(productId: string, purchaseToken: string) {
  const saJson = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON;
  if (!saJson) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "billing no configurado (falta GOOGLE_PLAY_SERVICE_ACCOUNT_JSON)" });
  }
  const sa = JSON.parse(saJson);
  const accessToken = await googleAccessToken(sa);
  const packageName = process.env.GOOGLE_PLAY_PACKAGE_NAME ?? "com.meitian.app";
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/products/${productId}/tokens/${purchaseToken}`;
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (resp.status === 404) throw new TRPCError({ code: "BAD_REQUEST", message: "recibo no encontrado (token/productId inválido)" });
  if (!resp.ok) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Play API error ${resp.status}` });
  const body = (await resp.json()) as { purchaseState?: number; consumptionState?: number; orderId?: string };
  // purchaseState 0 = comprado. orderId presente = compra real, no en prueba.
  if (body.purchaseState !== 0) throw new TRPCError({ code: "BAD_REQUEST", message: "compra no completada" });
  if (body.consumptionState === 1) throw new TRPCError({ code: "BAD_REQUEST", message: "token ya consumido" });
  return { productId, orderId: body.orderId as string | undefined };
}

async function googleAccessToken(sa: { client_email: string; private_key: string }): Promise<string> {
  // JWT bearer para scope androidpublisher. cacheable ~1h; suficiente por petición.
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    }),
  );
  const { createSign } = await import("node:crypto");
  const sign = createSign("RSA-SHA256");
  sign.update(`${header}.${claim}`);
  const signature = base64url(sign.sign(sa.private_key));
  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${header}.${claim}.${signature}`,
  });
  if (!resp.ok) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "no se pudo autenticar con Google" });
  const body = (await resp.json()) as { access_token?: string };
  if (!body.access_token) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Google no devolvió access token" });
  return body.access_token;
}

function base64url(s: string | Buffer): string {
  return Buffer.from(s).toString("base64url");
}

/* ---------------------------------------------------------------------------
 * App Store: punto de extensión. verifyReceipt con shared secret (legacy).
 * Migrar a App Store Server API (JWT con clave de App Store Connect) en Fase 2.
 * ------------------------------------------------------------------------- */
async function verifyAppStorePurchase(productId: string, token: string): Promise<boolean> {
  const sharedSecret = process.env.IOS_SHARED_SECRET;
  if (!sharedSecret) return false;
  const resp = await fetch("https://buy.itunes.apple.com/verifyReceipt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ "receipt-data": token, password: sharedSecret }),
  });
  if (!resp.ok) return false;
  const body = (await resp.json()) as { status?: number; receipt?: { in_app?: Array<{ product_id: string }> } };
  return body.status === 0 && Array.isArray(body.receipt?.in_app) &&
    body.receipt.in_app.some((item) => item.product_id === productId);
}
