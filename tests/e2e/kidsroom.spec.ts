import { expect, test } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, samplesPlayed, scrubWith, tap } from './helpers';

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const KIDSROOM = '/?mute&seed=1&room=kidsroom';

type Spot = { id: string; x: number; y: number };
const targetOf = (task: { targets: Spot[] }, item: { target: string }): Spot =>
  task.targets.find((t) => t.id === item.target)!;

test('celý dětský pokoj jde dohrát jen dotykem a odemkne prádelnu', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KIDSROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let info = await roomInfo(page);
  expect(Object.keys(info.tasks)).toEqual(['bed', 'books', 'clothes', 'crayons', 'wall']);

  // 1) sequence: ustlat postel popořadě
  const bed = info.tasks.bed;
  for (const item of bed.items) await drag(page, item, targetOf(bed, item));
  // 2) knížky do poličky (stojí hřbetem ven)
  const books = info.tasks.books;
  for (const item of books.items) await drag(page, item, targetOf(books, item));
  // 3) oblečení do otevřené skříně: šaty a tričko na tyč, kalhoty a svetr do poličky
  const clothes = info.tasks.clothes;
  for (const item of clothes.items) await drag(page, item, targetOf(clothes, item));
  // 4) pastelky do krabičky
  const crayons = info.tasks.crayons;
  for (const item of crayons.items) await drag(page, item, targetOf(crayons, item));
  // 5) houbičkou smýt čmáranice ze zdi
  const wall = info.tasks.wall;
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.wall.done; i++) {
    await scrubWith(page, wall.tool, { x: wall.x, y: wall.y }, wall.w * 0.85, wall.h * 0.8);
  }

  info = await roomInfo(page);
  for (const id of ['bed', 'books', 'clothes', 'crayons', 'wall']) expect(info.tasks[id].done).toBe(true);
  expect(info.tasks.bed.items.map((i: { texture: string }) => i.texture)).toEqual(['sheet_spread', 'bed_pillow_on', 'duvet_spread', 'bunny_sleep']);
  expect(info.tasks.clothes.items.map((i: { texture: string }) => i.texture)).toEqual([
    'dress_hang', 'tshirt_hang', 'pants_folded', 'sweater_folded',
  ]);
  // penál s pastelkami se zavřel
  await expect.poll(() => roomFlag(page, "r.children.list.some((o) => o.texture?.key === 'crayon_box_lid' && o.visible && o.scaleY > 0.99)")).toBe(true);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.stickers).toContain('sticker_kidsroom');
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('laundry'))).toBe(true);
  expect(errors).toEqual([]);
});

test('postel se stele popořadě: peřina před prostěradlem se vrátí', async ({ page }) => {
  await page.goto(KIDSROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const bed = (await roomInfo(page)).tasks.bed;
  const duvet = bed.items.find((i: { id: string }) => i.id === 'duvet');
  const sheet = bed.items.find((i: { id: string }) => i.id === 'sheet');
  const item = async (id: string) => (await roomInfo(page)).tasks.bed.items.find((i: { id: string }) => i.id === id);

  await drag(page, duvet, targetOf(bed, duvet));
  await expect.poll(async () => {
    const d = await item('duvet');
    return !d.placed && Math.hypot(d.x - duvet.x, d.y - duvet.y) < 2;
  }).toBe(true);
  await drag(page, sheet, targetOf(bed, sheet));
  await expect.poll(async () => (await item('sheet')).placed).toBe(true);
});

test('polštář a peřina jdou na postel v libovolném pořadí, zajíček až nakonec', async ({ page }) => {
  await page.goto(KIDSROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const bed = (await roomInfo(page)).tasks.bed;
  const it = (id: string) => bed.items.find((i: { id: string }) => i.id === id);
  const item = async (id: string) => (await roomInfo(page)).tasks.bed.items.find((i: { id: string }) => i.id === id);

  await drag(page, it('sheet'), targetOf(bed, it('sheet')));
  await expect.poll(async () => (await item('sheet')).placed).toBe(true);
  // zajíček ještě nesmí (polštář a peřina nejsou na posteli)
  await drag(page, it('bunny'), targetOf(bed, it('bunny')));
  await expect.poll(async () => {
    const b = await item('bunny');
    return !b.placed && Math.hypot(b.x - it('bunny').x, b.y - it('bunny').y) < 2;
  }).toBe(true);
  // peřina před polštářem je v pořádku
  await drag(page, it('duvet'), targetOf(bed, it('duvet')));
  await expect.poll(async () => (await item('duvet')).placed).toBe(true);
  await drag(page, it('pillow'), targetOf(bed, it('pillow')));
  await expect.poll(async () => (await item('pillow')).placed).toBe(true);
  await drag(page, it('bunny'), targetOf(bed, it('bunny')));
  await expect.poll(async () => (await item('bunny')).placed).toBe(true);
  // každý leží na svém místě bez ohledu na pořadí
  const after = (await roomInfo(page)).tasks.bed.items;
  expect(after.find((i: { id: string }) => i.id === 'pillow').x).toBeCloseTo(158, 0);
  expect(after.find((i: { id: string }) => i.id === 'duvet').x).toBeCloseTo(339, 0);
});

test('šaty do poličky nepatří, patří na tyč', async ({ page }) => {
  await page.goto(KIDSROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const clothes = (await roomInfo(page)).tasks.clothes;
  const dress = clothes.items.find((i: { id: string }) => i.id === 'dress');
  const shelf = clothes.targets.find((t: Spot) => t.id === 'shelf');
  await drag(page, dress, shelf);
  const now = async () => (await roomInfo(page)).tasks.clothes.items.find((i: { id: string }) => i.id === 'dress');
  await expect.poll(async () => {
    const d = await now();
    return !d.placed && Math.hypot(d.x - dress.x, d.y - dress.y) < 2;
  }).toBe(true);
  await drag(page, dress, targetOf(clothes, dress));
  await expect.poll(async () => (await now()).placed).toBe(true);
});

test('noční lampička rozsvítí hvězdičky', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KIDSROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await tap(page, { x: 590, y: 498 });
  await expect.poll(() =>
    page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('nightlamp').lit),
  ).toBe(1);
  expect(errors).toEqual([]);
});

test('živé věci v dětském pokoji: duha, raketka, kytka, obrázek a hvězdičky na skříni se samy vrátí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KIDSROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const life = (key: string, prop: string) => roomFlag(page, `r.data.get('${key}').${prop}`);

  await tap(page, { x: 181, y: 251 }); // okno s duhou
  await expect.poll(() => life('rainbow', 'rained')).toBe(1);
  await tap(page, { x: 693, y: 310 }); // raketka
  await expect.poll(() => life('rocket', 'launched')).toBe(1);
  await tap(page, { x: 885, y: 300 }); // kytka
  await expect.poll(() => life('pot', 'wilted')).toBe(1);
  await tap(page, { x: 806, y: 598 }); // obrázek na stolku
  await expect.poll(() => life('paper', 'blown')).toBe(1);
  // skříň je otevřená (uklízí se do ní), hvězdičky se nehnou
  await tap(page, { x: 1126, y: 300 });
  expect(await life('wardrobeStars', 'slid')).toBe(0);
  // všechno se samo vrátí
  for (const [key, prop] of [['rainbow', 'busy'], ['rocket', 'busy'], ['pot', 'busy'], ['paper', 'busy']]) {
    await expect.poll(() => life(key, prop), { timeout: 10_000 }).toBe(false);
  }
  expect(errors).toEqual([]);
});

test('uklizený dětský pokoj: zavřená skříň, hvězdičky sjedou a vrátí se', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KIDSROOM);
  await page.evaluate(() => window.__pomocnicek!.state.completeRoom('kidsroom', 'sticker_kidsroom'));
  await page.reload();
  await expect.poll(() => roomFlag(page, "r.children.getByName('replay') !== null")).toBe(true);
  await tap(page, { x: 1126, y: 300 });
  await expect.poll(() => roomFlag(page, "r.data.get('wardrobeStars').slid")).toBe(1);
  await expect.poll(() => roomFlag(page, "r.data.get('wardrobeStars').busy"), { timeout: 8000 }).toBe(false);
  const doors = await roomFlag(page, "r.children.list.filter((o) => o.texture?.key === 'wardrobe_door').length");
  expect(doors).toBe(2);
  expect(errors).toEqual([]);
});

/** Vyhodnotí výraz nad scénou místnosti (`r`). */
async function roomFlag(page: import('@playwright/test').Page, expr: string): Promise<unknown> {
  return page.evaluate((e) => {
    const r = window.__pomocnicek!.game.scene.getScene('Room') as any;
    return new Function('r', `return (${e});`)(r);
  }, expr);
}

test('dětský pokoj zní ze zvukových souborů: postel, knížky, skříň, pastelky, raketka a průvan', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1'); // bez ?mute
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'kidsroom' }));
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500); // soubory se dekódují

  await tap(page, { x: 181, y: 251 }); // okno s duhou
  await tap(page, { x: 693, y: 310 }); // raketka
  await tap(page, { x: 806, y: 598 }); // obrázek na stolku
  const { bed, books, clothes, crayons, wall } = (await roomInfo(page)).tasks;
  for (const task of [bed, books, clothes, crayons]) for (const item of task.items) await drag(page, item, targetOf(task, item));
  await scrubWith(page, wall.tool, { x: wall.x, y: wall.y }, wall.w * 0.85, wall.h * 0.8);
  await expect.poll(async () => (await samplesPlayed(page)).zip ?? 0).toBe(1);
  // raketka se vrátí a skříň je zavřená: hvězdičky ťukají o dvířka
  await expect.poll(async () => (await samplesPlayed(page)).rocket_land ?? 0, { timeout: 5000 }).toBe(1);
  await tap(page, { x: 1126, y: 300 });
  await expect.poll(async () => (await samplesPlayed(page)).block ?? 0, { timeout: 5000 }).toBe(3);
  await tap(page, { x: 590, y: 498 }); // noční lampička

  const played = await samplesPlayed(page);
  // předmět zní při zvednutí a na místě, oblečení až ve skříni
  expect(played).toMatchObject({ sheet: 2, pillow: 2, duvet: 2, plush: 2, book: 8, hanger: 2, fabric: 2, crayon: 8, puff: 1, rocket: 1 });
  // déšť je za oknem, uvnitř zní jen tlumeně
  expect(played.rain_window).toBe(1);
  expect(played.rain).toBeUndefined();
  for (const id of ['cupboard_close', 'scrub', 'toy', 'switch']) expect(played[id] ?? 0, id).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBe(0);
  expect(errors).toEqual([]);
});
