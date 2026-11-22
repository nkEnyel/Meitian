// MEITIAN — Sistema de Mascotas (Documento Maestro, Parte IV)

export type Rarity = 'comun' | 'rara' | 'epica';
export type PerkType = 'vidas_recarga' | 'vidas_extra' | 'economia_perlas' | 'booster_periodico' | 'repaso_diario';
export type BondTier = 0 | 1 | 2; // Conocidos / Amigos / Inseparables
export type BoosterId = 'fan' | 'hammer'; // PET-002/003 (auditoría v1.1): SOLO boosters físicos.
// 'hint' queda EXCLUIDO: es un booster pedagógico y regalarlo periódicamente
// violaría PET-003 (una mascota no puede dar pistas de conocimiento).

export interface PetDef {
  id: string;
  rarity: Rarity;
  price: number;
  perk:
    | { type: 'vidas_recarga'; pct: [number, number, number] }        // fracción de recarga por nivel de vínculo
    | { type: 'vidas_extra'; n: [number, number, number] }
    | { type: 'economia_perlas'; pct: [number, number, number] }      // multiplicador extra de perlas
    | { type: 'booster_periodico'; hours: [number, number, number]; booster: BoosterId }
    | { type: 'repaso_diario'; words: [number, number, number] };
  avatarId?: string; // avatar legado que migra a esta mascota (§IV.8.4)
}

// §IV.4 — catálogo v1.5
export const PETS: PetDef[] = [
  { id: 'dragon',   rarity: 'comun', price: 400,  perk: { type: 'booster_periodico', hours: [14, 12, 10], booster: 'hammer' }, avatarId: 'dragon' },
  { id: 'tiger',    rarity: 'comun', price: 400,  perk: { type: 'vidas_extra', n: [1, 1, 2] }, avatarId: 'tiger' },
  { id: 'panda2',   rarity: 'comun', price: 550,  perk: { type: 'vidas_recarga', pct: [0.25, 0.35, 0.5] }, avatarId: 'panda2' },
  { id: 'zorro',    rarity: 'rara',  price: 900,  perk: { type: 'booster_periodico', hours: [14, 12, 10], booster: 'fan' } },
  { id: 'buho',     rarity: 'rara',  price: 900,  perk: { type: 'repaso_diario', words: [1, 2, 3] } },
  { id: 'axolotl',  rarity: 'rara',  price: 550,  perk: { type: 'vidas_recarga', pct: [0.35, 0.45, 0.5] } },
  { id: 'crane',    rarity: 'rara',  price: 700,  perk: { type: 'repaso_diario', words: [1, 2, 3] }, avatarId: 'crane' },
  { id: 'koi',      rarity: 'rara',  price: 900,  perk: { type: 'economia_perlas', pct: [0.10, 0.15, 0.20] }, avatarId: 'koi' },
  { id: 'fenix',    rarity: 'epica', price: 1400, perk: { type: 'vidas_extra', n: [1, 2, 2] } },
  { id: 'capibara', rarity: 'epica', price: 1400, perk: { type: 'economia_perlas', pct: [0.15, 0.20, 0.20] } },
  { id: 'maneki',   rarity: 'epica', price: 1600, perk: { type: 'booster_periodico', hours: [20, 16, 12], booster: 'hammer' } },
];

export const PETS_BY_ID: Record<string, PetDef> = Object.fromEntries(PETS.map(p => [p.id, p]));

// §IV.5 — límites de seguridad
export const CAPS = {
  vidasRecargaMax: 0.5,
  vidasExtraMax: 2,
  economiaPerlasMax: 0.20,
  regalosAcumuladosMax: 3,
  repasoPalabrasMax: 3,
} as const;

// §IV.6 — vínculo
export const BOND = {
  LEVEL_COMPLETE: 5,
  DAILY_STREAK: 20,
  PERFECT_RUN: 10,
  REPASO_CORRECT: 15,
  TIER_AMIGOS: 500,
  TIER_INSEPARABLES: 1500,
} as const;

export const bondTier = (bond: number): BondTier =>
  bond >= BOND.TIER_INSEPARABLES ? 2 : bond >= BOND.TIER_AMIGOS ? 1 : 0;

export const BOND_TIER_KEY = ['pet.bond0', 'pet.bond1', 'pet.bond2'] as const;

/** Suma vínculo a la mascota equipada; anota en `out` si sube de nivel (§IV.6). */
export const addBondTo = (
  pets: PetsState,
  points: number,
  out?: { current: { pet: string; tier: BondTier } | null },
): PetsState => {
  if (!pets.equipped || points <= 0) return pets;
  const id = pets.equipped;
  const before = bondTier(pets.bond[id] ?? 0);
  const bond = (pets.bond[id] ?? 0) + points;
  const after = bondTier(bond);
  if (out && after > before) out.current = { pet: id, tier: after };
  return { ...pets, bond: { ...pets.bond, [id]: bond } };
};

// ---- estado ----
export interface RepasoState { date: string; wordIds: string[]; correct: number }
export interface PetsState {
  owned: string[];
  equipped: string | null;
  bond: Record<string, number>;
  giftStored: Record<string, number>;   // regalos acumulados sin reclamar (máx. 3)
  giftLastTick: Record<string, number>; // último tick de acumulación (hora servidor)
  repaso: RepasoState;
}

export const defaultPetsState = (): PetsState => ({
  owned: [], equipped: null, bond: {}, giftStored: {}, giftLastTick: {},
  repaso: { date: '', wordIds: [], correct: 0 },
});

// §IV.8.4 — migración retroactiva: los avatares comprados se convierten en mascotas
export const migrateAvatarsToPets = (
  state: { avatar: string; avatarsOwned: string[] },
  pets?: PetsState,
): PetsState => {
  const next = pets ? { ...defaultPetsState(), ...pets } : defaultPetsState();
  const owned = new Set(next.owned);
  for (const p of PETS) {
    if (p.avatarId && state.avatarsOwned.includes(p.avatarId)) owned.add(p.id);
  }
  let equipped = next.equipped && owned.has(next.equipped) ? next.equipped : null;
  if (!equipped) {
    const match = PETS.find(p => p.avatarId === state.avatar && owned.has(p.id));
    equipped = match?.id ?? null;
  }
  if (!equipped && owned.size > 0) equipped = [...owned][0];
  return { ...next, owned: [...owned], equipped };
};

// ---- perks efectivos de la mascota equipada ----
const equippedPet = (pets: PetsState): PetDef | null =>
  pets.equipped ? PETS_BY_ID[pets.equipped] ?? null : null;

const tierOf = (pets: PetsState, id: string): number => bondTier(pets.bond[id] ?? 0);

export const petPerkValue = (pet: PetDef, tier: number): number => {
  const p = pet.perk;
  if (p.type === 'vidas_recarga') return Math.min(CAPS.vidasRecargaMax, p.pct[tier]);
  if (p.type === 'vidas_extra') return Math.min(CAPS.vidasExtraMax, p.n[tier]);
  if (p.type === 'economia_perlas') return Math.min(CAPS.economiaPerlasMax, p.pct[tier]);
  if (p.type === 'repaso_diario') return Math.min(CAPS.repasoPalabrasMax, p.words[tier]);
  return p.hours[tier];
};

export const petHeartsBonus = (pets: PetsState): number => {
  const p = equippedPet(pets);
  return p?.perk.type === 'vidas_extra' ? petPerkValue(p, tierOf(pets, p.id)) : 0;
};

export const petRegenFactor = (pets: PetsState): number => {
  const p = equippedPet(pets);
  return p?.perk.type === 'vidas_recarga' ? 1 - petPerkValue(p, tierOf(pets, p.id)) : 1;
};

export const petCoinsFactor = (pets: PetsState): number => {
  const p = equippedPet(pets);
  return p?.perk.type === 'economia_perlas' ? 1 + petPerkValue(p, tierOf(pets, p.id)) : 1;
};

// §IV.8.3 — regalos periódicos con hora del servidor; hasta 3 acumulados
export interface GiftTickResult { stored: number; lastTick: number; intervalMs: number }

export const giftTick = (pets: PetsState, nowServer: number): GiftTickResult | null => {
  const p = equippedPet(pets);
  if (!p || p.perk.type !== 'booster_periodico') return null;
  const intervalMs = petPerkValue(p, tierOf(pets, p.id)) * 3600_000;
  const lastTick = pets.giftLastTick[p.id] ?? nowServer; // primera vez: empieza a contar desde ahora
  const elapsed = Math.max(0, Math.floor((nowServer - lastTick) / intervalMs));
  const stored = Math.min(CAPS.regalosAcumuladosMax, (pets.giftStored[p.id] ?? 0) + elapsed);
  return { stored, lastTick: lastTick + elapsed * intervalMs, intervalMs };
};

export const giftNextAt = (tick: GiftTickResult, nowServer: number): number | null =>
  tick.stored >= CAPS.regalosAcumuladosMax ? null : tick.lastTick + tick.intervalMs;

export const rollGiftBooster = (pet: PetDef, _rng: () => number = Math.random): BoosterId => {
  // PET-002/003: sin 'random' y sin 'hint' — el regalo es siempre un booster
  // físico de la whitelist del perk de la mascota.
  return pet.perk.type === 'booster_periodico' ? pet.perk.booster : 'fan';
};

// ---- repaso diario ----
const todayStr = (now: number) => new Date(now).toISOString().slice(0, 10);

export const repasoWordsToday = (pets: PetsState, nowServer: number): number => {
  const p = equippedPet(pets);
  if (!p || p.perk.type !== 'repaso_diario') return 0;
  return petPerkValue(p, tierOf(pets, p.id));
};

export const repasoPending = (pets: PetsState, nowServer: number): boolean => {
  const n = repasoWordsToday(pets, nowServer);
  if (n <= 0) return false;
  return pets.repaso.date !== todayStr(nowServer) || pets.repaso.correct < n;
};
