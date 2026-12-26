import type { Voice } from '../data/types';
import { config } from './config';
import voiceManifest from '../data/voice-manifest.json';
import { LOOP_PAD, SAMPLES, sampleFiles, type SampleDef, type SampleId } from '../data/sfx';

/**
 * Zvuky a hlas:
 *  - efekty = krátké tóny přes WebAudio; činnosti mají zvuky ze souborů (`playSample`),
 *    když soubor není načtený, zahraje se zase jen tón,
 *  - hlas = MP3 nahrávky v public/audio/ (vygenerované Piper TTS, viz scripts/generate-voice.mjs,
 *    nebo vlastní nahrávky rodiče přes `voice.file`); syntéza řeči prohlížeče je jen záloha.
 */

let ctx: AudioContext | null = null;
let volumes = { voice: 1, sfx: 0.8 };

export function setVolumes(v: { voiceVolume: number; sfxVolume: number }): void {
  volumes = { voice: v.voiceVolume, sfx: v.sfxVolume };
}

/** Prohlížeče povolí zvuk až po dotyku – volá se z prvního tapnutí. */
export function unlockAudio(): void {
  const c = audioCtx();
  if (c && c.state === 'suspended') void c.resume();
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

/** Tón s klouzavou výškou (víko, propadnutí do koše). */
function sweep(from: number, to: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.2): void {
  if (!ctx || config.mute || volumes.sfx <= 0) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain * volumes.sfx, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

let noiseBuffer: AudioBuffer | null = null;

/**
 * Šum přes pásmový filtr: klapnutí (krátký), šplouchání vody (dlouhý, `wobble` = vlnění hlasitosti).
 */
function noise(start: number, dur: number, freq: number, gain = 0.2, wobble = 0): void {
  if (!ctx || config.mute || volumes.sfx <= 0) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.9;
  const g = ctx.createGain();
  const peak = gain * volumes.sfx;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.02, dur / 4));
  if (wobble > 0) {
    // šplouchání: hlasitost se vlní, na konci zeslábne
    const steps = Math.floor(dur * wobble);
    for (let i = 1; i <= steps; i++) {
      g.gain.linearRampToValueAtTime(peak * (i % 2 ? 0.35 : 1), t0 + (i / steps) * dur * 0.9);
    }
  }
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  /** zvednutí předmětu */
  pick: () => tone(660, 0, 0.08, 'triangle', 0.15),
  /** předmět na správném místě (`level` = hlasitost, `delay` = až po zvuku předmětu) */
  correct: (level = 1, delay = 0) => {
    tone(784, delay, 0.12, 'triangle', 0.25 * level);
    tone(1046, delay + 0.09, 0.18, 'triangle', 0.25 * level);
  },
  /** neutrální "bum" – předmět se vrací, žádný trest */
  neutral: () => tone(330, 0, 0.14, 'sine', 0.12),
  /** splněný úkol */
  taskDone: () =>
    [523, 659, 784, 1046].forEach((f, i, all) => {
      const dur = i === all.length - 1 ? 0.9 : 0.4;
      tone(f, i * 0.09, dur, 'triangle', 0.42);
      tone(f * 2, i * 0.09, dur, 'sine', 0.12);
    }),
  /** vysavač vrní (krátký šum, volá se opakovaně při jízdě po koberci) */
  vacuum: () => {
    noise(0, 0.16, 420, 0.09);
    tone(110 + Math.random() * 10, 0, 0.16, 'sawtooth', 0.025);
  },
  /** drhnutí houbičkou */
  scrub: () => tone(900 + Math.random() * 300, 0, 0.05, 'sine', 0.05),
  /** známka plácne na kartu hotové místnosti */
  stamp: () => {
    tone(150, 0, 0.1, 'sine', 0.3);
    noise(0, 0.05, 900, 0.12);
    tone(1046, 0.1, 0.16, 'triangle', 0.14);
    tone(1318, 0.18, 0.22, 'triangle', 0.14);
  },
  /** zamčená místnost */
  locked: () => tone(220, 0, 0.12, 'square', 0.05),
  /** velká oslava */
  celebrate: () => {
    const notes = [523, 659, 784, 1046, 784, 1046, 1318];
    notes.forEach((f, i) => {
      tone(f, i * 0.11, 0.5, 'triangle', 0.45);
      tone(f * 2, i * 0.11, 0.5, 'sine', 0.12);
    });
    // na závěr zazní celý akord
    for (const f of [523, 784, 1046, 1318]) tone(f, notes.length * 0.11, 1.4, 'triangle', 0.24);
  },
  tap: () => tone(520, 0, 0.06, 'sine', 0.12),
  /** víko koše se odklopí */
  lidOpen: () => sweep(380, 720, 0, 0.12, 'triangle', 0.1),
  /** víko klapne zpátky */
  lidClose: () => {
    tone(180, 0, 0.1, 'sine', 0.22);
    noise(0, 0.05, 1800, 0.12);
  },
  /** předmět propadne do koše */
  drop: () => sweep(700, 220, 0, 0.18, 'sine', 0.14),
  /** dvířka spotřebiče se zaklapnou */
  doorClose: () => {
    tone(140, 0, 0.16, 'sine', 0.25);
    noise(0, 0.07, 1200, 0.15);
    tone(900, 0.06, 0.05, 'square', 0.04);
  },
  /** dvířka spotřebiče se otevřou */
  doorOpen: () => {
    tone(220, 0, 0.12, 'sine', 0.18);
    noise(0, 0.05, 1500, 0.1);
    sweep(500, 900, 0.05, 0.12, 'triangle', 0.06);
  },
  /** myčka myje: šplouchání vody */
  wash: (seconds: number) => {
    noise(0, seconds, 700, 0.12, 5);
    noise(0.1, seconds - 0.1, 2400, 0.04, 9);
  },
  /** hotovo – cinknutí */
  ding: () => {
    tone(1568, 0, 0.6, 'sine', 0.18);
    tone(2093, 0.12, 0.7, 'sine', 0.14);
  },
  /** teče voda (kohoutek, konev); volá se opakovaně, dokud voda teče */
  pour: () => {
    noise(0, 0.22, 900, 0.07);
    noise(0, 0.22, 2600, 0.025);
  },
  /** pumpička: "fuk" */
  pump: () => {
    noise(0, 0.18, 600, 0.12);
    sweep(260, 140, 0, 0.16, 'sine', 0.06);
  },
  /** gumová kachnička: "pííp" */
  squeak: () => {
    sweep(900, 1500, 0, 0.09, 'triangle', 0.12);
    sweep(1500, 1100, 0.09, 0.1, 'triangle', 0.1);
  },
  /** praskne bublinka */
  pop: () => {
    sweep(1200 + Math.random() * 600, 2400, 0, 0.05, 'sine', 0.08);
  },
  /** krátká melodie (rádio, hrací strojek) */
  tune: (notes: number[], step = 0.16) => {
    notes.forEach((f, i) => f > 0 && tone(f, i * step, step * 1.6, 'triangle', 0.13));
  },
  /** hrací skříňka: vlastní ukolébavka (Hz; 0 = pauza) */
  lullaby: () => sfx.tune([784, 659, 784, 659, 698, 587, 523, 0, 587, 659, 698, 784, 880, 784, 659], 0.5),
  /** ohňostroj: raketka vyletí ("fíí") */
  rocket: () => {
    sweep(320, 1400, 0, 0.45, 'triangle', 0.05);
    noise(0, 0.45, 3800, 0.03);
  },
  /** ohňostroj: bouchne a zapraská */
  boom: () => {
    tone(90, 0, 0.35, 'sine', 0.28);
    noise(0, 0.25, 700, 0.14);
    for (let i = 0; i < 4; i++) noise(0.12 + i * 0.07 + Math.random() * 0.04, 0.04, 4500, 0.05);
  },
  /** kočka: "mňau" */
  meow: () => {
    sweep(520, 860, 0, 0.18, 'triangle', 0.12);
    sweep(860, 440, 0.18, 0.3, 'triangle', 0.1);
  },
  /** ptáček: "čiřiky" */
  chirp: () => {
    for (let i = 0; i < 3; i++) sweep(2200, 3400, i * 0.12, 0.07, 'sine', 0.08);
  },
  /** žehlička syčí */
  hiss: () => noise(0, 0.18, 5200, 0.05),
  /** koště / hrábě šustí */
  sweep: () => noise(0, 0.12, 3200 + Math.random() * 800, 0.07),
  /** vítr za oknem: zafouká a zase utichne */
  wind: () => {
    noise(0, 1.3, 500, 0.08, 3);
    noise(0.1, 1.1, 1100, 0.04, 2);
  },
  /** hodiny: rychlé tikání, když se ručičky protočí */
  tick: () => tone(1800, 0, 0.03, 'square', 0.03),
  /** auto zatroubí: "tú-tú" */
  horn: () => {
    for (const t of [0, 0.3]) {
      tone(330, t, 0.24, 'square', 0.05);
      tone(415, t, 0.24, 'square', 0.04);
    }
  },
  /** zvonek na kole: "crr-crr" */
  bell: () => {
    for (const t of [0, 0.2]) {
      tone(2093, t, 0.35, 'sine', 0.1);
      tone(2637, t + 0.02, 0.25, 'sine', 0.05);
    }
  },
  /** rolovací vrata rachotí (`seconds` = jak dlouho jedou) */
  rattle: (seconds: number) => noise(0, seconds, 900, 0.06, seconds * 14),
  /** chroupání (králík jí mrkev) */
  munch: () => {
    for (let i = 0; i < 3; i++) noise(i * 0.11, 0.06, 2000, 0.1);
  },
  /** staré dřevo zavrže (houpací křeslo) */
  creak: () => {
    sweep(210, 150, 0, 0.22, 'sawtooth', 0.025);
    sweep(320, 240, 0.02, 0.16, 'triangle', 0.03);
  },
  /** poskočení: "hop" */
  boing: () => {
    sweep(260, 620, 0, 0.12, 'sine', 0.12);
    sweep(620, 380, 0.12, 0.1, 'sine', 0.08);
  },
  /** ježek čenichá: "fuf-fuf" */
  sniff: () => {
    for (let i = 0; i < 3; i++) noise(i * 0.13, 0.07, 1400, 0.08);
  },
  /** kopyto koníka: "klap" */
  hoof: () => tone(520 + Math.random() * 80, 0, 0.05, 'triangle', 0.06),
  /** koník zařehtá: "íhaha" */
  neigh: () => {
    for (let i = 0; i < 4; i++) sweep(900 - i * 60, 600 - i * 40, i * 0.09, 0.09, 'sawtooth', 0.04);
  },
  /** déšť: šumí a zase utichne (`seconds` = jak dlouho prší) */
  rain: (seconds: number) => {
    noise(0, seconds, 4200, 0.04, seconds * 2);
    noise(0, seconds, 1800, 0.03, seconds);
  },
};

/** Co zahraje, když soubor se zvukem chybí nebo ještě není načtený. */
const synth: Record<SampleId, (seconds: number) => void> = {
  hose: throttled(0.18, () => sfx.pour()),
  hose_end: () => undefined,
  sponge: () => sfx.scrub(),
  pump: () => sfx.pump(),
  metal: () => undefined, // zazní aspoň „správně“
  metal_pick: () => sfx.pick(),
  mop: () => sfx.scrub(),
  broom: () => sfx.sweep(),
  grit: () => sfx.pick(),
  clip: () => sfx.lidClose(),
  splash: () => sfx.pour(),
  garage_door: (seconds) => sfx.rattle(seconds),
  garage_slam: () => sfx.doorClose(),
  garage_bounce: () => sfx.lidClose(),
  bird: () => sfx.chirp(),
  mouse: () => sfx.squeak(),
  horn: () => sfx.horn(),
  bell: () => sfx.bell(),
  plate: () => sfx.pick(),
  cup: () => sfx.pick(),
  cutlery: () => sfx.pick(),
  plastic: () => sfx.pick(),
  bag: () => sfx.pick(),
  paper: () => sfx.pick(),
  cardboard: () => sfx.pick(),
  glass: () => sfx.pick(),
  dw_open: () => sfx.doorOpen(),
  dw_close: () => sfx.doorClose(),
  dw_run: (seconds) => sfx.wash(seconds),
  cupboard_open: () => sfx.doorOpen(),
  cupboard_close: () => sfx.doorClose(),
  drawer_open: () => sfx.doorOpen(),
  drawer_close: () => sfx.doorClose(),
  lid_open: () => sfx.lidOpen(),
  lid_close: () => sfx.lidClose(),
  scrub: () => sfx.scrub(),
  cloth: () => sfx.scrub(),
  pan: () => undefined, // zazní aspoň „správně“
  pan_pick: () => sfx.pick(),
  tap: (seconds) => sfx.wash(seconds),
  tick: () => sfx.tick(),
  ball: () => sfx.pick(),
  toy_car: () => sfx.pick(),
  block: () => sfx.pick(),
  plush: () => sfx.pick(),
  duck: () => sfx.squeak(),
  toy: () => sfx.pick(),
  pillow: () => sfx.pick(),
  remote: () => sfx.pick(),
  rug_drag: throttled(0.16, () => sfx.scrub()),
  rug: () => sfx.doorClose(),
  vacuum: throttled(0.14, () => sfx.vacuum()),
  vacuum_end: () => undefined,
  switch: () => sfx.tap(),
  curtain: () => sfx.lidOpen(),
  tv_on: () => sfx.tap(),
  tv_off: () => sfx.tap(),
  bath: throttled(0.18, () => sfx.pour()),
  bath_end: () => undefined,
  plop: () => sfx.drop(),
  toothbrush: () => sfx.pick(),
  towel: () => sfx.pick(),
  gel: () => sfx.pour(),
  toilet_brush: () => sfx.scrub(),
  flush: () => sfx.wash(1.3),
  window_open: () => sfx.lidOpen(),
  window_close: () => sfx.lidClose(),
  wings: () => undefined, // ptáček k tomu zacvrliká
  rain: (seconds) => sfx.rain(seconds),
  drain: () => sfx.wash(0.9),
  sheet: () => sfx.pick(),
  duvet: () => sfx.pick(),
  book: () => sfx.pick(),
  hanger: () => sfx.pick(),
  fabric: () => sfx.pick(),
  crayon: () => sfx.pick(),
  zip: () => sfx.scrub(),
  rocket: () => sfx.sweep(),
  rocket_land: () => sfx.sweep(),
  puff: () => undefined,
  rain_window: () => undefined,
  powder: throttled(0.18, () => sfx.pour()),
  washer_close: () => sfx.doorClose(),
  washer_open: () => sfx.doorOpen(),
  washer_run: (seconds) => sfx.wash(seconds),
  iron: () => sfx.hiss(),
  iron_board: () => sfx.drop(),
  meow: () => sfx.meow(),
  thunder: () => undefined,
  dryer_ball: () => sfx.pop(),
  watering: throttled(0.18, () => sfx.pour()),
  apple_pick: () => sfx.pick(),
  apple: () => sfx.drop(),
  berry: () => sfx.pick(),
  rake: () => sfx.sweep(),
  leaf: () => sfx.pick(),
  leaves: () => sfx.sweep(),
  crunch: () => sfx.munch(),
  sniff: () => sfx.sniff(),
  neigh: () => sfx.neigh(),
  hoof: () => sfx.hoof(),
  duster: () => sfx.sweep(),
  brush: () => sfx.scrub(),
  carpet: () => sfx.sweep(),
  chest_creak: () => sfx.creak(),
  chest_close: () => sfx.lidClose(),
  bed: () => sfx.boing(),
  rocking: () => sfx.creak(),
  music_open: () => sfx.tap(),
  music_close: () => sfx.lidClose(),
  music_box: throttled(8, () => sfx.lullaby()),
};

function throttled(gap: number, play: () => void): () => void {
  let last = -Infinity;
  return () => {
    const now = ctx?.currentTime ?? 0;
    if (now - last < gap) return;
    last = now;
    play();
  };
}

/** Kolikrát zazněl zvuk ze souboru a kolikrát náhradní tón (testy, ladicí panel). */
export const sampleStats = { played: {} as Partial<Record<SampleId, number>>, synth: 0 };

const lastPlayed = new Map<SampleId, { at: number; variant: number }>();
const loops = new Map<SampleId, { src: AudioBufferSourceNode; gain: GainNode; end: number }>();
/** Jak dlouho smyčka zeslabuje, když ji už nic neprodlužuje (s). */
const LOOP_FADE = 0.25;
/** Smyčka s dozvukem (`tail`) končí rychle, jako když se pustí spoušť hadice. */
const LOOP_CUT = 0.1;

/**
 * Zvuk činnosti ze souboru (`SAMPLES`). Volá se klidně pořád dokola, dokud činnost trvá: pauzu mezi
 * tahy i prodlužování smyčky si hlídá sám. `seconds` = jak dlouho má smyčka znít bez dalšího volání,
 * `level` = hlasitost vůči obvyklé, `turn` = ruka právě začala nový tah (stačí kratší pauza `turnGap`).
 */
export function playSample(id: SampleId, { seconds, level = 1, turn = false }: { seconds?: number; level?: number; turn?: boolean } = {}): void {
  if (!ctx || config.mute || volumes.sfx <= 0) return;
  const def: SampleDef = SAMPLES[id];
  const ready = sampleFiles(id).flatMap((f) => decoded.get(f) ?? []);
  if (!ready.length) {
    sampleStats.synth++;
    synth[id](seconds ?? def.loop ?? 0);
    return;
  }
  const now = ctx.currentTime;
  if (def.loop) {
    keepLoop(id, ready[0], def, now, seconds ?? def.loop);
    return;
  }
  const last = lastPlayed.get(id);
  if (last && now - last.at < ((turn && def.turnGap) || def.gap || 0)) return;
  let variant = Math.floor(Math.random() * ready.length);
  if (variant === last?.variant) variant = (variant + 1) % ready.length;
  lastPlayed.set(id, { at: now, variant });
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = ready[variant];
  // pokaždé trochu jinak vysoko a nahlas, jako když to dělá člověk
  src.playbackRate.value = ready.length > 1 ? 0.94 + Math.random() * 0.12 : 1;
  gain.gain.value = def.gain * level * volumes.sfx * (ready.length > 1 ? 0.85 + Math.random() * 0.15 : 1);
  src.connect(gain).connect(ctx.destination);
  src.start();
  sampleStats.played[id] = (sampleStats.played[id] ?? 0) + 1;
}

/** Spustí smyčku, nebo prodlouží tu, co už hraje: zní ještě `hold` sekund a pak zeslábne. */
function keepLoop(id: SampleId, buffer: AudioBuffer, def: SampleDef, now: number, hold: number): void {
  const fade = def.tail ? LOOP_CUT : LOOP_FADE;
  let l = loops.get(id);
  if (!l || l.end <= now) {
    const src = ctx!.createBufferSource();
    const gain = ctx!.createGain();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = LOOP_PAD;
    src.loopEnd = buffer.duration - LOOP_PAD;
    gain.gain.value = 0;
    src.connect(gain).connect(ctx!.destination);
    src.start(now, LOOP_PAD);
    if (def.tail) src.onended = () => playSample(def.tail as SampleId);
    l = { src, gain, end: 0 };
    loops.set(id, l);
    sampleStats.played[id] = (sampleStats.played[id] ?? 0) + 1;
  }
  l.end = now + hold + fade;
  l.gain.gain.cancelScheduledValues(now);
  l.gain.gain.setTargetAtTime(def.gain * volumes.sfx, now, 0.03);
  l.gain.gain.setTargetAtTime(0, now + hold, fade / 5);
  l.src.stop(l.end);
}

/** Načte zvuky ze souborů dopředu (při vstupu do místnosti). */
export function preloadSamples(): void {
  if (!audioCtx()) return;
  for (const id of Object.keys(SAMPLES) as SampleId[]) {
    for (const f of sampleFiles(id)) loadBuffer(f).catch(() => undefined);
  }
}

let czechVoice: SpeechSynthesisVoice | null = null;

function pickCzechVoice(): void {
  if (typeof speechSynthesis === 'undefined') return;
  const voices = speechSynthesis.getVoices();
  czechVoice = voices.find((v) => v.lang?.toLowerCase().replace('_', '-').startsWith('cs')) ?? null;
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

/** Poslední řečené věty – pro testy a ladicí panel (hra je jinak "němá" v headless prohlížeči). */
export const voiceLog: string[] = [];
/** Kolik vět se přehrálo z nahrávky a kolik syntézou (testy, ladicí panel). */
export const voiceStats = { recorded: 0, tts: 0, failed: 0 };

const manifest = voiceManifest as { voice?: string; files: Record<string, string> };

/** Soubor pro větu: vlastní nahrávka (`voice.file`) > vygenerovaná (voice-manifest.json) > nic. */
export function voiceFile(voice: Voice): string | null {
  return voice.file ?? manifest.files[voice.text] ?? null;
}

// ---- Přehrávání nahrávek přes WebAudio ----
// HTMLAudioElement na iPadu nehraje mimo dotyk; odemčený AudioContext ano. Proto WebAudio.

const buffers = new Map<string, Promise<AudioBuffer>>();
/** už dekódované soubory (efekt musí zaznít hned, na načtení se nečeká) */
const decoded = new Map<string, AudioBuffer>();
let voiceQueue: { voice: Voice; file: string; opts: SpeakOptions }[] = [];
let current: AudioBufferSourceNode | null = null;
let playing = false;
/** Zvyšuje se při přerušení – rozpracované načítání starší věty se pak zahodí. */
let generation = 0;

function audioCtx(): AudioContext | null {
  if (config.mute) return null;
  try {
    ctx ??= new AudioContext();
  } catch {
    ctx = null;
  }
  return ctx;
}

function loadBuffer(file: string): Promise<AudioBuffer> {
  let p = buffers.get(file);
  if (!p) {
    const c = audioCtx();
    if (!c) return Promise.reject(new Error('no audio'));
    p = fetch(`${import.meta.env.BASE_URL}audio/${file}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((data) => c.decodeAudioData(data))
      .then((buf) => {
        decoded.set(file, buf);
        return buf;
      });
    p.catch(() => buffers.delete(file)); // příště zkusit znovu
    buffers.set(file, p);
  }
  return p;
}

/** Načte nahrávky dopředu, ať první věta v místnosti nečeká na síť / dekódování. */
export function preloadVoices(voices: Voice[]): void {
  if (!config.voice || !audioCtx()) return;
  for (const v of voices) {
    const f = voiceFile(v);
    if (f) loadBuffer(f).catch(() => undefined);
  }
}

function playNext(): void {
  const item = voiceQueue.shift();
  if (!item) {
    playing = false;
    return;
  }
  playing = true;
  const gen = generation;
  loadBuffer(item.file)
    .then((buf) => {
      if (gen !== generation || !ctx) return;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = volumes.voice;
      src.buffer = buf;
      src.connect(gain).connect(ctx.destination);
      src.onended = () => {
        if (current === src) {
          current = null;
          playNext();
        }
      };
      current = src;
      src.start();
      voiceStats.recorded++;
      item.opts.onStart?.();
    })
    .catch(() => {
      if (gen !== generation) return;
      voiceStats.failed++;
      // nahrávka chybí / nejde dekódovat → aspoň syntéza řeči
      speakTts(item.voice, { ...item.opts, queue: true });
      playNext();
    });
}

function stopRecorded(): void {
  generation++;
  voiceQueue = [];
  playing = false;
  if (current) {
    current.onended = null;
    try {
      current.stop();
    } catch {
      /* už dohrála */
    }
    current = null;
  }
}

// ---- Syntéza řeči prohlížeče (záloha) ----

function speakTts(voice: Voice, opts: SpeakOptions): void {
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
  voiceStats.tts++;
}

export function speak(voice: Voice, opts: SpeakOptions = {}): void {
  voiceLog.push(voice.text);
  if (voiceLog.length > 50) voiceLog.shift();
  // Komentáře jsou zatím utlumené (zapne je `?voice`); věta se jen zapíše do logu.
  if (config.mute || !config.voice || volumes.voice <= 0) {
    opts.onStart?.();
    return;
  }

  const file = voiceFile(voice);
  if (file && audioCtx()) {
    if (!opts.queue) {
      stopRecorded();
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    }
    voiceQueue.push({ voice, file, opts });
    if (!playing) playNext();
    return;
  }
  speakTts(voice, opts);
}

/**
 * Hraje právě nějaká věta? (Nápověda během mluvení nečeká.) Počítá jen opravdu hrající zvuk,
 * ne frontu: kdyby se nahrávka zasekla při stahování, nápověda se stejně ukáže.
 */
export function isSpeaking(): boolean {
  if (current) return true;
  return typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking;
}

export function stopVoice(): void {
  stopRecorded();
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

/** Pro ladicí panel: odkud hlas jde a v jakém stavu je zvuk. */
export function voiceStatus(): string {
  const n = Object.keys(manifest.files).length;
  const tts =
    typeof speechSynthesis === 'undefined'
      ? 'TTS není'
      : `TTS cs: ${czechVoice?.name ?? 'žádný'} (${speechSynthesis.getVoices().length} hlasů)`;
  const st = `přehráno ${voiceStats.recorded}/TTS ${voiceStats.tts}/chyb ${voiceStats.failed}`;
  return `nahrávky ${n} (${manifest.voice ?? '?'}) · ${st} · audio ${ctx?.state ?? 'neodemčeno'} · ${tts}`;
}
