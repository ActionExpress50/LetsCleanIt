import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, scrubWith, tap, toPage, type Pt } from './helpers';

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const LAUNDRY = '/?mute&seed=1&room=laundry';

type Spot = { id: string; x: number; y: number };
type Item = { id: string; x: number; y: number; target: string; then?: string; placed: boolean; texture: string };
const targetOf = (task: { targets: Spot[] }, id: string): Spot => task.targets.find((t) => t.id === id)!;

/** Vezme nástroj, donese ho nad místo a drží ho tam `ms` milisekund. */
async function carryAndHold(page: Page, tool: Pt, to: Pt, ms: number): Promise<void> {
  const a = await toPage(page, tool);
  const b = await toPage(page, to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, a.y + 5, { steps: 2 });
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.waitForTimeout(ms);
  await page.mouse.up();
  await page.waitForTimeout(200);
}

/** Prášek do šuplíku: krabici podržet nad šuplíkem. */
async function pourPowder(page: Page): Promise<void> {
  const powder = (await roomInfo(page)).tasks.powder;
  const drawer = powder.spots[0];
  await carryAndHold(page, powder.tool, { x: drawer.x, y: drawer.y - 40 }, powder.ms + 700);
  await expect.poll(async () => (await roomInfo(page)).tasks.powder.done).toBe(true);
}

/** Žehličkou přejet celou košili, dokud není vyžehlená. */
async function ironShirt(page: Page): Promise<void> {
  const shirt = (await roomInfo(page)).tasks.iron;
  for (let i = 0; i < 6 && !(await roomInfo(page)).tasks.iron.done; i++) {
    await scrubWith(page, shirt.tool, { x: shirt.x, y: shirt.y }, shirt.w * 0.85, shirt.h * 0.75, 16);
  }
}

test('celou prádelnu jde dohrát jen dotykem a odemkne garáž', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LAUNDRY);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let info = await roomInfo(page);
  expect(Object.keys(info.tasks)).toEqual(['powder', 'wash', 'socks', 'iron']);

  // 1) hold s nástrojem: nasypat prášek
  await pourPowder(page);

  // 2) prádlo do pračky
  const wash = info.tasks.wash;
  for (const item of wash.items as Item[]) await drag(page, item, targetOf(wash, item.target));

  // 3) mezitím ponožky do párů
  const socks = info.tasks.socks;
  for (const item of socks.items as Item[]) await drag(page, item, targetOf(socks, item.target));

  // 4) a vyžehlit košili
  await ironShirt(page);

  // 5) pračka doprala: vyprané prádlo na šňůru
  await expect.poll(async () => (await roomInfo(page)).tasks.wash.phase, { timeout: 10_000 }).toBe(1);
  const washed = (await roomInfo(page)).tasks.wash;
  expect((washed.items as Item[]).map((i) => i.texture)).toEqual(['l_tshirt_clean', 'l_shorts_clean', 'l_apron_clean', 'l_scarf_clean']);
  for (const item of washed.items as Item[]) await drag(page, item, targetOf(washed, item.then!));

  info = await roomInfo(page);
  for (const id of ['powder', 'wash', 'socks', 'iron']) expect(info.tasks[id].done).toBe(true);
  expect((info.tasks.wash.items as Item[]).map((i) => i.texture)).toEqual([
    'l_tshirt_hang', 'l_shorts_hang', 'l_apron_hang', 'l_scarf_hang',
  ]);
  expect((info.tasks.socks.items as Item[]).map((i) => i.texture)).toEqual(['sock_red_pair', 'sock_blue_pair', 'sock_green_pair']);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.stickers).toContain('sticker_laundry');
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('garage'))).toBe(true);
  expect(errors).toEqual([]);
});

test('bez prášku se prát nedá: prádlo se vrátí', async ({ page }) => {
  await page.goto(LAUNDRY);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const wash = (await roomInfo(page)).tasks.wash;
  expect(wash.blocked).toBe(true);
  const shirt = wash.items[0] as Item;
  await drag(page, shirt, targetOf(wash, 'washer'));
  const now = async () => ((await roomInfo(page)).tasks.wash.items as Item[])[0];
  await expect.poll(async () => {
    const s = await now();
    return !s.placed && Math.hypot(s.x - shirt.x, s.y - shirt.y) < 2;
  }).toBe(true);

  await pourPowder(page);
  await drag(page, shirt, targetOf(wash, 'washer'));
  await expect.poll(async () => (await now()).placed).toBe(true);
});

test('ponožka patří jen ke své kamarádce', async ({ page }) => {
  await page.goto(LAUNDRY);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const socks = (await roomInfo(page)).tasks.socks;
  const red = socks.items[0] as Item;
  await drag(page, red, targetOf(socks, 'blue'));
  const now = async () => ((await roomInfo(page)).tasks.socks.items as Item[])[0];
  await expect.poll(async () => {
    const s = await now();
    return !s.placed && Math.hypot(s.x - red.x, s.y - red.y) < 2;
  }).toBe(true);
  await drag(page, red, targetOf(socks, 'red'));
  await expect.poll(async () => (await now()).texture).toBe('sock_red_pair');
});

test('kočička v košíku se na ťuknutí probudí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LAUNDRY);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await tap(page, { x: 1168, y: 704 });
  await expect.poll(() =>
    page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('cat').woke),
  ).toBe(1);
  expect(errors).toEqual([]);
});
