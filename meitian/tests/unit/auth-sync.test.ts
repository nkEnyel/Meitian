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

describe('API: sincronización de progreso (last-write-wins)', () => {
  it('sube pares, los devuelve y respeta el más nuevo', async () => {
    const { token } = await appRouter.createCaller(ctx()).auth.login({ email: EMAIL, password: PASSWORD });
    const authed = appRouter.createCaller(ctx(token));

    // Estado inicial vacío
    expect(await authed.sync.getAll()).toEqual([]);

    // Sube dos pares
    const t1 = new Date('2026-01-01T10:00:00Z');
    const rows = await authed.sync.push({
      items: [
        { pairKey: 'es-zh', data: { maxLevel: 12, coins: 300 }, updatedAt: t1 },
        { pairKey: 'es-en', data: { maxLevel: 4 }, updatedAt: t1 },
      ],
    });
    expect(rows).toHaveLength(2);

    // Un push con timestamp MÁS VIEJO no sobrescribe
    const older = new Date('2025-12-31T10:00:00Z');
    const after = await authed.sync.push({
      items: [{ pairKey: 'es-zh', data: { maxLevel: 1, coins: 0 }, updatedAt: older }],
    });
    const esZh = after.find((r) => r.pairKey === 'es-zh');
    expect((esZh?.data as { maxLevel: number }).maxLevel).toBe(12);

    // Uno más nuevo SÍ sobrescribe
    const newer = new Date('2026-02-01T10:00:00Z');
    const after2 = await authed.sync.push({
      items: [{ pairKey: 'es-zh', data: { maxLevel: 20, coins: 450 }, updatedAt: newer }],
    });
    const esZh2 = after2.find((r) => r.pairKey === 'es-zh');
    expect((esZh2?.data as { maxLevel: number }).maxLevel).toBe(20);
    expect(new Date(esZh2!.updatedAt).getTime()).toBe(newer.getTime());
  });

  it('sync exige autenticación', async () => {
    const anon = appRouter.createCaller(ctx());
    await expect(anon.sync.getAll()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(anon.sync.push({ items: [] })).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});
