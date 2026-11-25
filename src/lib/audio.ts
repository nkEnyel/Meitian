// Audio: TTS multiidioma (puente nativo Android / Web Speech API) + efectos Web Audio
// Los canales sfx/música y la vibración respetan los ajustes del usuario (settings.ts).

import { getSettings } from './settings';

/** Código de voz BCP-47 por idioma de destino. */
const VOICE_LANGS: Record<string, string> = {
  zh: 'zh-CN', en: 'en-US', es: 'es-ES', it: 'it-IT', pt: 'pt-PT', fr: 'fr-FR', de: 'de-DE',
  ru: 'ru-RU', ar: 'ar-SA',
};

/** Puente TTS nativo inyectado por el WebView de Android (window.MeitianTTS):
 * la Web Speech API NO existe en Android WebView, así que sin este puente
 * la app quedaba muda en el APK. En navegador se usa Web Speech. */
interface MeitianNativeTTS {
  speak(text: string, lang: string, rate: number): void;
  stop(): void;
}

function nativeTts(): MeitianNativeTTS | null {
  return (globalThis as { MeitianTTS?: MeitianNativeTTS }).MeitianTTS ?? null;
}

const voices: Record<string, SpeechSynthesisVoice | null> = {};

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  if (lang in voices) return voices[lang];
  if (typeof speechSynthesis === 'undefined') return null;
  const bcp = VOICE_LANGS[lang] ?? lang;
  const list = speechSynthesis.getVoices();
  const v =
    list.find((x) => x.lang.toLowerCase() === bcp.toLowerCase()) ??
    list.find((x) => x.lang.toLowerCase().startsWith(lang.toLowerCase())) ??
    null;
  voices[lang] = v;
  return v;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  // las voces cargan de forma asíncrona en la mayoría de navegadores
  window.speechSynthesis.onvoiceschanged = () => { for (const k of Object.keys(voices)) delete voices[k]; };
}

/**
 * Pronunciación nativa del idioma a aprender: SOLO se invoca al tocar
 * la ficha del idioma de destino / botones de audio.
 */
export function speakTarget(text: string, lang: string, rate = 0.82) {
  const bcp = VOICE_LANGS[lang] ?? lang;
  const native = nativeTts();
  if (native) {
    native.speak(text, bcp, rate); // APK (Android WebView)
    return;
  }
  if (typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = bcp;
  u.rate = rate;
  const v = pickVoice(lang);
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

/** Atajo retrocompatible para chino mandarín. */
export function speakChinese(text: string, rate = 0.82) {
  speakTarget(text, 'zh', rate);
}

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Contexto compartido por los SFX procedurales (combos incluidos). */
export function getAudioContext(): AudioContext | null {
  return ac();
}

/** Vibración háptica (navigator.vibrate): respeta el ajuste y degrada en
 * silencio donde no hay soporte (iOS Safari) o falta el permiso VIBRATE
 * en el APK de Android. */
export function buzz(pattern: number | number[] = 40) {
  if (!getSettings().vibration) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    /* sin soporte: no pasa nada */
  }
}

type Channel = 'sfx' | 'music';

function tone(freq: number, t0: number, dur: number, type: OscillatorType = 'sine', gain = 0.16, vibrato = false, channel: Channel = 'sfx') {
  const s = getSettings();
  if (channel === 'sfx' && !s.sfx) return;
  if (channel === 'music' && !s.music) return;
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  if (vibrato) {
    // Vibrato suave (±0.6%, ~5 Hz): timbre de flauta para Cielo Sabio 2.0
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 5.2;
    lg.gain.value = freq * 0.006;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(c.currentTime + t0);
    lfo.stop(c.currentTime + t0 + dur + 0.05);
  }
  g.gain.setValueAtTime(0, c.currentTime + t0);
  g.gain.linearRampToValueAtTime(gain, c.currentTime + t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + t0);
  o.stop(c.currentTime + t0 + dur + 0.05);
}

/** Pop de burbuja (Cielo Sabio 2.0): glissando ascendente corto y redondo. */
function bubblePop() {
  if (!getSettings().sfx) return;
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(420, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(960, c.currentTime + 0.09);
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.13, c.currentTime + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.17);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + 0.22);
}

/** Tema visual activo (para SFX temáticos como el pop de burbuja). */
function activeTheme(): string {
  try {
    return typeof document !== 'undefined' ? document.documentElement.dataset.theme ?? '' : '';
  } catch {
    return '';
  }
}

export const sfx = {
  select() { tone(660, 0, 0.09, 'triangle', 0.1); },
  match() {
    // Cielo Sabio 2.0 (AC-05): el match suena a burbuja que estalla
    if (activeTheme() === 'cielo') { bubblePop(); return; }
    tone(523, 0, 0.12, 'sine'); tone(659, 0.07, 0.12, 'sine'); tone(784, 0.14, 0.2, 'sine');
  },
  wrong() { tone(220, 0, 0.18, 'sawtooth', 0.07); tone(185, 0.1, 0.22, 'sawtooth', 0.07); buzz(60); },
  crack() { tone(190, 0, 0.07, 'square', 0.09); tone(140, 0.05, 0.09, 'square', 0.08); },
  hammer() { tone(120, 0, 0.12, 'square', 0.14); tone(90, 0.06, 0.18, 'square', 0.12); },
  shuffle() { tone(440, 0, 0.08, 'triangle', 0.09); tone(520, 0.06, 0.08, 'triangle', 0.09); tone(620, 0.12, 0.1, 'triangle', 0.09); },
  coin() { tone(988, 0, 0.09, 'square', 0.07); tone(1319, 0.08, 0.22, 'square', 0.07); },
  heart() { tone(392, 0, 0.12, 'sine', 0.12); tone(523, 0.1, 0.22, 'sine', 0.12); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.28, 'triangle', 0.13)); buzz([30, 40, 30, 40, 90]); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.14, 0.3, 'sine', 0.1)); },
  unlock() { [659, 784, 988, 1319, 1568].forEach((f, i) => tone(f, i * 0.09, 0.24, 'triangle', 0.1)); },
};

/* ---------- Música ambiental por tema (Documento Maestro §III.9.6) ----------
 * Generativa y procedural (sin assets): cada tema visual tiene su propia
 * escala, tempo y timbre. Volumen muy bajo para no tapar el TTS ni los SFX. */

interface ThemeMusic {
  root: number;            // frecuencia base (Hz)
  scale: number[];         // semitonos de la escala
  stepMs: number;          // tempo por nota
  wave: OscillatorType;
  gain: number;
  bassEvery: number;       // compás: nota grave cada N pasos
  bassWave?: OscillatorType; // timbre del bajo (p. ej. pizzicato piano)
  vibrato?: boolean;       // vibrato suave en la melodía (flauta)
}

const THEME_MUSIC: Record<string, ThemeMusic> = {
  // Cielo Sabio 2.0 (AC-05): melodía con vibrato de flauta + bajo pizzicato
  // tipo piano (triangle con caída rápida), pentatónica mayor, tempo calmo.
  cielo:      { root: 262, scale: [0, 2, 4, 7, 9], stepMs: 560, wave: 'sine', gain: 0.030, bassEvery: 8, bassWave: 'triangle', vibrato: true },
  playa:      { root: 349, scale: [0, 2, 4, 5, 7, 9, 11], stepMs: 400, wave: 'triangle', gain: 0.032, bassEvery: 8 }, // mayor luminosa, viva
  dolce:      { root: 220, scale: [0, 2, 3, 7, 8], stepMs: 560, wave: 'triangle', gain: 0.030, bassEvery: 8 }, // menor cálida, italiana
  sakura:     { root: 294, scale: [0, 2, 3, 7, 8], stepMs: 640, wave: 'sine',     gain: 0.028, bassEvery: 10 }, // pentatónica insen, pausada
  caramelo:   { root: 330, scale: [0, 4, 7, 9, 12], stepMs: 380, wave: 'square',  gain: 0.018, bassEvery: 8 }, // brillante y golosa
  mares:      { root: 247, scale: [0, 2, 4, 6, 7, 9, 11], stepMs: 580, wave: 'sine', gain: 0.028, bassEvery: 12 }, // lidia, soñadora
  biblioteca: { root: 196, scale: [0, 2, 3, 5, 7, 8, 10], stepMs: 720, wave: 'sine', gain: 0.024, bassEvery: 8 }, // menor, muy tranquila
  neon:       { root: 220, scale: [0, 3, 5, 7, 10], stepMs: 320, wave: 'sawtooth', gain: 0.014, bassEvery: 4 }, // synthwave suave
};

// Patrones melódicos (índices de la escala; -1 = silencio)
const MELODY = [0, 2, 4, 2, 4, 5, 4, 2, 0, 2, 4, 6, 5, 4, 2, -1];

const musicState = {
  theme: 'cielo',
  step: 0,
  timer: null as number | null,
  started: false,
};

function musicNote(m: ThemeMusic, degree: number, t0: number, dur: number, gain: number, wave?: OscillatorType, vib?: boolean) {
  const semis = m.scale[((degree % m.scale.length) + m.scale.length) % m.scale.length]
    + Math.floor(degree / m.scale.length) * 12;
  const freq = m.root * Math.pow(2, semis / 12);
  tone(freq, t0, dur, wave ?? m.wave, gain, vib ?? m.vibrato ?? false, 'music');
}

function musicStep() {
  const m = THEME_MUSIC[musicState.theme] ?? THEME_MUSIC.cielo;
  if (typeof document !== 'undefined' && document.hidden) return; // pausa en segundo plano
  const deg = MELODY[musicState.step % MELODY.length];
  const dur = (m.stepMs / 1000) * 0.9;
  if (deg >= 0) musicNote(m, deg, 0, dur, m.gain);
  // Bajo una quinta abajo: pizzicato tipo piano si el tema define bassWave
  if (musicState.step % m.bassEvery === 0) musicNote(m, -7, 0, dur * 1.1, m.gain * 0.8, m.bassWave ?? m.wave, false);
  musicState.step += 1;
}

export const music = {
  /** Arranca el bucle (idempotente). Llamar tras el primer gesto del usuario. */
  start(theme: string) {
    musicState.theme = theme;
    if (!getSettings().music) return; // el usuario desactivó la música
    if (musicState.started) return;
    if (!ac()) return; // sin AudioContext (gesto pendiente): se reintenta en el próximo gesto
    musicState.started = true;
    const schedule = () => {
      const m = THEME_MUSIC[musicState.theme] ?? THEME_MUSIC.cielo;
      musicStep();
      musicState.timer = window.setTimeout(schedule, m.stepMs);
    };
    schedule();
  },
  /** Cambia el tema musical al vuelo (sigue al tema visual). */
  setTheme(theme: string) {
    musicState.theme = theme;
  },
  stop() {
    if (musicState.timer !== null) clearTimeout(musicState.timer);
    musicState.timer = null;
    musicState.started = false;
  },
};

/** Aplica el ajuste de música en caliente: para el bucle o lo rearranca
 * con el tema activo. La llama el modal de ajustes al tocar el interruptor. */
export function syncMusicWithSettings() {
  if (getSettings().music) music.start(musicState.theme);
  else music.stop();
}
