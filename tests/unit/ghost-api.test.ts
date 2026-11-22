import 'dotenv/config';
import { describe, it, expect, afterAll } from 'vitest';
import { eq, inArray } from 'drizzle-orm';
import { appRouter } from '../../api/router';
import type { TrpcContext } from '../../api/context';
import { getDb } from '../../api/queries/connection';
import { ghostAttempts, ghostRuns } from '../../db/schema';
import { GHOST_CODE_ALPHABET } from '../../contracts/ghost';

/**
 * Integración real del reto por enlace contra MySQL: crear reto, abrirlo,
 * registrar intentos y ranking. Datos desechables con installId TEST- y
 * borrados al final (los intentos caen en cascada con la sala).
 */
const INSTALL = 'TEST-ghost-install';
const INSTALL_B = 'TEST-ghost-guest';

const ctx = (): TrpcContext => ({
  req: new Request('http://test.local'),
  resHeaders: new Headers(),
});

const validInput = (seed: number) => ({
  level: 3,
  seed,
  pairs: 8,
  creatorPairs: 5,
  timeline: [[1200, 1], [2600, 2], [4100, 3], [5900, 4], [7400, 5]] as [number, number][],
  durationMs: 20000,
  name: 'Testeador',
  nativeLang: 'es',
  targetLang: 'zh',
  installId: INSTALL,
});

afterAll(async () => {
  const runs = await getDb().select({ id: ghostRuns.id }).from(ghostRuns)
    .where(eq(ghostRuns.creatorInstallId, INSTALL));
  if (runs.length) {
    await getDb().delete(ghostAttempts).where(inArray(ghostAttempts.ghostId, runs.map((r) => r.id)));
    await getDb().delete(ghostRuns).where(eq(ghostRuns.creatorInstallId, INSTALL));
  }
});

describe('Reto por enlace: router tRPC', () => {
  it('create genera un código del alfabeto seguro y persiste la sala', async () => {
    const caller = appRouter.createCaller(ctx());
    const r = await caller.ghost.create(validInput(111111));
    expect(r.code).toHaveLength(6);
    for (const ch of r.code) expect(GHOST_CODE_ALPHABET).toContain(ch);

    const row = await getDb().query.ghostRuns.findFirst({ where: eq(ghostRuns.code, r.code) });
    expect(row).toBeTruthy();
    expect(row!.creatorPairs).toBe(5);
    expect(row!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * 24 * 3600 * 1000);
  });

  it('create es idempotente: mismo dispositivo + partida → mismo código', async () => {
    const caller = appRouter.createCaller(ctx());
    const a = await caller.ghost.create(validInput(222222));
    const b = await caller.ghost.create(validInput(222222));
    expect(b.code).toBe(a.code);
    const rows = await getDb().select().from(ghostRuns).where(eq(ghostRuns.creatorInstallId, INSTALL));
    expect(rows.filter((x) => x.seed === 222222)).toHaveLength(1);
  });

  it('create rechaza grabaciones incoherentes (anti-trampa)', async () => {
    const caller = appRouter.createCaller(ctx());
    await expect(
      caller.ghost.create({ ...validInput(333333), timeline: [[1000, 1]] }),
    ).rejects.toThrow(/incoherente/i);
    await expect(
      caller.ghost.create({ ...validInput(333334), creatorPairs: 9 }),
    ).rejects.toThrow();
  });

  it('get devuelve la vista pública y suma jugadas', async () => {
    const caller = appRouter.createCaller(ctx());
    const { code } = await caller.ghost.create(validInput(444444));
    const pub = await caller.ghost.get({ code: code.toLowerCase() }); // insensible a mayúsculas
    expect(pub.creatorName).toBe('Testeador');
    expect(pub.plays).toBe(1);
    expect(pub.attempts).toHaveLength(0);
    expect(pub.timeline[4][1]).toBe(5);
  });

  it('get con código inexistente → NOT_FOUND', async () => {
    const caller = appRouter.createCaller(ctx());
    await expect(caller.ghost.get({ code: 'ZZZZ9' })).rejects.toThrow(/no encontrado/i);
  });

  it('attempt registra el resultado y calcula el ranking', async () => {
    const caller = appRouter.createCaller(ctx());
    const { code } = await caller.ghost.create(validInput(555555));

    const r1 = await caller.ghost.attempt({
      code, name: 'Perdedor', pairs: 3, won: false, durationMs: 25000, installId: INSTALL_B,
      timeline: [[1000, 1], [2400, 2], [4100, 3]],
    });
    expect(r1.rank).toBe(1);
    expect(r1.attemptCount).toBe(1);

    // Un ganador entra por delante del perdedor aunque llegue después
    const r2 = await caller.ghost.attempt({
      code, name: 'Ganador', pairs: 8, won: true, durationMs: 18000, installId: 'TEST-ghost-guest-2',
      timeline: [[900, 1], [1800, 2], [2700, 3], [3600, 4], [4500, 5], [5400, 6], [6300, 7], [7200, 8]],
    });
    expect(r2.rank).toBe(1);
    expect(r2.attemptCount).toBe(2);

    const pub = await caller.ghost.get({ code });
    expect(pub.attempts[0].name).toBe('Ganador');
    expect(pub.attemptCount).toBe(2);
  });

  it('attempt exige cronología coherente (SEC-004)', async () => {
    const caller = appRouter.createCaller(ctx());
    const { code } = await caller.ghost.create(validInput(777777));

    // Sin timeline: el esquema de entrada lo rechaza antes de tocar la lógica.
    await expect(
      caller.ghost.attempt({
        code, name: 'SinCronologia', pairs: 2, won: false, durationMs: 9000, installId: INSTALL_B,
      } as never),
    ).rejects.toThrow();

    // Timeline que no demuestra las parejas declaradas → 400 de negocio.
    await expect(
      caller.ghost.attempt({
        code, name: 'Inventado', pairs: 5, won: true, durationMs: 9000, installId: INSTALL_B,
        timeline: [[1000, 1], [2000, 2]],
      }),
    ).rejects.toThrow(/incoherente/i);

    // Ganar sin igualar la marca del retador (creatorPairs = 5) → incoherente.
    await expect(
      caller.ghost.attempt({
        code, name: 'GanaSinSuperar', pairs: 3, won: true, durationMs: 9000, installId: INSTALL_B,
        timeline: [[1000, 1], [2000, 2], [3000, 3]],
      }),
    ).rejects.toThrow(/incoherente con el reto/i);
  });

  it('attempt rechaza parejas imposibles y retos inexistentes', async () => {
    const caller = appRouter.createCaller(ctx());
    const { code } = await caller.ghost.create(validInput(666666));
    await expect(
      caller.ghost.attempt({
        code, name: 'Tramposo', pairs: 9, won: true, durationMs: 5000, installId: INSTALL_B,
        timeline: [[1000, 1], [2000, 2], [3000, 3], [4000, 4], [5000, 5], [6000, 6], [7000, 7], [8000, 8], [9000, 9]],
      }),
    ).rejects.toThrow(/imposibles/i);
    await expect(
      caller.ghost.attempt({
        code: 'ZZZZ9', name: 'Nadie', pairs: 1, won: false, durationMs: 5000, installId: INSTALL_B,
        timeline: [[500, 1]],
      }),
    ).rejects.toThrow(/no encontrado/i);
  });
});
