import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, samplesPlayed, scrubWith, tap, toPage } from './helpers';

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
  // dvě mrkvičky zbyly v bedýnce, sní je myška a oslava počká, až uteče
  expect((info.tasks.rabbit.items as Item[]).filter((i) => !i.placed).length).toBe(2);
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('mouse').ate)).toBe(2);

  // domeček → mapa: zahrada dostane známku a odemkne se podkroví (velká oslava až po něm)
  await tap(page, { x: 70, y: 66 });
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await expect.poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).stamped)).toBe('garden');
  expect(await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Map') as any).finales)).toBe(0);
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('attic'))).toBe(true);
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
  // zbylé dvě mrkvičky si přiběhne sníst myška
  const ate = () => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('mouse').ate);
  await expect.poll(ate, { timeout: 15_000 }).toBe(2);
  // díra po myšce zůstane
  await expect
    .poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).children.getByName('mouse_hole').alpha), { timeout: 10_000 })
    .toBe(1);
  const gone = ((await roomInfo(page)).tasks.rabbit.items as (Item & { gone: boolean })[]).filter((i) => i.gone);
  expect(gone.map((i) => i.visible)).toEqual([false, false]);
  await expect
    .poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('mouse').busy), { timeout: 10_000 })
    .toBe(false);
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
    for (const r of ['kitchen', 'livingroom', 'bathroom', 'kidsroom', 'laundry', 'garage', 'garden', 'attic']) st.completeRoom(r, `sticker_${r}`);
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

test('konev kape vodu do hlíny, kytka vyroste a pod ní zůstane mokrá hlína', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARDEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  // kytka při zalévání roste přes mezikroky (stonek se narovnává), neprolíná se
  const water = (await roomInfo(page)).tasks.water;
  const a = await toPage(page, water.tool);
  const pink = (water.spots as HoldSpot[])[0];
  const b = await toPage(page, { x: pink.x - 10, y: pink.y - pink.h / 2 - 20 });
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, a.y + 5, { steps: 2 });
  await page.mouse.move(b.x, b.y, { steps: 8 });
  const textures = new Set<string>();
  for (let i = 0; i < 12; i++) {
    textures.add(await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).children.getByName('pink').texture.key));
    await page.waitForTimeout(water.ms / 10);
  }
  await page.mouse.up();
  await page.waitForTimeout(600); // konev se vrátí na místo
  expect([...textures].filter((t) => t.startsWith('flower_pink_grow')).length).toBeGreaterThan(3);
  await waterFlowers(page);
  const soaked = await page.evaluate(() => {
    const scene = window.__pomocnicek!.game.scene.getScene('Room') as any;
    return ['pink', 'yellow', 'purple'].map((id) => scene.children.getByName(`${id}_soak`)?.alpha ?? -1);
  });
  expect(soaked).toEqual([1, 1, 1]);
  expect(errors).toEqual([]);
});

test('listí se hrne na hromádku, hrábě se opřou zpátky o strom a z hromádky vykoukne ježek', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARDEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const leaves = (await roomInfo(page)).tasks.leaves;
  expect(leaves.pile.scale).toBe(0);
  // na hromádku se ťukat nedá, dokud tam není
  await tap(page, { x: 76, y: 745 });
  const hog = () =>
    page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get('hedgehog').peeked);
  expect(await hog()).toBe(0);
  for (let i = 0; i < 5 && !(await roomInfo(page)).tasks.leaves.done; i++) {
    await scrubWith(page, leaves.tool, { x: leaves.x, y: leaves.y }, leaves.w * 0.88, leaves.h * 0.75, 22);
  }
  await expect.poll(async () => (await roomInfo(page)).tasks.leaves.pile.scale).toBe(1);
  // hrábě se po hrabání samy uklidí ke stromu (vyklouznou z ruky) a úkol na ně počká
  await expect.poll(async () => (await roomInfo(page)).tasks.leaves.toolStowed).toBe(true);
  // hrábě zase stojí opřené o strom
  await expect
    .poll(() =>
      page.evaluate(() => {
        const r = (window.__pomocnicek!.game.scene.getScene('Room') as any).children.getByName('rake');
        return [Math.round(r.x), Math.round(r.y), Math.round(r.angle)];
      }),
    )
    .toEqual([262, 566, -12]);
  await tap(page, { x: 76, y: 745 });
  await expect.poll(hog).toBe(1);
  expect(errors).toEqual([]);
});

test('na zahradě ožije slunce, motýlek v zalitých kytkách a králíček poskočí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARDEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const life = (key: string, field: string) =>
    page.evaluate(([k, f]) => (window.__pomocnicek!.game.scene.getScene('Room') as any).data.get(k)[f], [key, field]);
  // slunce: mráček s deštěm a duha
  await tap(page, { x: 1035, y: 130 });
  await expect.poll(() => life('sun', 'rained')).toBe(1);
  await expect.poll(() => life('sun', 'busy'), { timeout: 10_000 }).toBe(false);
  // svadlé kytky: ťuknutí volá konev, motýlek ještě ne
  await tap(page, { x: 860, y: 440 });
  expect(await life('butterfly', 'flown')).toBe(0);
  await waterFlowers(page);
  await tap(page, { x: 860, y: 440 });
  await expect.poll(() => life('butterfly', 'flown')).toBe(1);
  await expect.poll(() => life('butterfly', 'busy'), { timeout: 10_000 }).toBe(false);
  // králíček
  const hops = () =>
    page.evaluate(() => {
      const scene = window.__pomocnicek!.game.scene.getScene('Room') as any;
      return scene.tasks.find((t: any) => t.def.id === 'rabbit').targets.find((t: any) => t.def.id === 'rabbit').hops;
    });
  await tap(page, { x: 1150, y: 640 });
  await expect.poll(hops).toBe(1);
  // z jabloně vykoukne ptáček (pokaždé jinde)
  await tap(page, { x: 100, y: 240 });
  await expect.poll(() => life('treeBird', 'peeked')).toBe(1);
  await expect.poll(() => life('treeBird', 'busy'), { timeout: 10_000 }).toBe(false);
  // za plotem proběhne koník
  await tap(page, { x: 480, y: 370 });
  await expect.poll(() => life('pony', 'ran')).toBe(1);
  await expect.poll(() => life('pony', 'busy'), { timeout: 10_000 }).toBe(false);
  expect(errors).toEqual([]);
});

test('když se hrabe naposled, oslava (známka) počká, až hrábě stojí u stromu', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(GARDEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.evaluate(() => {
    const scene = window.__pomocnicek!.game.scene.getScene('Room') as any;
    for (const t of scene.tasks) if (t.def.id !== 'leaves') t.forceComplete();
  });
  const leaves = (await roomInfo(page)).tasks.leaves;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 1280;
  const P = (x: number, y: number) => ({ x: box.x + x * k, y: box.y + y * k });
  // hrabe a hrábě drží v ruce, dokud oslava nezačne (dítě je nepustí)
  const a = P(leaves.tool.x, leaves.tool.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 0; i < 6 && !(await roomInfo(page)).tasks.leaves.done; i++) {
    for (let y = leaves.y - leaves.h * 0.38; y <= leaves.y + leaves.h * 0.38; y += 22) {
      const l = P(leaves.x - leaves.w * 0.44, y);
      const r = P(leaves.x + leaves.w * 0.44, y);
      await page.mouse.move(l.x, l.y, { steps: 4 });
      await page.mouse.move(r.x, r.y, { steps: 14 });
    }
  }
  const atCelebration = await page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const scene = window.__pomocnicek!.game.scene.getScene('Room') as any;
        const check = () => {
          const info = scene.debugInfo();
          if (info.celebrated) resolve(info.tasks.leaves.toolStowed);
          else setTimeout(check, 30);
        };
        check();
      }),
  );
  await page.mouse.up();
  expect(atCelebration).toBe(true);
  expect(errors).toEqual([]);
});

test('zahrada zní ze zvukových souborů: konev, jablka, jahody, hrabání, králíček a věci na ťuknutí', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1'); // bez ?mute
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await page.evaluate(() => window.__pomocnicek!.game.scene.getScene('Map').scene.start('Room', { roomId: 'garden' }));
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500); // soubory se dekódují
  const count = async (id: string) => (await samplesPlayed(page))[id] ?? 0;

  await tap(page, { x: 1035, y: 130 }); // slunce: mráček s deštěm
  await tap(page, { x: 480, y: 370 }); // koník za plotem
  await tap(page, { x: 640, y: 250 }); // ptačí budka
  await expect.poll(() => count('rain'), { timeout: 5000 }).toBe(1);
  await expect.poll(() => count('bird'), { timeout: 5000 }).toBe(2);
  expect(await count('neigh')).toBe(1);
  await tap(page, { x: 100, y: 240 }); // ptáček v jabloni
  await expect.poll(() => count('bird'), { timeout: 5000 }).toBe(3);

  await waterFlowers(page);
  // motýlek i poskočení králíčka jsou bez zvuku
  const wings = await count('wings');
  await tap(page, { x: 860, y: 440 });
  await tap(page, { x: 1150, y: 640 });
  const { harvest, leaves } = (await roomInfo(page)).tasks;
  for (const item of harvest.items as Item[]) await drag(page, item, targetOf(harvest, item.target));
  // jablko křupne na větvi a dopadne do košíku, jahoda zní měkce při sebrání i v misce
  expect(await samplesPlayed(page)).toMatchObject({ apple_pick: 4, apple: 4, berry: 6 });

  for (let i = 0; i < 5 && !(await roomInfo(page)).tasks.leaves.done; i++) {
    await scrubWith(page, leaves.tool, { x: leaves.x, y: leaves.y }, leaves.w * 0.88, leaves.h * 0.75, 22);
  }
  await expect.poll(async () => (await roomInfo(page)).tasks.leaves.toolStowed).toBe(true);
  await tap(page, { x: 76, y: 745 }); // ježek v hromádce
  await expect.poll(() => count('sniff'), { timeout: 5000 }).toBe(1);

  await feedRabbit(page, 3);
  await expect.poll(() => count('crunch')).toBe(3);
  // zbylé dvě mrkvičky schroupe myška a pak vykoukne
  await expect.poll(() => count('mouse'), { timeout: 15_000 }).toBe(1);
  expect(await count('wings')).toBe(wings);
  expect(await count('plush')).toBe(0);
  for (const id of ['watering', 'hoof', 'rake', 'leaf', 'leaves']) expect(await count(id), id).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__pomocnicek!.sampleStats.synth)).toBe(0);
  expect(errors).toEqual([]);
});
