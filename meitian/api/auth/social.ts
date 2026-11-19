import { TRPCError } from "@trpc/server";

/**
 * Verificación de tokens de login social (Google / Facebook) contra las
 * APIs oficiales de cada proveedor. Nunca confiamos en datos del cliente:
 * el email/nombre SIEMPRE salen de la respuesta verificada del proveedor.
 *
 * Config por variables de entorno del servidor:
 *   GOOGLE_CLIENT_IDS  → lista separada por comas (web, Android, iOS…)
 *   FB_APP_ID + FB_APP_SECRET → app de Meta (debug_token exige app token)
 * Si falta la config de un proveedor, ese botón se oculta en el cliente y
 * aquí se rechaza con PRECONDITION_FAILED.
 */

export interface SocialProfile {
  provider: "google" | "facebook";
  /** Identificador único del proveedor (sub / id). */
  providerId: string;
  /** Email verificado; puede ser sintético si el proveedor no lo devuelve. */
  email: string;
  name: string;
}

const GOOGLE_TOKENINFO = "https://oauth2.googleapis.com/tokeninfo";
const FB_GRAPH = "https://graph.facebook.com/v19.0";

function notConfigured(provider: string): never {
  throw new TRPCError({
    code: "PRECONDITION_FAILED",
    message: `login con ${provider} no configurado en el servidor`,
  });
}

function invalidToken(provider: string): never {
  throw new TRPCError({
    code: "UNAUTHORIZED",
    message: `token de ${provider} inválido o caducado`,
  });
}

/** IDs de cliente Google válidos (web + Android + iOS), separados por comas. */
export function googleClientIds(env: NodeJS.ProcessEnv = process.env): string[] {
  return (env.GOOGLE_CLIENT_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function facebookConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.FB_APP_ID?.trim() && env.FB_APP_SECRET?.trim());
}

/** Email sintético estable cuando el proveedor no comparte correo. */
function syntheticEmail(provider: string, providerId: string): string {
  const safe = providerId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 48) || "user";
  return `${provider}-${safe}@social.meitian.local`;
}

/** Google: valida el id_token y exige aud = uno de nuestros clientes. */
export async function verifyGoogleIdToken(
  idToken: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SocialProfile> {
  const clientIds = googleClientIds(env);
  if (clientIds.length === 0) notConfigured("Google");

  let payload: Record<string, unknown>;
  try {
    const res = await fetch(`${GOOGLE_TOKENINFO}?id_token=${encodeURIComponent(idToken)}`);
    if (!res.ok) invalidToken("Google");
    payload = (await res.json()) as Record<string, unknown>;
  } catch (e) {
    if (e instanceof TRPCError) throw e;
    invalidToken("Google");
  }

  const aud = typeof payload!.aud === "string" ? payload!.aud : "";
  if (!clientIds.includes(aud)) invalidToken("Google");

  const sub = typeof payload!.sub === "string" ? payload!.sub : "";
  if (!sub) invalidToken("Google");

  const emailRaw = typeof payload!.email === "string" ? payload!.email : "";
  const verified = payload!.email_verified === true || payload!.email_verified === "true";
  const email = emailRaw && verified ? emailRaw.toLowerCase() : syntheticEmail("google", sub);

  const name =
    (typeof payload!.name === "string" && payload!.name.trim()) ||
    (emailRaw ? emailRaw.split("@")[0] : "Elefantito");

  return { provider: "google", providerId: sub, email, name: name.slice(0, 80) };
}

/** Facebook: debug_token (app_id + validez) y luego /me para el perfil. */
export async function verifyFacebookToken(
  accessToken: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SocialProfile> {
  if (!facebookConfigured(env)) notConfigured("Facebook");
  const appToken = `${env.FB_APP_ID!.trim()}|${env.FB_APP_SECRET!.trim()}`;

  let debug: Record<string, unknown>;
  try {
    const res = await fetch(
      `${FB_GRAPH}/debug_token?input_token=${encodeURIComponent(accessToken)}&access_token=${encodeURIComponent(appToken)}`,
    );
    if (!res.ok) invalidToken("Facebook");
    debug = ((await res.json()) as { data?: Record<string, unknown> }).data ?? {};
  } catch (e) {
    if (e instanceof TRPCError) throw e;
    invalidToken("Facebook");
  }

  if (debug!.is_valid !== true || debug!.app_id !== env.FB_APP_ID!.trim()) {
    invalidToken("Facebook");
  }

  let me: Record<string, unknown>;
  try {
    const res = await fetch(
      `${FB_GRAPH}/me?fields=id,name,email&access_token=${encodeURIComponent(accessToken)}`,
    );
    if (!res.ok) invalidToken("Facebook");
    me = (await res.json()) as Record<string, unknown>;
  } catch (e) {
    if (e instanceof TRPCError) throw e;
    invalidToken("Facebook");
  }

  const id = typeof me!.id === "string" ? me!.id : "";
  if (!id) invalidToken("Facebook");

  const emailRaw = typeof me!.email === "string" ? me!.email : "";
  const email = emailRaw ? emailRaw.toLowerCase() : syntheticEmail("facebook", id);
  const name =
    (typeof me!.name === "string" && me!.name.trim()) ||
    (emailRaw ? emailRaw.split("@")[0] : "Elefantito");

  return { provider: "facebook", providerId: id, email, name: name.slice(0, 80) };
}
