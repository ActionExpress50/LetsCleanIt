import { describe, expect, it } from 'vitest';
import { ROOMS } from '../../src/data/rooms';
import { ART } from '../../src/art/all';
import { KITCHEN_CLOCK, KITCHEN_PICTURE, KITCHEN_WINDOW, SILL_FLOWER } from '../../src/art/backdrops';
import { mix } from '../../src/art/paint';
import { isDragTask } from '../../src/data/types';
import { CUPBOARD, CUP_RAIL, DRAWER, DW_ZONES, KITCHEN, PAN, PAN_HANG, TOWEL, WALL_HOOKS } from '../../src/art/kitchen';
import { BOX_RIM, LIVINGROOM } from '../../src/art/livingroom';
import { BATHROOM, MUG_RIM, SHAMPOO_BASE, TOILET_BOWL, TOWEL_HANG } from '../../src/art/bathroom';
import { CRAYON_RIM, KIDSROOM } from '../../src/art/kidsroom';
import { HANG, LAUNDRY, WASHER_DRUM, ropeY } from '../../src/art/laundry';
import { BROOM_SIZE, GARAGE, TOOL_SIZE } from '../../src/art/garage';
import { ATTIC, CHEST_HINGE, CHEST_LID_HINGE, DUSTER, SMETAK, SPIDER_HANG, SPIDER_SEATS } from '../../src/art/attic';
import { BASKET_RIM, FLOWER, FLOWER_STEPS, GARDEN, RABBIT_PAD, WET_SOIL } from '../../src/art/garden';

// Moduly s kresbou nepotřebují Phaser ani plátno, dají se proto zkontrolovat v Node (src/art/all.ts).

describe('grafika', () => {
  for (const room of Object.values(ROOMS)) {
    it(`místnost ${room.id} má nakreslené všechny obrázky`, () => {
      const used = new Set<string>(room.decor.map((d) => d.sprite));
      for (const t of room.tasks) {
        used.add(t.icon);
        if (isDragTask(t)) {
          t.targets.forEach((x) => used.add(x.sprite));
          t.then?.targets.forEach((x) => used.add(x.sprite));
          t.items.forEach((x) => used.add(x.sprite));
          t.items.forEach((x) => x.placedSprite && used.add(x.placedSprite));
          t.items.forEach((x) => x.thenSprite && used.add(x.thenSprite));
        }
        if (t.type === 'hold') {
          for (const s of t.spots) {
            used.add(s.sprite);
            if (s.done) used.add(s.done);
          }
          if (t.control) {
            used.add(t.control.sprite);
            if (t.control.part) used.add(t.control.part);
          }
          if (t.tool) used.add(t.tool.sprite);
          if (t.stream) used.add(t.stream.sprite);
        }
        if (t.type === 'scrub' || t.type === 'wash') {
          used.add(t.object.sprite);
          used.add(t.dirt ?? 'grime');
        }
        if (t.type === 'wash') {
          // umytá, utřená a pověšená pánev; pěna s bylinkami, kapky, voda; utěrka a obrys na háčku
          for (const k of ['_clean', '_hang']) used.add(t.object.sprite + k);
          for (const k of ['herbs', 'drops', 'water', t.dry.tool.sprite, t.store.target.sprite]) used.add(k);
        }
        if (t.type === 'cover') {
          used.add(t.object.sprite);
          used.add(`${t.object.sprite}_dirt`);
          used.add(t.crumbSprite ?? 'crumbs');
        }
        if ((t.type === 'scrub' || t.type === 'cover' || t.type === 'wash') && t.tool) used.add(t.tool.sprite);
        if (t.type === 'flatten') {
          used.add(t.flap.sprite);
          used.add(t.under);
        }
      }
      expect([...used].filter((k) => !ART[k])).toEqual([]);
      expect(ART[`room_${room.id}`]).toBeDefined();
    });
  }

  it('cíle s víkem a spotřebiče mají kresby pro animaci', () => {
    for (const room of Object.values(ROOMS)) {
      for (const t of room.tasks) {
        if (!isDragTask(t)) continue;
        for (const target of [...t.targets, ...(t.then?.targets ?? [])]) {
          const need =
            target.behavior === 'lid' ? ['_lid', '_inside']
              : target.behavior === 'appliance' ? ['_door']
                : target.behavior === 'washer' ? ['_door', '_swirl']
                  : target.behavior === 'eat' ? ['_munch']
                : target.behavior === 'box' || target.behavior === 'drawer' ? ['_inside']
                  : target.behavior === 'cupboard' ? ['_door', '_door_in'] : [];
          expect(need.map((n) => target.sprite + n).filter((k) => !ART[k])).toEqual([]);
          // ze spotřebiče vyjde čisté nádobí (prádlo…)
          if (target.behavior === 'appliance' || target.behavior === 'washer') {
            const ids = new Set([target.id, ...(target.zones ?? []).map((z) => z.id)]);
            const inside = t.items.filter((i) => ids.has(i.target)).map((i) => `${i.sprite}_clean`);
            expect(inside.filter((k) => !ART[k])).toEqual([]);
          }
        }
      }
    }
    expect(['led', 'dw_progress'].filter((k) => !ART[k])).toEqual([]);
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

  it('ručičky hodin sedí na ciferníku v pozadí kuchyně', () => {
    const pin = ROOMS.kitchen.decor.find((d) => d.sprite === 'clock_pin')!;
    expect([pin.x, pin.y]).toEqual([KITCHEN_CLOCK.x, KITCHEN_CLOCK.y]);
    expect(['clock_hour', 'clock_minute'].filter((k) => !ART[k])).toEqual([]);
  });

  it('kytička na parapetu a vítr za oknem sedí s kresbou okna', () => {
    const flower = ROOMS.kitchen.decor.find((d) => d.sprite === 'flower_pot')!;
    expect([flower.x, flower.y]).toEqual([SILL_FLOWER.x, SILL_FLOWER.base]);
    const win = ROOMS.kitchen.decor.find((d) => d.sprite === 'wind_leaf')!;
    const W = KITCHEN_WINDOW;
    expect([win.x, win.y]).toEqual([W.x + W.w / 2, W.y + W.h / 2]);
    // okno je nad dřezem
    expect(Math.abs(W.x + W.w / 2 - (KITCHEN.sink.x + KITCHEN.sink.w / 2))).toBeLessThanOrEqual(1);
    expect(['flower_stem', 'flower_petal', 'flower_center'].filter((k) => !ART[k])).toEqual([]);
  });

  it('obrázek na zdi: sluníčko a domeček sedí v rámečku z pozadí', () => {
    const pic = ROOMS.kitchen.decor.find((d) => d.sprite === 'pic_sun')!;
    expect([pic.x, pic.y]).toEqual([KITCHEN_PICTURE.x, KITCHEN_PICTURE.y]);
    expect(['pic_sun_smile', 'pic_roof', 'pic_wall', 'pic_door'].filter((k) => !ART[k])).toEqual([]);
  });

  it('skříňka, šuplík, věšáček a háček na pánev v datech sedí s kresbou', () => {
    const dw = ROOMS.kitchen.tasks.find((t) => t.id === 'dishwasher')!;
    const pan = ROOMS.kitchen.tasks.find((t) => t.id === 'pan')!;
    if (dw.type !== 'drag' || pan.type !== 'wash') throw new Error('špatné typy úkolů');
    const byId = (id: string) => dw.then!.targets.find((t) => t.id === id)!;
    const at = (o: { x: number; y: number; w: number; h: number }) => [o.x, o.y, o.w, o.h];
    const c = CUPBOARD;
    expect(at(byId('cupboard'))).toEqual([c.x + c.w / 2, c.y + c.h / 2, c.w, c.h]);
    // šuplík: horní hrana cíle = horní hrana čela, vnitřek má hloubku kresby
    const d = byId('drawer');
    expect([d.x, d.y - d.h / 2, d.w, d.h]).toEqual([DRAWER.x + DRAWER.w / 2, DRAWER.y, DRAWER.w, DRAWER.depth]);
    // hrnky visí na háčcích lišty
    const rail = byId('cup_rail');
    expect(rail.x).toBe(CUP_RAIL.x);
    for (const s of rail.slots!) expect(CUP_RAIL.hooks.some((h) => Math.abs(h - s.x) <= 4)).toBe(true);
    // pánev visí otvorem v rukojeti na háčku, utěrka poutkem na vedlejším
    const slot = pan.store.target.slots![0];
    expect(slot.x).toBe(WALL_HOOKS.pan);
    expect(Math.abs(slot.y - PAN_HANG.h / 2 + PAN_HANG.hole.y - WALL_HOOKS.tip)).toBeLessThanOrEqual(6);
    const towel = pan.dry.tool;
    const [ox, oy] = towel.origin ?? [0.5, 0.5];
    expect(towel.x - TOWEL.w * ox + TOWEL.loop.x).toBe(WALL_HOOKS.towel);
    expect(Math.abs(towel.y - TOWEL.h * oy + TOWEL.loop.y + 8 - WALL_HOOKS.tip)).toBeLessThanOrEqual(6);
    // voda teče z kohoutku do dřezu
    const s = KITCHEN.sink;
    expect(Math.abs(pan.rinse.sink.x - (s.x + s.w / 2))).toBeLessThanOrEqual(2);
  });

  it('obývák v datech sedí s kresbou (gauč, koberec, televize)', () => {
    const room = ROOMS.livingroom;
    const pillows = room.tasks.find((t) => t.id === 'pillows')!;
    const vacuum = room.tasks.find((t) => t.id === 'vacuum')!;
    const dust = room.tasks.find((t) => t.id === 'dust')!;
    if (pillows.type !== 'drag' || vacuum.type !== 'cover' || dust.type !== 'scrub') throw new Error('špatné typy úkolů');
    const sofa = pillows.targets[0];
    const at = (o: { x: number; y: number; w: number; h: number }) => [o.x, o.y, o.w, o.h];
    expect(at(sofa)).toEqual(at(LIVINGROOM.sofa));
    expect(at(vacuum.object)).toEqual(at(LIVINGROOM.rug));
    expect(at(dust.object)).toEqual(at(LIVINGROOM.tv));
    for (const k of ['cx', 'cy', 'rx', 'ry'] as const) expect(dust.object.area?.[k]).toBeCloseTo(LIVINGROOM.tvDust[k], 2);
    // televize stojí na skříňce
    const c = LIVINGROOM.cabinet;
    expect(LIVINGROOM.tv.y + LIVINGROOM.tv.h / 2).toBeCloseTo(c.y, -1);
    expect(LIVINGROOM.tv.x).toBeGreaterThan(c.x);
    expect(LIVINGROOM.tv.x).toBeLessThan(c.x + c.w);
  });

  it('obývák: skříňka pro ovladač a shrnutý konec koberce sedí s kresbou', () => {
    const room = ROOMS.livingroom;
    const remote = room.tasks.find((t) => t.id === 'remote')!;
    const rug = room.tasks.find((t) => t.id === 'rug')!;
    if (remote.type !== 'drag' || rug.type !== 'flatten') throw new Error('špatné typy úkolů');
    const cab = remote.targets[0];
    const sp = LIVINGROOM.cabinetSprite;
    expect([cab.x, cab.y]).toEqual([sp.x, sp.y]);
    expect([ART.cabinet.w, ART.cabinet.h]).toEqual([sp.w, sp.h]);
    // ovladač leží na horní desce skříňky
    expect(Math.abs((cab.slots?.[0].y ?? 0) - LIVINGROOM.cabinet.y)).toBeLessThan(10);
    // přehyb je na koberci a přeložený kus i podlaha pod ním mají výšku koberce
    const f = LIVINGROOM.rugFold;
    expect([rug.flap.x, rug.flap.y]).toEqual([f.hinge, LIVINGROOM.rug.y]);
    expect(f.hinge).toBeLessThan(LIVINGROOM.rug.x + LIVINGROOM.rug.w / 2);
    expect([ART.rug_flap.h, ART.rug_under.h]).toEqual([LIVINGROOM.rug.h, LIVINGROOM.rug.h]);
    // podlaha zakryje celý konec koberce až po třásně
    expect(f.hinge + f.underW).toBeGreaterThanOrEqual(LIVINGROOM.rug.x + LIVINGROOM.rug.w / 2);
  });

  it('koupelna v datech sedí s kresbou (vana, voda, kohoutek, věšák, kelímek, umyvadlo)', () => {
    const room = ROOMS.bathroom;
    const byId = (id: string) => room.tasks.find((t) => t.id === id)!;
    const bath = byId('bath');
    const ducks = byId('ducks');
    const towels = byId('towels');
    const brushes = byId('brushes');
    const sink = byId('sink');
    if (bath.type !== 'hold' || ducks.type !== 'drag' || towels.type !== 'drag' || brushes.type !== 'drag' || sink.type !== 'scrub') {
      throw new Error('špatné typy úkolů');
    }
    const at = (o: { x: number; y: number; w: number; h: number }) => [o.x, o.y, o.w, o.h];
    const B = BATHROOM;
    // kachničky plavou ve vaně, voda je přesně v otvoru vany
    expect(at(ducks.targets[0])).toEqual(at(B.tub));
    const hole = B.tubHole;
    const water = bath.spots[0];
    expect(at(water)).toEqual([B.tub.x - B.tub.w / 2 + hole.x + hole.w / 2, B.tub.y - B.tub.h / 2 + hole.y + hole.h / 2, hole.w, hole.h]);
    expect([ART.bath_water.w, ART.bath_water.h]).toEqual([hole.w, hole.h]);
    // voda je za přední stěnou vany, kachničky mezi vodou a stěnou
    for (const s of ducks.targets[0].slots!) {
      expect(s.depth).toBeGreaterThan(water.depth!);
      expect(s.depth).toBeLessThan(5);
    }
    // kohoutek: voda teče z hubice do vany
    expect([bath.control!.x, bath.control!.y]).toEqual([B.tap.x, B.tap.y]);
    expect([bath.stream!.x, bath.stream!.y]).toEqual([B.tap.x + B.spout.dx, B.tap.y + B.spout.dy]);
    expect(bath.stream!.x).toBeGreaterThan(B.tub.x - B.tub.w / 2 + hole.x);
    // ručníky visí poutkem na kolíčcích věšáku
    expect(at(towels.targets[0])).toEqual(at(B.rail));
    for (const s of towels.targets[0].slots!) {
      expect(B.rail.pegs).toContain(s.x);
      expect(Math.abs(s.y - TOWEL_HANG.h / 2 + TOWEL_HANG.loop.y - B.rail.tip)).toBeLessThanOrEqual(6);
    }
    // kelímek stojí na poličce a kartáčky v něm zapadnou jako hračky do krabice
    const mug = brushes.targets[0];
    expect(at(mug)).toEqual(at(B.mug));
    expect(Math.abs(mug.y + mug.h / 2 - B.shelf.y)).toBeLessThanOrEqual(6);
    expect(MUG_RIM).toBe(BOX_RIM);
    // umyvadlo a pasta na něm
    expect(at(sink.object)).toEqual(at(B.sink));
    for (const k of ['cx', 'cy', 'rx', 'ry'] as const) expect(sink.object.area?.[k]).toBeCloseTo(B.sinkArea[k], 2);
    const toilet = room.decor.find((d) => d.sprite === 'toilet')!;
    expect([toilet.x, toilet.y]).toEqual([B.toilet.x, B.toilet.y]);
    // baterie: kohouty (teplá, studená) sedí na růžicích v kresbě
    expect(bath.control!.parts!.map((p) => [p.sprite, p.dx, p.dy])).toEqual(B.knobs.map((k) => [k.sprite, k.dx, k.dy]));
    // šampony stojí na zadním okraji vany, před otvorem (okraj je nepřekryje, nepadají do vody)
    const tubTop = B.tub.y - B.tub.h / 2;
    expect(SHAMPOO_BASE).toBeGreaterThan(tubTop + 14);
    expect(SHAMPOO_BASE).toBeLessThanOrEqual(tubTop + hole.y);
    // záchod: gel i drhnutí leží přesně na výřezu prkénka a mísy v kresbě záchodu
    const gel = byId('toilet_gel');
    const scrub = byId('toilet_brush');
    if (gel.type !== 'hold' || scrub.type !== 'scrub') throw new Error('špatné typy úkolů záchodu');
    const bowlY = B.toilet.y - B.toilet.h / 2 + TOILET_BOWL.top + TOILET_BOWL.h / 2;
    expect(at(scrub.object)).toEqual([B.toilet.x, bowlY, B.toilet.w, TOILET_BOWL.h]);
    expect([ART.toilet_bowl.w, ART.toilet_bowl.h]).toEqual([B.toilet.w, TOILET_BOWL.h]);
    expect([gel.spots[0].x, gel.spots[0].y]).toEqual([B.toilet.x, bowlY]);
    expect(gel.spots[0].id).toBe('toilet_gel');
    // gel je nad mísou (15), ale pod šmouhami (16), ať se šmouhy drhnou z gelu
    expect(gel.spots[0].depth).toBeGreaterThan(15);
    expect(gel.spots[0].depth! + 0.1).toBeLessThan(16);
    expect(scrub.after).toEqual(['toilet_gel']);
    // štětka stojí ve stojánku
    const holder = room.decor.find((d) => d.sprite === 'brush_holder')!;
    expect(Math.abs(scrub.tool!.x - holder.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(scrub.tool!.y - holder.y)).toBeLessThanOrEqual(10);
  });

  it('dětský pokoj v datech sedí s kresbou (postel, polička, skříň, krabička, lampička)', () => {
    const room = ROOMS.kidsroom;
    const byId = (id: string) => room.tasks.find((t) => t.id === id)!;
    const bed = byId('bed');
    const books = byId('books');
    const clothes = byId('clothes');
    const crayons = byId('crayons');
    const wall = byId('wall');
    if (!isDragTask(bed) || !isDragTask(books) || !isDragTask(clothes) || !isDragTask(crayons) || wall.type !== 'scrub') {
      throw new Error('špatné typy úkolů');
    }
    const K = KIDSROOM;
    const at = (o: { x: number; y: number; w: number; h: number }) => [o.x, o.y, o.w, o.h];
    // postel: prostěradlo, polštář, peřina a zajíček na svých místech, popořadě nad sebou
    expect(at(bed.targets[0])).toEqual(at(K.bed));
    const order = ['sheet', 'pillow', 'duvet', 'bunny'] as const;
    bed.targets[0].slots!.forEach((s, i) => {
      expect([s.x, s.y]).toEqual([K.bedSlots[order[i]].x, K.bedSlots[order[i]].y]);
      if (i) expect(s.depth).toBeGreaterThan(bed.targets[0].slots![i - 1].depth!);
    });
    expect(bed.items.map((i) => i.id)).toEqual([...order]);
    // každé místo patří jednomu předmětu: polštář a peřina jdou v libovolném pořadí (stejný krok)
    expect(bed.targets[0].slots!.map((s) => s.item)).toEqual([...order]);
    expect(bed.items.map((i) => i.step)).toEqual([0, 1, 1, 2]);
    // zajíček je zachumlaný: je nad peřinou a kreslí si přehnutý kraj peřiny přes tělíčko
    expect(bed.items.find((i) => i.id === 'bunny')!.placedSprite).toBe('bunny_sleep');
    expect(bed.items.find((i) => i.id === 'pillow')!.placedSprite).toBe('bed_pillow_on');
    // prostěradlo leží na matraci
    const m = K.mattress;
    expect(Math.abs(K.bedSlots.sheet.y - (K.bed.y - K.bed.h / 2 + m.y + m.h / 2))).toBeLessThanOrEqual(6);
    // knížky stojí na desce poličky
    const shelf = books.targets[0];
    expect(at(shelf)).toEqual(at(K.shelf));
    shelf.slots!.forEach((s, i) => {
      expect(s.x).toBe(K.books.xs[i]);
      expect(s.y + ART.book_red_spine.h / 2).toBe(K.books.bottom);
    });
    // skříň: šaty visí z tyče, složené věci leží na polici
    const wr = clothes.targets[0];
    expect(at(wr)).toEqual(at(K.wardrobe));
    expect([ART.wardrobe.w, ART.wardrobe.h]).toEqual([K.wardrobe.w + 6, K.wardrobe.h + 6]);
    const top = K.wardrobe.y - (K.wardrobe.h + 6) / 2;
    const rod = wr.zones!.find((z) => z.id === 'rod')!;
    const ledge = wr.zones!.find((z) => z.id === 'shelf')!;
    expect(Math.abs(rod.y - rod.h / 2 - (top + K.rod))).toBeLessThanOrEqual(4);
    expect(Math.abs(ledge.y + ledge.h / 2 - (top + K.wardrobeShelf))).toBeLessThanOrEqual(4);
    expect(rod.y + rod.h / 2).toBeLessThanOrEqual(ledge.y - ledge.h / 2);
    // pastelky do krabičky na stolku
    expect(at(crayons.targets[0])).toEqual(at(K.crayonBox));
    expect(CRAYON_RIM).toBe(BOX_RIM);
    expect(Math.abs(K.crayonBox.y + K.crayonBox.h / 2 - (K.table.y - K.table.h / 2))).toBeLessThanOrEqual(10);
    expect(at(wall.object)).toEqual(at(K.scribble));
    const lamp = room.decor.find((d) => d.sprite === 'nightlamp')!;
    expect([lamp.x, lamp.y]).toEqual([K.lamp.x, K.lamp.y]);
    // živé věci: raketka a květináček stojí na desce poličky, obrázek leží na stolku
    const deco = (sprite: string) => room.decor.find((d) => d.sprite === sprite)!;
    expect([deco('kr_rocket').x, deco('kr_rocket').y]).toEqual([K.rocket.x, K.rocket.y]);
    expect([deco('kr_pot').x, deco('kr_pot').y]).toEqual([K.pot.x, K.pot.y]);
    expect(K.rocket.y).toBe(K.books.bottom);
    expect(K.pot.y).toBe(K.books.bottom);
    expect(Math.abs(K.paper.y - (K.table.y - K.table.h / 2))).toBeLessThanOrEqual(4);
    // vlaječky visí před oknem
    expect(room.decor.findIndex((d) => d.sprite === 'kr_bunting')).toBeGreaterThan(room.decor.findIndex((d) => d.sprite === 'kr_rainbow'));
  });

  it('prádelna v datech sedí s kresbou (pračka, šňůra, lavička, žehlicí prkno)', () => {
    const room = ROOMS.laundry;
    const byId = (id: string) => room.tasks.find((t) => t.id === id)!;
    const powder = byId('powder');
    const wash = byId('wash');
    const socks = byId('socks');
    const iron = byId('iron');
    if (powder.type !== 'hold' || !isDragTask(wash) || !isDragTask(socks) || iron.type !== 'cover') {
      throw new Error('špatné typy úkolů');
    }
    const L = LAUNDRY;
    const at = (o: { x: number; y: number; w: number; h: number }) => [o.x, o.y, o.w, o.h];
    // pračka: cíl = kresba, šuplík na prášek leží na místě zavřeného šuplíku
    const washer = wash.targets[0];
    expect(at(washer)).toEqual(at(L.washer));
    expect([ART.washer.w, ART.washer.h]).toEqual([L.washer.w, L.washer.h]);
    expect(ART.washer_door.w).toBe(WASHER_DRUM.door);
    expect(ART.washer_swirl.w).toBeLessThanOrEqual(2 * WASHER_DRUM.r);
    const drawer = powder.spots[0];
    expect([drawer.x, drawer.y]).toEqual([L.drawer.x, L.drawer.y]);
    // krabice prášku stojí na poličce (spodek krabice = deska poličky)
    const box = ART[powder.tool!.sprite];
    const [, oy] = powder.tool!.origin!;
    expect(Math.abs(powder.tool!.y + box.h * (1 - oy) - (L.shelf.y + 4))).toBeLessThanOrEqual(6);
    // vyprané prádlo visí kolíčky na šňůře
    const line = wash.then!.targets[0];
    expect(at(line)).toEqual(at(L.line));
    line.slots!.forEach((s, i) => {
      expect(s.x).toBe(L.linePegs[i]);
      const pegs = s.y - HANG.h / 2 + 14;
      expect(Math.abs(pegs - ropeY(s.x))).toBeLessThanOrEqual(3);
    });
    expect(wash.items.every((i) => i.then === 'line' && i.thenSprite === `${i.sprite}_hang`)).toBe(true);
    // ponožky na lavičce: dvojice přesně přes ponožku na lavičce
    socks.targets.forEach((t, i) => {
      expect(t.x).toBe(L.socks[i]);
      expect(Math.abs(t.y + ART[t.sprite].h / 2 - (L.bench.y + 10))).toBeLessThanOrEqual(12);
      expect([t.slots![0].x - t.x, t.slots![0].y - t.y]).toEqual([8, -3]);
    });
    // košile na žehlicím prkně, žehlička na jeho konci
    expect(at(iron.object)).toEqual(at(L.shirt));
    expect([iron.tool.x, iron.tool.y]).toEqual([L.iron.x, L.iron.y]);
    const board = { l: L.board.x - L.board.w / 2, r: L.board.x + L.board.w / 2 };
    expect(L.shirt.x - L.shirt.w / 2).toBeGreaterThan(board.l + 60);
    expect(L.iron.x).toBeLessThan(board.r);
    // po žehlení: košile složená a žehlička na poličce pod oknem, prkno sklapnuté ke zdi
    const shelfTop = L.wallShelf.y;
    const onShelf = (x: number, w: number) => Math.abs(x - L.wallShelf.x) + w / 2 <= L.wallShelf.w / 2 + 4;
    expect(iron.putAway).toEqual(expect.objectContaining({ x: L.shirtFolded.x, y: L.shirtFolded.y, sprite: 'shirt_folded' }));
    expect(Math.abs(L.shirtFolded.y + L.shirtFolded.h / 2 - 4 - shelfTop)).toBeLessThanOrEqual(4);
    expect(onShelf(L.shirtFolded.x, L.shirtFolded.w)).toBe(true);
    const stow = iron.tool.stow!;
    expect([stow.x, stow.y]).toEqual([L.ironRest.x, L.ironRest.y]);
    const ironArt = ART.iron;
    expect(Math.abs(stow.y + ironArt.h * (1 - iron.tool.origin![1]) - 10 - shelfTop)).toBeLessThanOrEqual(4);
    expect(onShelf(stow.x - ironArt.w * iron.tool.origin![0] + ironArt.w / 2, ironArt.w - 8)).toBe(true);
    // košile a žehlička se na poličce nepřekrývají
    expect(L.shirtFolded.x + L.shirtFolded.w / 2).toBeLessThanOrEqual(stow.x - ironArt.w * iron.tool.origin![0] + 6);
    const boardProp = iron.props![0];
    expect([boardProp.x - ART.iron_board.w / 2, boardProp.y - ART.iron_board.h / 2]).toEqual([L.boardArt.x, L.boardArt.y]);
    expect(boardProp.putAway).toEqual(expect.objectContaining({ x: L.boardFolded.x, y: L.boardFolded.y, sprite: 'iron_board_folded' }));
    // sklapnuté prkno stojí na podlaze a nepřekrývá pračku ani okno
    expect(L.boardFolded.y + L.boardFolded.h / 2).toBeGreaterThan(L.floorSeam);
    expect(L.boardFolded.x - L.boardFolded.w / 2).toBeGreaterThan(L.washer.x + L.washer.w / 2);
    expect(L.boardFolded.x + L.boardFolded.w / 2).toBeLessThan(L.window.x - L.window.r - 7);
    // koš na prádlo: špinavé prádlo z něj kouká (střed nad okrajem koše)
    const rim = L.hamper.y - L.hamper.h / 2 + L.hamper.rim;
    const inHamper = wash.items.filter((i) => Math.abs(i.x - L.hamper.x) <= L.hamper.w / 2);
    expect(inHamper.map((i) => i.id)).toEqual(['tshirt', 'dress']);
    for (const i of inHamper) expect(i.y).toBeLessThan(rim);
    const deco = (k: string) => room.decor.find((d) => d.sprite === k)!;
    expect([deco('hamper').x, deco('hamper').y]).toEqual([L.hamper.x, L.hamper.y]);
    expect([deco('l_bottle').x, deco('l_bottle').y]).toEqual([L.bottle.x, L.bottle.y]);
    expect([deco('lw_sun').x, deco('lw_sun').y]).toEqual([L.window.x, L.window.y]);
    expect(deco('lw_lamp').x).toBe(L.lamp.x);
    const cat = room.decor.find((d) => d.sprite === 'cat_basket')!;
    expect([cat.x, cat.y]).toEqual([L.basket.x, L.basket.y]);
    expect(['cat_basket_awake', 'cat_heart', 'cat_zzz'].filter((k) => !ART[k])).toEqual([]);
  });

  it('garáž v datech sedí s kresbou (auto, bláto, kolo, pumpička, deska s obrysy, koště)', () => {
    const room = ROOMS.garage;
    const byId = (id: string) => room.tasks.find((t) => t.id === id)!;
    const rinse = byId('rinse');
    const car = byId('car');
    const pump = byId('pump');
    const tools = byId('tools');
    const sweep = byId('sweep');
    if (rinse.type !== 'hold' || car.type !== 'scrub' || pump.type !== 'hold' || !isDragTask(tools) || sweep.type !== 'cover') {
      throw new Error('špatné typy úkolů');
    }
    const G = GARAGE;
    const at = (o: { x: number; y: number; w: number; h: number }) => [o.x, o.y, o.w, o.h];
    // auto: drhne se celé, bláto leží na něm a je nad vrstvou špíny
    expect(at(car.object)).toEqual(at(G.car));
    expect([ART.car.w, ART.car.h]).toEqual([G.car.w, G.car.h]);
    // bláto na kolech kola (hadicí, hadrem se neotře), nad pneumatikou a mimo ventilek
    rinse.spots.slice(G.mud.length).forEach((s, i) => {
      expect([s.x, s.y]).toEqual([G.wheelMud[i].x, G.wheelMud[i].y]);
      expect(s.rideOn).toBe(`pump.${i === 0 ? 'front' : 'back'}`);
      expect(s.depth).toBeGreaterThan(16);
      const w = G.wheels[i];
      expect(Math.abs(s.x - w.x)).toBeLessThan(G.wheelR);
      expect(s.y + (s.h * (s.from ?? 1)) / 2).toBeLessThan(w.y + G.valve.dy - 10);
    });
    rinse.spots.slice(0, G.mud.length).forEach((s, i) => {
      expect([s.x, s.y]).toEqual([G.mud[i].x, G.mud[i].y]);
      expect(Math.abs(s.x - G.car.x)).toBeLessThan(G.car.w / 2);
      expect(Math.abs(s.y - G.car.y)).toBeLessThan(G.car.h / 2);
      expect(s.depth).toBeGreaterThan(16);
    });
    // hadice vede z navijáku k hubici, hubice visí ústím doprava (stříká zleva doprava)
    expect([rinse.tool!.x, rinse.tool!.y]).toEqual([G.nozzle.x, G.nozzle.y]);
    expect(rinse.tool!.face).toBe(-1);
    // hubice visí vzadu (za krabicí s myškou)
    expect(rinse.tool!.depth).toBeLessThan(2);
    expect(rinse.tool!.x - ART.nozzle.w).toBeGreaterThan(0);
    expect(rinse.hose!.x).toBe(G.reel.x);
    expect(Math.abs(rinse.hose!.y - (G.reel.y + G.reel.r))).toBeLessThanOrEqual(2);
    // pneumatiky na kolech, pumpička i s pístem
    // první se nafukuje zadní kolo (u pumpičky), pak se hadička přendá na přední
    expect(pump.spots.map((s) => s.x)).toEqual([G.wheels[1].x, G.wheels[0].x]);
    pump.spots.forEach((s) => {
      expect(G.wheels.some((w) => w.x === s.x && w.y === s.y)).toBe(true);
      expect(ART[s.sprite].w).toBe(2 * G.wheelR + 28);
      expect(s.valve).toEqual(G.valve);
      expect(Math.hypot(G.valve.dx, G.valve.dy)).toBeLessThan(G.wheelR);
      // splasklé kolo leží o tireSag níž a nafouknuté se zvedne na místo kola v kresbě
      expect(s.rise).toBe(G.tireSag);
    });
    expect([pump.hoseSwitch!.x, pump.hoseSwitch!.y]).toEqual([G.pumpOutlet.x, G.pumpOutlet.y]);
    expect(ART[pump.hoseSwitch!.sprite]).toBeDefined();
    // louže před autem se objeví po opláchnutí, vytírá se hadrem z kbelíku
    const puddles = byId('puddles');
    if (puddles.type !== 'cover') throw new Error('louže mají být cover');
    expect(at(puddles.object)).toEqual(at(G.puddles));
    expect(puddles.appearAfter).toBe('rinse');
    expect(puddles.after).toEqual(['rinse', 'tools']);
    // louže leží nad prachem: nejdřív vytřít (hadr smyje i prach pod vodou), pak zamést
    expect(puddles.layer).toBeGreaterThan(3);
    expect(sweep.after).toEqual(['tools', 'puddles']);
    expect(sweep.cleanedBy).toBe('puddles');
    const hook = room.decor.find((d) => d.sprite === 'broom_hook')!;
    expect([hook.x, hook.y]).toEqual([G.broomHook.x, G.broomHook.y]);
    expect(Math.abs(puddles.tool.x - G.bucket.x)).toBeLessThan(60);
    // prach po celém předním pruhu podlahy, ne pod kolem a pumpičkou
    expect(G.mess.w * G.mess.h).toBeGreaterThan(2 * 440 * 116);
    expect(sweep.shape).toBe('rect');
    const messTop = G.mess.y - G.mess.h / 2;
    for (const w of G.wheels) expect(w.y + G.wheelR + 14).toBeLessThan(messTop + 10);
    expect(G.pump.y + G.pump.h / 2).toBeLessThan(messTop + 10);
    expect(sweep.tool.sweep).toBe(true);
    expect(at(pump.control!)).toEqual(at(G.pump));
    expect(pump.control!.gauge).toEqual({ sprite: 'pump_needle', ...G.gauge });
    expect([ART.pump_handle.w, ART.pump_handle.h]).toEqual([G.pump.w, G.pump.h]);
    // obrysy na desce, nářadí se do nich vejde přesně
    for (const t of tools.targets) {
      expect([t.x, t.y]).toEqual([G.outlines[t.id], G.outlineY]);
      expect(t.slots![0]).toEqual({ x: t.x, y: t.y, scale: 1 });
      expect([ART[t.sprite].w, ART[t.sprite].h]).toEqual([TOOL_SIZE.w, TOOL_SIZE.h]);
      const bl = G.board.x - G.board.w / 2;
      expect(t.x - TOOL_SIZE.w / 2).toBeGreaterThan(bl);
      expect(t.x + TOOL_SIZE.w / 2).toBeLessThan(bl + G.board.w);
    }
    expect(tools.items.every((i) => `tool_${i.target}` === i.sprite)).toBe(true);
    // zametá se nepořádek, kde leží nářadí
    expect(at(sweep.object)).toEqual(at(G.mess));
    expect([sweep.tool.x, sweep.tool.y]).toEqual([G.broom.x, G.broom.y]);
    const radio = room.decor.find((d) => d.sprite === 'radio')!;
    expect([radio.x, radio.y]).toEqual([G.radio.x, G.radio.y]);
    expect(Math.abs(G.radio.y + ART.radio.h / 2 - G.shelf.y)).toBeLessThanOrEqual(6);
    expect(ART.music_note).toBeDefined();
    // po zametení koště visí na háčku s obrysem, houbička leží na kbelíku
    expect(sweep.tool.stow).toEqual({ x: G.broomHook.x, y: G.broomHook.y });
    expect([ART.broom.w, ART.broom.h]).toEqual([BROOM_SIZE.w, BROOM_SIZE.h]);
    expect(sweep.tool.origin).toEqual([0.5, BROOM_SIZE.originY]);
    expect(G.broomHook.y).toBeLessThan(G.floorSeam);
    const deco = (k: string) => room.decor.find((d) => d.sprite === k)!;
    expect([deco('g_bucket').x, deco('g_bucket').y]).toEqual([G.bucket.x, G.bucket.y]);
    expect(Math.abs(car.tool!.x - G.bucket.x)).toBeLessThan(60);
    expect(car.tool!.y).toBeLessThan(G.bucket.y);
    // živé věci: vrata, světla auta, zvonek, krabice s myškou
    expect([deco('g_box').x, deco('g_box').y]).toEqual([G.box.x, G.box.y]);
    expect([deco('g_bell').x, deco('g_bell').y]).toEqual([G.bell.x, G.bell.y]);
    expect([deco('car_light').x, deco('car_light').y]).toEqual([G.car.x, G.car.y]);
    expect([ART.garage_door.w, ART.garage_door.h]).toEqual([G.door.w, G.door.h]);
    expect(deco('garage_door')).toBeDefined();
    expect(['g_box_front', 'g_mouse', 'g_mouse_blink', 'g_shelf', 'honk'].filter((k) => !ART[k])).toEqual([]);
  });

  it('zahrada v datech sedí s kresbou (kytky v záhonu, ovoce, košík, králíček, listí)', () => {
    const room = ROOMS.garden;
    const byId = (id: string) => room.tasks.find((t) => t.id === id)!;
    const water = byId('water');
    const harvest = byId('harvest');
    const leaves = byId('leaves');
    const rabbit = byId('rabbit');
    if (water.type !== 'hold' || !isDragTask(harvest) || leaves.type !== 'cover' || !isDragTask(rabbit)) {
      throw new Error('špatné typy úkolů');
    }
    const G = GARDEN;
    const at = (o: { x: number; y: number; w: number; h: number }) => [o.x, o.y, o.w, o.h];
    // kytky stojí v záhonu (pata stonku v hlíně), svadlá i rozkvetlá mají stejný rozměr
    water.spots.forEach((s, i) => {
      expect([s.x, s.y]).toEqual([G.flowers[i], G.flowerY]);
      expect([ART[s.sprite].w, ART[s.sprite].h]).toEqual([FLOWER.w, FLOWER.h]);
      expect([ART[s.done!].w, ART[s.done!].h]).toEqual([FLOWER.w, FLOWER.h]);
      const foot = s.y + FLOWER.h / 2;
      expect(foot).toBeGreaterThan(G.flowerBed.y - G.flowerBed.h / 2);
      expect(foot).toBeLessThan(G.flowerBed.y + G.flowerBed.h / 2);
    });
    expect([water.tool!.x, water.tool!.y]).toEqual([G.can.x, G.can.y]);
    // jablka visí v koruně stromu, jahody rostou na záhonu
    const basket = harvest.targets.find((t) => t.id === 'basket')!;
    const bowl = harvest.targets.find((t) => t.id === 'bowl')!;
    expect(at(basket)).toEqual(at(G.basket));
    expect(at(bowl)).toEqual(at(G.bowl));
    expect(BASKET_RIM).toBe(BOX_RIM);
    for (const i of harvest.items) {
      if (i.target === 'basket') expect(Math.hypot(i.x - G.tree.x, i.y - G.tree.y)).toBeLessThan(G.tree.r - 20);
      else expect(Math.abs(i.x - G.berryBed.x)).toBeLessThan(G.berryBed.w / 2);
    }
    // listí na trávníku, hrábě vedle
    expect(at(leaves.object)).toEqual(at(G.lawn));
    expect([leaves.tool.x, leaves.tool.y, leaves.tool.angle]).toEqual([G.rake.x, G.rake.y, G.rake.angle]);
    // shrabané listí jde na hromádku vlevo u stromu, mimo trávník s listím
    expect([leaves.pile!.x, leaves.pile!.y]).toEqual([G.pile.x, G.pile.y]);
    expect([ART.leaf_pile.w, ART.leaf_pile.h]).toEqual([G.pile.w, G.pile.h]);
    // košík a miska stojí v trávě, ne na listí (to se hrabe)
    for (const t of [basket, bowl]) expect(t.y + t.h / 2).toBeLessThan(G.lawn.y - G.lawn.h / 2);
    // pod každou kytkou se při zalévání objeví mokrá hlína
    for (const s of water.spots) expect(s.soak).toEqual({ sprite: 'wet_soil', dy: WET_SOIL.dy });
    // kytka při zalévání roste přes mezikroky
    for (const s of water.spots) {
      expect([s.fill, s.grow]).toEqual(['grow', FLOWER_STEPS]);
      for (let i = 1; i <= FLOWER_STEPS; i++) expect(ART[`${s.done}_grow${i}`]).toBeDefined();
    }
    // ovoce je schované v košíku a misce (koukají jen vršky)
    for (const t of [basket, bowl]) expect(t.peek).toBeLessThan(0.5);
    expect(leaves.tool.sweep).toBe(true);
    expect(['pony', 'pony_run', 'garden_front', 'mouse_hole', 'g_mouse', 'g_mouse_blink', 'rake_place'].filter((k) => !ART[k])).toEqual([]);
    expect([ART.rake_place.w, ART.rake_place.h]).toEqual([ART.rake.w, ART.rake.h]);
    const sun = room.decor.find((d) => d.sprite === 'garden_sun')!;
    expect([sun.x, sun.y]).toEqual([G.sun.x, G.sun.y]);
    expect(['hedgehog', 'hedgehog_blink', 'butterfly', 'butterfly_shut', 'garden_sun_blink', 'cloud_rain', 'raindrop'].filter((k) => !ART[k])).toEqual([]);
    expect(leaves.crumbSprite).toBe('leaves');
    // králíček před králíkárnou, mrkvičky v bedýnce
    expect(at(rabbit.targets[0])).toEqual(at(G.rabbit));
    expect([ART.rabbit.w, ART.rabbit.h]).toEqual([G.rabbit.w, G.rabbit.h + RABBIT_PAD + 8]);
    for (const c of rabbit.items) expect(Math.abs(c.x - G.crate.x)).toBeLessThan(G.crate.w / 2);
    expect(['count_dot', 'count_dot_full', 'bird', 'trophy', 'rainbow'].filter((k) => !ART[k])).toEqual([]);
    const house = room.decor.find((d) => d.sprite === 'birdhouse')!;
    expect([house.x, house.y]).toEqual([G.pole.x, G.pole.y]);
  });

  it('podkroví v datech sedí s kresbou (okénko, pavučiny, truhla, koš, stůl, koberec, smeták)', () => {
    const room = ROOMS.attic;
    const byId = (id: string) => room.tasks.find((t) => t.id === id)!;
    const spiders = byId('spiders');
    const webs = byId('webs');
    const stuff = byId('stuff');
    const table = byId('table');
    const rug = byId('rug');
    const chestTop = byId('chest');
    if (!isDragTask(spiders) || webs.type !== 'hold' || !isDragTask(stuff) || table.type !== 'scrub' || rug.type !== 'cover' || chestTop.type !== 'scrub') {
      throw new Error('špatné typy úkolů');
    }
    const A = ATTIC;
    const at = (o: { x: number; y: number; w: number; h: number }) => [o.x, o.y, o.w, o.h];
    // pavoučci se nosí k okénku a sednou si na rám uvnitř kruhu
    const win = spiders.targets[0];
    expect(Math.hypot(win.x - A.window.x, win.y - A.window.y)).toBeLessThan(5);
    expect(win.slots!.map((s) => [s.x, s.y])).toEqual(SPIDER_SEATS.map((p) => [...p]));
    for (const s of win.slots!) expect(Math.hypot(s.x - A.window.x, s.y - A.window.y)).toBeLessThan(A.window.r);
    // pavouček visí na vlákně z pavučiny (horní konec vlákna je v pavučině)
    const webOf: Record<string, keyof typeof A.webs> = { spider_left: 'left', spider_gable: 'gable', spider_right: 'right' };
    for (const i of spiders.items) {
      const w = A.webs[webOf[i.id]];
      const top = i.y - SPIDER_HANG.h / 2;
      expect(Math.abs(i.x - w.x)).toBeLessThan(w.w / 2);
      expect(top).toBeGreaterThan(w.y - w.h / 2);
      expect(top).toBeLessThan(w.y + w.h / 2);
    }
    // pavučiny jsou tam, kde je kresba, a mají rozměr textury
    for (const s of webs.spots) {
      const w = A.webs[s.id.replace('web_', '') as keyof typeof A.webs];
      expect(at(s)).toEqual(at(w));
      expect([ART[s.sprite].w, ART[s.sprite].h]).toEqual([w.w, w.h]);
    }
    expect(webs.rub).toBe(true);
    expect([webs.tool!.x, webs.tool!.y]).toEqual([A.duster.x, A.duster.y]);
    expect(webs.tool!.origin).toEqual(DUSTER.origin);
    // prachovka se drží za rukojeť (pod peřím, na tyči), máchá se kolem ruky
    expect(webs.tool!.grip![1]).toBeGreaterThan(DUSTER.origin[1] + 0.5);
    // truhla a koš (box: věci zapadnou dovnitř), truhla se zavře víkem
    expect(at(stuff.targets.find((t) => t.id === 'chest')!)).toEqual(at(A.chest));
    expect(at(stuff.targets.find((t) => t.id === 'basket')!)).toEqual(at(A.basket));
    for (const k of ['a_chest', 'a_chest_inside', 'a_chest_lid']) expect([ART[k].w, ART[k].h]).toEqual([A.chest.w, A.chest.h]);
    expect(ART.a_chest_lidopen.w).toBe(A.chest.w);
    expect(CHEST_HINGE).toBeLessThan(A.chest.h * BOX_RIM);
    expect(CHEST_LID_HINGE).toBeLessThan(A.chest.h * BOX_RIM);
    // prach na zavřeném víku: plocha přes víko (nad hranou přední stěny), smetáček leží na zemi
    const chestTopEdge = A.chest.y - A.chest.h / 2;
    expect(at(chestTop.object)).toEqual(at(A.chestTop));
    const dust = chestTop.object.area!;
    const dustY = (k: number) => A.chestTop.y - A.chestTop.h / 2 + A.chestTop.h * (dust.cy + k * dust.ry);
    expect(dustY(-1)).toBeGreaterThanOrEqual(chestTopEdge);
    expect(dustY(1)).toBeLessThanOrEqual(chestTopEdge + A.chest.h * BOX_RIM + 10);
    expect(Math.abs(A.chestTop.x - A.chest.x)).toBeLessThan(2);
    expect(A.chestTop.w).toBeLessThan(A.chest.w);
    expect([ART.a_chest_top.w, ART.a_chest_top.h]).toEqual([A.chestTop.w, A.chestTop.h]);
    expect([chestTop.tool!.x, chestTop.tool!.y]).toEqual([A.brush.x, A.brush.y]);
    // šála leží na dece postele (ne ve vzduchu nad ní)
    const scarf = stuff.items.find((i) => i.id === 'scarf')!;
    const bedTop = A.bed.y - A.bed.h / 2;
    expect(scarf.y).toBeGreaterThan(bedTop + A.bed.h - 120);
    expect(scarf.y).toBeLessThan(bedTop + A.bed.h - 60);
    // prostěradlo leží přes křeslo
    const sheet = stuff.items.find((i) => i.id === 'sheet')!;
    expect(Math.abs(sheet.x - A.chair.x)).toBeLessThan(10);
    expect(ART.a_sheet.w).toBeGreaterThan(A.chair.w);
    expect(ART.a_sheet.h).toBeGreaterThan(A.chair.h);
    expect([sheet.placedSprite, sheet.carrySprite]).toEqual(['a_sheet_bundle', 'a_sheet_bundle']);
    // klobouk leží na stole (na prachu, proto se stůl utírá až po úklidu věcí)
    const hat = stuff.items.find((i) => i.id === 'hat')!;
    expect(Math.abs(hat.x - A.table.x)).toBeLessThan(A.table.w / 2);
    expect(table.after).toEqual(['stuff']);
    // stůl a hadřík na parapetu
    expect(at(table.object)).toEqual(at(A.table));
    expect([table.tool!.x, table.tool!.y]).toEqual([A.cloth.x, A.cloth.y]);
    // hrací skříňka na stole stojí mimo prach (nic se nečistí pod věcmi, které tam stojí)
    const box = room.decor.find((d) => d.sprite === 'a_musicbox')!;
    expect([box.x, box.y]).toEqual([A.musicBox.x, A.musicBox.y]);
    const area = table.object.area!;
    const dustRight = A.table.x - A.table.w / 2 + A.table.w * (area.cx + area.rx * 0.75) + 28;
    expect(dustRight).toBeLessThan(box.x - 30);
    // koberec a smeták; smeták se po zametení opře do kouta s čárkovaným obrysem
    expect(at(rug.object)).toEqual(at(A.rug));
    expect([rug.tool.x, rug.tool.y]).toEqual([A.broom.x, A.broom.y]);
    expect([rug.tool.stow!.x, rug.tool.stow!.y]).toEqual([A.broomPlace.x, A.broomPlace.y]);
    expect(rug.tool.origin).toEqual([0.5, SMETAK.originY]);
    expect([ART.a_smetak.w, ART.a_smetak.h]).toEqual([SMETAK.w, SMETAK.h]);
    expect(rug.after).toEqual(['webs', 'stuff']);
    // okénko, postel a křeslo jsou živé dekorace
    const deco = (k: string) => room.decor.find((d) => d.sprite === k)!;
    expect([deco('a_window').x, deco('a_window').y]).toEqual([A.window.x, A.window.y]);
    expect([deco('a_bed').x, deco('a_bed').y]).toEqual([A.bed.x, A.bed.y]);
    expect([deco('a_armchair').x, deco('a_armchair').y]).toEqual([A.chair.x, A.chair.y]);
    expect(['a_web_out', 'a_spider', 'a_musicbox_lid', 'a_dancer', 'attic_card', 'attic_card_open', 'music_note', 'a_bird_sit', 'bird_fly_up', 'a_brush', 'brush_icon'].filter((k) => !ART[k])).toEqual([]);
  });

  it('cover: vrstva špíny má rozměr objektu', () => {
    for (const room of Object.values(ROOMS)) {
      for (const t of room.tasks) {
        if (t.type !== 'cover') continue;
        for (const key of [t.object.sprite, `${t.object.sprite}_dirt`]) {
          expect([ART[key].w, ART[key].h]).toEqual([t.object.w, t.object.h]);
        }
      }
    }
  });

  it('scény mají svoje textury', () => {
    const needed = ['room_kitchen', 'bg_outdoor', 'house', 'cottage', 'mascot', 'mascot_blink', 'mascot_joy',
      'pan_clean', 'shadow', 'bubble', 'rays', 'cloud', 'bucket', 'grime', 'sparkle', 'confetti', 'brush',
      'sponge', 'hand', 'home', 'lock', 'play', 'star', 'dustpuff', 'crumbs'];
    expect(needed.filter((k) => !ART[k])).toEqual([]);
  });

  it('scrub: textura předmětu odpovídá ploše špíny', () => {
    for (const room of Object.values(ROOMS)) {
      for (const t of room.tasks) {
        if (t.type !== 'scrub' && t.type !== 'wash') continue;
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
