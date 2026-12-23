// Vystřihne zvuky činností z nahrávek z Freesoundu do public/audio/sfx/.
//
// Nahrávky v repozitáři nejsou, jen výsledné střihy. Všechny jsou CC0; odkazy na stránky jsou
// v docs/ZVUKY.md. Každou stáhni jako <číslo>.mp3 do jedné složky a spusť (potřebuje ffmpeg):
//   node scripts/cut-sfx.mjs <složka> [zvuk…]
// Hlasitosti ve hře a co je smyčka: src/data/sfx.ts

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/audio/sfx/', import.meta.url));
const SR = 44100;
/** Smyčka má na obou koncích kousek navíc (MP3 přidává ticho na začátek); stejné číslo je v src/data/sfx.ts. */
const LOOP_PAD = 0.1;
const PEAK = 0.89; // -1 dB

/**
 * cuts: [číslo nahrávky, začátek, délka] v sekundách, každý střih = jedna varianta.
 * hp / lp: ořez hloubek (dunění mikrofonu) a výšek v Hz. fadeIn / fadeOut v sekundách.
 * boost: o kolik dB zesílit nad špičku -1 dB; ojedinělé špičky (kapky, kamínky) se zaoblí.
 * under: druhá vrstva pod zvukem [číslo nahrávky, začátek, hlasitost vůči první].
 * loop: délka prolnutí konce do začátku v sekundách.
 */
const SOUNDS = {
  /** silný proud z trysky duní do dutého plastu (jako do karoserie), pod ním hukot myčky aut */
  hose: { loop: 0.4, hp: 90, boost: 6, cuts: [[452663, 54.3, 3.9]], under: [536154, 41.3, 0.5] },
  /** tryska se zavře a zbytek vody dokape */
  hose_end: { hp: 200, fadeIn: 0.004, fadeOut: 0.3, boost: 6, cuts: [[452663, 60.47, 0.75]] },
  /** mokrá houbička se mačká a táhne */
  sponge: { hp: 300, boost: 4, fadeIn: 0.02, fadeOut: 0.1, cuts: [[575332, 1.41, 0.34], [575332, 3.06, 0.36], [575332, 5.09, 0.34], [575332, 19.27, 0.32], [575332, 26.03, 0.27]] },
  /** stlačení pumpičky na kolo, vzduch zasyčí do pneumatiky */
  pump: { hp: 200, fadeIn: 0.02, fadeOut: 0.12, cuts: [[371838, 0.78, 0.44], [371838, 2.0, 0.44], [371838, 3.32, 0.44], [371838, 4.65, 0.46]] },
  /** klíč cinkne o ostatní nářadí a dozní */
  metal: { hp: 100, fadeIn: 0.003, fadeOut: 0.2, cuts: [[143906, 12.585, 0.5], [143906, 13.72, 0.5], [143906, 20.47, 0.62], [59323, 12.065, 0.8], [59323, 17.965, 0.55]] },
  /** nářadí se zvedne ze země */
  metal_pick: { hp: 150, fadeIn: 0.01, fadeOut: 0.1, cuts: [[143906, 25.26, 0.4], [143906, 18.28, 0.32], [59322, 9.83, 0.27]] },
  /** mokrý hadr se táhne po podlaze */
  mop: { hp: 200, lp: 9000, boost: 5, fadeIn: 0.1, fadeOut: 0.17, cuts: [[523245, 17.03, 0.46], [523245, 20.15, 0.46], [523245, 21.9, 0.44], [523245, 22.46, 0.46]] },
  /** tah širokým koštětem po betonu */
  broom: { hp: 120, fadeIn: 0.02, fadeOut: 0.08, cuts: [[108276, 12.02, 0.42], [108276, 12.93, 0.44], [108276, 13.86, 0.46], [108276, 14.84, 0.5], [108276, 15.79, 0.52], [108276, 11.0, 0.5]] },
  /** kamínky se rozsypou */
  grit: { hp: 500, boost: 9, fadeIn: 0.005, fadeOut: 0.08, cuts: [[179341, 1.2, 0.2], [179341, 8.05, 0.2], [179341, 6.05, 0.2], [179341, 12.3, 0.2]] },
  /** cvaknutí západky */
  clip: { hp: 100, fadeIn: 0.003, fadeOut: 0.08, cuts: [[403715, 19.82, 0.18]] },
  /** voda šplouchne na zem */
  splash: { hp: 150, boost: 8, fadeIn: 0.01, fadeOut: 0.3, cuts: [[174637, 1.74, 1.15]] },
  /** garážová vrata se ručně zvedají */
  garage_door: { loop: 0.3, hp: 60, cuts: [[658071, 0.95, 2.2]] },
  /** vrata dopadnou na zem */
  garage_slam: { hp: 50, fadeIn: 0.003, fadeOut: 0.25, cuts: [[371852, 1.995, 0.6]] },
  /** vrata poskočí a znovu ťuknou o zem */
  garage_bounce: { hp: 50, fadeIn: 0.003, fadeOut: 0.15, cuts: [[403715, 15.255, 0.32]] },
  /** ptáček za vraty zacvrliká */
  bird: { hp: 1000, fadeIn: 0.01, fadeOut: 0.15, cuts: [[182502, 1.93, 1.05]] },
  /** myška zapíská */
  mouse: { hp: 1500, lp: 9000, fadeIn: 0.005, fadeOut: 0.05, cuts: [[463789, 17.46, 0.8], [463789, 19.12, 0.6]] },
  /** klakson auta, krátce dvakrát */
  horn: { hp: 100, fadeIn: 0.005, fadeOut: 0.06, cuts: [[349922, 1.45, 0.56]] },
  /** zvonek na kole, dvakrát */
  bell: { hp: 200, fadeIn: 0.003, fadeOut: 0.6, cuts: [[688055, 19.52, 1.7]] },
};

/** Vystřižený a ořezaný kus nahrávky, mono. Filtr se rozběhne už před střihem, ať na začátku nelupne. */
function cut(file, start, length, { hp, lp }) {
  const lead = Math.min(0.2, start);
  const filters = [`highpass=f=${hp}`, lp && `lowpass=f=${lp}`, `atrim=start=${lead}`].filter(Boolean).join(',');
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-ss', String(start - lead), '-t', String(lead + length), '-i', file, '-ac', '1', '-ar', String(SR), '-af', filters, '-f', 'f32le', '-'],
    { maxBuffer: 1 << 28 },
  );
  return Float32Array.from({ length: raw.length >> 2 }, (_, i) => raw.readFloatLE(i * 4));
}

function fade(d, fadeIn, fadeOut) {
  const a = fadeIn * SR;
  const b = fadeOut * SR;
  return d.map((v, i) => v * Math.min(1, i / a) * Math.min(1, (d.length - 1 - i) / b));
}

/** Konec se prolne do začátku, takže smyčka naváže; na obě strany přijde LOOP_PAD navíc. */
function seamless(d, cross) {
  const c = Math.round(cross * SR);
  const n = d.length - c;
  const body = d.slice(0, n);
  for (let i = 0; i < c; i++) {
    const k = ((i / c) * Math.PI) / 2;
    body[i] = d[i] * Math.sin(k) + d[n + i] * Math.cos(k);
  }
  const pad = Math.round(LOOP_PAD * SR);
  return Float32Array.from({ length: n + pad * 2 }, (_, i) => body[(i - pad + n) % n]);
}

/** Nejhlasitějších 50 ms (průměr): podle toho se srovnají varianty, špička by zvýhodnila ty s lupnutím. */
function loudness(d) {
  const w = Math.min(d.length, Math.round(0.05 * SR));
  let sum = 0;
  let max = 0;
  for (let i = 0; i < d.length; i++) {
    sum += d[i] ** 2 - (i >= w ? d[i - w] ** 2 : 0);
    max = Math.max(max, sum);
  }
  return Math.sqrt(max / w);
}

const peak = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Do poloviny špičky beze změny, výš se signál plynule zaoblí, takže nikdy nepřeleze PEAK. */
function soften(v) {
  const knee = PEAK / 2;
  const a = Math.abs(v);
  return a <= knee ? v : Math.sign(v) * (knee + (PEAK - knee) * Math.tanh((a - knee) / (PEAK - knee)));
}

const [dir, ...only] = process.argv.slice(2);
if (!dir) throw new Error('Použití: node scripts/cut-sfx.mjs <složka s nahrávkami> [zvuk…]');
function recording(id) {
  const file = resolve(dir, `${id}.mp3`);
  if (!existsSync(file)) throw new Error(`Chybí ${file}, stáhni https://freesound.org/s/${id}/`);
  return file;
}

mkdirSync(OUT, { recursive: true });
for (const [name, def] of Object.entries(SOUNDS)) {
  if (only.length && !only.includes(name)) continue;
  const variants = def.cuts.map(([id, start, length]) => {
    let d = cut(recording(id), start, length, def);
    if (def.under) {
      const [id2, start2, level2] = def.under;
      const u = cut(recording(id2), start2, length, def);
      const k = (level2 * loudness(d)) / loudness(u);
      d = d.map((v, i) => v + (u[i] ?? 0) * k);
    }
    return def.loop ? seamless(d, def.loop) : fade(d, def.fadeIn, def.fadeOut);
  });
  // všechny varianty stejně nahlas; bez `boost` má nejvyšší špička -1 dB
  const level = Math.min(...variants.map((d) => (PEAK * loudness(d)) / peak(d)));
  const boost = 10 ** ((def.boost ?? 0) / 20);
  variants.forEach((d, i) => {
    const k = (level / loudness(d)) * boost;
    const samples = d.map((v) => (def.boost ? soften(v * k) : v * k));
    const out = `${name}_${i + 1}.mp3`;
    execFileSync(
      'ffmpeg',
      ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', join(OUT, out)],
      { input: Buffer.from(samples.buffer) },
    );
    console.log(`🔊 sfx/${out}  ${(d.length / SR).toFixed(2)} s`);
  });
}
