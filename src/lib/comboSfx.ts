// SFX de combo: marimba pentatónica corta y háptica.
// El mute de efectos pasa por getSettings().sfx; la vibración, por buzz().

import { buzz, getAudioContext } from './audio';
import { getSettings } from './settings';

function dest(): { c: AudioContext; out: AudioNode } | null {
  if (!getSettings().sfx) return null;
  const c = getAudioContext();
  if (!c) return null;
  return { c, out: c.destination };
}

/** Nota corta tipo lámina. La cola cabe dentro del sticker (< 0.45 s). */
function pluck(c: AudioContext, out: AudioNode, freq: number, t0: number, dur = 0.16, gain = 0.14) {
  const now = c.currentTime + t0;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, now);
  o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.985), now + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(gain, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  o.connect(g).connect(out);
  o.start(now);
  o.stop(now + dur + 0.02);

  const o2 = c.createOscillator();
  o2.type = 'triangle';
  o2.frequency.value = freq * 2.01;
  const g2 = c.createGain();
  g2.gain.setValueAtTime(0.0001, now);
  g2.gain.exponentialRampToValueAtTime(gain * 0.2, now + 0.006);
  g2.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.5);
  o2.connect(g2).connect(out);
  o2.start(now);
  o2.stop(now + dur * 0.55);
}

function chord(c: AudioContext, out: AudioNode, root: number, t0: number, gain = 0.09) {
  const third = root * Math.pow(2, 4 / 12);
  const fifth = root * Math.pow(2, 7 / 12);
  pluck(c, out, root, t0, 0.2, gain);
  pluck(c, out, third, t0 + 0.02, 0.2, gain * 0.8);
  pluck(c, out, fifth, t0 + 0.04, 0.22, gain * 0.75);
}

/** Pentatónica mayor desde C5. Sube de octava cada 5 aciertos. */
const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0];

function comboFreq(combo: number): number {
  const idx = Math.max(0, combo - 1);
  return PENTA[idx % 5] * Math.pow(2, Math.floor(idx / 5));
}

function hapticForCombo(combo: number) {
  if (combo >= 7) buzz([12, 18, 22, 18, 40]);
  else if (combo >= 4) buzz([12, 16, 28]);
  else if (combo >= 2) buzz(18);
}

/** Acierto consecutivo (combo 2+). El primero usa sfx.match(). */
export function playComboSfx(combo: number) {
  hapticForCombo(combo);
  const ctx = dest();
  if (!ctx) return;
  const { c, out } = ctx;
  const freq = comboFreq(combo);
  const gain = 0.13 + Math.min(0.04, combo * 0.004);
  pluck(c, out, freq, 0, 0.18, gain);
  if (combo === 3 || combo === 5 || combo >= 7) {
    chord(c, out, freq, 0.03, combo >= 7 ? 0.1 : 0.08);
    if (combo >= 7) pluck(c, out, freq * 2, 0.08, 0.2, 0.07);
  }
}

export function playStreakSfx() {
  buzz([10, 16, 20]);
  const ctx = dest();
  if (!ctx) return;
  const { c, out } = ctx;
  chord(c, out, 659.25, 0, 0.09);
  pluck(c, out, 987.77, 0.05, 0.16, 0.08);
  pluck(c, out, 1318.51, 0.1, 0.16, 0.06);
}

export function playPerfectSfx() {
  buzz([14, 18, 14, 18, 36]);
  const ctx = dest();
  if (!ctx) return;
  const { c, out } = ctx;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => pluck(c, out, f, i * 0.04, 0.18, 0.1));
  pluck(c, out, 1567.98, 0.16, 0.2, 0.06);
}

/** Puff al romper un combo: golpe seco y breve, debajo del sfx de error. */
export function playBreakSfx() {
  buzz(14);
  const ctx = dest();
  if (!ctx) return;
  const { c, out } = ctx;
  pluck(c, out, 196, 0, 0.09, 0.06);
  pluck(c, out, 146, 0.03, 0.1, 0.05);
}
