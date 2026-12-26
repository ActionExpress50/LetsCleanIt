import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, samplesPlayed, scrubWith, tap, toPage } from './helpers';

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const ATTIC = '/?mute&seed=1&room=attic';

type Spot = { id: string; x: number; y: number };
type Item = { id: string; x: number; y: number; target: string; placed: boolean; texture: string };
type HoldSpot = Spot & { w: number; h: number; done: boolean; progress: number };
const targetOf = (task: { targets: Spot[] }, id: string): Spot => task.targets.find((t) => t.id === id)!;
/** Vlastnost živé věci v místnosti (scene.data), např. live(page, 'bed', 'bounces'). */
const live = (page: Page, key: string, prop: string) =>
  page.evaluate(([k, p]) => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get(k)[p], [key, prop]);

/** Vezme prachovku na tyči a ometá s ní sem a tam každou pavučinu, dokud nezmizí. */
async function sweepWebs(page: Page, only?: string): Promise<void> {
  const webs = (await roomInfo(page)).tasks.webs;
  const a = await toPage(page, webs.tool);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, a.y + 5, { steps: 2 });
  for (const s of webs.spots as HoldSpot[]) {
    if (only && s.id !== only) continue;
    for (let k = 0; k < 60; k++) {
      const p = await toPage(page, { x: s.x + (k % 2 ? 36 : -36), y: s.y + (k % 4 < 2 ? -10 : 10) });
      await page.mouse.move(p.x, p.y, { steps: 4 });
      await page.waitForTimeout(60);
      if (k % 6 === 5) {
        const now = ((await roomInfo(page)).tasks.webs.spots as HoldSpot[]).find((q) => q.id === s.id)!;
        if (now.done) break;
      }
    }
  }
  await page.mouse.up();
  await page.waitForTimeout(300);
}

/** Všechny věci: hračky a klobouk do truhly, prostěradlo a šálu do koše. */
async function tidyStuff(page: Page): Promise<void> {
  const stuff = (await roomInfo(page)).tasks.stuff;
  for (const item of stuff.items as Item[]) await drag(page, item, targetOf(stuff, item.target));
  await expect.poll(async () => (await roomInfo(page)).tasks.stuff.done).toBe(true);
}

async function carrySpiders(page: Page): Promise<void> {
  const spiders = (await roomInfo(page)).tasks.spiders;
  for (const item of spiders.items as Item[]) await drag(page, item, targetOf(spiders, 'window'));
  await expect.poll(async () => (await roomInfo(page)).tasks.spiders.done).toBe(true);
}

test('celé podkroví jde dohrát jen dotykem a dá samolepku', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(ATTIC);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const info = await roomInfo(page);
  expect(Object.keys(info.tasks)).toEqual(['spiders', 'webs', 'stuff', 'table', 'chest', 'rug']);
  // prach na víku truhly zatím není vidět (truhla je otevřená)
  expect(info.tasks.chest.hidden).toBe(true);

  // 1) pavoučky k okýnku; pak vylezou ven do nové pavučinky
  await carrySpiders(page);
  await expect.poll(async () => (await live(page, 'atticWindow', 'spidersOut'))).toBe(true);

  // 2) prachovkou ometat pavučiny
  await sweepWebs(page);
  await expect.poll(async () => (await roomInfo(page)).tasks.webs.done).toBe(true);

  // 3) věci do truhly a do koše
  await tidyStuff(page);

  // 3b) víko truhly sklapne a teprve pak je na něm vidět prach: smést ho smetáčkem
  await expect.poll(async () => (await roomInfo(page)).tasks.chest.hidden).toBe(false);
  const lid = info.tasks.chest;
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.chest.done; i++) {
    await scrubWith(page, lid.tool, { x: lid.x, y: lid.y - lid.h * 0.05 }, lid.w * 0.8, lid.h * 0.3, 10);
  }
  expect((await roomInfo(page)).tasks.chest.done).toBe(true);

  // 4) hadříkem utřít stůl
  const table = info.tasks.table;
  const top = { x: table.x - table.w * 0.12, y: table.y - table.h / 2 + table.h * 0.27 };
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.table.done; i++) {
    await scrubWith(page, table.tool, top, table.w * 0.6, table.h * 0.24, 10);
  }

  // 5) smetákem zamést koberec; smeták se pak opře do kouta
  const rug = info.tasks.rug;
  for (let i = 0; i < 6 && !(await roomInfo(page)).tasks.rug.done; i++) {
    await scrubWith(page, rug.tool, { x: rug.x, y: rug.y }, rug.w * 0.9, rug.h * 0.8, 20);
  }

  const now = await roomInfo(page);
  expect(Object.keys(now.tasks).filter((id) => !now.tasks[id].done)).toEqual([]);
  await expect.poll(async () => (await roomInfo(page)).tasks.rug.toolStowed).toBe(true);
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 15_000 }).toBe(true);

  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.stickers).toContain('sticker_attic');
  // uklizené podkroví po návratu: pavoučci jsou zase venku v pavučince
  await expect.poll(async () => (await roomInfo(page)).tidyReady).toBe(true);
  expect((await live(page, 'atticWindow', 'spidersOut'))).toBe(true);
  expect(errors).toEqual([]);
});

test('pavučiny jdou ometat, až jsou pavoučci venku; držet prachovku nestačí, musí se ometat', async ({ page }) => {
  await page.goto(ATTIC);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let webs = (await roomInfo(page)).tasks.webs;
  expect(webs.blocked).toBe(true);
  await sweepWebs(page, 'web_left');
  webs = (await roomInfo(page)).tasks.webs;
  expect((webs.spots as HoldSpot[]).every((s) => s.progress === 0)).toBe(true);

  await carrySpiders(page);
  // prachovka jen držená nad pavučinou nic neomete
  const spot = ((await roomInfo(page)).tasks.webs.spots as HoldSpot[])[0];
  const a = await toPage(page, webs.tool);
  const b = await toPage(page, spot);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, a.y + 5, { steps: 2 });
  await page.mouse.move(b.x, b.y, { steps: 8 });
  const before = ((await roomInfo(page)).tasks.webs.spots as HoldSpot[])[0].progress;
  await page.waitForTimeout(1200);
  const held = ((await roomInfo(page)).tasks.webs.spots as HoldSpot[])[0].progress;
  expect(held - before).toBeLessThan(0.1);
  await page.mouse.up();
  // prachovka se vrací do kouta
  await page.waitForTimeout(700);
  await sweepWebs(page, spot.id);
  expect(((await roomInfo(page)).tasks.webs.spots as HoldSpot[])[0].done).toBe(true);
});

test('prostěradlo se v ruce zmuchlá, pod ním je houpací křeslo, které se rozhoupe', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(ATTIC);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const stuff = (await roomInfo(page)).tasks.stuff;
  const sheet = (stuff.items as Item[]).find((i) => i.id === 'sheet')!;
  // pod prostěradlem se křeslo nehoupe
  await tap(page, { x: sheet.x, y: sheet.y });
  await page.waitForTimeout(600);
  expect((await live(page, 'rocker', 'rocks'))).toBe(0);

  // v ruce je z prostěradla zmuchlaný uzlík
  const a = await toPage(page, sheet);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x - 40, a.y - 20, { steps: 4 });
  const carried = ((await roomInfo(page)).tasks.stuff.items as Item[]).find((i) => i.id === 'sheet')!;
  expect(carried.texture).toBe('a_sheet_bundle');
  const basket = await toPage(page, targetOf(stuff, 'basket'));
  await page.mouse.move(basket.x, basket.y, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => ((await roomInfo(page)).tasks.stuff.items as Item[]).find((i) => i.id === 'sheet')!.placed).toBe(true);

  await tap(page, { x: 1160, y: 590 });
  await expect.poll(async () => (await live(page, 'rocker', 'rocks'))).toBe(1);
  await expect.poll(async () => (await live(page, 'rocker', 'busy')), { timeout: 5000 }).toBe(false);
  expect(errors).toEqual([]);
});

test('podkroví žije: ptáček na okénku, postel péruje, hrací skříňka hraje', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(ATTIC);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await tap(page, { x: 650, y: 370 });
  await expect.poll(async () => (await live(page, 'atticWindow', 'visits'))).toBe(1);
  await tap(page, { x: 120, y: 640 });
  await expect.poll(async () => (await live(page, 'bed', 'bounces'))).toBe(1);
  await tap(page, { x: 975, y: 420 });
  await expect.poll(async () => (await live(page, 'musicbox', 'plays'))).toBe(1);
  // všechno se samo vrátí, ať jde pustit znovu
  await expect
    .poll(async () => [(await live(page, 'atticWindow', 'busy')), (await live(page, 'bed', 'busy')), (await live(page, 'musicbox', 'busy'))], { timeout: 12_000 })
    .toEqual([false, false, false]);
  expect(errors).toEqual([]);
});

test('po zahradě se odemkne podkroví a po něm přijde velká oslava', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&seed=1');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await page.evaluate(() => {
    const st = window.__pomocnicek!.state;
    for (const r of ['kitchen', 'livingroom', 'bathroom', 'kidsroom', 'laundry', 'garage', 'garden']) st.completeRoom(r, `sticker_${r}`);
  });
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('attic'))).toBe(true);
  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  // pohár ještě není, dům není celý uklizený
  expect(await page.evaluate(() => Boolean((window.__pomocnicek!.game.scene.getScene('Map') as any).children.getByName('trophy-button')))).toBe(false);
  await page.waitForTimeout(400);
  await tap(page, { x: 490, y: 100 });
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  expect((await roomInfo(page)).room).toBe('attic');
  await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).debugCompleteAll());
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 15_000 }).toBe(true);
  await tap(page, { x: 70, y: 66 });
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await expect.poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).stamped)).toBe('attic');
  await expect
    .poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).finales))
    .toBe(1);
  expect(errors).toEqual([]);
});

test('podkroví zní ze zvukových souborů: ometání, věci do truhly, smetáček, smeták a věci na ťuknutí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1'); // bez ?mute
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'attic' }));
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500); // soubory se dekódují
  const count = async (id: string) => (await samplesPlayed(page))[id] ?? 0;

  await tap(page, { x: 650, y: 370 }); // ptáček na okénku
  await tap(page, { x: 120, y: 640 }); // postel
  await tap(page, { x: 975, y: 420 }); // hrací skříňka
  expect(await samplesPlayed(page)).toMatchObject({ bed: 1, music_open: 1 });
  await expect.poll(() => count('bird'), { timeout: 5000 }).toBe(1);
  // melodie hraje vcelku, dokud se nezavře víčko
  await expect.poll(() => count('music_close'), { timeout: 12_000 }).toBe(1);
  expect(await count('music_box')).toBe(1);

  await carrySpiders(page);
  await sweepWebs(page);
  await expect.poll(async () => (await roomInfo(page)).tasks.webs.done).toBe(true);
  await tidyStuff(page);
  await expect.poll(() => count('chest_close'), { timeout: 5000 }).toBe(1);
  // věci se zvedají potichu a zazní, až dopadnou
  expect(await samplesPlayed(page)).toMatchObject({ sheet: 1, fabric: 2, plush: 1, block: 1, chest_creak: 1 });
  await tap(page, { x: 1160, y: 590 }); // houpací křeslo
  await expect.poll(() => count('rocking'), { timeout: 5000 }).toBeGreaterThan(3);

  await expect.poll(async () => (await roomInfo(page)).tasks.chest.hidden).toBe(false);
  const { chest, table, rug } = (await roomInfo(page)).tasks;
  await scrubWith(page, chest.tool, { x: chest.x, y: chest.y - chest.h * 0.05 }, chest.w * 0.8, chest.h * 0.3, 10);
  await scrubWith(page, table.tool, { x: table.x - table.w * 0.12, y: table.y - table.h * 0.23 }, table.w * 0.6, table.h * 0.24, 10);
  await scrubWith(page, rug.tool, { x: rug.x, y: rug.y }, rug.w * 0.9, rug.h * 0.8, 20);
  for (const id of ['duster', 'brush', 'scrub', 'carpet']) expect(await count(id), id).toBeGreaterThan(0);
  expect(await count('grit')).toBe(0);
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBe(0);
  expect(errors).toEqual([]);
});
