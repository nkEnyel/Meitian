import { describe, it, expect, afterEach } from 'vitest';
import { isPrivacyPath } from '../../src/pages/PrivacyPolicy';

/**
 * URLs legales públicas exigidas por Google Play: la política (con la sección
 * de borrado de cuenta) debe renderizar en todas sus rutas alias, incluidas
 * las que el backend sirve siempre con 200 para crawlers y validadores.
 */

declare global {
  // eslint-disable-next-line no-var
  var window: { location: { pathname: string; search: string } } | undefined;
}

const setUrl = (pathname: string, search = '') => {
  globalThis.window = { location: { pathname, search } };
};

afterEach(() => {
  delete globalThis.window;
});

describe('isPrivacyPath — detección de rutas legales', () => {
  it.each(['/privacidad', '/privacidad/', '/eliminar-cuenta', '/delete-account'])(
    '%s renderiza la política',
    (p) => {
      setUrl(p);
      expect(isPrivacyPath()).toBe(true);
    },
  );

  it('el query param ?privacidad sigue funcionando (previews sin fallback)', () => {
    setUrl('/', '?privacidad=1');
    expect(isPrivacyPath()).toBe(true);
  });

  it.each(['/', '/tienda', '/privacidad-extendida', '/api/trpc'])(
    '%s NO renderiza la política',
    (p) => {
      setUrl(p);
      expect(isPrivacyPath()).toBe(false);
    },
  );

  it('sin window (SSR) devuelve false', () => {
    expect(isPrivacyPath()).toBe(false);
  });
});
