import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  verifyGoogleIdToken,
  verifyFacebookToken,
  googleClientIds,
  facebookConfigured,
} from '../../api/auth/social';

/**
 * Verificación de tokens sociales contra las APIs de Google/Facebook
 * (fetch stubbed: no se llama a la red real en los tests).
 */

const ENV = {
  GOOGLE_CLIENT_IDS: 'web-123.apps.googleusercontent.com, android-456.apps.googleusercontent.com',
  FB_APP_ID: '111222333',
  FB_APP_SECRET: 'secreto',
} as NodeJS.ProcessEnv;

afterEach(() => vi.unstubAllGlobals());

function stubFetch(handler: (url: string) => { ok: boolean; json: unknown }) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => ({
    ok: handler(url).ok,
    json: async () => handler(url).json,
  })));
}

describe('config de proveedores', () => {
  it('googleClientIds parsea la lista separada por comas', () => {
    expect(googleClientIds(ENV)).toEqual(['web-123.apps.googleusercontent.com', 'android-456.apps.googleusercontent.com']);
    expect(googleClientIds({} as NodeJS.ProcessEnv)).toEqual([]);
  });

  it('facebookConfigured exige app id + secret', () => {
    expect(facebookConfigured(ENV)).toBe(true);
    expect(facebookConfigured({ FB_APP_ID: 'x' } as NodeJS.ProcessEnv)).toBe(false);
  });
});

describe('Google: verifyGoogleIdToken', () => {
  it('rechaza si el servidor no tiene clientes configurados', async () => {
    await expect(verifyGoogleIdToken('tok', {} as NodeJS.ProcessEnv))
      .rejects.toMatchObject({ code: 'PRECONDITION_FAILED' });
  });

  it('acepta token válido con aud de nuestra app y email verificado', async () => {
    stubFetch(() => ({
      ok: true,
      json: { aud: 'web-123.apps.googleusercontent.com', sub: 'g-1', email: 'Ana@Gmail.com', email_verified: 'true', name: 'Ana' },
    }));
    const p = await verifyGoogleIdToken('tok', ENV);
    expect(p).toMatchObject({ provider: 'google', providerId: 'g-1', email: 'ana@gmail.com', name: 'Ana' });
  });

  it('rechaza aud de otra aplicación', async () => {
    stubFetch(() => ({ ok: true, json: { aud: 'otra-app', sub: 'g-1', email: 'a@b.c', email_verified: 'true' } }));
    await expect(verifyGoogleIdToken('tok', ENV)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('rechaza si Google responde error (token caducado)', async () => {
    stubFetch(() => ({ ok: false, json: { error: 'invalid_token' } }));
    await expect(verifyGoogleIdToken('tok', ENV)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('email no verificado → email sintético estable', async () => {
    stubFetch(() => ({ ok: true, json: { aud: 'web-123.apps.googleusercontent.com', sub: 'g-9', email_verified: 'false', name: '' } }));
    const p = await verifyGoogleIdToken('tok', ENV);
    expect(p.email).toBe('google-g9@social.meitian.local');
    expect(p.name.length).toBeGreaterThan(0);
  });
});

describe('Facebook: verifyFacebookToken', () => {
  const okDebug = { ok: true, json: { data: { is_valid: true, app_id: '111222333' } } };
  const okMe = { ok: true, json: { id: 'fb-7', name: 'Luis', email: 'Luis@FB.com' } };

  it('rechaza si falta app id/secret', async () => {
    await expect(verifyFacebookToken('tok', {} as NodeJS.ProcessEnv))
      .rejects.toMatchObject({ code: 'PRECONDITION_FAILED' });
  });

  it('acepta token válido de nuestra app', async () => {
    stubFetch((url) => (url.includes('debug_token') ? okDebug : okMe));
    const p = await verifyFacebookToken('tok', ENV);
    expect(p).toMatchObject({ provider: 'facebook', providerId: 'fb-7', email: 'luis@fb.com', name: 'Luis' });
  });

  it('rechaza tokens de otra app (app_id distinto)', async () => {
    stubFetch((url) => (url.includes('debug_token')
      ? { ok: true, json: { data: { is_valid: true, app_id: '999' } } }
      : okMe));
    await expect(verifyFacebookToken('tok', ENV)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('rechaza tokens inválidos (is_valid false)', async () => {
    stubFetch((url) => (url.includes('debug_token')
      ? { ok: true, json: { data: { is_valid: false, app_id: '111222333' } } }
      : okMe));
    await expect(verifyFacebookToken('tok', ENV)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('sin email compartido → email sintético estable', async () => {
    stubFetch((url) => (url.includes('debug_token') ? okDebug : { ok: true, json: { id: 'fb-8', name: 'Sin Correo' } }));
    const p = await verifyFacebookToken('tok', ENV);
    expect(p.email).toBe('facebook-fb8@social.meitian.local');
    expect(p.name).toBe('Sin Correo');
  });
});
