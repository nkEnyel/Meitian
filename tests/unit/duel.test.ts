import { describe, it, expect } from 'vitest';
import {
  duelConfig, duelWords, nextRivalMatchMs, pickSabotage, duelStars, duelCoins,
  SABOTAGES, SABOTAGE_ON_PLAYER_MS,
} from '../../src/game/duel';
import { wordsForHsk } from '../../src/data/vocabulary';
import { hskOfLevel } from '../../src/game/levels';

describe('Duelo Relámpago: configuración y escalado', () => {
  it('config válida para cualquier nivel, con cotas seguras', () => {
    for (const lv of [1, 5, 20, 50, 100, 300, 1000]) {
      const cfg = duelConfig(lv);
      expect(cfg.pairs).toBe(8);
      expect(cfg.rivalPaceMs).toBeGreaterThanOrEqual(1500); // nunca imposible
      expect(cfg.rivalPaceMs).toBeLessThanOrEqual(2800);
      expect(cfg.rivalSabotageEveryMs).toBeGreaterThanOrEqual(9000);
      expect(cfg.chargePerMatch).toBe(25); // 4 matches = sabotaje cargado
    }
  });

  it('el rival acelera a mayor nivel (dificultad progresiva)', () => {
    expect(duelConfig(1).rivalPaceMs).toBeGreaterThan(duelConfig(50).rivalPaceMs);
    expect(duelConfig(50).rivalPaceMs).toBeGreaterThan(duelConfig(300).rivalPaceMs);
    expect(duelConfig(300).rivalPaceMs).toBe(1600);
    expect(duelConfig(400).rivalPaceMs).toBe(1500); // cota inferior alcanzada
  });

  it('niveles inválidos caen en valores seguros', () => {
    expect(duelConfig(0).rivalPaceMs).toBe(duelConfig(1).rivalPaceMs);
    expect(duelConfig(-7).pairs).toBe(8);
    expect(duelConfig(NaN).pairs).toBe(8);
  });
});

describe('Duelo Relámpago: palabras del tablero', () => {
  it('devuelve exactamente `count` palabras del tier del jugador', () => {
    for (const lv of [1, 100, 150, 450, 900]) {
      const ws = duelWords(lv, 8);
      expect(ws).toHaveLength(8);
      const pool = new Set(wordsForHsk(hskOfLevel(lv)).map((w) => w.id));
      for (const w of ws) expect(pool.has(w.id)).toBe(true);
    }
  });

  it('sin duplicados y recortada si el pool es menor', () => {
    const ws = duelWords(1, 8);
    expect(new Set(ws.map((w) => w.id)).size).toBe(ws.length);
    expect(duelWords(1, 9999).length).toBeLessThanOrEqual(wordsForHsk(1).length);
  });

  it('con rng determinista el reparto es reproducible (misma baraja para ambos)', () => {
    const seq = [0.3, 0.7, 0.1, 0.9, 0.5, 0.2, 0.8, 0.4, 0.6, 0.05];
    let i = 0;
    const rng = () => seq[i++ % seq.length];
    const a = duelWords(3, 8, rng);
    i = 0;
    const b = duelWords(3, 8, rng);
    expect(a.map((w) => w.id)).toEqual(b.map((w) => w.id));
  });
});

describe('Duelo Relámpago: IA y sabotajes', () => {
  it('el ritmo del rival respeta pace ± jitter con mínimo de 600ms', () => {
    const cfg = duelConfig(10);
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      const ms = nextRivalMatchMs(cfg, () => r);
      expect(ms).toBeGreaterThanOrEqual(600);
      expect(ms).toBeGreaterThanOrEqual(Math.round(cfg.rivalPaceMs - cfg.rivalJitterMs) - 1);
      expect(ms).toBeLessThanOrEqual(Math.round(cfg.rivalPaceMs + cfg.rivalJitterMs) + 1);
    }
  });

  it('pickSabotage siempre devuelve un sabotaje válido, incluso con rng extremo', () => {
    for (const r of [0, 0.33, 0.66, 0.999, 1]) {
      expect(SABOTAGES).toContain(pickSabotage(() => r));
    }
  });

  it('los sabotajes del rival sobre el jugador tienen duraciones definidas', () => {
    expect(SABOTAGE_ON_PLAYER_MS.freeze).toBe(5000);
    expect(SABOTAGE_ON_PLAYER_MS.fog).toBe(4000);
    expect(SABOTAGE_ON_PLAYER_MS.shuffle).toBe(0); // instantáneo
  });
});

describe('Duelo Relámpago: recompensas', () => {
  it('estrellas por margen de victoria; derrota = 0', () => {
    expect(duelStars(true, 6)).toBe(3);
    expect(duelStars(true, 4)).toBe(3);
    expect(duelStars(true, 3)).toBe(2);
    expect(duelStars(true, 2)).toBe(2);
    expect(duelStars(true, 1)).toBe(1);
    expect(duelStars(false, 0)).toBe(0);
  });

  it('perlas: victoria escala con estrellas, derrota consuela con 10', () => {
    expect(duelCoins(true, 3)).toBe(60);
    expect(duelCoins(true, 1)).toBe(40);
    expect(duelCoins(false, 0)).toBe(10);
  });
});
