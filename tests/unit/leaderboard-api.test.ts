import 'dotenv/config';
import { describe, it, expect, afterAll } from 'vitest';
import { and, eq, inArray } from 'drizzle-orm';
import { appRouter } from '../../api/router';
import type { TrpcContext } from '../../api/context';
import { getDb } from '../../api/queries/connection';
import { users, sessions, progress, leaderboardScores } from '../../db/schema';
import { recalculateUserScores } from '../../api/queries/leaderboard';

/**
 * TC-AC-03 — Integración real del scoreboard global contra MySQL.
 * Cubre los criterios del Plan de Acción (Paso 5) con usuarios desechables
 * TEST-AC03-* que se borran al final (cascada limpia sesiones/progreso/scores).
 *
 * Requiere DATABASE_URL (como el resto de tests de API del repo); sin base de
 * datos se omite la suite para no romper entornos solo-cliente.
 */

const HAS_DB = !!process.env.DATABASE_URL;
const RUN = Date.now().toString(36);
const ADULT = 1990;

const ctx = (token?: string): TrpcContext => ({
  req: new Request('http://test.local', token
    ? { headers: { authorization: `Bearer ${token}` } }
    : {}),
  resHeaders: new Headers(),
});

const createdUsers: number[] = [];

async function mkUser(name: string, opts: { birthYear?: number | null; hide?: boolean } = {}) {
  const caller = appRouter.createCaller(ctx());
  const res = await caller.auth.register({
    email: `test-ac03-${RUN}-${name}@meitian-test.dev`,
    password: 'supersecret1',
    name,
  });
  createdUsers.push(res.user.id);
  const db = getDb();
  await db.update(users).set({
    // Sin argumento: adulto visible. null explícito: "sin declarar" (menor a
    // efectos del ranking, regla AC-03).
    birthYear: opts.birthYear === undefined ? ADULT : opts.birthYear,
    hideFromRanking: opts.hide ?? false,
  }).where(eq(users.id, res.user.id));
  return { id: res.user.id, token: res.token };
}

/** Sube progreso por sync.push (el camino real del cliente). */
async function push(token: string, pairKey: string, data: unknown) {
  const caller = appRouter.createCaller(ctx(token));
  // SEC-003: el servidor ignora la fecha del cliente; no hace falta enviarla.
  await caller.sync.push({ items: [{ pairKey, data }] });
}

afterAll(async () => {
  if (!HAS_DB || createdUsers.length === 0) return;
  const db = getDb();
  await db.delete(leaderboardScores).where(inArray(leaderboardScores.userId, createdUsers));
  await db.delete(progress).where(inArray(progress.userId, createdUsers));
  await db.delete(sessions).where(inArray(sessions.userId, createdUsers));
  await db.delete(users).where(inArray(users.id, createdUsers));
});

describe.skipIf(!HAS_DB)('TC-AC-03 · scoreboard global (integración MySQL)', () => {
  it('dos jugadores con distinta lengua materna que estudian chino comparten ranking', async () => {
    const a = await mkUser('Ana');   // es → zh
    const b = await mkUser('Bo');    // en → zh
    await push(a.token, 'es-zh', {
      stars: { 1: 3, 2: 3 }, cleanLevels: { 1: true, 2: true }, mastered: ['w1'],
      adaptive: { skill: 0.8, lastPlayedAt: Date.now() },
    });
    await push(b.token, 'en-zh', {
      stars: { 1: 2 }, cleanLevels: { 1: true }, mastered: [],
      adaptive: { skill: 0.2, lastPlayedAt: Date.now() },
    });
    const top = await appRouter.createCaller(ctx(a.token)).leaderboard.top({ lang: 'zh' });
    const names = top.entries.map((e) => e.name);
    expect(names).toContain('Ana');
    expect(names).toContain('Bo');
    // Ana (2030 pts) va delante de Bo (1006 pts)
    expect(names.indexOf('Ana')).toBeLessThan(names.indexOf('Bo'));
    // Nunca se expone el email
    expect(JSON.stringify(top)).not.toContain('@meitian-test.dev');
  });

  it('quien estudia español no aparece en el ranking de chino', async () => {
    const c = await mkUser('Coco');
    await push(c.token, 'zh-es', {
      stars: { 1: 3, 2: 3, 3: 3 }, cleanLevels: { 1: true, 2: true, 3: true }, mastered: [],
      adaptive: { skill: 1, lastPlayedAt: Date.now() },
    });
    const topZh = await appRouter.createCaller(ctx(c.token)).leaderboard.top({ lang: 'zh' });
    expect(topZh.entries.map((e) => e.name)).not.toContain('Coco');
    const topEs = await appRouter.createCaller(ctx(c.token)).leaderboard.top({ lang: 'es' });
    expect(topEs.entries.map((e) => e.name)).toContain('Coco');
  });

  it('los niveles con boosters no suman y el cliente no puede inyectar puntuación', async () => {
    const d = await mkUser('Dani');
    await push(d.token, 'es-zh', {
      score: 99999999,                      // intento de manipulación: se ignora
      stars: { 1: 3, 2: 3 },
      cleanLevels: { 1: true },             // el 2 fue con boosters
      mastered: [],
      adaptive: { skill: 0, lastPlayedAt: Date.now() },
    });
    const top = await appRouter.createCaller(ctx(d.token)).leaderboard.top({ lang: 'zh' });
    const me = top.entries.find((e) => e.name === 'Dani');
    expect(me?.score).toBe(1000 + 3 * 3);   // solo el nivel 1 limpio
  });

  it('desempate: misma puntuación → mayor nivel_habilidad; luego, quien llegó antes', async () => {
    const e1 = await mkUser('Eva1');
    const e2 = await mkUser('Eva2');
    const data = (skill: number) => ({
      stars: { 1: 3 }, cleanLevels: { 1: true }, mastered: [],
      adaptive: { skill, lastPlayedAt: Date.now() },
    });
    await push(e1.token, 'es-zh', data(0.9)); // llega primero, más habilidad
    await new Promise((r) => setTimeout(r, 1100)); // achieved_at con resolución de segundos
    await push(e2.token, 'es-zh', data(0.5)); // misma puntuación, menos habilidad
    const top = await appRouter.createCaller(ctx(e1.token)).leaderboard.top({ lang: 'zh' });
    const names = top.entries.map((x) => x.name);
    expect(names.indexOf('Eva1')).toBeLessThan(names.indexOf('Eva2'));
  });

  it('un jugador fuera del top ve su posición real y el total de participantes', { timeout: 60000 }, async () => {
    // 105 rivales visibles por encima (insert directo: sin bcrypt ni API) + el jugador → posición 106.
    // Se usa el idioma 'it': ningún otro test de la suite escribe en ese ranking,
    // así el conteo es exacto sin importar el orden de ejecución.
    const me = await mkUser('Mia');
    const db = getDb();
    for (let i = 0; i < 105; i++) {
      await db.insert(users).values({
        email: `test-ac03-${RUN}-r${i}@meitian-test.dev`,
        passwordHash: 'x',
        name: `R${i}`,
        birthYear: ADULT,
        hideFromRanking: false,
      });
      const ru = await db.query.users.findFirst({
        where: eq(users.email, `test-ac03-${RUN}-r${i}@meitian-test.dev`),
      });
      createdUsers.push(ru!.id);
      await db.insert(leaderboardScores).values({
        userId: ru!.id, targetLang: 'it', score: 50000 - i, maxLevel: 50,
        masteredWords: 0, stars: 0, skill: 0, avatar: 'default',
        achievedAt: new Date(), computedAt: new Date(),
      });
    }
    await push(me.token, 'es-it', {
      stars: { 1: 3 }, cleanLevels: { 1: true }, mastered: [],
      adaptive: { skill: 0, lastPlayedAt: Date.now() },
    });
    const top = await appRouter.createCaller(ctx(me.token)).leaderboard.top({ lang: 'it' });
    expect(top.entries.length).toBe(100);            // Top 100 exacto
    expect(top.entries.some((e) => e.name === 'Mia')).toBe(false);
    expect(top.me?.rank).toBe(106);                  // posición real fuera del top
    expect(top.me?.score).toBe(1009);
    expect(top.totalParticipants).toBeGreaterThanOrEqual(106);
  });

  it('menores y perfiles ocultos no aparecen públicamente', async () => {
    const minor = await mkUser('Nino', { birthYear: new Date().getFullYear() - 15 });
    const shy = await mkUser('Timido', { hide: true });
    for (const u of [minor, shy]) {
      await push(u.token, 'es-zh', {
        stars: { 1: 3, 2: 3, 3: 3, 4: 3 }, cleanLevels: { 1: true, 2: true, 3: true, 4: true },
        mastered: [], adaptive: { skill: 1, lastPlayedAt: Date.now() },
      });
    }
    const top = await appRouter.createCaller(ctx(minor.token)).leaderboard.top({ lang: 'zh' });
    const names = top.entries.map((e) => e.name);
    expect(names).not.toContain('Nino');
    expect(names).not.toContain('Timido');
    // Ven su puntuación propia, marcada como oculta y sin rango público
    expect(top.me?.hidden).toBe(true);
    expect(top.me?.rank).toBeNull();
    expect(top.me?.score).toBe(4000 + 12 * 3);
  });

  it('recalcular dos veces el mismo evento no duplica puntos ni mueve achieved_at', async () => {
    const f = await mkUser('Fede');
    const data = {
      stars: { 1: 3 }, cleanLevels: { 1: true }, mastered: ['a', 'b'],
      adaptive: { skill: 0.4, lastPlayedAt: Date.now() },
    };
    await push(f.token, 'es-zh', data);
    await push(f.token, 'es-zh', data); // misma subida repetida
    await recalculateUserScores(f.id);  // recálculo manual encima
    const row = await getDb().query.leaderboardScores.findFirst({
      where: and(eq(leaderboardScores.userId, f.id), eq(leaderboardScores.targetLang, 'zh')),
    });
    expect(row?.score).toBe(1000 + 20 + 9);
    const again = await getDb().query.leaderboardScores.findFirst({
      where: and(eq(leaderboardScores.userId, f.id), eq(leaderboardScores.targetLang, 'zh')),
    });
    expect(again?.score).toBe(row?.score);
    expect(again?.achievedAt.getTime()).toBe(row?.achievedAt.getTime());
  });

  it('setPrivacy: el menor no puede mostrarse; el adulto puede ocultarse', async () => {
    const g = await mkUser('Gala', { birthYear: null }); // sin edad → oculta
    const caller = appRouter.createCaller(ctx(g.token));
    const r1 = await caller.leaderboard.setPrivacy({ hideFromRanking: false });
    expect(r1.isMinor).toBe(true);             // sin declarar → menor a efectos del ranking
    expect(r1.hideFromRanking).toBe(true);     // forzado
    const r2 = await caller.leaderboard.setPrivacy({ birthYear: ADULT, hideFromRanking: false });
    expect(r2.isMinor).toBe(false);
    expect(r2.hideFromRanking).toBe(false);    // adulto: ya puede aparecer
  });
});
