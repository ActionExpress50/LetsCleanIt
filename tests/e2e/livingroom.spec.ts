import { expect, test } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, samplesPlayed, scrub, scrubWith, tap, toPage } from './helpers';

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const LIVINGROOM = '/?mute&seed=1&room=livingroom';

type Spot = { id: string; x: number; y: number };
const targetOf = (task: { targets: Spot[] }, item: { target: string }): Spot =>
  task.targets.find((t) => t.id === item.target)!;

/** Vysavačem klikatě přes celý koberec, dokud není vysátý (nejvýš pár koleček). */
async function vacuumRug(page: import('@playwright/test').Page): Promise<void> {
  const rug = (await roomInfo(page)).tasks.vacuum;
  for (let i = 0; i < 4 && !(await roomInfo(page)).tasks.vacuum.done; i++) {
    await scrubWith(page, rug.tool, { x: rug.x, y: rug.y }, rug.w * 0.86, rug.h * 0.8, 26);
  }
}

test('celý obývák jde dohrát jen dotykem a odemkne koupelnu', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let info = await roomInfo(page);
  expect(Object.keys(info.tasks)).toEqual(['toys', 'pillows', 'remote', 'rug', 'dust', 'vacuum']);

  // 1) sort: hračky do krabic podle barvy (zapadnou dovnitř, ale koukají ven)
  const toys = info.tasks.toys;
  for (const item of toys.items) await drag(page, item, targetOf(toys, item));

  // 2) drag: polštáře zpátky na gauč
  const pillows = info.tasks.pillows;
  for (const item of pillows.items) await drag(page, item, targetOf(pillows, item));

  // 3) drag: ovladač na skříňku k televizi
  const remote = info.tasks.remote;
  for (const item of remote.items) await drag(page, item, targetOf(remote, item));

  // 4) flatten: shrnutý konec koberce chytit a narovnat doprava
  const rug = info.tasks.rug;
  await drag(page, rug.from, rug.to);

  // 5) scrub: prachovkou utřít prach z televize
  const tv = info.tasks.dust;
  const screen = { x: tv.x, y: tv.y - tv.h * 0.08 };
  for (let i = 0; i < 6 && !(await roomInfo(page)).tasks.dust.done; i++) {
    await scrubWith(page, tv.tool, screen, tv.w * 0.72, tv.h * 0.58);
  }

  // 6) cover: vysát celý koberec (až teď, kdy je koberec volný)
  expect((await roomInfo(page)).tasks.vacuum.blocked).toBe(false);
  await vacuumRug(page);

  info = await roomInfo(page);
  expect(info.tasks.toys.done).toBe(true);
  expect(info.tasks.toys.items.every((i: { visible: boolean }) => i.visible)).toBe(true);
  expect(info.tasks.pillows.done).toBe(true);
  expect(info.tasks.remote.done).toBe(true);
  expect(info.tasks.rug.done).toBe(true);
  expect(info.tasks.dust.done).toBe(true);
  expect(info.tasks.vacuum.done).toBe(true);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.completedRooms).toContain('livingroom');
  expect(progress.stickers).toContain('sticker_livingroom');
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('bathroom'))).toBe(true);
  expect(errors).toEqual([]);
});

test('hračka do krabice jiné barvy se vrátí zpět', async ({ page }) => {
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const toys = (await roomInfo(page)).tasks.toys;
  const ball = toys.items.find((i: { id: string }) => i.id === 'ball');
  const blue = toys.targets.find((t: Spot) => t.id === 'blue');
  const ballNow = async () => (await roomInfo(page)).tasks.toys.items.find((i: { id: string }) => i.id === 'ball');

  await drag(page, ball, blue);
  await expect.poll(async () => {
    const b = await ballNow();
    return !b.placed && Math.hypot(b.x - ball.x, b.y - ball.y) < 2;
  }).toBe(true);
  await drag(page, ball, targetOf(toys, ball));
  await expect.poll(async () => (await ballNow()).placed).toBe(true);
});

/** Hračky, polštáře a koberec rovnou hotové (ladicí zkratka), ať jde vysávat. */
async function clearRug(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    for (const t of room.tasks) if (['toys', 'pillows', 'rug'].includes(t.def.id)) t.forceComplete();
  });
}

test('dokud jsou na koberci hračky, vysavač nevysává', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const rug = (await roomInfo(page)).tasks.vacuum;
  expect(rug.blocked).toBe(true);

  await scrubWith(page, rug.tool, { x: rug.x, y: rug.y }, rug.w * 0.6, rug.h * 0.5, 26);
  expect((await roomInfo(page)).tasks.vacuum.ratio).toBe(0);

  // uklizené hračky a polštáře nestačí, koberec je ještě shrnutý
  await page.evaluate(() => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    for (const t of room.tasks) if (['toys', 'pillows'].includes(t.def.id)) t.forceComplete();
  });
  await scrubWith(page, rug.tool, { x: rug.x, y: rug.y }, rug.w * 0.6, rug.h * 0.5, 26);
  expect((await roomInfo(page)).tasks.vacuum.ratio).toBe(0);

  // narovnaný koberec: teď už vysavač saje
  const fold = (await roomInfo(page)).tasks.rug;
  await drag(page, fold.from, fold.to);
  await expect.poll(async () => (await roomInfo(page)).tasks.vacuum.blocked).toBe(false);
  await scrubWith(page, rug.tool, { x: rug.x, y: rug.y }, rug.w * 0.6, rug.h * 0.5, 26);
  expect((await roomInfo(page)).tasks.vacuum.ratio).toBeGreaterThan(0.2);
  expect(errors).toEqual([]);
});

test('shrnutý koberec se po krátkém zatažení vrátí, po delším narovná', async ({ page }) => {
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const fold = (await roomInfo(page)).tasks.rug;
  await drag(page, fold.from, { x: fold.from.x + 30, y: fold.from.y });
  await expect.poll(async () => (await roomInfo(page)).tasks.rug.progress).toBe(0);
  expect((await roomInfo(page)).tasks.rug.done).toBe(false);
  await drag(page, fold.from, fold.to);
  await expect.poll(async () => (await roomInfo(page)).tasks.rug.done).toBe(true);
});

test('koberec vysaje jen vysavač, prst sám ne', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await clearRug(page);
  const rug = (await roomInfo(page)).tasks.vacuum;

  // prstem přes koberec (mimo hračky a polštáře je to jedno, nic se nevysaje)
  await scrub(page, { x: rug.x, y: rug.y }, rug.w * 0.6, rug.h * 0.5, 20);
  expect((await roomInfo(page)).tasks.vacuum.ratio).toBe(0);

  // vysavačem: koberec se čistí a vysavač se po puštění vrátí do rohu
  await scrubWith(page, rug.tool, { x: rug.x, y: rug.y }, rug.w * 0.6, rug.h * 0.5, 26);
  expect((await roomInfo(page)).tasks.vacuum.ratio).toBeGreaterThan(0.2);
  const vacuum = await page.evaluate(() => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    const v = room.children.getByName('vacuum');
    return { x: v.x, y: v.y };
  });
  expect(Math.hypot(vacuum.x - rug.tool.x, vacuum.y - rug.tool.y)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('prach zmizí až po několika přejetích prachovkou, ne na první tah', async ({ page }) => {
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const tv = (await roomInfo(page)).tasks.dust;
  // jedno řídké přejetí přes celou obrazovku televize nestačí
  await scrubWith(page, tv.tool, { x: tv.x, y: tv.y - tv.h * 0.08 }, tv.w * 0.72, tv.h * 0.58, 40);
  const after = (await roomInfo(page)).tasks.dust;
  expect(after.done).toBe(false);
  expect(after.ratio).toBeLessThan(0.3);
  // s dalšími tahy prach postupně zmizí
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.dust.done; i++) {
    await scrubWith(page, tv.tool, { x: tv.x, y: tv.y - tv.h * 0.08 }, tv.w * 0.72, tv.h * 0.58, 30);
  }
  expect((await roomInfo(page)).tasks.dust.done).toBe(true);
});

test('vysavač nasaje drobky z koberce', async ({ page }) => {
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const rug = (await roomInfo(page)).tasks.vacuum;
  expect(rug.crumbs.length).toBe(12);
  // koberec musí být volný (hračky, polštáře, narovnaný konec)
  await clearRug(page);
  await page.waitForTimeout(800);
  await vacuumRug(page);
  const after = (await roomInfo(page)).tasks.vacuum;
  expect(after.crumbs).toEqual([]);
  expect(after.done).toBe(true);
});

/** Stav herního objektu podle jména (nástroje se jmenují podle textury). */
async function objectState(page: import('@playwright/test').Page, name: string) {
  return page.evaluate((n) => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    const o = room.children.getByName(n);
    return o ? { x: o.x, y: o.y, scaleX: o.scaleX, angle: o.angle, visible: o.visible, alpha: o.alpha, texture: o.texture?.key } : null;
  }, name);
}

test('vysavač se při jízdě natáčí po směru a nakloní se', async ({ page }) => {
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const rug = (await roomInfo(page)).tasks.vacuum;
  // na svém místě stojí čelem do pokoje (doleva)
  expect((await objectState(page, 'vacuum'))!.scaleX).toBeLessThan(0);
  const a = await toPage(page, rug.tool);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  // jede doprava → obrátí se doprava a nakloní se dopředu
  for (let i = 1; i <= 12; i++) await page.mouse.move(a.x - 200 + i * 30, a.y + 40, { steps: 2 });
  await page.waitForTimeout(300);
  let v = (await objectState(page, 'vacuum'))!;
  expect(v.scaleX).toBeGreaterThan(0);
  expect(v.angle).toBeGreaterThan(2);
  // jede doleva → obrátí se doleva
  for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + 160 - i * 40, a.y + 40, { steps: 2 });
  await page.waitForTimeout(300);
  v = (await objectState(page, 'vacuum'))!;
  expect(v.scaleX).toBeLessThan(0);
  expect(v.angle).toBeLessThan(-2);
  await page.mouse.up();
});

test('po úklidu vysavač dojede do nabíječky a prachovka se schová do skříňky', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  // prachovka leží pohozená na zemi
  const duster = (await objectState(page, 'duster'))!;
  expect(Math.abs(duster.angle)).toBeGreaterThan(60);
  expect(duster.y).toBeGreaterThan(560);

  // prach utřený s prachovkou v ruce: prachovka sama vyklouzne a zajede do skříňky
  const tv = (await roomInfo(page)).tasks.dust;
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.dust.done; i++) {
    await scrubWith(page, tv.tool, { x: tv.x, y: tv.y - tv.h * 0.08 }, tv.w * 0.72, tv.h * 0.58);
  }
  await expect.poll(async () => (await roomInfo(page)).tasks.dust.toolStowed, { timeout: 6000 }).toBe(true);
  expect((await objectState(page, 'duster'))!.visible).toBe(false);

  // vysátý koberec: vysavač dojede do svého rohu a usne
  await clearRug(page);
  await page.waitForTimeout(800);
  await vacuumRug(page);
  await expect.poll(async () => (await roomInfo(page)).tasks.vacuum.toolStowed, { timeout: 6000 }).toBe(true);
  const v = (await objectState(page, 'vacuum'))!;
  expect([Math.round(v.x), Math.round(v.y)]).toEqual([82, 578]);
  expect(v.texture).toBe('vacuum_sleep');
  expect(v.scaleX).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('uklizený obývák: vysavač spí v nabíječce, prachovka je ve skříňce', async ({ page }) => {
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.evaluate(() => window.__pomocnicek!.state.completeRoom('livingroom', 'sticker_livingroom'));
  await page.reload();
  await expect.poll(async () => (await roomInfo(page)).tidyReady).toBe(true);
  const v = (await objectState(page, 'vacuum'))!;
  expect([Math.round(v.x), Math.round(v.y), v.texture]).toEqual([82, 578, 'vacuum_sleep']);
  expect((await objectState(page, 'duster'))!.visible).toBe(false);
  expect(await objectState(page, 'duster_door')).toBeNull();
});

test('lampa, závěsy, kaktus, televize a obrázek reagují na ťuknutí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const life = () =>
    page.evaluate(() => {
      const d = (window.__pomocnicek!.game.scene.getScene('Room') as any).data;
      return {
        lamp: d.get('lamp').on,
        curtains: d.get('curtains').closed,
        cactus: d.get('cactus').bloomed,
        tv: d.get('tv').on,
        picture: d.get('picture').night,
      };
    });
  const off = { lamp: false, curtains: false, cactus: false, tv: false, picture: false };
  const on = { lamp: true, curtains: true, cactus: true, tv: true, picture: true };
  const tapAll = async () => {
    await tap(page, { x: 668, y: 320 });
    await tap(page, { x: 1174, y: 260 });
    await tap(page, { x: 980, y: 190 });
    await tap(page, { x: 930, y: 345 });
    await tap(page, { x: 355, y: 240 });
  };
  expect(await life()).toEqual(off);
  await tapAll();
  expect(await life()).toEqual(on);
  await page.waitForTimeout(500);
  expect((await objectState(page, 'tv_screen'))!.visible).toBe(true);
  // ťuknutí, zatímco efekt běží, ho vrátí hned
  await tapAll();
  expect(await life()).toEqual(off);
  await page.waitForTimeout(600);
  expect((await objectState(page, 'tv_screen'))!.visible).toBe(false);
  expect(errors).toEqual([]);
});

test('efekty se po chvilce samy vrátí a televize ukáže pokaždé jiné zvířátko', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LIVINGROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const d = (k: string, f: string) =>
    page.evaluate(([key, field]) => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get(key)[field], [k, f]);
  await tap(page, { x: 1174, y: 260 });
  await tap(page, { x: 930, y: 345 });
  expect(await d('curtains', 'closed')).toBe(true);
  expect(await d('tv', 'on')).toBe(true);
  const first = await d('tv', 'animal');
  // závěsy se samy roztáhnou, televize se sama vypne
  await expect.poll(() => d('curtains', 'closed'), { timeout: 8000 }).toBe(false);
  await expect.poll(() => d('tv', 'on'), { timeout: 8000 }).toBe(false);
  await tap(page, { x: 930, y: 345 });
  expect(await d('tv', 'on')).toBe(true);
  expect(await d('tv', 'animal')).not.toBe(first);
  expect(errors).toEqual([]);
});

test('obývák zní ze zvukových souborů: hračky, polštáře, koberec, vysavač, lampa a televize', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1'); // bez ?mute
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'livingroom' }));
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500); // soubory se dekódují

  await tap(page, { x: 668, y: 400 }); // lampa
  await tap(page, { x: 1174, y: 170 }); // závěsy
  await tap(page, { x: 930, y: 345 }); // televize
  const { toys, pillows, remote, rug, dust } = (await roomInfo(page)).tasks;
  for (const task of [toys, pillows, remote]) for (const item of task.items) await drag(page, item, targetOf(task, item));
  await drag(page, rug.from, rug.to);
  await scrubWith(page, dust.tool, { x: dust.x, y: dust.y - dust.h * 0.08 }, dust.w * 0.72, dust.h * 0.58);
  await vacuumRug(page);
  // motor po dojetí doběhne
  await expect.poll(async () => (await samplesPlayed(page)).vacuum_end ?? 0, { timeout: 5000 }).toBeGreaterThan(0);

  const played = await samplesPlayed(page);
  // hračka zní při zvednutí a v krabici
  expect(played).toMatchObject({ ball: 2, toy_car: 2, block: 2, plush: 2, duck: 2, toy: 2, pillow: 6, remote: 2, rug: 1 });
  for (const id of ['switch', 'curtain', 'tv_on', 'rug_drag', 'cloth', 'grit']) expect(played[id] ?? 0, id).toBeGreaterThan(0);
  // vysavač hučí souvisle, neštěká při každém tahu
  expect(played.vacuum).toBeLessThanOrEqual(4);
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBe(0);
  expect(errors).toEqual([]);
});
