import 'dotenv/config';
import { describe, it, expect, afterAll } from 'vitest';
import { and, eq, like } from 'drizzle-orm';
import app from '../../api/boot';
import { appRouter } from '../../api/router';
import type { TrpcContext } from '../../api/context';
import { getDb } from '../../api/queries/connection';
import { events, elephantLines } from '../../db/schema';
import { addToPool, deletePool } from '../../api/queries/elephant';

/**
 * Integración real: ingesta REST de analítica contra MySQL y router tRPC del
 * Elefante con su cadena de fallback (pool → null → estático en cliente).
 * Datos desechables marcados con el prefijo TEST- y borrados al final.
 */
const INSTALL = 'TEST-analytics-install';
const POOL_LANG = 'tt'; // idioma ficticio para no tocar pools reales

const ctx = (): TrpcContext => ({
  req: new Request('http://test.local'),
  resHeaders: new Headers(),
});

afterAll(async () => {
  await getDb().delete(events).where(eq(events.installId, INSTALL));
  await deletePool('start', POOL_LANG);
});

describe('Ingesta REST /api/events', () => {
  it('acepta un lote válido y persiste los eventos con su installId', async () => {
    const res = await app.request('/api/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        installId: INSTALL,
        events: [
          { name: 'app_open', ts: new Date().toISOString() },
          { name: 'level_win', props: { level: 3, stars: 2 }, pairKey: 'es-zh', ts: new Date().toISOString() },
        ],
      }),
    });
    expect(res.status).toBe(204);

    const rows = await getDb().select().from(events)
      .where(and(eq(events.installId, INSTALL), like(events.name, '%')));
    expect(rows.length).toBeGreaterThanOrEqual(2);
    const win = rows.find((r) => r.name === 'level_win');
    expect(win?.pairKey).toBe('es-zh');
    expect((win?.props as { level?: number })?.level).toBe(3);
  });

  it('rechaza lotes inválidos: installId corto, nombre ilegal, lote vacío', async () => {
    const post = (body: unknown) => app.request('/api/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    expect((await post({ installId: 'x', events: [{ name: 'app_open', ts: new Date().toISOString() }] })).status).toBe(422);
    expect((await post({ installId: INSTALL, events: [{ name: '¡boom!', ts: new Date().toISOString() }] })).status).toBe(422);
    expect((await post({ installId: INSTALL, events: [] })).status).toBe(422);
    const badJson = await app.request('/api/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'esto-no-es-json{{{',
    });
    expect(badJson.status).toBe(400);
  });

  it('un Bearer inválido no bloquea la analítica (userId queda null)', async () => {
    const res = await app.request('/api/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer token-inventado' },
      body: JSON.stringify({ installId: INSTALL, events: [{ name: 'app_open', ts: new Date().toISOString() }] }),
    });
    expect(res.status).toBe(204);
  });
});

describe('Elefante: router tRPC', () => {
  it('pool vacía → { text: null } y el cliente cae al estático', async () => {
    await deletePool('start', POOL_LANG);
    const caller = appRouter.createCaller(ctx());
    const res = await caller.elephant.comment({ context: 'start', lang: POOL_LANG });
    expect(res.text).toBeNull();
    expect(res.source).toBe('none');
  });

  it('con pool poblada sirve una frase de ella (source pool)', async () => {
    await deletePool('start', POOL_LANG);
    await addToPool('start', POOL_LANG, ['frase de prueba uno', 'frase de prueba dos']);
    const caller = appRouter.createCaller(ctx());
    const res = await caller.elephant.comment({ context: 'start', lang: POOL_LANG });
    expect(res.source).toBe('pool');
    expect(['frase de prueba uno', 'frase de prueba dos']).toContain(res.text);
  });

  it('addToPool ignora duplicados', async () => {
    await deletePool('start', POOL_LANG);
    await addToPool('start', POOL_LANG, ['repetida']);
    await addToPool('start', POOL_LANG, ['repetida', 'nueva']);
    const rows = await getDb().select().from(elephantLines)
      .where(and(eq(elephantLines.context, 'start'), eq(elephantLines.lang, POOL_LANG)));
    expect(rows.map((r) => r.text).sort()).toEqual(['nueva', 'repetida']);
  });

  it('rechaza contextos fuera del enum', async () => {
    const caller = appRouter.createCaller(ctx());
    await expect(
      caller.elephant.comment({ context: 'hack' as never, lang: POOL_LANG }),
    ).rejects.toThrow();
  });
});
