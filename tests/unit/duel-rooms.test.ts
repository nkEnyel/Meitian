import { describe, it, expect } from 'vitest';
import { RoomManager, type DuelPlayer, type Outbox } from '../../api/duel/rooms';
import { DUEL_PAIRS } from '../../contracts/duel';

/**
 * Máquina de estados de salas del Duelo Online: creación, invitación por
 * código, árbitro de progreso y sabotajes, abandono. Determinista con RNG
 * sembrado: no toca red ni base de datos.
 */

const host: DuelPlayer = { id: 1, name: 'Anfitrión' };
const guest: DuelPlayer = { id: 2, name: 'Invitado' };
const third: DuelPlayer = { id: 3, name: 'Tercero' };

const seed = () => { let s = 42; return () => (s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31; };

const msgsFor = (out: Outbox[], id: number) => out.filter((o) => o.to === id).map((o) => o.msg);

describe('Salas de Duelo Online', () => {
  it('crear devuelve un código de 6 caracteres sin ambiguos', () => {
    const rm = new RoomManager(seed());
    const out = rm.create(host, 10);
    expect(out).toHaveLength(1);
    const msg = out[0].msg;
    expect(msg.t).toBe('created');
    if (msg.t === 'created') expect(msg.code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it('unirse arranca la partida con la MISMA semilla para ambos', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 10)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    const out = rm.join(guest, created.code);
    expect(out).toHaveLength(2);
    const toHost = msgsFor(out, host.id)[0];
    const toGuest = msgsFor(out, guest.id)[0];
    expect(toHost.t).toBe('start');
    expect(toGuest.t).toBe('start');
    if (toHost.t === 'start' && toGuest.t === 'start') {
      expect(toHost.seed).toBe(toGuest.seed);
      expect(toHost.rival.name).toBe('Invitado');
      expect(toGuest.rival.name).toBe('Anfitrión');
    }
  });

  it('rechaza unirse a código inexistente, sala llena o estando en otra sala', () => {
    const rm = new RoomManager(seed());
    expect(rm.join(guest, 'XXXXXX')[0].msg).toMatchObject({ t: 'error', code: 'room_not_found' });
    const created = rm.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    rm.join(guest, created.code);
    expect(rm.join(third, created.code)[0].msg).toMatchObject({ t: 'error', code: 'room_full' });
    expect(rm.create(guest, 5)[0].msg).toMatchObject({ t: 'error', code: 'already_in_room' });
  });

  it('el progreso se reenvía al rival y completar las parejas decide el ganador', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    rm.join(guest, created.code);

    // 3 parejas del host → el invitado las ve
    const out1 = rm.progress(host.id, 3);
    expect(msgsFor(out1, guest.id)[0]).toMatchObject({ t: 'rival', pairs: 3 });

    // el progreso nunca retrocede (mensajes fuera de orden)
    expect(rm.progress(host.id, 2)).toEqual([]);

    // el invitado gana completando las 8 parejas
    const end = rm.progress(guest.id, DUEL_PAIRS);
    expect(msgsFor(end, guest.id)[0]).toMatchObject({ t: 'end', youWon: true, yourPairs: DUEL_PAIRS });
    expect(msgsFor(end, host.id)[0]).toMatchObject({ t: 'end', youWon: false, rivalPairs: DUEL_PAIRS });
  });

  it('sabotaje exige carga completa (4 matches) y se entrega al rival', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    rm.join(guest, created.code);

    // sin carga: rechazado
    expect(rm.sabotage(host.id, 'freeze')[0].msg).toMatchObject({ t: 'error', code: 'charge_not_ready' });
    expect(rm.sabotage(host.id, 'rayo' as 'freeze')[0].msg).toMatchObject({ t: 'error', code: 'bad_sabotage' });

    // 4 matches = 100% → el sabotaje llega al rival y consume la carga
    rm.progress(host.id, 4);
    const out = rm.sabotage(host.id, 'freeze');
    expect(msgsFor(out, guest.id)[0]).toMatchObject({ t: 'sabotage', kind: 'freeze' });
    expect(rm.sabotage(host.id, 'fog')[0].msg).toMatchObject({ t: 'error', code: 'charge_not_ready' });
  });

  it('abandonar notifica al rival y libera la sala', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    rm.join(guest, created.code);
    const out = rm.leave(host.id);
    expect(msgsFor(out, guest.id)[0]).toMatchObject({ t: 'rivalLeft' });
    // la sala quedó destruida: el invitado puede crear otra
    const again = rm.create(guest, 7)[0].msg;
    expect(again.t).toBe('created');
  });
});

describe('revancha (rematch)', () => {
  it('exige que la sala haya terminado', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    rm.join(guest, created.code);
    const out = rm.rematch(host.id);
    expect(out[0].msg).toMatchObject({ t: 'error', code: 'not_finished' });
  });

  it('con un voto avisa al rival; con dos reinicia con nueva seed y marcadores a cero', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    rm.join(guest, created.code);
    rm.progress(guest.id, DUEL_PAIRS);
    const first = rm.rematch(host.id);
    expect(msgsFor(first, guest.id)[0]).toMatchObject({ t: 'rematchOffer' });
    expect(msgsFor(first, host.id)).toHaveLength(0);
    const dup = rm.rematch(host.id);
    expect(msgsFor(dup, guest.id)).toHaveLength(0);
    const second = rm.rematch(guest.id);
    const startHost = msgsFor(second, host.id)[0];
    const startGuest = msgsFor(second, guest.id)[0];
    expect(startHost.t).toBe('start');
    expect(startGuest.t).toBe('start');
    if (startHost.t === 'start' && startGuest.t === 'start') {
      expect(startHost.seed).toBe(startGuest.seed);
      expect(startHost.seed).not.toBe(0);
    }
    // La sala sigue viva: nueva partida jugable tras la revancha.
    const endOut = rm.progress(host.id, DUEL_PAIRS);
    expect(endOut.some((o) => o.msg.t === 'end')).toBe(true);
  });

  it('abandonar tras terminar destruye la sala y avisa al rival', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    rm.join(guest, created.code);
    rm.progress(guest.id, DUEL_PAIRS);
    const out = rm.leave(host.id);
    expect(msgsFor(out, guest.id)[0]).toMatchObject({ t: 'rivalLeft' });
    expect(rm.rematch(guest.id)[0].msg).toMatchObject({ t: 'error', code: 'not_in_room' });
  });
});

describe('emparejamiento aleatorio (quickmatch)', () => {
  it('el primero espera y el segundo empareja recibiendo ambos start', () => {
    const rm = new RoomManager(seed());
    const first = rm.quickmatch(host, 3);
    expect(first[0].msg).toEqual({ t: 'queued' });
    const second = rm.quickmatch(guest, 7);
    const startHost = msgsFor(second, host.id)[0];
    const startGuest = msgsFor(second, guest.id)[0];
    expect(startHost.t).toBe('start');
    expect(startGuest.t).toBe('start');
    if (startHost.t === 'start' && startGuest.t === 'start') {
      expect(startHost.level).toBe(3);
      expect(startGuest.level).toBe(3);
      expect(startHost.seed).toBe(startGuest.seed);
    }
    // La sala creada es real: el árbitro la gobierna.
    expect(rm.rematch(host.id)[0].msg).toMatchObject({ t: 'error', code: 'not_finished' });
  });

  it('reenviar quickmatch mientras espera es idempotente', () => {
    const rm = new RoomManager(seed());
    expect(rm.quickmatch(host, 1)[0].msg).toEqual({ t: 'queued' });
    expect(rm.quickmatch(host, 2)[0].msg).toEqual({ t: 'queued' });
  });

  it('abandonar estando en cola retira al jugador', () => {
    const rm = new RoomManager(seed());
    rm.quickmatch(host, 1);
    expect(rm.leave(host.id)).toEqual([]);
    const res = rm.quickmatch(guest, 1);
    expect(res[0].msg).toEqual({ t: 'queued' });
  });
});
