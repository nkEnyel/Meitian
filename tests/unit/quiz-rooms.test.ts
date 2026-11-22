import { describe, it, expect } from 'vitest';
import { RoomManager, type DuelPlayer, type Outbox } from '../../api/duel/rooms';
import { QUIZ_QUESTIONS, QUIZ_ANSWER_MS, quizPoints } from '../../contracts/duel';

/**
 * Máquina de estados del Duelo del Elefante (quiz 1v1): salas por código,
 * respuestas en orden estricto, puntuación arbitrada por el servidor y
 * resultado final con empate posible. Determinista, sin red ni BD.
 */

const host: DuelPlayer = { id: 1, name: 'Anfitrión' };
const guest: DuelPlayer = { id: 2, name: 'Invitado' };

const seed = () => { let s = 42; return () => (s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31; };
const msgsFor = (out: Outbox[], id: number) => out.filter((o) => o.to === id).map((o) => o.msg);

function quizRoom(): { rm: RoomManager } {
  const rm = new RoomManager(seed());
  const created = rm.create(host, 10, 'quiz')[0].msg;
  if (created.t !== 'created') throw new Error('no code');
  rm.join(guest, created.code);
  return { rm };
}

describe('Duelo del Elefante — salas quiz', () => {
  it('crear en modo quiz y unirse arranca con mode quiz y misma semilla', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 12, 'quiz')[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    const out = rm.join(guest, created.code);
    const [toHost, toGuest] = [msgsFor(out, host.id)[0], msgsFor(out, guest.id)[0]];
    expect(toHost.t).toBe('start');
    if (toHost.t === 'start' && toGuest.t === 'start') {
      expect(toHost.mode).toBe('quiz');
      expect(toGuest.mode).toBe('quiz');
      expect(toHost.seed).toBe(toGuest.seed);
      expect(toHost.level).toBe(12);
    }
  });

  it('sin mode sigue siendo race (compatibilidad hacia atrás)', () => {
    const rm = new RoomManager(seed());
    const created = rm.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    const out = rm.join(guest, created.code);
    const toHost = msgsFor(out, host.id)[0];
    if (toHost.t === 'start') expect(toHost.mode ?? 'race').toBe('race');
  });

  it('una respuesta correcta puntúa y se notifica al rival', () => {
    const { rm } = quizRoom();
    const out = rm.answer(host.id, 0, true, 3000);
    const toRival = msgsFor(out, guest.id)[0];
    expect(toRival).toMatchObject({ t: 'quizRival', q: 0, score: quizPoints(true, 3000) });
  });

  it('las respuestas deben ir en orden: repetir o saltar pregunta se rechaza', () => {
    const { rm } = quizRoom();
    rm.answer(host.id, 0, true, 1000);
    expect(rm.answer(host.id, 0, true, 1000)[0].msg).toMatchObject({ t: 'error', code: 'bad_answer' });
    expect(rm.answer(host.id, 2, true, 1000)[0].msg).toMatchObject({ t: 'error', code: 'bad_answer' });
    // La que toca sí entra
    expect(msgsFor(rm.answer(host.id, 1, false, 5000), guest.id)[0].t).toBe('quizRival');
  });

  it('el servidor clampa tiempos tramposos', () => {
    const { rm } = quizRoom();
    const out = rm.answer(host.id, 0, true, -9999);
    expect(msgsFor(out, guest.id)[0]).toMatchObject({ t: 'quizRival', score: quizPoints(true, 0) });
    const out2 = rm.answer(host.id, 1, true, 999_999);
    expect(msgsFor(out2, guest.id)[0]).toMatchObject({
      t: 'quizRival', score: quizPoints(true, 0) + quizPoints(true, QUIZ_ANSWER_MS),
    });
  });

  it('cuando ambos terminan, el mayor marcador gana y la sala se cierra', () => {
    const { rm } = quizRoom();
    // Host responde todo bien y rápido; guest falla todo
    let end: Outbox[] = [];
    for (let q = 0; q < QUIZ_QUESTIONS; q++) {
      end = rm.answer(host.id, q, true, 1000);
      end = rm.answer(guest.id, q, false, 8000);
    }
    const toHost = msgsFor(end, host.id)[0];
    const toGuest = msgsFor(end, guest.id)[0];
    expect(toHost.t).toBe('quizEnd');
    if (toHost.t === 'quizEnd' && toGuest.t === 'quizEnd') {
      expect(toHost.youWon).toBe(true);
      expect(toHost.draw).toBe(false);
      expect(toHost.yourScore).toBe(QUIZ_QUESTIONS * quizPoints(true, 1000));
      expect(toHost.rivalScore).toBe(0);
      expect(toGuest.youWon).toBe(false);
      expect(toGuest.yourScore).toBe(0);
    }
    // La sala queda en estado finished (revancha): seguir respondiendo da not_playing
    expect(rm.answer(host.id, 0, true, 1000)[0].msg).toMatchObject({ t: 'error', code: 'not_playing' });
  });

  it('empate exacto: draw=true para ambos', () => {
    const { rm } = quizRoom();
    let end: Outbox[] = [];
    for (let q = 0; q < QUIZ_QUESTIONS; q++) {
      end = rm.answer(host.id, q, true, 5000);
      end = rm.answer(guest.id, q, true, 5000);
    }
    const toHost = msgsFor(end, host.id)[0];
    if (toHost.t === 'quizEnd') {
      expect(toHost.draw).toBe(true);
      expect(toHost.youWon).toBe(false);
      expect(toHost.yourScore).toBe(toHost.rivalScore);
    }
  });

  it('el quiz no acepta mensajes de la carrera ni viceversa', () => {
    const { rm } = quizRoom();
    expect(rm.progress(host.id, 3)[0].msg).toMatchObject({ t: 'error' });
    const rmRace = new RoomManager(seed());
    const created = rmRace.create(host, 5)[0].msg;
    if (created.t !== 'created') throw new Error('no code');
    rmRace.join(guest, created.code);
    expect(rmRace.answer(host.id, 0, true, 1000)[0].msg).toMatchObject({ t: 'error', code: 'bad_message' });
  });

  it('abandono a mitad del quiz: el rival queda notificado y la sala se cierra', () => {
    const { rm } = quizRoom();
    rm.answer(host.id, 0, true, 2000);
    const out = rm.leave(guest.id);
    expect(msgsFor(out, host.id)[0]).toMatchObject({ t: 'rivalLeft' });
    expect(rm.answer(host.id, 1, true, 1000)[0].msg).toMatchObject({ t: 'error', code: 'not_in_room' });
  });
});
