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
