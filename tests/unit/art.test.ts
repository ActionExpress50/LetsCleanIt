import { describe, expect, it } from 'vitest';
import { ROOMS } from '../../src/data/rooms';
import { OBJECTS } from '../../src/art/objects';
import { UI } from '../../src/art/ui';
import { BACKDROPS } from '../../src/art/backdrops';
import { mix } from '../../src/art/paint';
import { DW_ZONES, KITCHEN, PAN } from '../../src/art/kitchen';

// Moduly s kresbou nepotřebují Phaser ani plátno, dají se proto zkontrolovat v Node.
const ART = { ...OBJECTS, ...UI, ...BACKDROPS };

describe('grafika', () => {
  for (const room of Object.values(ROOMS)) {
    it(`místnost ${room.id} má nakreslené všechny obrázky`, () => {
      const used = new Set<string>(room.decor.map((d) => d.sprite));
      for (const t of room.tasks) {
        used.add(t.icon);
        if (t.type === 'drag' || t.type === 'sort') {
          t.targets.forEach((x) => used.add(x.sprite));
          t.items.forEach((x) => used.add(x.sprite));
        }
        if (t.type === 'scrub') used.add(t.object.sprite);
      }
      expect([...used].filter((k) => !ART[k])).toEqual([]);
    });
  }

  it('cíle s víkem a spotřebiče mají kresby pro animaci', () => {
    for (const room of Object.values(ROOMS)) {
      for (const t of room.tasks) {
        if (t.type !== 'drag' && t.type !== 'sort') continue;
        for (const target of t.targets) {
          const need =
            target.behavior === 'lid' ? ['_lid', '_inside'] : target.behavior === 'appliance' ? ['_door'] : [];
          expect(need.map((n) => target.sprite + n).filter((k) => !ART[k])).toEqual([]);
          // ze spotřebiče vyjde čisté nádobí (prádlo…)
          if (target.behavior === 'appliance') {
            const ids = new Set([target.id, ...(target.zones ?? []).map((z) => z.id)]);
            const inside = t.items.filter((i) => ids.has(i.target)).map((i) => `${i.sprite}_clean`);
            expect(inside.filter((k) => !ART[k])).toEqual([]);
          }
        }
      }
    }
    expect(['led', 'swirl'].filter((k) => !ART[k])).toEqual([]);
  });

  it('myčka a její koše v datech sedí s kresbou linky', () => {
    const dwTask = ROOMS.kitchen.tasks.find((t) => t.id === 'dishwasher')!;
    if (dwTask.type !== 'drag') throw new Error('myčka má být drag');
    const t = dwTask.targets[0];
    const d = KITCHEN.dishwasher;
    expect([t.x, t.y, t.w, t.h]).toEqual([d.x + d.w / 2, d.y + d.h / 2, d.w, d.h]);
    for (const z of t.zones ?? []) {
      const art = DW_ZONES[z.id as keyof typeof DW_ZONES];
      expect([z.x, z.y, z.w, z.h]).toEqual([d.x + art.x, d.y + art.y, art.w, art.h]);
    }
  });

  it('scény mají svoje textury', () => {
    const needed = ['room_kitchen', 'bg_outdoor', 'house', 'cottage', 'mascot', 'mascot_blink', 'mascot_joy',
      'pan_clean', 'shadow', 'bubble', 'rays', 'cloud', 'bucket', 'grime', 'sparkle', 'confetti', 'brush',
      'sponge', 'hand', 'home', 'lock', 'play', 'star'];
    expect(needed.filter((k) => !ART[k])).toEqual([]);
  });

  it('scrub: textura předmětu odpovídá ploše špíny', () => {
    for (const room of Object.values(ROOMS)) {
      for (const t of room.tasks) {
        if (t.type !== 'scrub') continue;
        const art = ART[t.object.sprite];
        expect([art.w, art.h]).toEqual([t.object.w, t.object.h]);
        // špína leží uvnitř nakreslené pánve
        if (t.object.sprite === 'pan') {
          for (const k of ['cx', 'cy', 'rx', 'ry'] as const) expect(t.object.area?.[k]).toBeCloseTo(PAN.area[k], 2);
        }
      }
    }
  });

  it('barevné výřezy částic leží uvnitř textury (Canvas renderer neumí tint)', () => {
    for (const def of Object.values(ART)) {
      for (const [x, y, w, h] of Object.values(def.frames ?? {})) {
        expect(x + w).toBeLessThanOrEqual(def.w);
        expect(y + h).toBeLessThanOrEqual(def.h);
      }
    }
  });

  it('míchání barev vrací hex, který jde míchat znovu', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix(mix('#ff0000', '#0000ff', 0.5), '#ffffff', 0)).toBe('#800080');
  });
});
