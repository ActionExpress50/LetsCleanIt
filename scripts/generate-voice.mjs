// Vygeneruje MP3 s hlasem pro všechny věty ve hře (Piper TTS, offline).
// Nahrávky jsou ve hře proto, že syntéza řeči v prohlížeči na některých zařízeních
// (BlueStacks, tablety bez českého hlasu) vůbec nemluví.
//
// Jednorázová příprava (Python 3.9+):
//   python3 -m venv .venv-piper && .venv-piper/bin/pip install piper-tts
//   stáhni model, např. cs_CZ-kasandra-medium.onnx + .onnx.json z
//   https://huggingface.co/rhasspy/piper-voices/tree/main/cs/cs_CZ
//
// Spuštění (po každé změně textů v src/data):
//   PIPER_BIN=.venv-piper/bin/piper PIPER_MODEL=cesta/cs_CZ-kasandra-medium.onnx node scripts/generate-voice.mjs
//   --force  přegeneruje i existující soubory (např. po změně hlasu nebo rychlosti)
//
// Věty s vlastní nahrávkou (`voice.file` v JSONu) se přeskakují.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT_DIR = join(ROOT, 'public/audio/tts');
const MANIFEST = join(ROOT, 'src/data/voice-manifest.json');

const PIPER = process.env.PIPER_BIN ?? 'piper';
const MODEL = process.env.PIPER_MODEL;
const LENGTH_SCALE = process.env.LENGTH_SCALE ?? '1.2'; // > 1 = pomaleji, pro malé děti
const FORCE = process.argv.includes('--force');

if (!MODEL) {
  console.error('Chybí PIPER_MODEL (cesta k .onnx modelu). Viz komentář v tomto souboru.');
  process.exit(1);
}

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const voices = [...Object.values(readJson(join(ROOT, 'src/data/phrases.json')))];
const roomsDir = join(ROOT, 'src/data/rooms');
for (const f of readdirSync(roomsDir).filter((f) => f.endsWith('.json'))) {
  const r = readJson(join(roomsDir, f));
  voices.push(r.intro, r.done);
  // věty úkolů i jejich dalších kroků (then, rinse, dry, store) – stejně jako collectVoices v src/data/voices.ts
  for (const t of r.tasks) {
    voices.push(t.voice);
    for (const step of [t.then, t.rinse, t.dry, t.store]) if (step?.voice) voices.push(step.voice);
  }
}

const old = existsSync(MANIFEST) ? readJson(MANIFEST) : { files: {} };
const settings = { voice: basename(MODEL, '.onnx'), lengthScale: Number(LENGTH_SCALE) };
const settingsChanged = old.voice !== settings.voice || old.lengthScale !== settings.lengthScale;
const files = {};
mkdirSync(OUT_DIR, { recursive: true });

let made = 0;
for (const v of voices) {
  if (v.file || files[v.text]) continue;
  const name = `${createHash('sha1').update(v.text).digest('hex').slice(0, 12)}.mp3`;
  const rel = `tts/${name}`;
  const out = join(OUT_DIR, name);
  files[v.text] = rel;
  if (existsSync(out) && !FORCE && !settingsChanged) continue;

  const wav = join(tmpdir(), `voice-${name}.wav`);
  execFileSync(PIPER, ['-m', MODEL, '--length-scale', String(LENGTH_SCALE), '--sentence-silence', '0.25', '-f', wav], {
    input: v.text,
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  // mono MP3 ~48 kb/s: malé soubory, hraje všude (Android, iPad, desktop)
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', out]);
  rmSync(wav);
  made++;
  console.log(`🔊 ${rel}  ${v.text}`);
}

// smaž soubory vět, které už ve hře nejsou
const keep = new Set(Object.values(files).map((f) => basename(f)));
for (const f of readdirSync(OUT_DIR)) {
  if (f.endsWith('.mp3') && !keep.has(f)) {
    rmSync(join(OUT_DIR, f));
    console.log(`🗑️  smazáno ${f}`);
  }
}

writeFileSync(MANIFEST, JSON.stringify({ ...settings, files }, null, 2) + '\n');
console.log(`Hotovo: ${Object.keys(files).length} vět, nově vygenerováno ${made}.`);
