/**
 * Zvuky ze souborů v `public/audio/sfx/<jméno>_<číslo>.mp3` (vyrobí je scripts/generate-sfx.mjs,
 * kterýkoli jde nahradit nahrávkou). Když soubor chybí nebo ještě není načtený, zahraje se místo
 * něj krátký tón (viz `synth` v src/core/audio.ts).
 */
export interface SampleDef {
  /** kolik je variant souboru; střídají se, ať se zvuk neopakuje pořád stejně */
  variants: number;
  /** hlasitost (1 = jak je v souboru) */
  gain: number;
  /** nejkratší pauza mezi dvěma přehráními v sekundách (tahy koštětem, zdvihy pumpičky) */
  gap?: number;
  /**
   * Zvuk zní pořád, dokud ho něco volá: každé volání ho prodlouží o tolik sekund, pak zeslábne
   * (voda z hadice).
   */
  loop?: number;
}

export const SAMPLES = {
  hose: { variants: 1, gain: 0.4, loop: 0.16 },
  sponge: { variants: 5, gain: 0.5, gap: 0.2 },
  pump: { variants: 4, gain: 0.45, gap: 0.45 },
  metal: { variants: 5, gain: 0.7 },
  metal_pick: { variants: 3, gain: 0.35 },
  mop: { variants: 4, gain: 0.4, gap: 0.38 },
  broom: { variants: 6, gain: 0.55, gap: 0.27 },
  grit: { variants: 4, gain: 0.3, gap: 0.05 },
  clip: { variants: 1, gain: 0.7 },
  splash: { variants: 1, gain: 0.35 },
  garage_door: { variants: 1, gain: 0.5, loop: 0.3 },
  horn: { variants: 1, gain: 0.4 },
  bell: { variants: 1, gain: 0.3 },
} as const satisfies Record<string, SampleDef>;

export type SampleId = keyof typeof SAMPLES;

/** Smyčka má v souboru na obou koncích kousek navíc (s); hraje se jen prostředek. */
export const LOOP_PAD = 0.1;

export function sampleFiles(id: SampleId): string[] {
  return Array.from({ length: SAMPLES[id].variants }, (_, i) => `sfx/${id}_${i + 1}.mp3`);
}
