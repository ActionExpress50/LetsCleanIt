import { describe, expect, it } from 'vitest';
import { HOUSE, ROOMS } from '../../src/data/rooms';
import { validateHouse, validateRoom } from '../../src/core/validate';
import type { RoomDef } from '../../src/data/types';

describe('herní data', () => {
  for (const room of Object.values(ROOMS)) {
    it(`místnost ${room.id} je platná`, () => {
      expect(validateRoom(room)).toEqual([]);
    });
  }

  it('mapa domu je platná', () => {
    expect(validateHouse(HOUSE, ROOMS)).toEqual([]);
  });

  it('MVP kuchyň pokrývá drag, scrub a sort', () => {
    expect(ROOMS.kitchen.tasks.map((t) => t.type).sort()).toEqual(['drag', 'scrub', 'sort']);
  });

  it('validátor odhalí chyby', () => {
    const broken = structuredClone(ROOMS.kitchen) as RoomDef;
    const drag = broken.tasks.find((t) => t.type === 'drag')!;
    if (drag.type === 'drag') drag.items[0].target = 'neexistuje';
    broken.tasks.push({ ...broken.tasks[0] });
    const sort = broken.tasks.find((t) => t.type === 'sort')!;
    if (sort.type === 'sort') (sort.targets[0] as { behavior: string }).behavior = 'kouzlo';
    const errors = validateRoom(broken);
    expect(errors.some((e) => e.includes('neexistující cíl'))).toBe(true);
    expect(errors.some((e) => e.includes('duplicitní'))).toBe(true);
    expect(errors.some((e) => e.includes('neznámé chování'))).toBe(true);
  });
});
