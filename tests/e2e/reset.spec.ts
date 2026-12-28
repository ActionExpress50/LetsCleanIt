import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, tap, toPage, type Pt } from './helpers';

const RESET = { x: 62, y: 60 }; // tlačítko v rohu úvodu
const HOLD = { x: 355, y: 545 }; // „podržet 3 vteřiny“
const PLAY = { x: 640, y: 540 };
const KEY = 'pomocnicek.progress.v1';
const ROOMS = ['kitchen', 'livingroom', 'bathroom', 'kidsroom', 'laundry', 'garage', 'garden', 'attic'];

const reset = (page: Page) =>
  page.evaluate(() => {
    const title = window.__pomocnicek!.game.scene.getScene('Title') as any;
    return { button: Boolean(title.children.getByName('reset')), open: title.isResetOpen() as boolean, held: title.resetHouse.held as number };
  });
const completed = (page: Page) => page.evaluate(() => window.__pomocnicek!.state.progress.completedRooms.length);
const saved = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);

async function openTitle(page: Page, rooms: string[]): Promise<void> {
  await page.goto('/?mute');
  await page.evaluate(
    ([k, ids]) =>
      localStorage.setItem(k, JSON.stringify({
        version: 1, completedRooms: ids, stickers: ids.map((id) => `sticker_${id}`), plays: {}, settings: {},
      })),
    [KEY, rooms] as const,
  );
  await page.reload();
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
}

async function openDialog(page: Page): Promise<void> {
  await tap(page, RESET);
  await expect.poll(async () => (await reset(page)).open).toBe(true);
  await page.waitForTimeout(500); // chvilku po otevření se ťuknutí vedle nepočítá
}

async function press(page: Page, p: Pt): Promise<void> {
  const q = await toPage(page, p);
  await page.mouse.move(q.x, q.y);
  await page.mouse.down();
}

test('nová hra reset nenabízí', async ({ page }) => {
  await page.goto('/?mute');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  expect((await reset(page)).button).toBe(false);
});

test('reset domu: podržením se smaže všechno a mapa je jako poprvé', async ({ page }) => {
  const errors = collectErrors(page);
  await openTitle(page, ROOMS);
  await openDialog(page);
  await press(page, HOLD);
  await expect.poll(() => completed(page), { timeout: 15_000 }).toBe(0);
  await page.mouse.up();
  expect(await reset(page)).toEqual({ button: false, open: false, held: 0 });

  // smazané zůstane i po zavření hry
  await page.reload();
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  expect(await saved(page)).toBeNull();
  await tap(page, PLAY);
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  const map = await page.evaluate((ids) => {
    const { game, state } = window.__pomocnicek!;
    const scene = game.scene.getScene('Map') as any;
    return {
      unlocked: ids.filter((id) => state.isUnlocked(id)),
      stamps: ids.filter((id) => scene.children.getByName(`room-${id}`).getByName('stamp')),
      trophy: Boolean(scene.children.getByName('trophy-button')),
    };
  }, ROOMS);
  expect(map).toEqual({ unlocked: ['kitchen'], stamps: [], trophy: false });
  expect(errors).toEqual([]);
});

test('ťukání ani krátké podržení dům nesmaže', async ({ page }) => {
  await openTitle(page, ['kitchen', 'livingroom']);
  const before = await saved(page);

  // ťukání na mazací tlačítko
  await openDialog(page);
  for (let i = 0; i < 8; i++) await tap(page, HOLD);
  await expect.poll(async () => (await reset(page)).held).toBe(0);

  // puštění dřív: prstenec se vrátí na začátek
  await press(page, HOLD);
  await expect.poll(async () => (await reset(page)).held).toBeGreaterThan(0.2);
  await page.mouse.up();
  await expect.poll(async () => (await reset(page)).held).toBe(0);

  // prst sjede z tlačítka: taky nic
  await press(page, HOLD);
  await expect.poll(async () => (await reset(page)).held).toBeGreaterThan(0.1);
  const away = await toPage(page, { x: 640, y: 372 });
  await page.mouse.move(away.x, away.y);
  await expect.poll(async () => (await reset(page)).held).toBe(0);
  await page.mouse.up();
  expect((await reset(page)).open).toBe(true);

  // naslepo na místo, kde je ▶: okénko se zavře, hra zůstane na úvodu
  await tap(page, PLAY);
  await expect.poll(async () => (await reset(page)).open).toBe(false);
  await page.waitForTimeout(300);
  expect(await activeScenes(page)).toEqual(['Title']);

  // ťuknutí vedle okénka zavře taky
  await openDialog(page);
  await tap(page, { x: 100, y: 700 });
  await expect.poll(async () => (await reset(page)).open).toBe(false);

  expect(await saved(page)).toBe(before);
  expect((await reset(page)).button).toBe(true);
});
