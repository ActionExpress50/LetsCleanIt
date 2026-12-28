import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, samplesPlayed, scrub, scrubWith, tap } from './helpers';
import voiceManifest from '../../src/data/voice-manifest.json' with { type: 'json' };
import kitchen from '../../src/data/rooms/kitchen.json' with { type: 'json' };

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const KITCHEN = '/?mute&seed=1&room=kitchen';

type Spot = { id: string; x: number; y: number };
/** Místo, kam předmět patří (koš v myčce, koš na odpadky). */
const zoneOf = (task: { targets: Spot[] }, item: { target: string }): Spot =>
  task.targets.find((t) => t.id === item.target)!;

/** Po umytí v myčce: každý kus nádobí tam, kam patří (`then`). */
async function putDishesAway(page: Page): Promise<void> {
  await expect.poll(async () => (await roomInfo(page)).tasks.dishwasher.phase, { timeout: 10_000 }).toBe(1);
  const dw = (await roomInfo(page)).tasks.dishwasher;
  for (const item of dw.items) await drag(page, item, dw.targets.find((t: Spot) => t.id === item.then)!);
  await expect.poll(async () => (await roomInfo(page)).tasks.dishwasher.done).toBe(true);
}

/** Pánev krok za krokem: houbička, kohoutek, utěrka, háček. */
async function washPan(page: Page): Promise<void> {
  const stage = async () => (await roomInfo(page)).tasks.pan.stage;
  let pan = (await roomInfo(page)).tasks.pan;
  const inside = { x: pan.x - pan.w * 0.15, y: pan.y };
  for (let i = 0; i < 6 && (await stage()) === 'scrub'; i++) {
    await scrubWith(page, pan.tool, inside, pan.w * 0.7, pan.h * 0.95);
  }
  expect(await stage()).toBe('rinse');
  pan = (await roomInfo(page)).tasks.pan;
  await drag(page, pan.pan, pan.sink);
  await expect.poll(stage, { timeout: 5000 }).toBe('dry');
  await expect.poll(async () => (await roomInfo(page)).tasks.pan.busy).toBe(false);
  for (let i = 0; i < 6 && (await stage()) === 'dry'; i++) {
    await scrubWith(page, pan.towel, inside, pan.w * 0.7, pan.h * 0.95);
  }
  expect(await stage()).toBe('store');
  pan = (await roomInfo(page)).tasks.pan;
  await drag(page, pan.pan, pan.hook);
  await expect.poll(async () => (await roomInfo(page)).tasks.pan.done).toBe(true);
}

test('úvod → mapa → kuchyň, bez chyb v konzoli', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);

  // zamčený obývák nikam nevede
  await tap(page, { x: 490, y: 290 });
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toEqual(['Map']);

  await tap(page, { x: 210, y: 290 }); // kuchyň
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  expect(errors).toEqual([]);
});

test('celá kuchyň jde dohrát jen dotykem, postup přežije znovuotevření', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let info = await roomInfo(page);

  // 1) drag: nádobí do myčky, každý kus do svého koše
  const dw = info.tasks.dishwasher;
  for (const item of dw.items) await drag(page, item, zoneOf(dw, item));

  // 2) sort: odpadky do správných košů
  const trash = info.tasks.trash;
  for (const item of trash.items) {
    const target = trash.targets.find((t: { id: string }) => t.id === item.target);
    await drag(page, item, target);
  }

  // 3) wash: pánev houbičkou umýt, opláchnout, utřít a pověsit
  await washPan(page);

  // 4) mezitím myčka domyla: umyté nádobí do skříňky, šuplíku a na věšáček
  await putDishesAway(page);

  info = await roomInfo(page);
  expect(info.tasks.dishwasher.done).toBe(true);
  expect(info.tasks.trash.done).toBe(true);
  expect(info.tasks.pan.done).toBe(true);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  // domeček → mapa: na kartu kuchyně plácne známka
  await tap(page, { x: 70, y: 66 });
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  const stamped = () => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).stamped);
  await expect.poll(stamped).toBe('kitchen');

  // samolepka je uložená a přežije reload
  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.completedRooms).toContain('kitchen');
  expect(progress.stickers).toContain('sticker_kitchen');
  // a obývák se odemkl
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('livingroom'))).toBe(true);
  expect(errors).toEqual([]);
});

test('po oslavě vede na mapu ťuknutí kamkoliv, ťukání ze hry ale oslavu nepřeruší', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await roomInfo(page);
  await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).debugCompleteAll());
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 15_000, intervals: [50] }).toBe(true);

  // dítě ještě ťuká jako o závod: oslava běží dál, i když už domeček vyskočil
  const middle = { x: 210, y: 300 }; // na mapě je tu karta kuchyně
  for (let i = 0; i < 14; i++) {
    await tap(page, middle);
    await page.waitForTimeout(250);
  }
  expect(await activeScenes(page)).toEqual(['Room']);

  // chvilku počká a ťukne (dvakrát rychle po sobě): je na mapě a druhé ťuknutí nic neotevře
  await page.waitForTimeout(1000);
  await tap(page, middle);
  await page.waitForTimeout(300);
  await tap(page, middle);
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await expect
    .poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).stamped))
    .toBe('kitchen');
  expect(await activeScenes(page)).toEqual(['Map']);

  // pak mapa zase normálně reaguje; v uklizené místnosti ťuknutí na mapu nevede
  await page.waitForTimeout(500);
  await tap(page, middle);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await expect.poll(async () => (await roomInfo(page)).tidyReady).toBe(true);
  await tap(page, { x: 640, y: 500 });
  await page.waitForTimeout(600);
  expect(await activeScenes(page)).toEqual(['Room']);
  expect(errors).toEqual([]);
});

test('mapa: podkroví je zamčené až do uklizení zahrady, hotová místnost má známku', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await page.evaluate(() =>
    localStorage.setItem('pomocnicek.progress.v1', JSON.stringify({
      version: 1, completedRooms: ['kitchen'], stickers: ['sticker_kitchen'], plays: {}, settings: {},
    })),
  );
  await page.reload();
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  const cards = () =>
    page.evaluate(() => {
      const map = window.__pomocnicek!.game.scene.getScene('Map') as any;
      const stamp = (id: string) => Boolean(map.children.getByName(`room-${id}`).getByName('stamp'));
      return { attic: Boolean(map.children.getByName('room-attic')), kitchen: stamp('kitchen'), livingroom: stamp('livingroom'), stamped: map.stamped };
    });
  // známka jen u uklizené kuchyně; při obyčejném návratu na mapu znovu nepřilétá
  expect(await cards()).toEqual({ attic: true, kitchen: true, livingroom: false, stamped: null });

  // zamčené podkroví (karta ve střeše) se jen zatřese, dovnitř se nejde
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('attic'))).toBe(false);
  await tap(page, { x: 490, y: 100 });
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toEqual(['Map']);
  expect(errors).toEqual([]);
});

test('špatně položený předmět se vrátí zpět (bez trestu)', async ({ page }) => {
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const info = await roomInfo(page);
  const plate = info.tasks.dishwasher.items[0];
  const paperBin = info.tasks.trash.targets.find((t: { id: string }) => t.id === 'paper');

  await drag(page, plate, paperBin);
  // animace návratu: počkej, až talíř doletí zpět na své místo
  await expect
    .poll(async () => {
      const after = (await roomInfo(page)).tasks.dishwasher.items[0];
      return !after.placed && Math.hypot(after.x - plate.x, after.y - plate.y) < 2;
    })
    .toBe(true);

  // talíř do horního koše myčky (patří dolů) → zpět; do dolního → zůstane
  const dw = info.tasks.dishwasher;
  const upper = dw.targets.find((t: Spot) => t.id === 'upper');
  await drag(page, plate, upper);
  await expect
    .poll(async () => {
      const after = (await roomInfo(page)).tasks.dishwasher.items[0];
      return !after.placed && Math.hypot(after.x - plate.x, after.y - plate.y) < 2;
    })
    .toBe(true);
  await drag(page, plate, zoneOf(dw, plate));
  expect((await roomInfo(page)).tasks.dishwasher.items[0].placed).toBe(true);

  // láhev do modrého (papír) → zpět; do žlutého (plast) → zůstane
  const bottle = info.tasks.trash.items.find((i: { id: string }) => i.id === 'bottle');
  const bottlePlaced = async () =>
    (await roomInfo(page)).tasks.trash.items.find((i: { id: string }) => i.id === 'bottle').placed;
  await drag(page, bottle, paperBin);
  expect(await bottlePlaced()).toBe(false);
  // počkej na návrat, ať se táhne z místa, kde láhev opravdu je
  await expect
    .poll(async () => {
      const b = (await roomInfo(page)).tasks.trash.items.find((i: { id: string }) => i.id === 'bottle');
      return Math.hypot(b.x - bottle.x, b.y - bottle.y) < 2;
    })
    .toBe(true);
  const plasticBin = info.tasks.trash.targets.find((t: { id: string }) => t.id === 'plastic');
  await drag(page, bottle, plasticBin);
  await expect.poll(bottlePlaced).toBe(true);
});

test('pánev umyje jen houbička, prst sám ne', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const pan = (await roomInfo(page)).tasks.pan;
  const center = { x: pan.x - pan.w * 0.15, y: pan.y };

  // prstem přes pánev (mimo houbičku, ta leží hned vedle): špína zůstane
  await scrub(page, { x: pan.x - 10, y: pan.y }, pan.w * 0.4, pan.h * 0.8, 14);
  expect((await roomInfo(page)).tasks.pan.ratio).toBe(0);

  // houbičkou: špína mizí a houbička se po puštění vrátí ke dřezu
  await scrubWith(page, pan.tool, center, pan.w * 0.7, pan.h * 0.9);
  expect((await roomInfo(page)).tasks.pan.ratio).toBeGreaterThan(0.2);
  const sponge = await page.evaluate(() => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    const s = room.children.getByName('sponge');
    return { x: s.x, y: s.y };
  });
  expect(Math.hypot(sponge.x - pan.tool.x, sponge.y - pan.tool.y)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('odpadky propadnou do koše, myčka se zavře, umyje a otevře, nádobí se uklidí, oslava počká', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const info = await roomInfo(page);

  // láhev do žlutého koše: zmizí uvnitř
  const bottle = info.tasks.trash.items.find((i: { id: string }) => i.id === 'bottle');
  const plastic = info.tasks.trash.targets.find((t: { id: string }) => t.id === 'plastic');
  await drag(page, bottle, plastic);
  await expect
    .poll(async () => (await roomInfo(page)).tasks.trash.items.find((i: { id: string }) => i.id === 'bottle').visible)
    .toBe(false);

  // zbytek kuchyně kromě myčky hotový "zkratkou", myčku naplní prst
  await page.evaluate(() => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    for (const t of room.tasks) if (t.def.id !== 'dishwasher') t.forceComplete();
  });
  const dw = info.tasks.dishwasher;
  for (const item of dw.items) await drag(page, item, zoneOf(dw, item));

  // myčka se zavře a myje: úkol ještě není hotový, nádobí se pak teprve uklízí
  const after = await roomInfo(page);
  expect(after.tasks.dishwasher.done).toBe(false);
  await page.waitForTimeout(1500);
  expect((await roomInfo(page)).tasks.dishwasher.phase).toBe(0);
  // myčka se zase otevřela, nádobí je vidět (umyté) a jde sebrat
  await expect.poll(async () => (await roomInfo(page)).tasks.dishwasher.phase, { timeout: 8000 }).toBe(1);
  const dishes = (await roomInfo(page)).tasks.dishwasher.items;
  expect(dishes.every((d: { visible: boolean }) => d.visible)).toBe(true);
  expect(dishes.every((d: { texture: string }) => d.texture.endsWith('_clean'))).toBe(true);

  // talíř do šuplíku (patří do skříňky) → zpět do myčky
  const plate = dishes[0];
  const drawer = after.tasks.dishwasher.targets.find((t: Spot) => t.id === 'forks');
  await drag(page, plate, drawer);
  await expect
    .poll(async () => {
      const p = (await roomInfo(page)).tasks.dishwasher.items[0];
      return !p.placed && Math.hypot(p.x - plate.x, p.y - plate.y) < 2;
    })
    .toBe(true);

  await putDishesAway(page);
  expect((await roomInfo(page)).celebrated).toBe(false); // skříňka a šuplík se ještě zavírají
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 5000 }).toBe(true);
  // zavřený šuplík schová příbory
  const final = (await roomInfo(page)).tasks.dishwasher.items;
  expect(final.filter((d: { then: string }) => ['forks', 'spoons'].includes(d.then)).every((d: { visible: boolean }) => !d.visible)).toBe(true);
  expect(errors).toEqual([]);
});

test('kuchyň zní ze zvukových souborů: nádobí, myčka, koše i pánev', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1'); // bez ?mute
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'kitchen' }));
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500); // soubory se dekódují

  // každý odpadek zní podle toho, z čeho je: při zvednutí a na dně koše
  const { trash, dishwasher } = (await roomInfo(page)).tasks;
  for (const item of trash.items) await drag(page, item, zoneOf(trash, item));
  await expect.poll(async () => (await samplesPlayed(page)).glass ?? 0).toBe(4);
  const bins = await samplesPlayed(page);
  expect(bins).toMatchObject({ plastic: 4, bag: 2, paper: 2, cardboard: 2 });
  expect(bins.lid_open).toBeGreaterThan(0);
  await expect.poll(async () => (await samplesPlayed(page)).lid_close ?? 0).toBeGreaterThan(0);

  await washPan(page);
  for (const item of dishwasher.items) await drag(page, item, zoneOf(dishwasher, item));
  await putDishesAway(page);
  await expect.poll(async () => (await samplesPlayed(page)).cupboard_close ?? 0).toBe(1);
  const played = await samplesPlayed(page);
  for (const id of ['scrub', 'cloth']) expect(played[id] ?? 0, id).toBeGreaterThan(0);
  // tekoucí voda a mytí jsou jedna souvislá smyčka; pánev cinkne v dřezu a na háčku
  expect(played).toMatchObject({
    tap: 1, pan_pick: 2, pan: 2,
    plate: 16, cup: 8, cutlery: 8,
    dw_close: 1, dw_run: 1, dw_open: 1, cupboard_open: 1, drawer_open: 1, drawer_close: 1,
  });
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBe(0);
  expect(errors).toEqual([]);
});

test('pánev: opláchnout jde jen v dřezu, utřít jen utěrkou, pak visí na háčku', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let pan = (await roomInfo(page)).tasks.pan;
  const inside = { x: pan.x - pan.w * 0.15, y: pan.y };

  // utěrkou jídlo neumyješ
  await scrubWith(page, pan.towel, inside, pan.w * 0.7, pan.h * 0.95);
  expect((await roomInfo(page)).tasks.pan.ratio).toBe(0);
  for (let i = 0; i < 6 && (await roomInfo(page)).tasks.pan.stage === 'scrub'; i++) {
    await scrubWith(page, pan.tool, inside, pan.w * 0.7, pan.h * 0.95);
  }
  pan = (await roomInfo(page)).tasks.pan;
  expect(pan.stage).toBe('rinse');
  // nápověda teď mluví o opláchnutí
  expect(await page.evaluate(() => window.__pomocnicek!.voiceLog.at(-1))).toContain('kohoutek');

  // pánev na zem místo do dřezu → vrátí se na linku
  await drag(page, pan.pan, { x: 640, y: 740 });
  await expect
    .poll(async () => {
      const p = (await roomInfo(page)).tasks.pan;
      return p.stage === 'rinse' && Math.hypot(p.pan.x - pan.x, p.pan.y - pan.y) < 2;
    })
    .toBe(true);

  // do dřezu: teče voda, pak je pánev mokrá; houbičkou se kapky neutřou
  await drag(page, pan.pan, pan.sink);
  await expect.poll(async () => (await roomInfo(page)).tasks.pan.stage, { timeout: 5000 }).toBe('dry');
  await expect.poll(async () => (await roomInfo(page)).tasks.pan.busy).toBe(false);
  await scrubWith(page, pan.tool, inside, pan.w * 0.7, pan.h * 0.95);
  expect((await roomInfo(page)).tasks.pan.ratio).toBe(0);
  for (let i = 0; i < 6 && (await roomInfo(page)).tasks.pan.stage === 'dry'; i++) {
    await scrubWith(page, pan.towel, inside, pan.w * 0.7, pan.h * 0.95);
  }
  pan = (await roomInfo(page)).tasks.pan;
  expect(pan.stage).toBe('store');
  expect(pan.pan.texture).toBe('pan_clean');

  await drag(page, pan.pan, pan.hook);
  await expect.poll(async () => (await roomInfo(page)).tasks.pan.done).toBe(true);
  pan = (await roomInfo(page)).tasks.pan;
  expect(pan.pan.texture).toBe('pan_hang');
  expect(Math.hypot(pan.pan.x - pan.hook.x, pan.pan.y - pan.hook.y)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('forceComplete dovede kuchyň do uklizeného stavu (pánev na háčku, nádobí ve skříňce)', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).debugCompleteAll());
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 12_000 }).toBe(true);
  const info = await roomInfo(page);
  expect(info.tasks.pan.stage).toBe('done');
  expect(info.tasks.pan.pan.texture).toBe('pan_hang');
  expect(info.tasks.dishwasher.phase).toBe(1);
  expect(info.tasks.dishwasher.items.every((d: { placed: boolean }) => d.placed)).toBe(true);
  expect(errors).toEqual([]);
});

test('hodiny ukazují skutečný čas, obrázek na zdi na ťuknutí ožije', async ({ page }) => {
  const errors = collectErrors(page);
  await page.clock.setFixedTime(new Date(2026, 11, 13, 16, 30, 0));
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const hands = () =>
    page.evaluate(() => {
      const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
      const angle = (key: string) => (room.children.list.find((c: any) => c.texture?.key === key).angle + 360) % 360;
      return { hour: angle('clock_hour'), minute: angle('clock_minute') };
    });
  // Phaser drží úhel v rozsahu -180..180, proto + 360 a modulo
  expect(await hands()).toEqual({ hour: 135, minute: 180 });

  const played = () =>
    page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('picture').played);
  await tap(page, { x: 1160, y: 243 });
  expect(await played()).toBe(1);
  await tap(page, { x: 1160, y: 243 }); // ještě hraje: nic
  expect(await played()).toBe(1);
  expect(errors).toEqual([]);
});

test('nápověda jen na přání: po nečinnosti se nabídne žárovka, ťuknutím ukáže ručičku', async ({ page }) => {
  await page.goto(`${KITCHEN}&hint=1`);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  // po chvíli nečinnosti se žárovka zavrtí, ale ručička se sama neukáže
  await expect.poll(async () => (await roomInfo(page)).hintInvite, { timeout: 5000 }).toBe(true);
  await page.waitForTimeout(1500);
  expect((await roomInfo(page)).hintActive).toBe(false);
  // ťuknutí na žárovku: ručička ukáže, co dál
  await tap(page, { x: 1210, y: 66 });
  await expect.poll(async () => (await roomInfo(page)).hintActive, { timeout: 2000 }).toBe(true);
  expect((await roomInfo(page)).hintInvite).toBe(false);
  // dotyk kamkoli ji schová
  await tap(page, { x: 640, y: 560 });
  await expect.poll(async () => (await roomInfo(page)).hintActive, { timeout: 1000 }).toBe(false);
  // žárovka funguje i bez čekání
  await tap(page, { x: 1210, y: 66 });
  await expect.poll(async () => (await roomInfo(page)).hintActive, { timeout: 2000 }).toBe(true);
});

test('kuchyň ožije: kytičce upadne lísteček, za oknem fouká vítr, hodiny se protočí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const live = () =>
    page.evaluate(() => {
      const s = window.__pomocnicek!.game.scene.getScene('Room') as any;
      return { petals: s.data.get('flower').dropped, wind: s.data.get('window').blown, clock: s.data.get('clockSpins') };
    });
  await tap(page, { x: 632, y: 175 }); // kytička
  await tap(page, { x: 560, y: 190 }); // okno
  await tap(page, { x: 1010, y: 120 }); // hodiny
  expect(await live()).toEqual({ petals: 1, wind: 1, clock: 1 });
  // když opadají všechny lístečky, vyrostou nové a jde to znovu
  for (let i = 0; i < 5; i++) await tap(page, { x: 632, y: 175 });
  await page.waitForTimeout(3500);
  await tap(page, { x: 632, y: 175 });
  expect((await live()).petals).toBe(7);
  expect(errors).toEqual([]);
});

test('nápověda nepřeruší úvod, i když dítě dlouho stálo na mapě', async ({ page }) => {
  // Hodiny scény místnosti stojí do jejího prvního snímku na čase startu hry. Časovač nápovědy
  // od nich dřív počítal, takže po delší chvíli na úvodu / mapě nápověda skočila hned při vstupu
  // a přerušila úvodní věty (zbylé instrukce pak vůbec nezazněly).
  await page.goto('/?mute&hint=3');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await page.waitForTimeout(3500); // déle než prodleva nápovědy
  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await tap(page, { x: 210, y: 290 }); // kuchyň
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1000);
  expect((await roomInfo(page)).hintActive).toBe(false);
  // úvod + tři úkoly, žádná věta z nápovědy navíc
  expect(await page.evaluate(() => window.__pomocnicek!.voiceLog.length)).toBe(4);
});

test('ikona úkolu přehraje instrukci znovu', async ({ page }) => {
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(300);
  await tap(page, { x: 640, y: 66 }); // prostřední ikona = pánev
  const last = await page.evaluate(() => window.__pomocnicek!.voiceLog.at(-1));
  expect(last).toContain('Pánev');
});

test('komentáře jsou ve výchozím stavu utlumené', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/'); // bez ?mute, bez ?voice
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await tap(page, { x: 210, y: 290 }); // kuchyň
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500);
  // věty se zapíšou do logu, ale nic se nepřehraje
  expect(await page.evaluate(() => window.__pomocnicek!.voiceLog.length)).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => ({ ...window.__pomocnicek!.voiceStats }))).toEqual({ recorded: 0, tts: 0, failed: 0 });
  expect(errors).toEqual([]);
});

test('hlas hraje z nahrávek (ne ze syntézy prohlížeče)', async ({ page }) => {
  // Nahrávky jsou volitelné: věta bez nahrávky se smí přečíst syntézou, ostatní musí hrát z nahrávky.
  const files = voiceManifest.files as Record<string, string>;
  const kitchenVoices = [kitchen.intro.text, ...kitchen.tasks.map((t) => t.voice.text)];
  const withoutRecording = kitchenVoices.filter((t) => !files[t]).length;
  const errors = collectErrors(page);
  await page.goto('/?voice'); // bez ?mute, komentáře zapnuté
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await tap(page, { x: 210, y: 290 }); // kuchyň → úvodní věta + úkoly
  const stats = () => page.evaluate(() => ({ ...window.__pomocnicek!.voiceStats }));
  await expect.poll(async () => (await stats()).recorded, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
  const s = await stats();
  expect(s.failed).toBe(0);
  expect(s.tts).toBeLessThanOrEqual(withoutRecording);
  expect(errors).toEqual([]);
});

test('funguje offline po prvním načtení (PWA)', async ({ page, context }) => {
  await page.goto('/?mute');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // počkej, až service worker převezme stránku
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  // i nahrávky hlasu jsou v offline mezipaměti service workeru
  const files = Object.values(voiceManifest.files);
  expect(files.length).toBeGreaterThan(0);
  const ok = await page.evaluate(
    async (paths) => Promise.all(paths.map(async (f) => (await fetch(`audio/${f}`)).ok)),
    files,
  );
  expect(ok.every(Boolean)).toBe(true);
  await context.setOffline(false);
});

test('manifest umožní přidat na plochu', async ({ page, request }) => {
  await page.goto('/?mute');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(href!)).json();
  expect(manifest.display).toBe('fullscreen');
  expect(manifest.icons.length).toBeGreaterThan(0);
});

test('kresby nejsou useknuté o okraj textury', async ({ page }) => {
  // Neprůhledný pixel na okraji = kresba přesahuje texturu a je useknutá (madlo kbelíku,
  // ruka Pomocníčka, pánev na nálepce…). Výjimky vyplňují celou plochu záměrně
  // (garážová vrata vyplňují celý otvor, práh navazuje na lištu u zdi, podlaha pod shrnutým koncem koberce je useknutá v přehybu, venkovní vrstvy úvodu jsou výřezy
  // z celé obrazovky, rozsvícené okno končí pod truhlíkem, křídla okna v koupelně jsou půlky skla
  // useknuté uprostřed okna, vlaječky v dětském pokoji visí přes celou šířku zdi, plot na zahradě vede přes celou šířku, noční obloha závěrečné oslavy je celá obrazovka).
  const fullBleed = ['room_kitchen', 'room_livingroom', 'room_bathroom', 'room_kidsroom', 'room_laundry', 'room_garage', 'room_garden', 'room_attic', 'bg_outdoor', 'outdoor_tree', 'outdoor_front', 'window_light', 'dishwasher', 'dishwasher_flap', 'dishwasher_door', 'brush', 'rug_under', 'sash_left', 'sash_right', 'kr_bunting', 'garage_door', 'g_threshold', 'garden_front', 'finale_sky'];
  await page.goto('/?mute');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  const clipped = await page.evaluate((skip) => {
    const tm = window.__pomocnicek!.game.textures;
    const out: string[] = [];
    for (const key of tm.getTextureKeys()) {
      const src = tm.get(key).getSourceImage();
      // UUID = textura, kterou si Phaser vyrobí sám (text, render texture), ne naše kresba
      const generated = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(key);
      if (generated || skip.includes(key) || !(src instanceof HTMLCanvasElement)) continue;
      const { width: w, height: h } = src;
      const d = src.getContext('2d')!.getImageData(0, 0, w, h).data;
      const opaque = (x: number, y: number) => d[(y * w + x) * 4 + 3] > 200;
      let edge = false;
      for (let x = 0; x < w && !edge; x++) edge = opaque(x, 0) || opaque(x, h - 1);
      for (let y = 0; y < h && !edge; y++) edge = opaque(0, y) || opaque(w - 1, y);
      if (edge) out.push(key);
    }
    return out;
  }, fullBleed);
  expect(clipped).toEqual([]);
});

test('dokončená místnost zůstane po návratu uklizená, šipka ji rozhází znovu', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).debugCompleteAll());
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 15_000 }).toBe(true);

  // zpátky do kuchyně: všechno je hotové a uklizené, žádná oslava ani nápověda
  await page.reload();
  await expect.poll(async () => (await roomInfo(page)).tidyReady).toBe(true);
  let info = await roomInfo(page);
  expect(info.tidy).toBe(true);
  expect(Object.values(info.tasks).every((t: any) => t.done)).toBe(true);
  const plays = await page.evaluate(() => window.__pomocnicek!.state.progress.plays.kitchen);
  await page.waitForTimeout(800);
  expect((await roomInfo(page)).hintActive).toBe(false);

  // šipka vpravo nahoře: místnost je zase rozházená a dá se uklidit znovu
  const replay = await page.evaluate(() => {
    const b = (window.__pomocnicek!.game.scene.getScene('Room') as any).children.getByName('replay');
    return { x: b.x, y: b.y };
  });
  await tap(page, replay);
  await expect.poll(async () => (await roomInfo(page)).tidy).toBe(false);
  info = await roomInfo(page);
  expect(Object.values(info.tasks).some((t: any) => t.done)).toBe(false);
  expect(await page.evaluate(() => window.__pomocnicek!.state.progress.plays.kitchen)).toBe(plays);
  expect(errors).toEqual([]);
});

test('odchod z uklizené místnosti dřív, než se ukáže, nerozbije další vstup', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const done = { version: 1, completedRooms: ['kitchen'], stickers: [], plays: {}, settings: {} };
    localStorage.setItem('pomocnicek.progress.v1', JSON.stringify(done));
  });
  await page.goto('/?mute&seed=1');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  // místnost se douklízí jen chvilku, domeček se proto zmáčkne hned ve stejném snímku, kdy se objeví kryt
  const early = await page.evaluate(async () => {
    const sm = window.__pomocnicek!.game.scene;
    const room = sm.getScene('Room') as any;
    const left = new Promise<boolean>((resolve) => {
      room.events.once('create', () => {
        resolve(!room.debugInfo().tidyReady);
        room.children.getByName('home').emit('pointerdown');
      });
    });
    sm.getScene('Title').scene.start('Room', { roomId: 'kitchen' });
    return left;
  });
  expect(early).toBe(true);
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);

  // zrychlené hodiny nezůstanou pro další místnost
  expect(await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Room').time.timeScale)).toBe(1);

  // podruhé se kuchyň normálně odkryje, kryt nezůstane přes celou obrazovku
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'kitchen' }));
  await expect.poll(async () => (await roomInfo(page)).tidyReady).toBe(true);
  const cover = () => page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Room').children.getByName('tidy-cover') !== null);
  await expect.poll(cover).toBe(false);
  expect(errors).toEqual([]);
});
