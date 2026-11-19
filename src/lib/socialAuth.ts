/**
 * Login social (Google / Facebook) para MEITIAN.
 *
 * - Los botones solo aparecen si el build trae las credenciales públicas:
 *     VITE_GOOGLE_CLIENT_ID  → botón oficial de Google Identity Services
 *     VITE_FB_APP_ID         → botón "Continuar con Facebook" (FB SDK)
 * - En el APK, si el wrapper nativo expone `window.MeitianSocial`, se usa el
 *   puente nativo (Google Sign-In del sistema) en lugar del SDK web.
 * - El token obtenido se envía a `auth.social`; el SERVIDOR lo verifica.
 */

export type SocialProvider = 'google' | 'facebook';

interface GoogleIdConfig {
  client_id: string;
  callback: (resp: { credential?: string }) => void;
  ux_mode?: string;
}
interface GoogleAccountsId {
  initialize(cfg: GoogleIdConfig): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
    FB?: {
      init(cfg: Record<string, unknown>): void;
      login(cb: (r: { authResponse?: { accessToken?: string } }) => void, opts?: Record<string, unknown>): void;
    };
    fbAsyncInit?: () => void;
    /** Puente nativo del APK (Google Sign-In del sistema). */
    MeitianSocial?: { signInGoogle?: () => Promise<string> };
  }
}

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
const FB_APP_ID = (import.meta.env.VITE_FB_APP_ID as string | undefined) ?? '';

/** Proveedores visibles en la UI (con credenciales en build o puente nativo). */
export function availableProviders(): SocialProvider[] {
  const out: SocialProvider[] = [];
  if (window.MeitianSocial?.signInGoogle || GOOGLE_CLIENT_ID) out.push('google');
  if (FB_APP_ID) out.push('facebook');
  return out;
}

const loaded = new Map<string, Promise<void>>();

function loadScript(src: string, id: string): Promise<void> {
  const prev = loaded.get(id);
  if (prev) return prev;
  const p = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.id = id;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`no se pudo cargar ${src}`));
    document.head.appendChild(s);
  });
  loaded.set(id, p);
  return p;
}

/**
 * Renderiza el botón OFICIAL de Google en `el`. Al pulsarlo y elegir cuenta,
 * `onToken` recibe el id_token (JWT) verificable por el servidor.
 * Devuelve false si no se pudo inicializar (script bloqueado, sin red…).
 */
export async function renderGoogleButton(
  el: HTMLElement,
  onToken: (idToken: string) => void,
  locale: string,
): Promise<boolean> {
  if (!GOOGLE_CLIENT_ID) return false;
  try {
    await loadScript('https://accounts.google.com/gsi/client', 'meitian-gis');
    const id = window.google?.accounts?.id;
    if (!id) return false;
    id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (resp) => {
        if (resp.credential) onToken(resp.credential);
      },
    });
    id.renderButton(el, {
      type: 'standard',
      theme: 'filled_blue',
      size: 'large',
      shape: 'pill',
      text: 'continue_with',
      locale,
      width: Math.min(el.clientWidth || 280, 320),
    });
    return true;
  } catch {
    return false;
  }
}

/** ¿El APK trae puente nativo de Google? Entonces usamos botón propio. */
export function hasNativeGoogle(): boolean {
  return typeof window.MeitianSocial?.signInGoogle === 'function';
}

/** Google nativo (APK): devuelve el id_token del sistema. */
export async function signInWithGoogleNative(): Promise<string | null> {
  try {
    return (await window.MeitianSocial?.signInGoogle?.()) ?? null;
  } catch {
    return null;
  }
}

let fbReady: Promise<boolean> | null = null;

function ensureFb(locale: string): Promise<boolean> {
  if (fbReady) return fbReady;
  fbReady = (async () => {
    if (!FB_APP_ID) return false;
    try {
      const lang = ['es', 'en', 'it', 'pt', 'fr', 'de', 'ru', 'ar', 'zh'].includes(locale) ? locale : 'en';
      const fbLocale = { es: 'es_ES', en: 'en_US', it: 'it_IT', pt: 'pt_PT', fr: 'fr_FR', de: 'de_DE', ru: 'ru_RU', ar: 'ar_AR', zh: 'zh_CN' }[lang] ?? 'en_US';
      await new Promise<void>((resolve, reject) => {
        window.fbAsyncInit = () => {
          window.FB?.init({ appId: FB_APP_ID, cookie: true, xfbml: false, version: 'v19.0' });
          resolve();
        };
        loadScript(`https://connect.facebook.net/${fbLocale}/sdk.js`, 'facebook-jssdk').catch(reject);
        // Si el SDK ya estaba cargado (navegación SPA), fbAsyncInit no dispara:
        if (window.FB) resolve();
      });
      return !!window.FB;
    } catch {
      return false;
    }
  })();
  return fbReady;
}

/** Facebook: abre el diálogo de login y devuelve el access_token del usuario. */
export async function signInWithFacebook(locale: string): Promise<string | null> {
  if (!(await ensureFb(locale))) return null;
  return new Promise((resolve) => {
    window.FB?.login(
      (resp) => resolve(resp.authResponse?.accessToken ?? null),
      { scope: 'public_profile,email' },
    );
  });
}
