import Phaser from 'phaser';
import { OBJECTS } from './objects';
import { UI } from './ui';
import { BACKDROPS } from './backdrops';
import { LIVINGROOM_ART } from './livingroom';
import type { ArtDef } from './types';

/**
 * Grafika kreslená kódem (Canvas 2D: přechody, stíny, obrysy) – žádné soubory, žádné licence.
 * Každá položka vyrobí texturu pod klíčem, na který odkazují data (JSON) a scény.
 * Skutečná grafika má přednost: když BootScene načte PNG se stejným klíčem, kreslení se přeskočí.
 */
const ART: Record<string, ArtDef> = { ...OBJECTS, ...UI, ...BACKDROPS, ...LIVINGROOM_ART };

export const ART_KEYS = Object.keys(ART);

export function generateArt(scene: Phaser.Scene): void {
  for (const [key, def] of Object.entries(ART)) {
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, def.w, def.h);
    if (!tex) continue;
    const ctx = tex.getContext();
    ctx.save();
    def.draw(ctx);
    ctx.restore();
    for (const [name, [x, y, w, h]] of Object.entries(def.frames ?? {})) tex.add(name, 0, x, y, w, h);
    tex.refresh();
  }
}
