/**
 * Zvuky ze souborů v `public/audio/sfx/<jméno>_<číslo>.mp3`: střihy z nahrávek CC0
 * (scripts/cut-sfx.mjs, zdroje v docs/ZVUKY.md). Když soubor chybí nebo ještě není načtený, zahraje se místo
 * něj krátký tón (viz `synth` v src/core/audio.ts).
 */
export interface SampleDef {
  /** kolik je variant souboru; střídají se, ať se zvuk neopakuje pořád stejně */
  variants: number;
  /** hlasitost (1 = jak je v souboru) */
  gain: number;
  /** nejkratší pauza mezi dvěma přehráními v sekundách (tahy koštětem, zdvihy pumpičky) */
  gap?: number;
  /** kratší pauza, když ruka obrátí směr: nový tah má být slyšet hned (viz HandStrokes) */
  turnGap?: number;
  /**
   * Zvuk zní pořád, dokud ho něco volá: každé volání ho prodlouží o tolik sekund, pak zeslábne
   * (voda z hadice).
   */
  loop?: number;
  /** zvuk, který zazní, když smyčka skončí (hadice dokape) */
  tail?: string;
}

export const SAMPLES = {
  hose: { variants: 1, gain: 0.36, loop: 0.2, tail: 'hose_end' },
  hose_end: { variants: 1, gain: 0.3 },
  sponge: { variants: 4, gain: 0.35, gap: 0.5, turnGap: 0.28 },
  pump: { variants: 4, gain: 0.4, gap: 0.45 },
  metal: { variants: 5, gain: 0.95 },
  metal_pick: { variants: 3, gain: 0.45 },
  mop: { variants: 4, gain: 0.4, gap: 0.8, turnGap: 0.45 },
  broom: { variants: 4, gain: 0.62, gap: 0.75, turnGap: 0.42 },
  grit: { variants: 4, gain: 0.65, gap: 0.05 },
  clip: { variants: 1, gain: 0.7 },
  splash: { variants: 1, gain: 0.45 },
  garage_door: { variants: 1, gain: 0.3, loop: 0.3 },
  garage_slam: { variants: 1, gain: 0.65 },
  garage_bounce: { variants: 1, gain: 0.6 },
  bird: { variants: 1, gain: 0.35 },
  mouse: { variants: 2, gain: 0.35 },
  horn: { variants: 1, gain: 0.3 },
  bell: { variants: 1, gain: 0.5 },
  plate: { variants: 5, gain: 0.88 },
  cup: { variants: 4, gain: 0.72 },
  cutlery: { variants: 4, gain: 0.79 },
  plastic: { variants: 3, gain: 0.61 },
  bag: { variants: 2, gain: 0.54 },
  paper: { variants: 3, gain: 0.48 },
  cardboard: { variants: 3, gain: 0.83 },
  glass: { variants: 4, gain: 0.43 },
  dw_open: { variants: 2, gain: 0.87 },
  dw_close: { variants: 2, gain: 0.98 },
  dw_run: { variants: 1, gain: 0.32, loop: 0.3 },
  cupboard_open: { variants: 1, gain: 0.5 },
  cupboard_close: { variants: 1, gain: 0.89 },
  drawer_open: { variants: 2, gain: 1.05 },
  drawer_close: { variants: 2, gain: 0.51 },
  lid_open: { variants: 3, gain: 0.59 },
  lid_close: { variants: 3, gain: 0.87 },
  scrub: { variants: 4, gain: 0.21, gap: 0.5, turnGap: 0.28 },
  cloth: { variants: 4, gain: 0.26, gap: 0.6, turnGap: 0.35 },
  pan: { variants: 2, gain: 0.85 },
  pan_pick: { variants: 1, gain: 0.39 },
  tap: { variants: 1, gain: 0.49, loop: 0.3 },
  tick: { variants: 4, gain: 0.54 },
  ball: { variants: 2, gain: 0.87 },
  toy_car: { variants: 2, gain: 0.77 },
  block: { variants: 3, gain: 0.69 },
  plush: { variants: 2, gain: 0.8 },
  duck: { variants: 3, gain: 0.23 },
  toy: { variants: 2, gain: 0.78 },
  pillow: { variants: 3, gain: 0.54 },
  remote: { variants: 1, gain: 0.43 },
  rug_drag: { variants: 1, gain: 0.36, loop: 0.2 },
  rug: { variants: 1, gain: 0.91 },
  vacuum: { variants: 1, gain: 0.23, loop: 1, tail: 'vacuum_end' },
  vacuum_end: { variants: 1, gain: 0.2 },
  switch: { variants: 3, gain: 0.73 },
  curtain: { variants: 3, gain: 0.44 },
  tv_on: { variants: 1, gain: 0.6 },
  tv_off: { variants: 1, gain: 0.28 },
  bath: { variants: 1, gain: 0.3, loop: 0.35, tail: 'bath_end' },
  bath_end: { variants: 1, gain: 0.19 },
  plop: { variants: 3, gain: 0.5 },
  toothbrush: { variants: 3, gain: 1.13 },
  towel: { variants: 3, gain: 0.61 },
  gel: { variants: 3, gain: 0.23, gap: 0.65 },
  toilet_brush: { variants: 4, gain: 0.19, gap: 0.6, turnGap: 0.35 },
  flush: { variants: 1, gain: 0.42 },
  window_open: { variants: 1, gain: 0.4 },
  window_close: { variants: 1, gain: 0.47 },
  wings: { variants: 2, gain: 0.27 },
  rain: { variants: 1, gain: 0.72, loop: 0.3 },
  drain: { variants: 1, gain: 0.34 },
  sheet: { variants: 2, gain: 0.18 },
  duvet: { variants: 2, gain: 0.25 },
  book: { variants: 3, gain: 0.7 },
  hanger: { variants: 3, gain: 0.53 },
  fabric: { variants: 2, gain: 0.26 },
  crayon: { variants: 4, gain: 0.46 },
  zip: { variants: 1, gain: 0.18 },
  rocket: { variants: 1, gain: 0.16 },
  rocket_land: { variants: 1, gain: 0.14 },
  puff: { variants: 1, gain: 0.19 },
  rain_window: { variants: 1, gain: 0.19, loop: 0.3 },
  powder: { variants: 1, gain: 0.22, loop: 0.3 },
  washer_close: { variants: 3, gain: 0.49 },
  washer_open: { variants: 2, gain: 0.61 },
  washer_run: { variants: 1, gain: 0.27, loop: 0.3 },
  iron: { variants: 3, gain: 0.23, gap: 0.9, turnGap: 0.6 },
  iron_board: { variants: 1, gain: 0.37 },
  meow: { variants: 2, gain: 0.24 },
  thunder: { variants: 2, gain: 0.27 },
  dryer_ball: { variants: 3, gain: 0.67 },
  watering: { variants: 1, gain: 0.73, loop: 0.3 },
  apple_pick: { variants: 3, gain: 0.34 },
  apple: { variants: 3, gain: 0.28 },
  berry: { variants: 2, gain: 0.2 },
  rake: { variants: 3, gain: 0.52, gap: 0.8, turnGap: 0.45 },
  leaf: { variants: 3, gain: 0.21, gap: 0.05 },
  leaves: { variants: 2, gain: 0.23 },
  crunch: { variants: 3, gain: 0.46 },
  sniff: { variants: 2, gain: 0.18 },
  neigh: { variants: 1, gain: 0.15 },
  hoof: { variants: 4, gain: 0.29 },
  duster: { variants: 4, gain: 0.27, gap: 0.7, turnGap: 0.35 },
  brush: { variants: 4, gain: 0.25, gap: 0.5, turnGap: 0.3 },
  carpet: { variants: 4, gain: 0.2, gap: 0.75, turnGap: 0.42 },
  chest_creak: { variants: 1, gain: 0.22 },
  chest_close: { variants: 1, gain: 0.95 },
  bed: { variants: 2, gain: 0.63 },
  rocking: { variants: 4, gain: 0.25 },
  music_open: { variants: 1, gain: 0.63 },
  music_close: { variants: 1, gain: 0.5 },
  music_box: { variants: 1, gain: 0.17, loop: 0.3 },
} as const satisfies Record<string, SampleDef>;

export type SampleId = keyof typeof SAMPLES;

/** Smyčka má v souboru na obou koncích kousek navíc (s); hraje se jen prostředek. */
export const LOOP_PAD = 0.1;

export function sampleFiles(id: SampleId): string[] {
  return Array.from({ length: SAMPLES[id].variants }, (_, i) => `sfx/${id}_${i + 1}.mp3`);
}
