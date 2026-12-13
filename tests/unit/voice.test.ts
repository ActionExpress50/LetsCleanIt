import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { ROOMS } from '../../src/data/rooms';
import { collectVoices } from '../../src/data/voices';
import manifest from '../../src/data/voice-manifest.json';

/**
 * Namluvené věty jsou doplněk, ne nutnost: komentáře jsou ve výchozím stavu utlumené (zapne je
 * `?voice`) a věta bez nahrávky se přečte syntézou řeči. Chybějící nahrávka proto test neshodí,
 * jen se vypíše (doplní je scripts/generate-voice.mjs). Shodí ho nahrávka, na kterou manifest
 * odkazuje, ale soubor chybí.
 */
describe('hlas', () => {
  const voices = collectVoices(Object.values(ROOMS));
  const files = manifest.files as Record<string, string>;

  it('věty bez nahrávky jen vypíše (nahrávky nejsou povinné)', () => {
    const missing = voices.filter((v) => !v.file && !files[v.text]).map((v) => v.text);
    if (missing.length) {
      console.info(`Věty bez nahrávky (${missing.length}), spusť scripts/generate-voice.mjs:\n- ${missing.join('\n- ')}`);
    }
    expect(Array.isArray(missing)).toBe(true);
  });

  it('všechny soubory nahrávek existují', () => {
    const paths = [...Object.values(files), ...voices.flatMap((v) => (v.file ? [v.file] : []))];
    const absent = paths.filter((f) => !existsSync(new URL(`../../public/audio/${f}`, import.meta.url)));
    expect(absent).toEqual([]);
  });
});
