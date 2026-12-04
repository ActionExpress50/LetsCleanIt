import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { ROOMS } from '../../src/data/rooms';
import { collectVoices } from '../../src/data/voices';
import manifest from '../../src/data/voice-manifest.json';

describe('hlas', () => {
  const voices = collectVoices(Object.values(ROOMS));
  const files = manifest.files as Record<string, string>;

  it('každá věta má nahrávku (jinak spusť scripts/generate-voice.mjs)', () => {
    const missing = voices.filter((v) => !v.file && !files[v.text]).map((v) => v.text);
    expect(missing).toEqual([]);
  });

  it('všechny soubory nahrávek existují', () => {
    const paths = [...Object.values(files), ...voices.flatMap((v) => (v.file ? [v.file] : []))];
    const absent = paths.filter((f) => !existsSync(new URL(`../../public/audio/${f}`, import.meta.url)));
    expect(absent).toEqual([]);
  });
});
