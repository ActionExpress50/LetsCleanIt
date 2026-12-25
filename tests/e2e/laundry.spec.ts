import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, samplesPlayed, scrubWith, tap, toPage, type Pt } from './helpers';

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
  expect((washed.items as Item[]).map((i) => i.texture)).toEqual(['l_tshirt_clean', 'l_shorts_clean', 'l_dress_clean', 'l_scarf_clean']);
  for (const item of washed.items as Item[]) await drag(page, item, targetOf(washed, item.then!));

  info = await roomInfo(page);
  for (const id of ['powder', 'wash', 'socks', 'iron']) expect(info.tasks[id].done).toBe(true);
  expect((info.tasks.wash.items as Item[]).map((i) => i.texture)).toEqual([
    'l_tshirt_hang', 'l_shorts_hang', 'l_dress_hang', 'l_scarf_hang',
  ]);
  expect((info.tasks.socks.items as Item[]).map((i) => i.texture)).toEqual(['sock_red_pair', 'sock_blue_pair', 'sock_green_pair']);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.stickers).toContain('sticker_laundry');
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('garage'))).toBe(true);
  expect(errors).toEqual([]);
});

test('prádlo jde do pračky i před práškem: pračka počká, až se prášek nasype', async ({ page }) => {
  await page.goto(LAUNDRY);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const wash = (await roomInfo(page)).tasks.wash;
  expect(wash.blocked).toBe(false);
  for (const item of wash.items as Item[]) await drag(page, item, targetOf(wash, item.target));
  await expect.poll(async () => (await roomInfo(page)).tasks.wash.waiting).toBe(true);
  // bez prášku se nepere
  await page.waitForTimeout(4500);
  expect((await roomInfo(page)).tasks.wash.phase).toBe(0);
  // šuplík s práškem je vysunutý, po nasypání zajede
  const drawerVisible = () =>
    page.evaluate(() => {
      const sc = window.__pomocnicek!.game.scene.getScene('Room');
      return (sc.children.getByName('drawer_done') as any)?.visible ?? false;
    });
  await pourPowder(page);
  await expect.poll(drawerVisible).toBe(false);
  await expect.poll(async () => (await roomInfo(page)).tasks.wash.phase, { timeout: 10_000 }).toBe(1);
});

test('vyžehlená košile, žehlička i prkno se uklidí na své místo', async ({ page }) => {
  await page.goto(LAUNDRY);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await ironShirt(page);
  const look = () =>
    page.evaluate(() => {
      const sc = window.__pomocnicek!.game.scene.getScene('Room');
      const at = (n: string) => {
        const o = sc.children.getByName(n) as any;
        return o ? { x: Math.round(o.x), y: Math.round(o.y), tex: o.texture.key } : null;
      };
      return { shirt: at('shirt_iron'), board: at('iron_board'), iron: at('iron') };
    });
  await expect.poll(look, { timeout: 8000 }).toEqual({
    shirt: { x: 560, y: 402, tex: 'shirt_folded' },
    board: { x: 406, y: 404, tex: 'iron_board_folded' },
    iron: { x: 672, y: 421, tex: 'iron' },
  });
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

test('okénko, kuličky, lahvička a světlo na ťuknutí ožijí a samy se vrátí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LAUNDRY);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const life = (key: string, field: string) =>
    page.evaluate(([k, f]) => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get(k)[f], [key, field]);
  // okénko: pokaždé jiné počasí
  await tap(page, { x: 560, y: 230 });
  await expect.poll(() => life('window', 'shown')).toEqual(['sun']);
  await expect.poll(() => life('window', 'busy'), { timeout: 8000 }).toBe(false);
  await tap(page, { x: 560, y: 230 });
  await expect.poll(() => life('window', 'shown')).toEqual(['sun', 'rain']);
  // kuličky spadnou a vrátí se
  await tap(page, { x: 195, y: 285 });
  await expect.poll(() => life('balls', 'fell')).toBe(1);
  await expect.poll(() => life('balls', 'busy'), { timeout: 6000 }).toBe(false);
  // lahvička se rozlije a sama postaví
  await tap(page, { x: 113, y: 262 });
  await expect.poll(() => life('bottle', 'spilled')).toBe(1);
  await expect.poll(() => life('bottle', 'busy'), { timeout: 6000 }).toBe(false);
  // světlo se rozsvítí a samo zhasne
  await tap(page, { x: 1000, y: 120 });
  await expect.poll(() => life('lamp', 'on')).toBe(true);
  await expect.poll(() => life('lamp', 'on'), { timeout: 9000 }).toBe(false);
  expect(errors).toEqual([]);
});

test('prádelna zní ze zvukových souborů: prášek, pračka, šňůra, ponožky, žehlení a věci na ťuknutí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1'); // bez ?mute
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'laundry' }));
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500); // soubory se dekódují
  const count = async (id: string) => (await samplesPlayed(page))[id] ?? 0;
  /** okénko přivolá další počasí, až když se vyjasní to předchozí */
  const nextWeather = async () => {
    const busy = () => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('window').busy);
    await expect.poll(busy, { timeout: 8000 }).toBe(false);
    await tap(page, { x: 560, y: 230 });
  };

  await nextWeather(); // sluníčko
  await tap(page, { x: 195, y: 285 }); // kuličky: 3× dopadnou, 3× vyskočí a 3× jsou zpátky
  await tap(page, { x: 113, y: 262 }); // aviváž: zakolébá se, spadne, postaví se
  await tap(page, { x: 1000, y: 120 }); // světlo
  await tap(page, { x: 1168, y: 704 }); // kočička
  await expect.poll(() => count('dryer_ball'), { timeout: 6000 }).toBe(9);
  await expect.poll(() => count('toy'), { timeout: 6000 }).toBe(3);

  const { wash, socks } = (await roomInfo(page)).tasks;
  await pourPowder(page);
  for (const item of wash.items as Item[]) await drag(page, item, targetOf(wash, item.target));
  await nextWeather(); // déšť
  for (const item of socks.items as Item[]) await drag(page, item, targetOf(socks, item.target));
  await expect.poll(async () => (await roomInfo(page)).tasks.wash.phase, { timeout: 10_000 }).toBe(1);
  // prádlo ze země a z pračky se zvedá potichu, slyšet je v bubnu
  expect(await samplesPlayed(page)).toMatchObject({ fabric: 4, cloth: 3, drawer_close: 1, washer_close: 1, washer_run: 1, washer_open: 1, gel: 1, meow: 1, rain_window: 1 });

  await nextWeather(); // bouřka
  const washed = (await roomInfo(page)).tasks.wash;
  for (const item of washed.items as Item[]) await drag(page, item, targetOf(washed, item.then!));
  expect(await count('towel')).toBe(4);
  await ironShirt(page);
  // košile se složí na poličku a prkno se sklapne
  await expect.poll(() => count('iron_board'), { timeout: 6000 }).toBe(1);
  expect(await count('fabric')).toBe(5);
  await expect.poll(() => count('thunder'), { timeout: 6000 }).toBe(2);
  for (const id of ['powder', 'iron', 'switch']) expect(await count(id), id).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBe(0);
  expect(errors).toEqual([]);
});
