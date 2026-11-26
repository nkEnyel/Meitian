import { describe, it, expect, beforeEach, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { LANGS, translate, type Lang } from '../../src/i18n';
import {
  JUICE_ASSETS,
  JUICE_I18N_KEY,
  JUICE_MS,
  JUICE_PARTICLES,
  freshRound,
  kindForCombo,
  planMatch,
  planMiss,
  planPerfect,
  type ComboRound,
  type JuiceKind,
} from '../../src/lib/comboJuice';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.resetModules();
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  };
});

const WORD_KINDS: JuiceKind[] = ['great', 'unstoppable', 'legend', 'perfect', 'streak'];

describe('combo juice', () => {
  it('clasifica la cadena: el primer acierto no lleva sticker', () => {
    expect(kindForCombo(0)).toBeNull();
    expect(kindForCombo(1)).toBeNull();
    expect(kindForCombo(2)).toBe('great');
    expect(kindForCombo(3)).toBe('great');
    expect(kindForCombo(4)).toBe('unstoppable');
    expect(kindForCombo(6)).toBe('unstoppable');
    expect(kindForCombo(7)).toBe('legend');
    expect(kindForCombo(12)).toBe('legend');
  });

  it('cada celebración dura entre 650 y 850 ms; el puff es más corto', () => {
    for (const kind of WORD_KINDS) {
      expect(JUICE_MS[kind]).toBeGreaterThanOrEqual(650);
      expect(JUICE_MS[kind]).toBeLessThanOrEqual(850);
    }
    expect(JUICE_MS.break).toBeGreaterThan(0);
    expect(JUICE_MS.break).toBeLessThan(650);
  });

  it('los nombres oficiales apuntan a public/images/fx y el respaldo existe', () => {
    for (const kind of WORD_KINDS) {
      const asset = JUICE_ASSETS[kind];
      expect(asset.src.startsWith('/images/fx/combo_')).toBe(true);
    expect(existsSync(`public${asset.src}`)).toBe(true);
      expect(asset.fallback).toBeUndefined();
    }
    expect(JUICE_ASSETS.break.src).toBe('/images/fx/combo_break_puff.png');
    expect(existsSync('public/images/fx/combo_break_puff.png')).toBe(false);
    for (const dup of [
      'base_combo_x3.png', 'base_combo_x5.png', 'base_combo_x10.png',
      'base_racha_fuego.png', 'base_sticker_mascota.png', 'fx_burst_perlas.png',
    ]) {
      expect(existsSync(`public/images/fx/${dup}`), dup).toBe(false);
    }
    const perlas = JUICE_PARTICLES[0];
    expect(perlas.src).toBe('/images/fx/fx_perlas.png');
    expect(existsSync(`public${perlas.src}`)).toBe(true);
    expect(existsSync('public/images/fx/fx_estrellas.png')).toBe(false);
    expect(existsSync('public/images/fx/fx_sparkle.png')).toBe(false);
    expect(existsSync('public/images/fx/fx_petalos.png')).toBe(false);
  });

  it('traduce las palabras del sticker en los 9 idiomas', () => {
    for (const lang of LANGS) {
      for (const kind of WORD_KINDS) {
        const key = JUICE_I18N_KEY[kind]!;
        const text = translate(lang as Lang, key);
        expect(text, `${lang} ${key}`).not.toBe(key);
        expect(text.trim().length).toBeGreaterThan(0);
      }
    }
    expect(JUICE_I18N_KEY.break).toBeUndefined();
  });

  it('escala el sticker con la cadena y la racha de fuego sale una sola vez', () => {
    let round: ComboRound = freshRound();
    const first = planMatch(round);
    round = first.round;
    expect(first.sound).toBe('match');
    expect(first.stickers).toEqual([]);

    const second = planMatch(round);
    round = second.round;
    expect(second.sound).toBe('combo');
    expect(second.stickers).toEqual(['great']);

    round = planMatch(round).round; // 3
    const fourth = planMatch(round);
    round = fourth.round;
    expect(fourth.round.combo).toBe(4);
    expect(fourth.stickers).toEqual(['unstoppable', 'streak']);

    const fifth = planMatch(round);
    round = fifth.round;
    expect(fifth.stickers).toEqual(['unstoppable']);
    expect(fifth.extras).not.toContain('streak');

    round = planMatch(round).round; // 6
    const seventh = planMatch(round);
    expect(seventh.stickers).toEqual(['legend']);

    const missed = planMiss(seventh.round);
    expect(missed.stickers).toEqual(['break']);
    expect(missed.round.combo).toBe(0);
    expect(missed.round.clean).toBe(false);
    expect(missed.round.streakShown).toBe(true);

    const again = planMatch(missed.round);
    expect(again.sound).toBe('match');
    expect(again.stickers).toEqual([]);
    const rebuilt = [again.round, planMatch(again.round).round].reduce((r) => planMatch(r).round, again.round);
    // combo 1 then two more matches would be 3; from combo 1, two planMatch → combo 3
    expect(planMatch(planMatch(again.round).round).round.combo).toBe(3);
    const backToFour = planMatch(planMatch(planMatch(again.round).round).round);
    expect(backToFour.stickers).toEqual(['unstoppable']);
    expect(rebuilt.combo).toBe(3);
  });

  it('el elefante perfecto solo sale en una ronda limpia', () => {
    let round = freshRound();
    round = planMatch(round).round;
    const cleanFinish = planMatch(round, { perfect: true });
    expect(cleanFinish.stickers).toEqual(['great', 'perfect']);

    const dirty = planMiss(planMatch(freshRound()).round).round;
    expect(planMatch({ ...dirty, combo: 2 }, { perfect: true }).stickers).not.toContain('perfect');
    expect(planPerfect(dirty).stickers).toEqual([]);
    expect(planPerfect(freshRound()).stickers).toEqual(['perfect']);
    expect(planMiss(freshRound()).stickers).toEqual([]);
  });

  it('no suena si los efectos están apagados y no lanza sin AudioContext', async () => {
    const { setSetting } = await import('../../src/lib/settings');
    setSetting('sfx', false);
    setSetting('vibration', false);
    const sfx = await import('../../src/lib/comboSfx');
    expect(() => {
      sfx.playComboSfx(7);
      sfx.playStreakSfx();
      sfx.playPerfectSfx();
      sfx.playBreakSfx();
    }).not.toThrow();
  });

  it('con efectos activos pide osciladores y se calla al silenciar', async () => {
    let starts = 0;
    class FakeNode {
      frequency = {
        value: 0,
        setValueAtTime() { return; },
        exponentialRampToValueAtTime() { return; },
      };
      gain = {
        setValueAtTime() { return; },
        exponentialRampToValueAtTime() { return; },
      };
      connect() { return this; }
      start() { starts += 1; }
      stop() { return; }
    }
    class FakeAC {
      currentTime = 0;
      state = 'running';
      destination = {};
      createOscillator() { return new FakeNode(); }
      createGain() { return new FakeNode(); }
      resume() { return Promise.resolve(); }
    }
    vi.stubGlobal('window', { AudioContext: FakeAC });
    const { setSetting } = await import('../../src/lib/settings');
    setSetting('sfx', true);
    setSetting('vibration', false);
    const sfx = await import('../../src/lib/comboSfx');
    sfx.playComboSfx(3);
    expect(starts).toBeGreaterThan(0);
    const heard = starts;
    setSetting('sfx', false);
    sfx.playComboSfx(5);
    expect(starts).toBe(heard);
    vi.unstubAllGlobals();
  });
});
