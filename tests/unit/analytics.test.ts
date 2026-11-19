import { describe, it, expect, beforeEach } from 'vitest';
import {
  track, flush, installId, __setFetchForTests, __queueLength, __resetForTests,
} from '../../src/lib/analytics';

/**
 * Cola de analítica del cliente: nunca pierde eventos, nunca rompe el juego.
 * (Entorno node: sin localStorage → cola en memoria; fetch inyectado.)
 */
describe('Analítica del cliente', () => {
  beforeEach(() => {
    __resetForTests();
  });

  it('el installId es estable y no requiere cuenta', () => {
    const a = installId();
    expect(a.length).toBeGreaterThan(0);
    expect(installId()).toBe(a);
  });

  it('los eventos se acumulan y flush los envía en un solo POST', async () => {
    const calls: Array<{ installId: string; events: Array<{ name: string; ts: string }> }> = [];
    __setFetchForTests(async (_url, init) => {
      calls.push(JSON.parse(String(init?.body)));
      return { ok: true };
    });
    track('level_start', { level: 3 });
    track('level_win', { level: 3, stars: 2 });
    expect(__queueLength()).toBe(2);

    const left = await flush();
    expect(left).toBe(0);
    expect(__queueLength()).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0].installId).toBe(installId());
    expect(calls[0].events.map((e) => e.name)).toEqual(['level_start', 'level_win']);
    expect(calls[0].events[0].ts).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('si el envío falla, los eventos se conservan para el próximo intento', async () => {
    __setFetchForTests(async () => ({ ok: false }));
    track('app_open');
    track('duel_ai_start');
    expect(await flush()).toBe(2);
    expect(__queueLength()).toBe(2);

    __setFetchForTests(async () => ({ ok: true }));
    expect(await flush()).toBe(0);
  });

  it('si fetch lanza (sin red), tampoco se pierde nada', async () => {
    __setFetchForTests(async () => { throw new Error('network down'); });
    track('level_lose', { level: 7 });
    expect(await flush()).toBe(1);
  });

  it('envía como máximo 50 eventos por lote', async () => {
    const sizes: number[] = [];
    __setFetchForTests(async (_url, init) => {
      sizes.push((JSON.parse(String(init?.body)).events as unknown[]).length);
      return { ok: true };
    });
    for (let i = 0; i < 120; i++) track('app_open');
    expect(__queueLength()).toBe(120);
    await flush();
    expect(sizes).toEqual([50]);
    expect(__queueLength()).toBe(70);
    await flush();
    await flush();
    expect(sizes).toEqual([50, 50, 20]);
    expect(__queueLength()).toBe(0);
  });

  it('la cola está acotada a 500 eventos (protección anti-desbordamiento)', () => {
    for (let i = 0; i < 600; i++) track('app_open');
    expect(__queueLength()).toBe(500);
  });
});
