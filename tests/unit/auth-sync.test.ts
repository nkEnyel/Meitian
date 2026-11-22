import 'dotenv/config';
import { describe, it, expect, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { appRouter } from '../../api/router';
import type { TrpcContext } from '../../api/context';
import { getDb } from '../../api/queries/connection';
import { users, sessions, progress } from '../../db/schema';

/**
 * Integración real contra MySQL (TiDB): ciclo completo de cuenta por email
 * y sincronización de progreso last-write-wins. Usa un usuario desechable
 * que se elimina al final.
 */

const ctx = (token?: string): TrpcContext => ({
  req: new Request('http://test.local', token
    ? { headers: { authorization: `Bearer ${token}` } }
    : {}),
  resHeaders: new Headers(),
});

const EMAIL = `qa-${Date.now()}@meitian-test.dev`;
const PASSWORD = 'supersecret1';
let userId: number | null = null;

afterAll(async () => {
  if (userId === null) return;
  const db = getDb();
  await db.delete(progress).where(eq(progress.userId, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
});

describe('API: registro e inicio de sesión por correo', () => {
  it('rechaza email inválido y contraseña corta', async () => {
    const caller = appRouter.createCaller(ctx());
    await expect(caller.auth.register({ email: 'no-es-email', password: PASSWORD, name: 'QA' }))
      .rejects.toThrow();
    await expect(caller.auth.register({ email: EMAIL, password: '123', name: 'QA' }))
      .rejects.toThrow();
  });

  it('registra una cuenta nueva y devuelve token de sesión', async () => {
    const caller = appRouter.createCaller(ctx());
    const res = await caller.auth.register({ email: EMAIL, password: PASSWORD, name: 'QA Bot' });
    expect(res.token).toMatch(/^[0-9a-f]{64}$/);
    expect(res.user.email).toBe(EMAIL);
    expect(res.user.name).toBe('QA Bot');
    userId = res.user.id;
  });

  it('rechaza registrar el mismo correo dos veces (CONFLICT)', async () => {
    const caller = appRouter.createCaller(ctx());
    await expect(caller.auth.register({ email: EMAIL, password: PASSWORD, name: 'QA 2' }))
      .rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('rechaza contraseña incorrecta y acepta la correcta', async () => {
    const caller = appRouter.createCaller(ctx());
    await expect(caller.auth.login({ email: EMAIL, password: 'mal-mal-mal' }))
      .rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    const res = await caller.auth.login({ email: EMAIL, password: PASSWORD });
    expect(res.user.id).toBe(userId);
  });

  it('me exige token válido; logout invalida la sesión', async () => {
    const anon = appRouter.createCaller(ctx());
    await expect(anon.auth.me()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });

    const { token } = await appRouter.createCaller(ctx()).auth.login({ email: EMAIL, password: PASSWORD });
    const authed = appRouter.createCaller(ctx(token));
    const me = await authed.auth.me();
    expect(me.email).toBe(EMAIL);

    await authed.auth.logout();
    await expect(authed.auth.me()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('API: sincronización de progreso (autoridad de servidor, SEC-003)', () => {
  it('sube pares, los devuelve y el último push llegado es el que manda', async () => {
    const { token } = await appRouter.createCaller(ctx()).auth.login({ email: EMAIL, password: PASSWORD });
    const authed = appRouter.createCaller(ctx(token));

    // Estado inicial vacío
    expect(await authed.sync.getAll()).toEqual([]);

    // Sube dos pares
    const rows = await authed.sync.push({
      items: [
        { pairKey: 'es-zh', data: { maxLevel: 12, coins: 300 } },
        { pairKey: 'es-en', data: { maxLevel: 4 } },
      ],
    });
    expect(rows).toHaveLength(2);

    // SEC-003: el servidor ignora la fecha del cliente y escribe con la suya.
    // Un push posterior sobrescribe aunque el cliente declare una fecha VIEJA
    // (la fusión entre dispositivos ocurre en el cliente antes de subir).
    const stale = Date.now() - 365 * 24 * 3600 * 1000; // hace un año
    const after = await authed.sync.push({
      items: [{ pairKey: 'es-zh', data: { maxLevel: 20, coins: 450 }, clientUpdatedAt: stale }],
    });
    const esZh = after.find((r) => r.pairKey === 'es-zh');
    expect((esZh?.data as { maxLevel: number }).maxLevel).toBe(20);
    // La fecha de escritura la pone el servidor (≈ ahora), no el cliente.
    expect(new Date(esZh!.updatedAt).getTime()).toBeGreaterThan(Date.now() - 60_000);
  });

  it('rechaza payloads de progreso inválidos (SEC-003)', async () => {
    const { token } = await appRouter.createCaller(ctx()).auth.login({ email: EMAIL, password: PASSWORD });
    const authed = appRouter.createCaller(ctx(token));

    // Cadena abusivamente larga → BAD_REQUEST de negocio.
    await expect(
      authed.sync.push({ items: [{ pairKey: 'es-zh', data: { blob: 'x'.repeat(5000) } }] }),
    ).rejects.toThrow(/inválido/i);

    // Número no finito → rechazado.
    await expect(
      authed.sync.push({ items: [{ pairKey: 'es-zh', data: { coins: Infinity } }] }),
    ).rejects.toThrow(/inválido/i);

    // Referencia circular → rechazado.
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    await expect(
      authed.sync.push({ items: [{ pairKey: 'es-zh', data: circular }] }),
    ).rejects.toThrow(/inválido/i);
  });

  it('sync exige autenticación', async () => {
    const anon = appRouter.createCaller(ctx());
    await expect(anon.sync.getAll()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(anon.sync.push({ items: [] })).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});
