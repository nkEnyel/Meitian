import 'dotenv/config';
import { describe, it, expect, afterAll } from 'vitest';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { eq } from 'drizzle-orm';
import { attachDuelSocket } from '../../api/duel/socket';
import { RoomManager } from '../../api/duel/rooms';
import { appRouter } from '../../api/router';
import type { TrpcContext } from '../../api/context';
import { getDb } from '../../api/queries/connection';
import { users, sessions, progress } from '../../db/schema';
import type { ClientMsg, ServerMsg } from '../../contracts/duel';

/**
 * Integración WebSocket real del Duelo Online: servidor HTTP + ws attachado,
 * dos clientes autenticados con sesiones reales (MySQL) jugando un duelo
 * completo: sala por código, progreso, sabotaje y victoria.
 */

const ctx: TrpcContext = { req: new Request('http://test.local'), resHeaders: new Headers() };
const stamp = Date.now();
const EMAILS = [`ws-a-${stamp}@meitian-test.dev`, `ws-b-${stamp}@meitian-test.dev`];
const userIds: number[] = [];

afterAll(async () => {
  const db = getDb();
  for (const id of userIds) {
    await db.delete(progress).where(eq(progress.userId, id));
    await db.delete(sessions).where(eq(sessions.userId, id));
    await db.delete(users).where(eq(users.id, id));
  }
});

/** Cliente ws mínimo con cola de mensajes y espera por tipo. */
class TestClient {
  ws: WebSocket;
  inbox: ServerMsg[] = [];
  constructor(url: string, private token: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (raw) => this.inbox.push(JSON.parse(String(raw)) as ServerMsg));
    this.ws.on('open', () => this.send({ t: 'hello', token: this.token }));
  }
  send(msg: ClientMsg) { this.ws.send(JSON.stringify(msg)); }
  async waitFor(type: ServerMsg['t'], timeout = 5000): Promise<ServerMsg> {
    const t0 = Date.now();
    for (;;) {
      const found = this.inbox.find((m) => m.t === type);
      if (found) return found;
      if (Date.now() - t0 > timeout) throw new Error(`timeout waiting for ${type}; got: ${JSON.stringify(this.inbox)}`);
      await new Promise((r) => setTimeout(r, 25));
    }
  }
  close() { this.ws.close(); }
}

describe('Duelo Online WebSocket (integración real)', () => {
  it('duelo completo entre dos jugadores autenticados', async () => {
    // Dos usuarios reales con sesión
    const tokens: string[] = [];
    for (const [i, email] of EMAILS.entries()) {
      const res = await appRouter.createCaller(ctx).auth.register({
        email, password: 'supersecret1', name: `WS${i}`,
      });
      userIds.push(res.user.id);
      tokens.push(res.token);
    }

    // Servidor HTTP real con el socket de duelos
    const httpServer = createServer();
    attachDuelSocket(httpServer, new RoomManager());
    await new Promise<void>((r) => httpServer.listen(0, r));
    const port = (httpServer.address() as AddressInfo).port;
    const url = `ws://127.0.0.1:${port}/api/duel`;

    const a = new TestClient(url, tokens[0]);
    const b = new TestClient(url, tokens[1]);

    try {
      // Auth de ambos
      const helloA = await a.waitFor('hello');
      const helloB = await b.waitFor('hello');
      expect(helloA).toMatchObject({ t: 'hello', name: 'WS0' });
      expect(helloB).toMatchObject({ t: 'hello', name: 'WS1' });

      // A crea sala; B se une con el código → ambos reciben start con la misma semilla
      a.send({ t: 'create', level: 10 });
      const created = await a.waitFor('created');
      if (created.t !== 'created') throw new Error('no code');
      b.send({ t: 'join', code: created.code });
      const [startA, startB] = await Promise.all([a.waitFor('start'), b.waitFor('start')]);
      if (startA.t === 'start' && startB.t === 'start') {
        expect(startA.seed).toBe(startB.seed);
        expect(startA.rival.name).toBe('WS1');
        expect(startB.rival.name).toBe('WS0');
      }

      // A reporta 4 parejas → B las ve; A dispara sabotaje → B lo recibe
      a.send({ t: 'progress', pairs: 4 });
      const rival = await b.waitFor('rival');
      expect(rival).toMatchObject({ t: 'rival', pairs: 4 });
      a.send({ t: 'sabotage', kind: 'freeze' });
      const sab = await b.waitFor('sabotage');
      expect(sab).toMatchObject({ t: 'sabotage', kind: 'freeze' });

      // B gana completando las 8 parejas → ambos reciben su resultado
      b.send({ t: 'progress', pairs: 8 });
      const [endA, endB] = await Promise.all([a.waitFor('end'), b.waitFor('end')]);
      expect(endA).toMatchObject({ t: 'end', youWon: false, rivalPairs: 8 });
      expect(endB).toMatchObject({ t: 'end', youWon: true, yourPairs: 8 });
    } finally {
      a.close();
      b.close();
      httpServer.close();
    }
  });

  it('rechaza conexión sin token válido', async () => {
    const httpServer = createServer();
    attachDuelSocket(httpServer, new RoomManager());
    await new Promise<void>((r) => httpServer.listen(0, r));
    const port = (httpServer.address() as AddressInfo).port;

    const anon = new TestClient(`ws://127.0.0.1:${port}/api/duel`, 'token-falso');
    try {
      const msg = await anon.waitFor('error');
      expect(msg).toMatchObject({ t: 'error', code: 'auth_required' });
    } finally {
      anon.close();
      httpServer.close();
    }
  });
});
