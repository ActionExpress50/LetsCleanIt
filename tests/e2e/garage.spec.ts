import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, scrubWith, tap, toPage, type Pt } from './helpers';

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const GARAGE = '/?mute&seed=1&room=garage';

type Spot = { id: string; x: number; y: number };
type Item = { id: string; x: number; y: number; target: string; placed: boolean };
type HoldSpot = Spot & { w: number; h: number; done: boolean };
const targetOf = (task: { targets: Spot[] }, id: string): Spot => task.targets.find((t) => t.id === id)!;

/** Vezme hadici a míří s ní tak, aby proud vody dopadal postupně na každý flek bláta. */
async function rinseCar(page: Page): Promise<void> {
  const rinse = (await roomInfo(page)).tasks.rinse;
  const a = await toPage(page, rinse.tool);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, a.y + 5, { steps: 2 });
  for (const s of rinse.spots as HoldSpot[]) {
    // bláto smývá konec proudu, ne hubice: hubice je o délku proudu vedle
    const b = await toPage(page, { x: s.x - rinse.jet.dx, y: s.y - rinse.jet.dy });
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.waitForTimeout(rinse.ms + 500);
  }
  await page.mouse.up();
  await expect.poll(async () => (await roomInfo(page)).tasks.rinse.done).toBe(true);
}

/** Pumpičkou nafoukne kolo s hadičkou, přendá hadičku na druhé kolo a nafoukne i to. */
async function pumpBike(page: Page): Promise<void> {
  const pump = (await roomInfo(page)).tasks.pump;
  await hold(page, pump.control, pump.ms + 600);
  let now = (await roomInfo(page)).tasks.pump;
  expect(now.spots.filter((s: HoldSpot) => s.done).length).toBe(1);
  expect(now.done).toBe(false);
  const next = now.spots.find((s: HoldSpot & { valve: Pt }) => !s.done) as HoldSpot & { valve: Pt };
  await drag(page, now.clip, next.valve);
  now = (await roomInfo(page)).tasks.pump;
  expect(now.clip.on).toBe(next.id);
  await hold(page, pump.control, pump.ms + 600);
  await expect.poll(async () => (await roomInfo(page)).tasks.pump.done).toBe(true);
}

/** Podrží prst na místě `ms` milisekund. */
async function hold(page: Page, at: Pt, ms: number): Promise<void> {
  const p = await toPage(page, at);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
  await page.waitForTimeout(200);
}

test('celou garáž jde dohrát jen dotykem a odemkne zahradu', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARAGE);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let info = await roomInfo(page);
  expect(Object.keys(info.tasks)).toEqual(['rinse', 'car', 'pump', 'tools', 'puddles', 'sweep']);

  // 1) hadicí opláchnout bláto
  await rinseCar(page);

  // 2) houbičkou vydrhnout auto
  const car = info.tasks.car;
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.car.done; i++) {
    await scrubWith(page, car.tool, { x: car.x, y: car.y }, car.w * 0.8, car.h * 0.55);
  }

  // 3) pumpičkou nafouknout jedno kolo, přendat hadičku a nafouknout druhé
  await pumpBike(page);

  // 4) nářadí na desku podle obrysů
  const tools = info.tasks.tools;
  for (const item of tools.items as Item[]) await drag(page, item, targetOf(tools, item.target));

  // 5) hadrem vytřít louže, které po opláchnutí natekly na zem (nářadí už je uklizené)
  const puddles = info.tasks.puddles;
  for (let i = 0; i < 6 && !(await roomInfo(page)).tasks.puddles.done; i++) {
    await scrubWith(page, puddles.tool, { x: puddles.x, y: puddles.y }, puddles.w * 0.9, puddles.h * 0.85, 18);
  }

  // 6) koštětem zamést (prach pod vodou už hadr smyl)
  const sweep = info.tasks.sweep;
  for (let i = 0; i < 6 && !(await roomInfo(page)).tasks.sweep.done; i++) {
    await scrubWith(page, sweep.tool, { x: sweep.x, y: sweep.y }, sweep.w * 0.94, sweep.h * 0.84, 22);
  }

  info = await roomInfo(page);
  const ids = ['rinse', 'car', 'pump', 'tools', 'puddles', 'sweep'];
  expect(ids.filter((id) => !info.tasks[id].done)).toEqual([]);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.stickers).toContain('sticker_garage');
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('garden'))).toBe(true);
  expect(errors).toEqual([]);
});

test('zablácené auto se houbičkou drhnout nedá, nejdřív hadice', async ({ page }) => {
  await page.goto(GARAGE);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const info = await roomInfo(page);
  expect(info.tasks.car.blocked).toBe(true);
  expect(info.tasks.puddles.blocked).toBe(true);
  expect(info.tasks.sweep.blocked).toBe(true);
  // louže ještě nejsou vidět, objeví se až s vodou z hadice
  const puddleAlpha = () =>
    page.evaluate(() => {
      const scene = window.__pomocnicek!.game.scene.getScene('Room');
      const rt = scene.children.list.find((o: any) => o.type === 'RenderTexture' && o.width === 540) as any;
      return rt.alpha;
    });
  expect(await puddleAlpha()).toBe(0);
  const car = info.tasks.car;
  await scrubWith(page, car.tool, { x: car.x, y: car.y }, car.w * 0.8, car.h * 0.55);
  expect((await roomInfo(page)).tasks.car.ratio).toBe(0);
  await rinseCar(page);
  expect((await roomInfo(page)).tasks.car.blocked).toBe(false);
  await expect.poll(puddleAlpha).toBe(1);
  // vytírat jde až po uklizení nářadí, které leží v loužích
  expect((await roomInfo(page)).tasks.puddles.blocked).toBe(true);
  const tools = (await roomInfo(page)).tasks.tools;
  for (const item of tools.items as Item[]) await drag(page, item, targetOf(tools, item.target));
  await expect.poll(async () => (await roomInfo(page)).tasks.puddles.blocked).toBe(false);
  // zametat jde až po vytření vody; hadr smyje i prach pod loužemi
  expect((await roomInfo(page)).tasks.sweep.blocked).toBe(true);
  const puddles = (await roomInfo(page)).tasks.puddles;
  for (let i = 0; i < 6 && !(await roomInfo(page)).tasks.puddles.done; i++) {
    await scrubWith(page, puddles.tool, { x: puddles.x, y: puddles.y }, puddles.w * 0.9, puddles.h * 0.85, 18);
  }
  const sweep = (await roomInfo(page)).tasks.sweep;
  expect(sweep.blocked).toBe(false);
  expect(sweep.ratio).toBeGreaterThan(0.2);
});

test('pumpička nafukuje jen kolo, na kterém je hadička', async ({ page }) => {
  await page.goto(GARAGE);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const pump = (await roomInfo(page)).tasks.pump;
  expect(pump.clip.on).toBe(pump.spots[0].id);
  await hold(page, pump.control, 1500);
  const now = (await roomInfo(page)).tasks.pump;
  expect(now.spots[0].progress).toBeGreaterThan(0.2);
  expect(now.spots[1].progress).toBe(0);
  // budík: tlak stoupá s nafukováním
  expect(now.gauge).toBeGreaterThan(pump.gauge + 40);
  // splasklé kolo leží níž a při nafukování se zvedá, rám kola i bláto na kole jedou s ním
  const sag = () => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('bell').sagNow as number);
  const mudY = async () => (await roomInfo(page)).tasks.rinse.spots.map((s: { y: number }) => s.y).slice(-2);
  expect(pump.spots[0].y).toBeGreaterThan(now.spots[0].y);
  expect(now.spots[1].y).toBe(pump.spots[1].y);
  expect(await sag()).toBeGreaterThan(0);
  const mudBefore = await mudY();
  await pumpBike(page);
  const after = (await roomInfo(page)).tasks.pump;
  expect(after.spots.map((s: { y: number }) => s.y)).toEqual([586, 586]);
  expect(await sag()).toBeCloseTo(0, 5);
  const mudAfter = await mudY();
  expect(mudAfter[0]).toBeLessThan(mudBefore[0]);
  expect(mudAfter[1]).toBeLessThan(mudBefore[1]);
});

test('kladivo patří jen do obrysu kladiva', async ({ page }) => {
  await page.goto(GARAGE);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const tools = (await roomInfo(page)).tasks.tools;
  const hammer = tools.items[0] as Item;
  await drag(page, hammer, targetOf(tools, 'wrench'));
  const now = async () => ((await roomInfo(page)).tasks.tools.items as Item[])[0];
  await expect.poll(async () => {
    const h = await now();
    return !h.placed && Math.hypot(h.x - hammer.x, h.y - hammer.y) < 2;
  }).toBe(true);
  await drag(page, hammer, targetOf(tools, 'hammer'));
  await expect.poll(async () => (await now()).placed).toBe(true);
});

test('rádio na ťuknutí zahraje', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARAGE);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await tap(page, { x: 150, y: 152 });
  await expect.poll(() =>
    page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('radio').played),
  ).toBe(1);
  expect(errors).toEqual([]);
});

test('vrata, umyté auto, zvonek a myška na ťuknutí ožijí a samy se vrátí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARAGE);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const life = (key: string, field: string) =>
    page.evaluate(([k, f]) => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get(k)[f], [key, field]);
  // vrata se vytáhnou a samy sjedou
  await tap(page, { x: 460, y: 300 });
  await expect.poll(() => life('door', 'opened')).toBe(1);
  await expect.poll(() => life('door', 'busy'), { timeout: 10_000 }).toBe(false);
  // myška vykoukne a schová se
  await tap(page, { x: 74, y: 540 });
  await expect.poll(() => life('mouse', 'peeked')).toBe(1);
  await expect.poll(() => life('mouse', 'busy'), { timeout: 5000 }).toBe(false);
  // zvonek zazvoní
  await tap(page, { x: 826, y: 450 });
  await expect.poll(() => life('bell', 'rang')).toBe(1);
  // zablácené auto netroubí (ťuknutí patří mytí), umyté ano
  await tap(page, { x: 420, y: 540 });
  await page.waitForTimeout(300);
  expect(await life('horn', 'honked')).toBe(0);
  await rinseCar(page);
  const car = (await roomInfo(page)).tasks.car;
  for (let i = 0; i < 8 && !(await roomInfo(page)).tasks.car.done; i++) {
    await scrubWith(page, car.tool, { x: car.x, y: car.y }, car.w * 0.8, car.h * 0.55);
  }
  await page.waitForTimeout(600);
  await tap(page, { x: 420, y: 540 });
  await expect.poll(() => life('horn', 'honked')).toBe(1);
  await expect.poll(() => life('horn', 'busy'), { timeout: 4000 }).toBe(false);
  expect(errors).toEqual([]);
});

test('zametené koště se samo pověsí na háček', async ({ page }) => {
  await page.goto(GARAGE);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).debugCompleteAll());
  await expect.poll(async () => (await roomInfo(page)).tasks.sweep.toolStowed, { timeout: 15_000 }).toBe(true);
  const broom = await page.evaluate(() => {
    const scene = window.__pomocnicek!.game.scene.getScene('Room');
    const img = scene.children.list.find((o: any) => o.texture?.key === 'broom') as any;
    return [Math.round(img.x), Math.round(img.y)];
  });
  expect(broom).toEqual([1246, 452]);
});

test('po nápovědě (žárovce) hadice nezmizí a jde dál vzít do ruky', async ({ page }) => {
  // hubice je zrcadlená (scaleX = -1): pulzování nápovědy ji dřív zmenšilo na nulu a zmizela
  const errors = collectErrors(page);
  await page.goto(GARAGE);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const nozzleScale = () =>
    page.evaluate(() => {
      const n = window.__pomocnicek!.game.scene.getScene('Room').children.getByName('nozzle') as any;
      return { x: n.scaleX, y: n.scaleY };
    });
  await tap(page, { x: 1210, y: 66 });
  await expect.poll(async () => (await roomInfo(page)).hintActive, { timeout: 2000 }).toBe(true);
  await page.waitForTimeout(300);
  const mid = await nozzleScale();
  expect(mid.x).toBeLessThan(-0.9);
  expect(mid.y).toBeGreaterThan(0.9);
  // dotyk kamkoli nápovědu schová a hubice má zase svou velikost
  await tap(page, { x: 780, y: 420 });
  await expect.poll(async () => (await roomInfo(page)).hintActive, { timeout: 1000 }).toBe(false);
  expect(await nozzleScale()).toEqual({ x: -1, y: 1 });
  // houbička na zablácené auto: hadice poskočí („nejdřív já“), ale nezmizí
  const car = (await roomInfo(page)).tasks.car;
  await scrubWith(page, car.tool, { x: car.x, y: car.y }, car.w * 0.8, car.h * 0.55);
  await page.waitForTimeout(800);
  expect(await nozzleScale()).toEqual({ x: -1, y: 1 });
  await rinseCar(page);
  expect(errors).toEqual([]);
});

const samplesPlayed = (page: Page) => page.evaluate(() => ({ ...window.__pomocnicek!.sampleStats.played }) as Record<string, number>);

test('činnosti v garáži znějí ze zvukových souborů', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1'); // bez ?mute
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'garage' }));
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500); // soubory se dekódují
  await tap(page, { x: 826, y: 450 }); // zvonek
  const tools = (await roomInfo(page)).tasks.tools;
  const hammer = tools.items[0] as Item;
  await drag(page, hammer, targetOf(tools, 'hammer'));
  await rinseCar(page);
  await pumpBike(page);
  const car = (await roomInfo(page)).tasks.car;
  await scrubWith(page, car.tool, { x: car.x, y: car.y }, car.w * 0.6, car.h * 0.3);
  const played = await samplesPlayed(page);
  for (const id of ['bell', 'metal_pick', 'metal', 'hose', 'splash', 'pump', 'clip', 'sponge']) {
    expect(played[id] ?? 0, id).toBeGreaterThan(0);
  }
  // hadice je jedna souvislá smyčka, ne série cvaknutí
  expect(played.hose).toBeLessThanOrEqual(3);
  // vrata při dovření dopadnou a dvakrát poskočí, venku zacvrliká ptáček
  await tap(page, { x: 460, y: 300 });
  await expect.poll(async () => (await samplesPlayed(page)).garage_bounce ?? 0, { timeout: 15_000 }).toBe(2);
  const door = await samplesPlayed(page);
  expect(door.garage_slam).toBe(1);
  expect(door.bird).toBe(1);
  expect(door.hose_end).toBe(door.hose);
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBe(0);
  expect(errors).toEqual([]);
});

test('bez zvukových souborů garáž funguje dál (zahrají náhradní tóny)', async ({ page }) => {
  const crashes: string[] = [];
  page.on('pageerror', (e) => crashes.push(e.message));
  await page.route('**/audio/sfx/**', (r) => r.abort());
  await page.goto('/?seed=1&room=garage');
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await tap(page, { x: 826, y: 450 });
  const tools = (await roomInfo(page)).tasks.tools;
  await drag(page, tools.items[0] as Item, targetOf(tools, 'hammer'));
  await expect.poll(async () => ((await roomInfo(page)).tasks.tools.items as Item[])[0].placed).toBe(true);
  expect(await samplesPlayed(page)).toEqual({});
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBeGreaterThan(0);
  expect(crashes).toEqual([]);
});
