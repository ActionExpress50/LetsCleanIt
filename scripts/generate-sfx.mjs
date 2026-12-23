// Vytvoří zvuky činností (voda z hadice, houbička, pumpička, kov, koště…) do public/audio/sfx/.
//
// Zvuky se skládají z toho, z čeho vznikají doopravdy: voda = šum proudu + spousta bublinek,
// kov = doznívající vlastní tóny tyče, koště = stovky škrábnutí štětin. Nejsou to nahrávky, takže
// nemají cizí licenci. Kterýkoli soubor jde nahradit nahrávkou se stejným jménem.
//
// Spuštění (potřebuje ffmpeg):  node scripts/generate-sfx.mjs
// Seznam zvuků, hlasitosti a co je smyčka: src/data/sfx.ts

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/audio/sfx/', import.meta.url));
const SR = 44100;
const TAU = Math.PI * 2;
/** Smyčka má na obou koncích kousek navíc (MP3 přidává ticho na začátek); stejné číslo je v src/data/sfx.ts. */
const LOOP_PAD = 0.1;

/** Náhoda se semínkem: stejný skript = stejné soubory. */
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Zvuk dané délky. `loop` = co přeteče přes konec, pokračuje od začátku (plynulá smyčka). */
class Sound {
  constructor(seconds, seed, loop = false) {
    this.n = Math.round(seconds * SR);
    this.d = new Float64Array(this.n);
    this.rnd = random(seed);
    this.loop = loop;
  }

  between(a, b) {
    return a + (b - a) * this.rnd();
  }

  add(i, v) {
    if (this.loop) this.d[((i % this.n) + this.n) % this.n] += v;
    else if (i >= 0 && i < this.n) this.d[i] += v;
  }

  /** Doznívající tón; `glide` = o kolik výška během doznívání stoupne (bublinka). */
  ping(t, freq, decay, gain, glide = 0) {
    const start = Math.round(t * SR);
    const len = Math.round(decay * 7 * SR);
    let phase = this.rnd() * TAU;
    for (let i = 0; i < len; i++) {
      const s = i / SR;
      phase += (TAU * freq * (1 + (glide * s) / decay)) / SR;
      // krátký náběh, ať tón neluplne
      this.add(start + i, Math.sin(phase) * gain * Math.exp(-s / decay) * Math.min(1, i / 24));
    }
  }

  /** Úder do kovu nebo dřeva: víc vlastních tónů najednou, vyšší doznívají rychleji. */
  strike(t, freq, ratios, decay, gain) {
    ratios.forEach((r, k) => this.ping(t, freq * r * this.between(0.995, 1.005), decay / (1 + k * 0.7), gain / (1 + k * 0.6)));
  }

  /** Šum přes filtry, hlasitost v čase určuje `env(t)` (t v sekundách). */
  noise(filters, env, gain) {
    const src = new Float64Array(this.n);
    for (let i = 0; i < this.n; i++) src[i] = this.rnd() * 2 - 1;
    const out = applyFilters(src, filters, this.loop);
    for (let i = 0; i < this.n; i++) this.d[i] += out[i] * gain * env(i / SR);
  }

  /** Zrnka: krátká škrábnutí (štětiny, póry houby, písek), `rate` za sekundu, síla podle `env`. */
  grains(filters, rate, env, gain) {
    const src = new Float64Array(this.n);
    const count = Math.round((rate * this.n) / SR);
    for (let k = 0; k < count; k++) {
      const i = Math.floor(this.rnd() * this.n);
      src[i] += (this.rnd() < 0.5 ? -1 : 1) * this.rnd() ** 2 * env(i / SR);
    }
    const out = applyFilters(src, filters, this.loop);
    for (let i = 0; i < this.n; i++) this.d[i] += out[i] * gain;
  }

  /** Bublinky vody: krátká „blup“ různé velikosti. Malé jsou vysoké a rychle zmizí. */
  bubbles(rate, lo, hi, env, gain) {
    const seconds = this.n / SR;
    const count = Math.round(rate * seconds);
    for (let k = 0; k < count; k++) {
      const t = this.rnd() * seconds;
      const f = lo * (hi / lo) ** this.rnd();
      this.ping(t, f, Math.min(0.03, 14 / f), gain * env(t) * this.between(0.2, 1) * Math.sqrt(lo / f), this.between(0.02, 0.12));
    }
  }
}

/** Filtr druhého řádu (RBJ): 'lp' | 'hp' | 'bp'. */
function biquad(type, freq, q = 0.707) {
  const w = (TAU * freq) / SR;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === 'hp' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [alpha, 0, -alpha];
  const a0 = 1 + alpha;
  return { b: b.map((v) => v / a0), a: [(-2 * c) / a0, (1 - alpha) / a0] };
}

function applyFilters(input, filters, loop) {
  let x = input;
  for (const [type, freq, q] of filters) {
    const { b, a } = biquad(type, freq, q);
    const y = new Float64Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    // smyčka: první průchod jen rozběhne filtr, ať konec navazuje na začátek
    for (let pass = loop ? 0 : 1; pass < 2; pass++) {
      for (let i = 0; i < x.length; i++) {
        const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
        x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
        y[i] = v;
      }
    }
    x = y;
  }
  return x;
}

/** Obálka tahu: náběh `attack`, vrchol, plynulý konec v čase `end`. */
const stroke = (attack, end, power = 1.5) => (t) =>
  t < attack ? Math.sin((t / attack) * (Math.PI / 2)) : t >= end ? 0 : (1 - (t - attack) / (end - attack)) ** power;

/** Pomalé vlnění, které na konci smyčky navazuje. */
const swell = (seconds, depth, ...cycles) => (t) =>
  1 - depth + depth * (0.5 + cycles.reduce((s, c, k) => s + Math.sin((TAU * c * t) / seconds + k * 1.7), 0) / (2 * cycles.length));

const always = () => 1;
/** vlastní tóny kovového nářadí: násobky tyče (2,76 a 5,4) a mezi nimi další, protože klíč není rovná tyč */
const STEEL = [1, 1.47, 2.09, 2.756, 3.83, 5.404];

const SOUNDS = {
  /** proud z hadice bubnuje na plech */
  hose: { loop: true, variants: 1, make(seed) {
    const L = 3.2;
    const s = new Sound(L, seed, true);
    const flow = swell(L, 0.3, 5, 9, 16);
    s.noise([['hp', 900], ['lp', 6500]], flow, 0.32);
    s.noise([['bp', 420, 0.8]], swell(L, 0.5, 7, 13), 0.3);
    s.bubbles(260, 700, 4200, flow, 0.16);
    s.bubbles(40, 260, 800, flow, 0.12);
    return s;
  } },
  /** mokrá houbička přejede po karoserii */
  sponge: { variants: 5, make(seed) {
    const s = new Sound(0.34, seed);
    const len = s.between(0.24, 0.31);
    const env = stroke(s.between(0.06, 0.1), len, 1.2);
    const f = s.between(950, 1450);
    s.grains([['bp', f, 0.9], ['lp', 5000]], 1500, env, 5);
    s.noise([['bp', f * 0.8, 0.7], ['lp', 3500]], env, 0.35);
    s.bubbles(70, 600, 2600, env, 0.2);
    return s;
  } },
  /** stlačení pumpičky: vzduch zasyčí do pneumatiky, píst ťukne a nasaje */
  pump: { variants: 4, make(seed) {
    const s = new Sound(0.52, seed);
    const down = 0.24;
    // tlak roste, takže syčení ke konci stlačení zesílí a zvýší se
    const press = (t) => (t < down ? (t / down) ** 1.4 : Math.exp(-(t - down) / 0.018));
    s.noise([['bp', s.between(1500, 1750), 0.8]], press, 0.6);
    s.noise([['hp', 3200], ['lp', 8500]], press, 0.22);
    s.ping(down, s.between(105, 125), 0.018, 0.32);
    s.ping(down, s.between(620, 700), 0.008, 0.18);
    const suck = (t) => (t < down + 0.03 ? 0 : Math.sin(Math.min(1, (t - down - 0.03) / 0.22) * Math.PI));
    s.noise([['bp', s.between(480, 600), 1.1]], suck, 0.42);
    return s;
  } },
  /** nářadí se pověsí na háček: cinkne, ťukne do desky a dokmitá */
  metal: { variants: 5, make(seed) {
    const s = new Sound(0.75, seed);
    const f = s.between(1250, 2100);
    let t = 0.005;
    let g = 0.5;
    for (let k = 0; k < 3; k++) {
      s.strike(t, f, STEEL, 0.075, g * 0.4);
      // deska za nářadím: tlumené dřevo
      s.strike(t, s.between(210, 260), [1, 2.1, 3.4], 0.022, g * 0.9);
      s.noise([['bp', 2600, 0.8]], ((t0) => (q) => (q < t0 ? 0 : Math.exp(-(q - t0) / 0.004)))(t), g * 0.6);
      t += s.between(0.075, 0.1) * (1 - k * 0.25);
      g *= 0.42;
    }
    return s;
  } },
  /** nářadí se zvedne z betonu: škrtne a tiše cinkne */
  metal_pick: { variants: 3, make(seed) {
    const s = new Sound(0.4, seed);
    s.grains([['bp', 3000, 0.9]], 2500, stroke(0.02, 0.1, 1), 2.4);
    s.strike(0.05, s.between(1500, 2300), STEEL, 0.045, 0.22);
    return s;
  } },
  /** mokrý hadr se táhne po podlaze a čvachtne */
  mop: { variants: 4, make(seed) {
    const s = new Sound(0.46, seed);
    const len = s.between(0.34, 0.43);
    const env = stroke(s.between(0.09, 0.14), len, 1.1);
    s.noise([['bp', s.between(520, 760), 0.7], ['lp', 2600]], env, 0.6);
    s.grains([['bp', 1700, 0.8]], 700, env, 2.2);
    s.bubbles(90, 260, 1300, env, 0.4);
    return s;
  } },
  /** tah koštěte: štětiny šustí po betonu, na konci odskočí */
  broom: { variants: 6, make(seed) {
    const s = new Sound(0.44, seed);
    const len = s.between(0.32, 0.41);
    const env = stroke(s.between(0.07, 0.12), len, 1.3);
    s.grains([['hp', 1500], ['lp', 7500]], 5200, env, 3.4);
    s.grains([['bp', s.between(2300, 3200), 0.7]], 1600, env, 4);
    s.noise([['bp', 900, 0.7]], env, 0.12);
    return s;
  } },
  /** smetené piliny a kamínky zachrastí */
  grit: { variants: 4, make(seed) {
    const s = new Sound(0.22, seed);
    for (let k = 0; k < 6; k++) s.ping(0.005 + s.rnd() ** 1.5 * 0.13, s.between(2400, 5200), 0.004, s.between(0.2, 0.6) * (1 - k * 0.1));
    return s;
  } },
  /** hadička pumpičky zacvakne na ventilek */
  clip: { variants: 1, make(seed) {
    const s = new Sound(0.2, seed);
    for (const [t, g] of [[0.004, 0.4], [0.055, 0.8]]) {
      s.strike(t, 1150, [1, 1.9, 3.3], 0.012, g * 0.6);
      s.ping(t, 230, 0.014, g * 0.6);
      s.noise([['hp', 1800]], (q) => (q < t ? 0 : Math.exp(-(q - t) / 0.003)), g * 0.4);
    }
    return s;
  } },
  /** voda z auta steče na zem */
  splash: { variants: 1, make(seed) {
    const s = new Sound(1.3, seed);
    const env = stroke(0.12, 1.25, 1.8);
    s.noise([['bp', 1100, 0.6], ['lp', 4500]], env, 0.45);
    s.bubbles(170, 350, 2600, env, 0.4);
    return s;
  } },
  /** rolovací vrata: lamely klapou přes váleček, plech duní */
  garage_door: { loop: true, variants: 1, make(seed) {
    const L = 1.6;
    const s = new Sound(L, seed, true);
    const slats = 18;
    for (let k = 0; k < slats; k++) {
      const t = ((k + s.between(-0.12, 0.12)) / slats) * L + 0.02;
      const g = s.between(0.5, 1);
      s.strike(t, s.between(300, 340), [1, 1.62, 2.43, 3.9, 5.7], 0.035, g * 0.3);
      s.ping(t, 120, 0.03, g * 0.35);
    }
    s.noise([['bp', 180, 0.8]], always, 0.35);
    s.grains([['bp', 1900, 0.7]], 900, swell(L, 0.4, 9), 1.2);
    return s;
  } },
  /** klakson: dva tóny, krátce dvakrát */
  horn: { variants: 1, make(seed) {
    const s = new Sound(0.75, seed);
    const raw = new Float64Array(s.n);
    for (const [from, len] of [[0.01, 0.2], [0.33, 0.3]]) {
      for (let i = 0; i < s.n; i++) {
        const t = i / SR - from;
        if (t < 0 || t > len + 0.06) continue;
        const env = Math.min(1, t / 0.018) * (t < len ? 1 : Math.max(0, 1 - (t - len) / 0.06));
        for (const f of [392, 494]) for (let h = 1; h <= 14; h++) raw[i] += (Math.sin(TAU * f * h * t) / h ** 0.8) * env * 0.12;
      }
    }
    // trubka klaksonu propouští hlavně střed
    const body = applyFilters(raw, [['hp', 320], ['lp', 2600]], false);
    for (let i = 0; i < s.n; i++) s.d[i] += body[i];
    return s;
  } },
  /** zvonek na kole: palička rychle tluče do mističky, „crr-crr“ */
  bell: { variants: 1, make(seed) {
    const s = new Sound(1.5, seed);
    for (const from of [0, 0.36]) {
      for (let k = 0; k < 7; k++) {
        const t = 0.005 + from + k * 0.034;
        // dva skoro stejné tóny se spolu vlní jako u opravdové mističky
        s.strike(t, 2090, [1, 1.006, 2.62, 4.7], 0.22, s.between(0.16, 0.24));
        s.noise([['hp', 4000]], (q) => (q < t ? 0 : Math.exp(-(q - t) / 0.002)), 0.12);
      }
    }
    return s;
  } },
};

/** Stejná hlasitost všech souborů: špička -1 dB, smyčky podle průměru. Konec se stáhne do ticha. */
function finish(s) {
  if (!s.loop) {
    const fade = Math.round(0.012 * SR);
    for (let i = 0; i < fade; i++) s.d[s.n - 1 - i] *= i / fade;
  }
  const peak = s.d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const k = 0.89 / peak;
  return s.d.map((v) => v * k);
}

function wav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return buf;
}

mkdirSync(OUT, { recursive: true });
Object.entries(SOUNDS).forEach(([name, def], index) => {
  for (let v = 1; v <= def.variants; v++) {
    let data = finish(def.make(1000 * (index + 1) + v));
    if (def.loop) {
      const pad = Math.round(LOOP_PAD * SR);
      const n = data.length;
      data = Float64Array.from({ length: n + pad * 2 }, (_, i) => data[(i - pad + n) % n]);
    }
    const tmp = join(tmpdir(), `sfx-${process.pid}.wav`);
    writeFileSync(tmp, wav(data));
    const file = `${name}_${v}.mp3`;
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', tmp, '-map_metadata', '-1', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '80k', join(OUT, file)]);
    rmSync(tmp);
    console.log(`🔊 sfx/${file}  ${(data.length / SR).toFixed(2)} s`);
  }
});
