import type { Voice } from '../data/types';
import { config } from './config';

/**
 * Zvuky a hlas bez jediného souboru:
 *  - efekty = krátké tóny přes WebAudio,
 *  - hlas = česká syntéza řeči (TTS) z prohlížeče, dokud rodič nenahraje MP3.
 * Až budou nahrávky, stačí do JSONu doplnit `voice.file` – přednost má soubor.
 */

let ctx: AudioContext | null = null;
let volumes = { voice: 1, sfx: 0.8 };

export function setVolumes(v: { voiceVolume: number; sfxVolume: number }): void {
  volumes = { voice: v.voiceVolume, sfx: v.sfxVolume };
}

/** Prohlížeče povolí zvuk až po dotyku – volá se z prvního tapnutí. */
export function unlockAudio(): void {
  if (config.mute) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.25): void {
  if (!ctx || config.mute || volumes.sfx <= 0) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain * volumes.sfx, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  /** zvednutí předmětu */
  pick: () => tone(660, 0, 0.08, 'triangle', 0.15),
  /** předmět na správném místě */
  correct: () => {
    tone(784, 0, 0.12, 'triangle');
    tone(1046, 0.09, 0.18, 'triangle');
  },
  /** neutrální "bum" – předmět se vrací, žádný trest */
  neutral: () => tone(330, 0, 0.14, 'sine', 0.12),
  /** splněný úkol */
  taskDone: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.08, 0.2, 'triangle', 0.2)),
  /** drhnutí houbičkou */
  scrub: () => tone(900 + Math.random() * 300, 0, 0.05, 'sine', 0.05),
  /** zamčená místnost */
  locked: () => tone(220, 0, 0.12, 'square', 0.05),
  /** velká oslava */
  celebrate: () => {
    const notes = [523, 659, 784, 1046, 784, 1046, 1318];
    notes.forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.22));
  },
  tap: () => tone(520, 0, 0.06, 'sine', 0.12),
};

let czechVoice: SpeechSynthesisVoice | null = null;
let currentAudio: HTMLAudioElement | null = null;

function pickCzechVoice(): void {
  if (typeof speechSynthesis === 'undefined') return;
  const voices = speechSynthesis.getVoices();
  czechVoice = voices.find((v) => v.lang?.toLowerCase().startsWith('cs')) ?? null;
}
if (typeof speechSynthesis !== 'undefined') {
  pickCzechVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickCzechVoice);
}

export interface SpeakOptions {
  /** true = přidat do fronty za právě mluvenou větu, false = přerušit */
  queue?: boolean;
  onStart?: () => void;
}

/** Poslední řečená věta – pro testy a ladicí panel (hra je jinak "němá" v headless prohlížeči). */
export const voiceLog: string[] = [];

export function speak(voice: Voice, opts: SpeakOptions = {}): void {
  voiceLog.push(voice.text);
  if (voiceLog.length > 50) voiceLog.shift();
  if (config.mute || volumes.voice <= 0) {
    opts.onStart?.();
    return;
  }

  if (voice.file) {
    currentAudio?.pause();
    currentAudio = new Audio(`${import.meta.env.BASE_URL}audio/${voice.file}`);
    currentAudio.volume = volumes.voice;
    currentAudio.addEventListener('play', () => opts.onStart?.(), { once: true });
    void currentAudio.play().catch(() => opts.onStart?.());
    return;
  }

  if (typeof speechSynthesis === 'undefined') {
    opts.onStart?.();
    return;
  }
  if (!opts.queue) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(voice.text);
  u.lang = 'cs-CZ';
  if (czechVoice) u.voice = czechVoice;
  u.rate = 0.95;
  u.pitch = 1.1;
  u.volume = volumes.voice;
  if (opts.onStart) u.onstart = opts.onStart;
  speechSynthesis.speak(u);
}

export function stopVoice(): void {
  currentAudio?.pause();
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
