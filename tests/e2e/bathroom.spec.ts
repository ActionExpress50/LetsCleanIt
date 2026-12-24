import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, samplesPlayed, scrubWith, tap, toPage, type Pt } from './helpers';

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const BATHROOM = '/?mute&seed=1&room=bathroom';

type Spot = { id: string; x: number; y: number };
const targetOf = (task: { targets: Spot[] }, item: { target: string }): Spot =>
  task.targets.find((t) => t.id === item.target)!;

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

/** Živá věc z koupelny (`scene.data`). */
const live = (page: Page, key: string, prop: string) =>
  page.evaluate(([k, p]) => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get(k)[p], [key, prop]);

/** Podrží prst na místě `ms` milisekund. */
async function hold(page: Page, at: Pt, ms: number): Promise<void> {
  const p = await toPage(page, at);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
  await page.waitForTimeout(200);
}

test('celá koupelna jde dohrát jen dotykem a odemkne dětský pokoj', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(BATHROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let info = await roomInfo(page);
  expect(Object.keys(info.tasks)).toEqual(['bath', 'ducks', 'brushes', 'towels', 'sink', 'toilet_gel', 'toilet_brush']);

  // 1) hold: podržet kohoutek, než se vana napustí
  const bath = info.tasks.bath;
  await hold(page, bath.control, bath.ms + 600);
  await expect.poll(async () => (await roomInfo(page)).tasks.bath.done).toBe(true);

  // 2) kachničky do vany (plavou na vodě)
  const ducks = info.tasks.ducks;
  for (const item of ducks.items) await drag(page, item, targetOf(ducks, item));

  // 3) kartáčky a pasta do kelímku
  const brushes = info.tasks.brushes;
  for (const item of brushes.items) await drag(page, item, targetOf(brushes, item));

  // 4) ručníky na věšák (na háčku visí)
  const towels = info.tasks.towels;
  for (const item of towels.items) await drag(page, item, targetOf(towels, item));

  // 5) houbičkou umýt umyvadlo
  const sink = info.tasks.sink;
  const basin = { x: sink.x, y: sink.y - sink.h * 0.25 };
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.sink.done; i++) {
    await scrubWith(page, sink.tool, basin, sink.w * 0.72, sink.h * 0.26);
  }

  // 6) nalít gel do záchodu: lahev podržet nad mísou
  const gel = info.tasks.toilet_gel;
  await carryAndHold(page, gel.tool, { x: gel.spots[0].x, y: gel.spots[0].y - 50 }, gel.ms + 700);
  await expect.poll(async () => (await roomInfo(page)).tasks.toilet_gel.done).toBe(true);

  // 7) štětkou vydrhnout záchod, pak se sám spláchne
  const bowl = info.tasks.toilet_brush;
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.toilet_brush.done; i++) {
    await scrubWith(page, bowl.tool, { x: bowl.x, y: bowl.y }, bowl.w * 0.66, bowl.h * 0.5, 10);
  }
  await expect.poll(() => live(page, 'toilet', 'flushed')).toBe(1);

  info = await roomInfo(page);
  for (const id of ['bath', 'ducks', 'brushes', 'towels', 'sink', 'toilet_gel', 'toilet_brush']) expect(info.tasks[id].done).toBe(true);
  expect(info.tasks.towels.items.map((i: { texture: string }) => i.texture)).toEqual([
    'towel_pink_hang', 'towel_blue_hang', 'towel_mint_hang',
  ]);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.stickers).toContain('sticker_bathroom');
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('kidsroom'))).toBe(true);
  expect(errors).toEqual([]);
});

test('kachničky do prázdné vany nejdou, nejdřív se napouští voda', async ({ page }) => {
  await page.goto(BATHROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const info = await roomInfo(page);
  expect(info.tasks.ducks.blocked).toBe(true);
  const duck = info.tasks.ducks.items[0];
  await drag(page, duck, targetOf(info.tasks.ducks, duck));
  await expect.poll(async () => {
    const d = (await roomInfo(page)).tasks.ducks.items[0];
    return !d.placed && Math.hypot(d.x - duck.x, d.y - duck.y) < 2;
  }).toBe(true);

  await hold(page, info.tasks.bath.control, info.tasks.bath.ms + 600);
  await expect.poll(async () => (await roomInfo(page)).tasks.bath.done).toBe(true);
  await drag(page, duck, targetOf(info.tasks.ducks, duck));
  await expect.poll(async () => (await roomInfo(page)).tasks.ducks.items[0].placed).toBe(true);
});

test('puštěný kohoutek nic nezkazí: voda zůstane a napouští se dál', async ({ page }) => {
  await page.goto(BATHROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const bath = (await roomInfo(page)).tasks.bath;
  await hold(page, bath.control, bath.ms * 0.45);
  const half = (await roomInfo(page)).tasks.bath;
  expect(half.done).toBe(false);
  expect(half.spots[0].progress).toBeGreaterThan(0.25);
  // bez prstu se nic neděje
  await page.waitForTimeout(800);
  expect((await roomInfo(page)).tasks.bath.spots[0].progress).toBeCloseTo(half.spots[0].progress, 2);
  await hold(page, bath.control, bath.ms * 0.7);
  await expect.poll(async () => (await roomInfo(page)).tasks.bath.done).toBe(true);
});

test('záchod se na ťuknutí na nádržku spláchne', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(BATHROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await tap(page, { x: 1160, y: 560 });
  await expect.poll(() => live(page, 'toilet', 'flushed')).toBe(1);
  expect(errors).toEqual([]);
});

test('štětka čeká na gel: bez gelu záchod nevydrhne', async ({ page }) => {
  await page.goto(BATHROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const bowl = (await roomInfo(page)).tasks.toilet_brush;
  expect(bowl.blocked).toBe(true);
  await scrubWith(page, bowl.tool, { x: bowl.x, y: bowl.y }, bowl.w * 0.66, bowl.h * 0.5, 10);
  expect((await roomInfo(page)).tasks.toilet_brush.ratio).toBe(bowl.ratio);
});

test('efekty v koupelně se po chvilce samy vrátí (okno, kaktus, umyvadlo, šampon)', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(BATHROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  // okno se otevře, přiletí ptáček a okno se samo zavře
  await tap(page, { x: 290, y: 220 });
  expect(await live(page, 'window', 'open')).toBe(true);
  // kaktus zalije mráček
  await tap(page, { x: 356, y: 230 });
  expect(await live(page, 'cactus', 'watered')).toBe(true);
  // umyvadlo se napustí
  await tap(page, { x: 700, y: 428 });
  expect(await live(page, 'sinkTap', 'busy')).toBe(true);
  // šampon spadne do vany
  await tap(page, { x: 448, y: 460 });
  expect(await live(page, 'shampoos', 'dropped')).toBe(1);
  await expect.poll(() => live(page, 'cactus', 'watered'), { timeout: 8000 }).toBe(false);
  await expect.poll(() => live(page, 'sinkTap', 'busy'), { timeout: 8000 }).toBe(false);
  await expect.poll(() => live(page, 'window', 'open'), { timeout: 8000 }).toBe(false);
  // a jde to pustit znovu
  await tap(page, { x: 290, y: 220 });
  expect(await live(page, 'window', 'opened')).toBe(2);
  expect(errors).toEqual([]);
});

test('uklizená koupelna: plná vana s kachničkami, ručníky na věšáku', async ({ page }) => {
  await page.goto(BATHROOM);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).debugCompleteAll());
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 15_000 }).toBe(true);
  await page.reload();
  await expect.poll(async () => (await roomInfo(page)).tidyReady).toBe(true);
  const info = await roomInfo(page);
  expect(Object.values(info.tasks).every((t: any) => t.done)).toBe(true);
  expect(info.tasks.bath.spots[0].progress).toBe(1);
  expect(info.tasks.ducks.items.every((i: { placed: boolean; visible: boolean }) => i.placed && i.visible)).toBe(true);
  // záchod je čistý: gel je pryč, mísa se leskne
  const gel = await page.evaluate(() =>
    (window.__pomocnicek!.game.scene.getScene('Room') as any).children.list
      .filter((o: any) => o.name === 'toilet_gel_done')
      .map((o: any) => o.visible && o.alpha > 0),
  );
  expect(gel).toEqual([false]);
});

test('koupelna zní ze zvukových souborů: vana, kachničky, kartáčky, ručníky, záchod a okno', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1'); // bez ?mute
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'bathroom' }));
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500); // soubory se dekódují

  const { bath, ducks, brushes, towels, sink, toilet_gel: gel, toilet_brush: bowl } = (await roomInfo(page)).tasks;
  await tap(page, { x: 290, y: 220 }); // okno
  await tap(page, { x: 356, y: 230 }); // kaktus
  await tap(page, { x: 700, y: 428 }); // umyvadlo
  await hold(page, bath.control, bath.ms + 600);
  for (const task of [ducks, brushes, towels]) for (const item of task.items) await drag(page, item, targetOf(task, item));
  await tap(page, { x: 448, y: 460 }); // šampon do plné vany
  await scrubWith(page, sink.tool, { x: sink.x, y: sink.y - sink.h * 0.25 }, sink.w * 0.72, sink.h * 0.26);
  await carryAndHold(page, gel.tool, { x: gel.spots[0].x, y: gel.spots[0].y - 50 }, gel.ms + 700);
  await expect.poll(async () => (await roomInfo(page)).tasks.toilet_gel.done).toBe(true);
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.toilet_brush.done; i++) {
    await scrubWith(page, bowl.tool, { x: bowl.x, y: bowl.y }, bowl.w * 0.66, bowl.h * 0.5, 10);
  }
  await expect.poll(async () => (await samplesPlayed(page)).flush ?? 0).toBe(1);

  const played = await samplesPlayed(page);
  // kachnička pískne v ruce a žbluňkne do vody; kartáček a ručník zní při zvednutí i na místě
  expect(played).toMatchObject({ duck: 3, plop: 4, toothbrush: 8, towel: 6, bath_end: 1, wings: 2, bird: 2 });
  for (const id of ['window_open', 'window_close', 'rain', 'tap', 'drain', 'scrub', 'gel', 'toilet_brush']) expect(played[id] ?? 0, id).toBeGreaterThan(0);
  // voda teče souvisle, nezačíná pořád znovu
  expect(played.bath).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBe(0);
  expect(errors).toEqual([]);
});
