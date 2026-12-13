import { expect, test } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, scrub, scrubWith } from './helpers';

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
