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

  it('kuchyň pokrývá drag (s druhou fází), wash a sort', () => {
    expect(ROOMS.kitchen.tasks.map((t) => t.type).sort()).toEqual(['drag', 'sort', 'wash']);
    const dw = ROOMS.kitchen.tasks.find((t) => t.id === 'dishwasher')!;
    if (dw.type !== 'drag') throw new Error('myčka má být drag');
    // všechno nádobí z myčky se po umytí uklízí dál
    expect(dw.items.every((i) => i.then)).toBe(true);
    expect(dw.then?.targets.map((t) => t.behavior ?? 'open').sort()).toEqual(['cupboard', 'drawer', 'open']);
  });

  it('validátor odhalí chyby v druhé fázi a v mytí pánve', () => {
    const broken = structuredClone(ROOMS.kitchen) as RoomDef;
    const dw = broken.tasks.find((t) => t.id === 'dishwasher')!;
    if (dw.type === 'drag') {
      dw.items[0].then = 'neexistuje';
      dw.items[1].sound = 'fanfára' as never;
      dw.then!.targets[0].behavior = 'kouzlo' as never;
      dw.then!.sound = 'cink' as never;
    }
    const pan = broken.tasks.find((t) => t.type === 'wash')!;
    if (pan.type === 'wash') {
      pan.rinse.spout.y = 900;
      pan.dry.tool.origin = [2, 0];
      pan.store.target.slots = [];
    }
    const errors = validateRoom(broken);
    expect(errors.some((e) => e.includes('neexistující cíl neexistuje'))).toBe(true);
    expect(errors.some((e) => e.includes('plate2 má neznámý zvuk fanfára'))).toBe(true);
    expect(errors.some((e) => e.includes('neznámý zvuk cink'))).toBe(true);
    expect(errors.some((e) => e.includes('neznámé chování kouzlo'))).toBe(true);
    expect(errors.some((e) => e.includes('kohoutek'))).toBe(true);
    expect(errors.some((e) => e.includes('origin'))).toBe(true);
    expect(errors.some((e) => e.includes('nemá místo'))).toBe(true);
  });

  it('obývák pokrývá cover, sort, drag, scrub a flatten', () => {
    expect([...new Set(ROOMS.livingroom.tasks.map((t) => t.type))].sort()).toEqual(['cover', 'drag', 'flatten', 'scrub', 'sort']);
  });

  it('vysavač v obýváku čeká na hračky, polštáře a narovnaný koberec', () => {
    const vacuum = ROOMS.livingroom.tasks.find((t) => t.id === 'vacuum')!;
    expect(vacuum.after).toEqual(['toys', 'pillows', 'rug']);
  });

  it('validátor odhalí čekání na neexistující nebo pozdější úkol', () => {
    const broken = structuredClone(ROOMS.livingroom) as RoomDef;
    broken.tasks[0].after = ['vacuum'];
    broken.tasks[1].after = ['kouzlo'];
    const errors = validateRoom(broken);
    expect(errors.filter((e) => e.includes('after míří'))).toHaveLength(2);
  });

  it('validátor odhalí chyby v obýváku (místa na gauči, nástroj)', () => {
    const broken = structuredClone(ROOMS.livingroom) as RoomDef;
    const pillows = broken.tasks.find((t) => t.id === 'pillows')!;
    if (pillows.type === 'drag') pillows.targets[0].slots = [{ x: 2000, y: 450 }];
    const vacuum = broken.tasks.find((t) => t.type === 'cover')!;
    if (vacuum.type === 'cover') vacuum.tool.origin = [0.5, 3];
    const errors = validateRoom(broken);
    expect(errors.some((e) => e.includes('míst pro 3'))).toBe(true);
    expect(errors.some((e) => e.includes('mimo cíl sofa'))).toBe(true);
    expect(errors.some((e) => e.includes('origin'))).toBe(true);
  });

  it('koupelna pokrývá hold, drag a scrub; kachničky čekají na napuštěnou vanu', () => {
    expect([...new Set(ROOMS.bathroom.tasks.map((t) => t.type))].sort()).toEqual(['drag', 'hold', 'scrub']);
    expect(ROOMS.bathroom.tasks.find((t) => t.id === 'ducks')!.after).toEqual(['bath']);
  });

  it('validátor odhalí chyby v hold (čas, ovládání i nástroj, plnění)', () => {
    const broken = structuredClone(ROOMS.bathroom) as RoomDef;
    const bath = broken.tasks.find((t) => t.type === 'hold')!;
    if (bath.type === 'hold') {
      bath.ms = 100;
      bath.tool = { sprite: 'sponge', x: 100, y: 100 };
      bath.spots[0].fill = 'kouzlo' as never;
      bath.control!.w = 20;
    }
    const errors = validateRoom(broken);
    expect(errors.some((e) => e.includes('ms musí'))).toBe(true);
    expect(errors.some((e) => e.includes('buď control, nebo tool'))).toBe(true);
    expect(errors.some((e) => e.includes('neznámé plnění'))).toBe(true);
    expect(errors.some((e) => e.includes('ovládání je menší'))).toBe(true);
  });

  it('dětský pokoj: postel se stele popořadě (sequence), oblečení do skříně se dvěma místy', () => {
    const types = ROOMS.kidsroom.tasks.map((t) => t.type);
    expect([...new Set(types)].sort()).toEqual(['drag', 'scrub', 'sequence']);
    const clothes = ROOMS.kidsroom.tasks.find((t) => t.id === 'clothes')!;
    if (clothes.type !== 'drag') throw new Error('oblečení má být drag');
    expect(clothes.targets[0].behavior).toBe('cupboard');
    expect(clothes.targets[0].zones!.map((z) => z.id)).toEqual(['rod', 'shelf']);
  });

  it('validace: místo pro konkrétní předmět a krok jen v sequence', () => {
    const broken = structuredClone(ROOMS.kidsroom) as RoomDef;
    const bed = broken.tasks.find((t) => t.id === 'bed')!;
    const books = broken.tasks.find((t) => t.id === 'books')!;
    if (bed.type !== 'sequence' || books.type !== 'drag') throw new Error('špatné typy');
    bed.targets[0].slots![0].item = 'teddy';
    books.items[0].step = 1;
    const errors = validateRoom(broken);
    expect(errors.some((e) => e.includes('místo pro teddy'))).toBe(true);
    expect(errors.some((e) => e.includes('step patří jen'))).toBe(true);
  });

  it('prádelna: prášek (hold s nástrojem), pračka s druhou fází na šňůru, ponožky, žehlení', () => {
    const types = ROOMS.laundry.tasks.map((t) => t.type);
    expect(types).toEqual(['hold', 'drag', 'sort', 'cover']);
    const wash = ROOMS.laundry.tasks.find((t) => t.id === 'wash')!;
    if (wash.type !== 'drag') throw new Error('praní má být drag');
    // prádlo jde do pračky i před práškem, prát se začne až s práškem
    expect(wash.after).toBeUndefined();
    expect(wash.finishAfter).toEqual(['powder']);
    expect(wash.waitVoice?.text).toBeTruthy();
    const powder = ROOMS.laundry.tasks.find((t) => t.id === 'powder')!;
    if (powder.type !== 'hold') throw new Error('prášek má být hold');
    expect(powder.spots[0].close).toBe(true);
    expect(wash.targets[0].behavior).toBe('washer');
    expect(wash.then!.targets[0].slots!.length).toBe(wash.items.length);
  });

  it('garáž: hadice (hold s nástrojem a hadicí), auto až po opláchnutí, louže, pumpička, nářadí, zametání', () => {
    const types = ROOMS.garage.tasks.map((t) => t.type);
    expect(types).toEqual(['hold', 'scrub', 'hold', 'sort', 'cover', 'cover']);
    const car = ROOMS.garage.tasks.find((t) => t.id === 'car')!;
    expect(car.after).toEqual(['rinse']);
    const rinse = ROOMS.garage.tasks.find((t) => t.id === 'rinse')!;
    if (rinse.type !== 'hold') throw new Error('oplach má být hold');
    expect(rinse.spots.every((s) => s.fill === 'clear')).toBe(true);
  });

  it('validátor odhalí finishAfter na neexistující úkol', () => {
    const broken = structuredClone(ROOMS.laundry) as RoomDef;
    broken.tasks.find((t) => t.id === 'wash')!.finishAfter = ['soap'];
    expect(validateRoom(broken).some((e) => e.includes('finishAfter míří na soap'))).toBe(true);
  });

  it('validátor odhalí hadičku bez ventilku a louže po neexistujícím úkolu', () => {
    const broken = structuredClone(ROOMS.garage) as RoomDef;
    const pump = broken.tasks.find((t) => t.id === 'pump')!;
    if (pump.type === 'hold') delete pump.spots[1].valve;
    const puddles = broken.tasks.find((t) => t.id === 'puddles')!;
    if (puddles.type === 'cover') puddles.appearAfter = 'shower';
    const errors = validateRoom(broken);
    expect(errors.some((e) => e.includes('ventilek'))).toBe(true);
    expect(errors.some((e) => e.includes('appearAfter míří na shower'))).toBe(true);
  });

  it('validátor odhalí hadici bez nástroje', () => {
    const broken = structuredClone(ROOMS.garage) as RoomDef;
    const pump = broken.tasks.find((t) => t.id === 'pump')!;
    if (pump.type === 'hold') pump.hose = { x: 10, y: 10, dx: 0, dy: 0 };
    expect(validateRoom(broken).some((e) => e.includes('hadice potřebuje'))).toBe(true);
  });

  it('zahrada: konev (hold s nástrojem), sklizeň do dvou nádob, listí hráběmi, králíček počítá mrkvičky', () => {
    const types = ROOMS.garden.tasks.map((t) => t.type);
    expect(types).toEqual(['hold', 'sort', 'cover', 'count']);
    const rabbit = ROOMS.garden.tasks.find((t) => t.id === 'rabbit')!;
    if (rabbit.type !== 'count') throw new Error('králíček má být count');
    expect(rabbit.count).toBe(3);
    expect(rabbit.items.length).toBeGreaterThan(rabbit.count!);
    expect(rabbit.targets[0].behavior).toBe('eat');
  });

  it('podkroví: pavoučci ven dřív, než se ometou pavučiny; shora dolů, nic se nečistí pod věcmi', () => {
    const types = ROOMS.attic.tasks.map((t) => t.type);
    expect(types).toEqual(['drag', 'hold', 'sort', 'scrub', 'scrub', 'cover']);
    const byId = (id: string) => ROOMS.attic.tasks.find((t) => t.id === id)!;
    expect(byId('webs').after).toEqual(['spiders']);
    expect(byId('rug').after).toEqual(['webs', 'stuff']);
    expect(byId('table').after).toEqual(['stuff']);
    // prach na víku truhly je vidět (a jde smést), až když se truhla zavře
    const chest = byId('chest');
    expect(chest.after).toEqual(['stuff']);
    expect(chest.type === 'scrub' && chest.appearAfter).toBe('stuff');
    // podkroví je poslední místnost: odemkne se po zahradě
    expect(HOUSE.rooms.at(-1)!.id).toBe('attic');
    expect(HOUSE.rooms.find((r) => r.id === 'attic')!.unlockAfter).toBe('garden');
  });

  it('validátor odhalí ometání bez nástroje', () => {
    const broken = structuredClone(ROOMS.garage) as RoomDef;
    const pump = broken.tasks.find((t) => t.id === 'pump')!;
    if (pump.type === 'hold') pump.rub = true;
    expect(validateRoom(broken).some((e) => e.includes('rub'))).toBe(true);
  });

  it('validátor odhalí appearAfter na neexistující úkol i u scrub', () => {
    const broken = structuredClone(ROOMS.attic) as RoomDef;
    const chest = broken.tasks.find((t) => t.id === 'chest')!;
    if (chest.type === 'scrub') chest.appearAfter = 'nic';
    expect(validateRoom(broken).some((e) => e.includes('appearAfter'))).toBe(true);
  });

  it('validátor odhalí count bez čeho počítat', () => {
    const broken = structuredClone(ROOMS.garden) as RoomDef;
    const rabbit = broken.tasks.find((t) => t.type === 'count')!;
    if (rabbit.type === 'count') rabbit.count = rabbit.items.length;
    expect(validateRoom(broken).some((e) => e.includes('count potřebuje'))).toBe(true);
    const drag = broken.tasks.find((t) => t.type === 'sort')!;
    if (drag.type === 'sort') drag.count = 2;
    expect(validateRoom(broken).some((e) => e.includes('count patří jen'))).toBe(true);
  });

  it('validátor odhalí sequence s jediným krokem', () => {
    const broken = structuredClone(ROOMS.kidsroom) as RoomDef;
    const bed = broken.tasks.find((t) => t.type === 'sequence')!;
    if (bed.type === 'sequence') bed.items = bed.items.slice(0, 1);
    expect(validateRoom(broken).some((e) => e.includes('sequence potřebuje'))).toBe(true);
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
