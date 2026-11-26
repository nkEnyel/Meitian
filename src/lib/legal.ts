/** Public legal pages on the Railway site. The native app must open these,
 * not the bundled relative routes, so Play reviewers hit the live URLs. */
export const PUBLIC_SITE = 'https://app-production-f4c54ae2.up.railway.app';
export const PRIVACY_URL = `${PUBLIC_SITE}/privacidad`;
export const DELETE_ACCOUNT_URL = `${PUBLIC_SITE}/eliminar-cuenta`;

interface NativeLinks {
  open?: (url: string) => void;
}

export function openPublicUrl(url: string): void {
  const native = (globalThis as { MeitianLinks?: NativeLinks }).MeitianLinks;
  if (typeof native?.open === 'function') {
    native.open(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
