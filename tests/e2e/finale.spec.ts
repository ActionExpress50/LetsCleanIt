import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, tap } from './helpers';
import { readFileSync } from 'node:fs';

// všechny místnosti domu (s podkrovím jich bude 8 a na duze 8 samolepek)
const house = JSON.parse(readFileSync('src/data/house.json', 'utf8')) as { rooms: { id: string }[] };
const ROOMS = house.rooms.map((r) => r.id);

type FinaleInfo = { fireworks: number; taps: Record<string, number>; closable: boolean; closed: boolean };
const finale = (page: Page): Promise<FinaleInfo> =>
  page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).data.get('finale'));
const mapState = (page: Page): Promise<{ finales: number; open: boolean }> =>
  page.evaluate(() => {
    const m = window.__pomocnicek!.game.scene.getScene('Map') as any;
    return { finales: m.finales, open: m.finaleOpen };
  });

/** Celý dům uklizený → mapa → pohárem pustit oslavu. */
async function openFinale(page: Page): Promise<void> {
  await page.goto('/?mute&seed=1');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await page.evaluate((rooms) => {
    const st = window.__pomocnicek!.state;
    for (const r of rooms) st.completeRoom(r, `sticker_${r}`);
  }, ROOMS);
  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.waitForTimeout(500);
  await tap(page, { x: 1195, y: 715 });
  await expect.poll(async () => (await mapState(page)).finales).toBe(1);
}

test('na duze je samolepka za každou místnost domu', async ({ page }) => {
  await openFinale(page);
  await expect.poll(async () => (await finale(page)).closable, { timeout: 8000 }).toBe(true);
  const names = await page.evaluate(() =>
    (window.__pomocnicek!.game.scene.getScene('Map') as any).children.list
      .map((o: any) => o.name as string)
      .filter((n: string) => n.startsWith('finale-sticker-')),
  );
  expect(names.sort()).toEqual(ROOMS.map((r) => `finale-sticker-${r}`).sort());
});

test('závěrečná oslava: ťukání na oblohu, kamarády, samolepky a pohár, zavře se fajfkou', async ({ page }) => {
  const errors = collectErrors(page);
  await openFinale(page);
  // kamarádi doběhnou, samolepky dosednou na duhu a ukáže se fajfka
  await expect.poll(async () => (await finale(page)).closable, { timeout: 8000 }).toBe(true);
  await page.waitForTimeout(1500);

  // ťuknutí kamkoliv do oblohy oslavu nezavře, ale vypustí raketku
  const before = (await finale(page)).fireworks;
  await tap(page, { x: 1180, y: 300 });
  let info = await finale(page);
  expect(info.taps['finale-sky']).toBe(1);
  await expect.poll(async () => (await finale(page)).fireworks).toBeGreaterThan(before);
  expect(info.closed).toBe(false);

  // kamarádi na kopečku, samolepka na duze a pohár reagují
  await tap(page, { x: 300, y: 700 }); // kočička
  await tap(page, { x: 1150, y: 700 }); // koník
  // samolepka na duze (poloha podle počtu místností)
  const sticker = await page.evaluate(() => {
    const s = (window.__pomocnicek!.game.scene.getScene('Map') as any).children.getByName('finale-sticker-kitchen');
    return { x: s.x, y: s.y };
  });
  await tap(page, sticker);
  await tap(page, { x: 640, y: 400 }); // pohár
  await tap(page, { x: 140, y: 680 }); // Pomocníček
  info = await finale(page);
  expect(info.taps['finale-friend-cat_party']).toBe(1);
  expect(info.taps['finale-friend-pony']).toBe(1);
  expect(info.taps['finale-sticker-kitchen']).toBe(1);
  expect(info.taps.trophy).toBe(1);
  expect(info.taps['finale-mascot']).toBe(1);
  expect(info.closed).toBe(false);

  // zelená fajfka vpravo nahoře oslavu zavře a pohárem jde pustit znovu
  await tap(page, { x: 1208, y: 70 });
  await expect.poll(async () => (await finale(page)).closed).toBe(true);
  expect((await mapState(page)).open).toBe(false);
  await tap(page, { x: 1195, y: 715 });
  await expect.poll(async () => (await mapState(page)).finales).toBe(2);
  expect(errors).toEqual([]);
});

test('oslavu zavře i tlačítko Zpět na Androidu (closeFinale), pak zůstane mapa', async ({ page }) => {
  const errors = collectErrors(page);
  await openFinale(page);
  expect(await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).isFinaleOpen())).toBe(true);
  await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).closeFinale());
  await expect.poll(async () => (await finale(page)).closed).toBe(true);
  expect((await mapState(page)).open).toBe(false);
  expect(await activeScenes(page)).toEqual(['Map']);
  expect(errors).toEqual([]);
});
