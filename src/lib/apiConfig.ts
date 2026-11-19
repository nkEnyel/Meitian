/**
 * Config de conectividad con el backend MEITIAN.
 *
 * - En web (dev/prod) el API vive en el mismo origen: base ''.
 * - En el APK (origen virtual https://appassets.meitian) no hay backend local:
 *   se usa VITE_API_URL absoluta inyectada en build. Sin esa variable el juego
 *   funciona 100% offline y las funciones de cuenta se ocultan.
 */

/** Origen virtual del WebView del APK. */
const APK_ORIGIN = 'appassets.meitian';

/** URL base del API ('' = mismo origen). */
export function apiBase(): string {
  const env = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
  if (env) return env.replace(/\/$/, '');
  if (typeof location !== 'undefined' && location.host === APK_ORIGIN) return '';
  return '';
}

/** ¿Hay backend alcanzable desde este cliente? */
export function onlineCapable(): boolean {
  if ((import.meta.env.VITE_API_URL as string | undefined)) return true;
  if (typeof location !== 'undefined' && location.host === APK_ORIGIN) return false;
  return true; // web: mismo origen
}

export function apiUrl(path: string): string {
  return `${apiBase()}${path}`;
}
