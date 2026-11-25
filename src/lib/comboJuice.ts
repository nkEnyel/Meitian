/** Reglas del juice de combos.
 *  Cada sticker dura entre 650 y 850 ms (el puff de ruptura, menos).
 *  El arte oficial vive en public/images/fx/ con estos nombres. Los PNG
 *  textless de v1.5.2 son el respaldo si el archivo oficial aún no está. */

export type JuiceKind = 'great' | 'unstoppable' | 'legend' | 'perfect' | 'streak' | 'break';

/** Duración total en pantalla, entrada y salida incluidas. */
export const JUICE_MS: Record<JuiceKind, number> = {
  great: 680,
  unstoppable: 740,
  legend: 820,
  streak: 760,
  perfect: 850,
  break: 620,
};

export interface FxAsset {
  /** Ruta oficial. Sustituir el PNG no exige cambios de código. */
  src: string;
  /** Base textless anterior, si el archivo oficial responde 404. */
  fallback?: string;
}

export const JUICE_ASSETS: Record<JuiceKind, FxAsset> = {
  great: { src: '/images/fx/combo_genial.png', fallback: '/images/fx/base_combo_x3.png' },
  unstoppable: { src: '/images/fx/combo_imparable.png', fallback: '/images/fx/base_combo_x5.png' },
  legend: { src: '/images/fx/combo_leyenda.png', fallback: '/images/fx/base_combo_x10.png' },
  perfect: { src: '/images/fx/combo_perfecto.png', fallback: '/images/fx/base_sticker_mascota.png' },
  streak: { src: '/images/fx/combo_enracha.png', fallback: '/images/fx/base_racha_fuego.png' },
  break: { src: '/images/fx/combo_break_puff.png' },
};

/** Partículas opcionales. Las que no existan se omiten; el CSS sigue. */
export const JUICE_PARTICLES: FxAsset[] = [
  { src: '/images/fx/fx_perlas.png', fallback: '/images/fx/fx_burst_perlas.png' },
  { src: '/images/fx/fx_estrellas.png' },
  { src: '/images/fx/fx_sparkle.png' },
  { src: '/images/fx/fx_petalos.png' },
];

/** El puff de ruptura no lleva palabra. El resto se traduce en código. */
export const JUICE_I18N_KEY: Partial<Record<JuiceKind, string>> = {
  great: 'juice.great',
  unstoppable: 'juice.unstoppable',
  legend: 'juice.legend',
  perfect: 'juice.perfect',
  streak: 'juice.streak',
};

export interface JuiceEvent {
  id: number;
  kind: JuiceKind;
  combo?: number;
  born: number;
}

export function juiceDuration(kind: JuiceKind): number {
  return JUICE_MS[kind];
}

/** Combo 2–3 → genial, 4–6 → imparable, 7+ → leyenda. El primer acierto no lleva sticker. */
export function kindForCombo(combo: number): JuiceKind | null {
  if (combo < 2) return null;
  if (combo >= 7) return 'legend';
  if (combo >= 4) return 'unstoppable';
  return 'great';
}

export interface ComboRound {
  combo: number;
  streakShown: boolean;
  /** Sigue en pie si esta ronda no ha tenido un fallo. */
  clean: boolean;
}

export function freshRound(): ComboRound {
  return { combo: 0, streakShown: false, clean: true };
}

export interface ComboPlan {
  round: ComboRound;
  sound: 'match' | 'combo' | 'break' | 'none';
  extras: Array<'streak' | 'perfect'>;
  stickers: JuiceKind[];
}

/** Acierto de pareja. `perfect` pide el elefante si la ronda sigue limpia. */
export function planMatch(round: ComboRound, opts?: { perfect?: boolean }): ComboPlan {
  const combo = round.combo + 1;
  const stickers: JuiceKind[] = [];
  const extras: Array<'streak' | 'perfect'> = [];
  const kind = kindForCombo(combo);
  if (kind) stickers.push(kind);
  let streakShown = round.streakShown;
  if (combo >= 4 && !streakShown) {
    streakShown = true;
    extras.push('streak');
    stickers.push('streak');
  }
  if (opts?.perfect && round.clean) {
    extras.push('perfect');
    stickers.push('perfect');
  }
  return {
    round: { combo, streakShown, clean: round.clean },
    sound: combo === 1 ? 'match' : 'combo',
    extras,
    stickers,
  };
}

/** Un fallo corta la cadena. El puff solo sale si había combo visible (×2+). */
export function planMiss(round: ComboRound): ComboPlan {
  const broke = round.combo >= 2;
  return {
    round: { combo: 0, streakShown: round.streakShown, clean: false },
    sound: broke ? 'break' : 'none',
    extras: [],
    stickers: broke ? ['break'] : [],
  };
}

/** Cierre limpio sin sumar combo (martillo que remata un tablero sin fallos). */
export function planPerfect(round: ComboRound): ComboPlan {
  if (!round.clean) return { round, sound: 'none', extras: [], stickers: [] };
  return { round, sound: 'none', extras: ['perfect'], stickers: ['perfect'] };
}
