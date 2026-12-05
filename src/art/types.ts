import type { Ctx } from './paint';

/** Jedna textura kreslená kódem. */
export interface ArtDef {
  w: number;
  h: number;
  draw: (ctx: Ctx) => void;
  /** Pojmenované výřezy (pro částice s více barvami): jméno → [x, y, w, h]. */
  frames?: Record<string, [number, number, number, number]>;
}
