import { describe, expect, it } from 'vitest';
import {
  applyWeeklyMatch,
  isoWeekId,
  normalizeWeeklyEvent,
  weeklyEvent,
  WEEKLY_GOAL,
  WEEKLY_PRIZE,
  WEEKLY_ROTATION,
} from '../../src/game/events';
import { TOPIC_IDS, WORD_TOPICS } from '../../src/data/vocab-topics';
import { mergeProgress } from '../../src/lib/progressMerge';

describe('eventos semanales — semana ISO y rotación', () => {
  it('isoWeekId: formato YYYY-Www y lunes como inicio', () => {
    // 2026-11-22 es domingo de la W47; el lunes 23 ya es W48
    expect(isoWeekId(new Date(2026, 10, 22))).toBe('2026-W47');
    expect(isoWeekId(new Date(2026, 10, 23))).toBe('2026-W48');
    // frontera de año: 2026-01-01 cae en la W01 de 2026
    expect(isoWeekId(new Date(2026, 0, 1))).toMatch(/^\d{4}-W\d{2}$/);
  });

  it('la rotación es determinista y cubre la taxonomía', () => {
    const a = weeklyEvent(new Date(2026, 10, 22));
    const b = weeklyEvent(new Date(2026, 10, 22));
    expect(a).toEqual(b);
    expect(WEEKLY_ROTATION.length).toBe(TOPIC_IDS.length);
    for (const t of WEEKLY_ROTATION) expect(TOPIC_IDS).toContain(t);
    // semanas consecutivas → temas distintos (rotación real)
    const topics = [0, 1, 2, 3].map((w) => weeklyEvent(new Date(2026, 10, 16 + w * 7)).topic);
    expect(new Set(topics).size).toBeGreaterThan(2);
  });

  it('normalize: conserva la semana vigente, reinicia al cambiar de semana', () => {
    const now = new Date(2026, 10, 22);
    const ev = weeklyEvent(now);
    const kept = normalizeWeeklyEvent({ weekId: ev.weekId, topic: ev.topic, count: 7, claimed: true }, now);
    expect(kept).toEqual({ weekId: ev.weekId, topic: ev.topic, count: 7, claimed: true });
    const fresh = normalizeWeeklyEvent({ weekId: '2020-W01', topic: 'mente', count: 99, claimed: true }, now);
    expect(fresh).toEqual({ weekId: ev.weekId, topic: ev.topic, count: 0, claimed: false });
    // null → estado inicial de la semana vigente
    expect(normalizeWeeklyEvent(null, now).count).toBe(0);
  });
});

describe('eventos semanales — reto y premio', () => {
  const now = new Date(2026, 10, 22);
  const topic = weeklyEvent(now).topic;
  const ofTopic = Object.entries(WORD_TOPICS).filter(([, t]) => t === topic).map(([id]) => id);
  const offTopic = Object.entries(WORD_TOPICS).filter(([, t]) => t !== topic).map(([id]) => id);

  it('solo cuentan las palabras del tema de la semana', () => {
    const r = applyWeeklyMatch(null, [offTopic[0], offTopic[1]], now);
    expect(r.added).toBe(0);
    expect(r.next.count).toBe(0);
    expect(r.prize).toBe(0);
  });

  it('suma hasta el reto y paga una sola vez', () => {
    // siembra a una palabra del reto
    const seeded = { weekId: weeklyEvent(now).weekId, topic, count: WEEKLY_GOAL - 1, claimed: false };
    const win = applyWeeklyMatch(seeded, [ofTopic[0]], now);
    expect(win.next.count).toBe(WEEKLY_GOAL);
    expect(win.prize).toBe(WEEKLY_PRIZE);
    expect(win.next.claimed).toBe(true);
    // repetir NO vuelve a pagar
    const again = applyWeeklyMatch(win.next, [ofTopic[1]], now);
    expect(again.prize).toBe(0);
    expect(again.next.count).toBe(WEEKLY_GOAL); // tope
  });

  it('el exceso de palabras no pasa del tope', () => {
    // repite el ciclo de palabras del tema hasta superar el reto con creces
    const many = Array.from({ length: 30 }, (_, i) => ofTopic[i % ofTopic.length]);
    const r = applyWeeklyMatch(null, many, now);
    expect(r.next.count).toBe(WEEKLY_GOAL);
    expect(r.prize).toBe(WEEKLY_PRIZE);
  });

  it('la semana siguiente el premio vuelve a estar disponible', () => {
    const old = { weekId: '2026-W46', topic: 'mente' as const, count: WEEKLY_GOAL, claimed: true };
    const many = Array.from({ length: WEEKLY_GOAL }, (_, i) => ofTopic[i % ofTopic.length]);
    const r = applyWeeklyMatch(old, many, now);
    expect(r.next.weekId).toBe(weeklyEvent(now).weekId);
    expect(r.prize).toBe(WEEKLY_PRIZE);
  });
});

describe('eventos semanales — fusión de progreso (sync)', () => {
  const ev = (count: number, claimed: boolean, weekId = '2026-W47') => ({
    weekId, topic: 'comida' as const, count, claimed,
  });

  it('misma semana: progreso máximo, premio si lo cobró cualquiera', () => {
    const m = mergeProgress({ weeklyEvent: ev(10, false) }, { weeklyEvent: ev(4, true) });
    expect(m.weeklyEvent).toEqual({ weekId: '2026-W47', topic: 'comida', count: 10, claimed: true });
  });

  it('semana distinta: gana la más reciente', () => {
    const m = mergeProgress({ weeklyEvent: ev(15, true, '2026-W47') }, { weeklyEvent: ev(2, false, '2026-W48') });
    expect(m.weeklyEvent?.weekId).toBe('2026-W48');
    expect(m.weeklyEvent?.count).toBe(2);
  });

  it('un lado sin evento: se conserva el del otro; ninguno: null', () => {
    expect(mergeProgress({ weeklyEvent: ev(3, false) }, {}).weeklyEvent?.count).toBe(3);
    expect(mergeProgress({}, {}).weeklyEvent).toBeNull();
  });

  it('idempotente y conmutativo', () => {
    const a = { weeklyEvent: ev(9, false) };
    const b = { weeklyEvent: ev(5, true) };
    expect(mergeProgress(a, b).weeklyEvent).toEqual(mergeProgress(b, a).weeklyEvent);
    expect(mergeProgress(a, a).weeklyEvent).toEqual(a.weeklyEvent);
  });
});
