import { apiBase } from './apiConfig';
import type { ClientMsg, ServerMsg } from '@contracts/duel';

/**
 * Cliente WebSocket del Duelo Online (/api/duel).
 * Una conexión por partida: hello con el token de sesión, crear/unirse a
 * sala, reportar progreso y lanzar/recibir sabotajes en tiempo real.
 */

type Handler = (msg: ServerMsg) => void;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class DuelSocket {
  private ws: WebSocket | null = null;
  private handlers = new Set<Handler>();
  onMessage(fn: Handler): () => void {
    this.handlers.add(fn);
    return () => this.handlers.delete(fn);
  }

  /** Conecta y autentica. Resuelve con el hello del servidor. */
  connect(token: string): Promise<ServerMsg & { t: 'hello' }> {
    return new Promise((resolve, reject) => {
      const base = apiBase();
      const proto = base.startsWith('https') || (!base && location.protocol === 'https:') ? 'wss' : 'ws';
      const host = base ? base.replace(/^https?:\/\//, '') : location.host;
      const ws = new WebSocket(`${proto}://${host}/api/duel`);
      this.ws = ws;
      const timeout = window.setTimeout(() => { ws.close(); reject(new Error('timeout')); }, 8000);

      const off = this.onMessage((msg) => {
        if (msg.t === 'hello') { window.clearTimeout(timeout); resolve(msg); }
        if (msg.t === 'error' && msg.code === 'auth_required') { window.clearTimeout(timeout); reject(new Error('auth')); }
      });
      ws.onopen = () => this.send({ t: 'hello', token });
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerMsg;
          this.handlers.forEach((fn) => fn(msg));
        } catch { /* mensaje corrupto: ignorar */ }
      };
      ws.onerror = () => { window.clearTimeout(timeout); off(); reject(new Error('connect')); };
      ws.onclose = () => { window.clearTimeout(timeout); };
    });
  }

  send(msg: ClientMsg): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  createRoom(level: number, mode: 'race' | 'quiz' = 'race'): void { this.send({ t: 'create', level, mode }); }
  joinRoom(code: string): void { this.send({ t: 'join', code }); }
  reportProgress(pairs: number): void { this.send({ t: 'progress', pairs }); }
  fireSabotage(kind: 'freeze' | 'fog' | 'shuffle'): void { this.send({ t: 'sabotage', kind }); }
  /** Quiz: respuesta a la pregunta q (en orden estricto, el servidor valida). */
  sendAnswer(q: number, ok: boolean, ms: number): void { this.send({ t: 'answer', q, ok, ms }); }
  /** Emparejamiento aleatorio: espera en cola o empareja con quien ya espera. */
  quickmatch(level: number, mode: 'race' | 'quiz' = 'race'): void { this.send({ t: 'quickmatch', level, mode }); }
  /** Voto de revancha: con los dos votos la sala reinicia sin salir de ella. */
  rematch(): void { this.send({ t: 'rematch' }); }

  close(): void {
    this.send({ t: 'leave' });
    this.ws?.close();
    this.ws = null;
  }
}
