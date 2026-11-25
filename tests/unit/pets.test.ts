import { describe, it, expect } from 'vitest';
import {
  PETS, PETS_BY_ID, CAPS, BOND, bondTier, defaultPetsState, migrateAvatarsToPets,
  petPerkValue, petHeartsBonus, petRegenFactor, petCoinsFactor,
  giftTick, giftNextAt, rollGiftBooster, repasoWordsToday, repasoPending, addBondTo,
  type PetsState,
} from '../../src/game/pets';

const petsWith = (over: Partial<PetsState>): PetsState => ({ ...defaultPetsState(), ...over });

describe('Parte IV — Catálogo de mascotas', () => {
  it('11 mascotas con precio y perk según el Documento Maestro', () => {
    expect(PETS).toHaveLength(11);
    expect(PETS_BY_ID.dragon.price).toBe(400);
    expect(PETS_BY_ID.maneki.price).toBe(1600);
    expect(PETS_BY_ID.capibara.rarity).toBe('epica');
    expect(PETS_BY_ID.axolotl.perk).toMatchObject({ type: 'vidas_recarga' });
    expect(PETS_BY_ID.maneki.perk).toMatchObject({ type: 'booster_periodico', booster: 'hammer' });
  });

  it('los 5 avatares legados tienen mascota equivalente (migración §IV.8.4)', () => {
    for (const id of ['dragon', 'tiger', 'panda2', 'crane', 'koi']) {
      expect(PETS_BY_ID[id].avatarId).toBe(id);
    }
  });
});

describe('Parte IV — Límites de seguridad (§IV.5)', () => {
  it('ningún perk supera su tope en ningún nivel de vínculo', () => {
    for (const p of PETS) {
      for (const tier of [0, 1, 2]) {
        const v = petPerkValue(p, tier);
        if (p.perk.type === 'vidas_recarga') expect(v).toBeLessThanOrEqual(CAPS.vidasRecargaMax);
        if (p.perk.type === 'vidas_extra') expect(v).toBeLessThanOrEqual(CAPS.vidasExtraMax);
        if (p.perk.type === 'economia_perlas') expect(v).toBeLessThanOrEqual(CAPS.economiaPerlasMax);
        if (p.perk.type === 'repaso_diario') expect(v).toBeLessThanOrEqual(CAPS.repasoPalabrasMax);
      }
    }
  });
});

describe('Parte IV — Migración retroactiva (§IV.8.4)', () => {
  it('los avatares comprados se convierten en mascotas equipadas', () => {
    const pets = migrateAvatarsToPets({ avatar: 'dragon', avatarsOwned: ['default', 'dragon', 'koi'] });
    expect(pets.owned).toContain('dragon');
    expect(pets.owned).toContain('koi');
    expect(pets.equipped).toBe('dragon');
  });

  it('sin avatares comprados no regala nada', () => {
    const pets = migrateAvatarsToPets({ avatar: 'default', avatarsOwned: ['default'] });
    expect(pets.owned).toHaveLength(0);
    expect(pets.equipped).toBeNull();
  });

  it('no pisa el estado de mascotas ya existente', () => {
    const prev = petsWith({ owned: ['zorro'], equipped: 'zorro', bond: { zorro: 300 } });
    const pets = migrateAvatarsToPets({ avatar: 'dragon', avatarsOwned: ['default', 'dragon'] }, prev);
    expect(pets.equipped).toBe('zorro');
    expect(pets.bond.zorro).toBe(300);
    expect(pets.owned).toContain('dragon');
  });
});

describe('Parte IV — Perks efectivos', () => {
  it('vidas_extra suma corazones según vínculo (fénix: 1/2/2)', () => {
    const p = petsWith({ equipped: 'fenix', bond: { fenix: 0 } });
    expect(petHeartsBonus(p)).toBe(1);
    expect(petHeartsBonus(petsWith({ equipped: 'fenix', bond: { fenix: 600 } }))).toBe(2);
  });

  it('vidas_recarga acelera la regeneración (panda: 25% → factor 0.75)', () => {
    expect(petRegenFactor(petsWith({ equipped: 'panda2' }))).toBeCloseTo(0.75);
    expect(petRegenFactor(petsWith({ equipped: 'axolotl' }))).toBeCloseTo(0.65); // 35%
  });

  it('economia_perlas multiplica las perlas (koi 10% → capibara 20% tope)', () => {
    expect(petCoinsFactor(petsWith({ equipped: 'koi' }))).toBeCloseTo(1.1);
    expect(petCoinsFactor(petsWith({ equipped: 'capibara', bond: { capibara: 2000 } }))).toBeCloseTo(1.2);
  });

  it('sin mascota equipada no hay perks', () => {
    const p = petsWith({});
    expect(petHeartsBonus(p)).toBe(0);
    expect(petRegenFactor(p)).toBe(1);
    expect(petCoinsFactor(p)).toBe(1);
  });
});

describe('Parte IV — Vínculo (§IV.6)', () => {
  it('niveles: 0 Conocidos / 500 Amigos / 1500 Inseparables', () => {
    expect(bondTier(0)).toBe(0);
    expect(bondTier(499)).toBe(0);
    expect(bondTier(500)).toBe(1);
    expect(bondTier(1499)).toBe(1);
    expect(bondTier(1500)).toBe(2);
  });

  it('puntos: +5 nivel, +20 racha, +10 perfecto, +15 repaso', () => {
    expect(BOND.LEVEL_COMPLETE).toBe(5);
    expect(BOND.DAILY_STREAK).toBe(20);
    expect(BOND.PERFECT_RUN).toBe(10);
    expect(BOND.REPASO_CORRECT).toBe(15);
  });

  it('addBondTo notifica la subida de nivel de vínculo', () => {
    const out: { current: { pet: string; tier: 0 | 1 | 2 } | null } = { current: null };
    const p = petsWith({ equipped: 'koi', bond: { koi: 490 } });
    const next = addBondTo(p, 20, out);
    expect(next.bond.koi).toBe(510);
    expect(out.current).toEqual({ pet: 'koi', tier: 1 });
  });

  it('cambiar de mascota conserva el vínculo de las demás', () => {
    const p = petsWith({ owned: ['koi', 'zorro'], equipped: 'koi', bond: { koi: 700 } });
    const q = addBondTo({ ...p, equipped: 'zorro' }, 5);
    expect(q.bond.koi).toBe(700);
    expect(q.bond.zorro).toBe(5);
  });
});

describe('Parte IV — Regalos periódicos (§IV.8.3)', () => {
  const H = 3600_000;
  const t0 = 1_800_000_000_000;

  it('acumula 1 regalo por intervalo (dragón: 14h), tope 3', () => {
    let p = petsWith({ equipped: 'dragon', giftStored: {}, giftLastTick: { dragon: t0 } });
    expect(giftTick(p, t0 + 5 * H)!.stored).toBe(0);
    expect(giftTick(p, t0 + 14 * H)!.stored).toBe(1);
    expect(giftTick(p, t0 + 28 * H)!.stored).toBe(2);
    expect(giftTick(p, t0 + 100 * H)!.stored).toBe(3); // tope
  });

  it('el vínculo acorta el intervalo (Amigos: 12h)', () => {
    const p = petsWith({ equipped: 'dragon', bond: { dragon: 600 }, giftLastTick: { dragon: t0 } });
    expect(giftTick(p, t0 + 12 * H)!.stored).toBe(1);
  });

  it('sin mascota de tipo regalo no hay regalos', () => {
    expect(giftTick(petsWith({ equipped: 'koi' }), t0)).toBeNull();
  });

  it('la primera vez empieza a contar desde ahora', () => {
    const p = petsWith({ equipped: 'dragon' });
    const tick = giftTick(p, t0)!;
    expect(tick.stored).toBe(0);
    expect(tick.lastTick).toBe(t0);
    expect(giftNextAt(tick, t0)).toBe(t0 + 14 * H);
  });

  it('maneki regala martillo (PET-002/003: regalos solo de boosters físicos)', () => {
    // Antes el regalo era aleatorio e incluía 'hint' (pedagógico): prohibido.
    const b = rollGiftBooster(PETS_BY_ID.maneki, () => 0.99);
    expect(b).toBe('hammer');
    expect(rollGiftBooster(PETS_BY_ID.dragon)).toBe('hammer');
    expect(rollGiftBooster(PETS_BY_ID.zorro)).toBe('fan');
  });
});

describe('Parte IV — Repaso diario', () => {
  const t0 = Date.UTC(2026, 10, 19, 12, 0, 0);

  it('búho propone 1/2/3 palabras según vínculo', () => {
    expect(repasoWordsToday(petsWith({ equipped: 'buho' }), t0)).toBe(1);
    expect(repasoWordsToday(petsWith({ equipped: 'buho', bond: { buho: 600 } }), t0)).toBe(2);
    expect(repasoWordsToday(petsWith({ equipped: 'buho', bond: { buho: 1600 } }), t0)).toBe(3);
  });

  it('pendiente hasta completar el quiz de hoy', () => {
    const p = petsWith({ equipped: 'buho' });
    expect(repasoPending(p, t0)).toBe(true);
    const done = petsWith({
      equipped: 'buho',
      repaso: { date: new Date(t0).toISOString().slice(0, 10), wordIds: ['w1'], correct: 1 },
    });
    expect(repasoPending(done, t0)).toBe(false);
  });

  it('mascotas sin perk de repaso no proponen quiz', () => {
    expect(repasoWordsToday(petsWith({ equipped: 'dragon' }), t0)).toBe(0);
    expect(repasoPending(petsWith({ equipped: 'dragon' }), t0)).toBe(false);
  });
});

describe('Parte IV — Integración de vidas (regenHearts con perks)', () => {
  it('tigre (+1 vida máx) permite regenerar hasta 6; panda (25%) acelera la recarga', async () => {
    const { regenHearts, effectiveMaxHearts, effectiveRegenMs } = await import('../../src/lib/store');
    const tiger = petsWith({ equipped: 'tiger' });
    const panda = petsWith({ equipped: 'panda2' });
    expect(effectiveMaxHearts(tiger)).toBe(6);
    expect(effectiveMaxHearts(panda)).toBe(5);
    expect(effectiveRegenMs(panda)).toBe(1_350_000); // 30 min × 0.75
    const t0 = Date.now() - 3600_000;
    expect(regenHearts(5, t0, effectiveMaxHearts(tiger)).hearts).toBe(6);
    expect(regenHearts(5, t0, effectiveMaxHearts(panda), effectiveRegenMs(panda)).hearts).toBe(5);
  });
});
