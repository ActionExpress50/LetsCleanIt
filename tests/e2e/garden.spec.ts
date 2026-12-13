import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, scrubWith, tap, toPage } from './helpers';

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const GARDEN = '/?mute&seed=1&room=garden';

type Spot = { id: string; x: number; y: number };
type Item = { id: string; x: number; y: number; target: string; placed: boolean; visible: boolean };
type HoldSpot = Spot & { w: number; h: number; done: boolean };
const targetOf = (task: { targets: Spot[] }, id: string): Spot => task.targets.find((t) => t.id === id)!;

/** Konev nést nad každou kytku a podržet. */
async function waterFlowers(page: Page): Promise<void> {
  const water = (await roomInfo(page)).tasks.water;
  const a = await toPage(page, water.tool);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, a.y + 5, { steps: 2 });
  for (const s of water.spots as HoldSpot[]) {
    const b = await toPage(page, { x: s.x - 10, y: s.y - s.h / 2 - 20 });
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.waitForTimeout(water.ms + 500);
  }
  await page.mouse.up();
  await expect.poll(async () => (await roomInfo(page)).tasks.water.done).toBe(true);
}

/** Králíčkovi dá `n` mrkviček (bere vždycky tu, která ještě leží v bedýnce). */
async function feedRabbit(page: Page, n: number): Promise<void> {
  for (let k = 0; k < n; k++) {
    const rabbit = (await roomInfo(page)).tasks.rabbit;
    const before = (rabbit.items as Item[]).filter((i) => i.placed).length;
    const next = (rabbit.items as Item[]).find((i) => !i.placed)!;
    await drag(page, next, targetOf(rabbit, 'rabbit'));
    await expect
      .poll(async () => ((await roomInfo(page)).tasks.rabbit.items as Item[]).filter((i) => i.placed).length)
      .toBe(before + 1);
  }
}

/** Všechno kromě zahrady je hotové (zahrada je poslední místnost). */
async function completeOtherRooms(page: Page): Promise<void> {
  await page.evaluate(() => {
    const st = window.__pomocnicek!.state;
    for (const r of ['kitchen', 'livingroom', 'bathroom', 'kidsroom', 'laundry', 'garage']) st.completeRoom(r, `sticker_${r}`);
  });
}

test('celou zahradu jde dohrát jen dotykem a na mapě čeká velká oslava', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARDEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await completeOtherRooms(page);
  let info = await roomInfo(page);
  expect(Object.keys(info.tasks)).toEqual(['water', 'harvest', 'leaves', 'rabbit']);

  // 1) konví zalít kytky
  await waterFlowers(page);

  // 2) jablíčka do košíku, jahody do misky
  const harvest = info.tasks.harvest;
  for (const item of harvest.items as Item[]) await drag(page, item, targetOf(harvest, item.target));

  // 3) hráběmi shrabat listí
  const leaves = info.tasks.leaves;
  for (let i = 0; i < 5 && !(await roomInfo(page)).tasks.leaves.done; i++) {
    await scrubWith(page, leaves.tool, { x: leaves.x, y: leaves.y }, leaves.w * 0.88, leaves.h * 0.75, 22);
  }

  // 4) králíčkovi přesně tři mrkvičky
  await feedRabbit(page, 3);

  info = await roomInfo(page);
  for (const id of ['water', 'harvest', 'leaves', 'rabbit']) expect(info.tasks[id].done).toBe(true);
  // dvě mrkvičky zbyly v bedýnce
  expect((info.tasks.rabbit.items as Item[]).filter((i) => !i.placed).length).toBe(2);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  // domeček → mapa s velkou oslavou
  await tap(page, { x: 70, y: 66 });
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await expect
    .poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).finales))
    .toBe(1);
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.stickers).toContain('sticker_garden');
  expect(errors).toEqual([]);
});

test('králíček sní jen tři mrkvičky, čtvrtou už nechce', async ({ page }) => {
  await page.goto(GARDEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const rabbit = (await roomInfo(page)).tasks.rabbit;
  expect(rabbit.count).toBe(3);
  await feedRabbit(page, 3);
  await expect.poll(async () => (await roomInfo(page)).tasks.rabbit.done).toBe(true);
  const left = ((await roomInfo(page)).tasks.rabbit.items as Item[]).filter((i) => !i.placed);
  expect(left.length).toBe(2);
  await drag(page, left[0], targetOf(rabbit, 'rabbit'));
  await page.waitForTimeout(500);
  const after = (await roomInfo(page)).tasks.rabbit.items as Item[];
  expect(after.filter((i) => i.placed).length).toBe(3);
  const same = after.find((i) => i.id === left[0].id)!;
  expect(Math.hypot(same.x - left[0].x, same.y - left[0].y)).toBeLessThan(2);
});

test('jahoda do košíku na jablka nepatří', async ({ page }) => {
  await page.goto(GARDEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const harvest = (await roomInfo(page)).tasks.harvest;
  const berry = (harvest.items as Item[]).find((i) => i.id === 'berry1')!;
  await drag(page, berry, targetOf(harvest, 'basket'));
  const now = async () => ((await roomInfo(page)).tasks.harvest.items as Item[]).find((i) => i.id === 'berry1')!;
  await expect.poll(async () => {
    const b = await now();
    return !b.placed && Math.hypot(b.x - berry.x, b.y - berry.y) < 2;
  }).toBe(true);
  await drag(page, berry, targetOf(harvest, 'bowl'));
  await expect.poll(async () => (await now()).placed).toBe(true);
});

test('z budky na ťuknutí vylétne ptáček', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARDEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await tap(page, { x: 640, y: 250 });
  await expect.poll(() =>
    page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('birdhouse').chirped),
  ).toBe(1);
  expect(errors).toEqual([]);
});

test('na mapě uklizeného domu pustí pohár oslavu znovu', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&seed=1');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await page.evaluate(() => {
    const st = window.__pomocnicek!.state;
    for (const r of ['kitchen', 'livingroom', 'bathroom', 'kidsroom', 'laundry', 'garage', 'garden']) st.completeRoom(r, `sticker_${r}`);
  });
  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.waitForTimeout(500);
  await tap(page, { x: 1195, y: 715 });
  await expect
    .poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).finales))
    .toBe(1);
  expect(errors).toEqual([]);
});
