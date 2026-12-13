import { expect, test } from '@playwright/test';
import { activeScenes, collectErrors, drag, roomInfo, scrub, scrubWith, tap } from './helpers';
import voiceManifest from '../../src/data/voice-manifest.json' with { type: 'json' };

// ?mute = bez zvuku, ?seed = vždy stejné rozmístění nepořádku
const KITCHEN = '/?mute&seed=1&room=kitchen';

type Spot = { id: string; x: number; y: number };
/** Místo, kam předmět patří (koš v myčce, koš na odpadky). */
const zoneOf = (task: { targets: Spot[] }, item: { target: string }): Spot =>
  task.targets.find((t) => t.id === item.target)!;

test('úvod → mapa → kuchyň, bez chyb v konzoli', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);

  // zamčený obývák nikam nevede
  await tap(page, { x: 490, y: 290 });
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toEqual(['Map']);

  await tap(page, { x: 210, y: 290 }); // kuchyň
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  expect(errors).toEqual([]);
});

test('celá kuchyň jde dohrát jen dotykem, postup přežije znovuotevření', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  let info = await roomInfo(page);

  // 1) drag: nádobí do myčky, každý kus do svého koše
  const dw = info.tasks.dishwasher;
  for (const item of dw.items) await drag(page, item, zoneOf(dw, item));

  // 2) sort: odpadky do správných košů
  const trash = info.tasks.trash;
  for (const item of trash.items) {
    const target = trash.targets.find((t: { id: string }) => t.id === item.target);
    await drag(page, item, target);
  }

  // 3) scrub: houbičkou umýt pánev
  const pan = info.tasks.pan;
  for (let i = 0; i < 6 && !(await roomInfo(page)).tasks.pan.done; i++) {
    await scrubWith(page, pan.tool, { x: pan.x - pan.w * 0.15, y: pan.y }, pan.w * 0.7, pan.h * 0.95);
  }

  info = await roomInfo(page);
  expect(info.tasks.dishwasher.done).toBe(true);
  expect(info.tasks.trash.done).toBe(true);
  expect(info.tasks.pan.done).toBe(true);
  await expect.poll(async () => (await roomInfo(page)).celebrated).toBe(true);

  // samolepka je uložená a přežije reload
  await page.reload();
  const progress = await page.evaluate(() => window.__pomocnicek!.state.progress);
  expect(progress.completedRooms).toContain('kitchen');
  expect(progress.stickers).toContain('sticker_kitchen');
  // a obývák se odemkl
  expect(await page.evaluate(() => window.__pomocnicek!.state.isUnlocked('livingroom'))).toBe(true);
  expect(errors).toEqual([]);
});

test('špatně položený předmět se vrátí zpět (bez trestu)', async ({ page }) => {
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const info = await roomInfo(page);
  const plate = info.tasks.dishwasher.items[0];
  const paperBin = info.tasks.trash.targets.find((t: { id: string }) => t.id === 'paper');

  await drag(page, plate, paperBin);
  // animace návratu: počkej, až talíř doletí zpět na své místo
  await expect
    .poll(async () => {
      const after = (await roomInfo(page)).tasks.dishwasher.items[0];
      return !after.placed && Math.hypot(after.x - plate.x, after.y - plate.y) < 2;
    })
    .toBe(true);

  // talíř do horního koše myčky (patří dolů) → zpět; do dolního → zůstane
  const dw = info.tasks.dishwasher;
  const upper = dw.targets.find((t: Spot) => t.id === 'upper');
  await drag(page, plate, upper);
  await expect
    .poll(async () => {
      const after = (await roomInfo(page)).tasks.dishwasher.items[0];
      return !after.placed && Math.hypot(after.x - plate.x, after.y - plate.y) < 2;
    })
    .toBe(true);
  await drag(page, plate, zoneOf(dw, plate));
  expect((await roomInfo(page)).tasks.dishwasher.items[0].placed).toBe(true);

  // láhev do modrého (papír) → zpět; do žlutého (plast) → zůstane
  const bottle = info.tasks.trash.items.find((i: { id: string }) => i.id === 'bottle');
  const bottlePlaced = async () =>
    (await roomInfo(page)).tasks.trash.items.find((i: { id: string }) => i.id === 'bottle').placed;
  await drag(page, bottle, paperBin);
  expect(await bottlePlaced()).toBe(false);
  // počkej na návrat, ať se táhne z místa, kde láhev opravdu je
  await expect
    .poll(async () => {
      const b = (await roomInfo(page)).tasks.trash.items.find((i: { id: string }) => i.id === 'bottle');
      return Math.hypot(b.x - bottle.x, b.y - bottle.y) < 2;
    })
    .toBe(true);
  const plasticBin = info.tasks.trash.targets.find((t: { id: string }) => t.id === 'plastic');
  await drag(page, bottle, plasticBin);
  await expect.poll(bottlePlaced).toBe(true);
});

test('pánev umyje jen houbička, prst sám ne', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const pan = (await roomInfo(page)).tasks.pan;
  const center = { x: pan.x - pan.w * 0.15, y: pan.y };

  // prstem přes pánev (mimo houbičku, ta leží hned vedle): špína zůstane
  await scrub(page, { x: pan.x - 10, y: pan.y }, pan.w * 0.4, pan.h * 0.8, 14);
  expect((await roomInfo(page)).tasks.pan.ratio).toBe(0);

  // houbičkou: špína mizí a houbička se po puštění vrátí ke dřezu
  await scrubWith(page, pan.tool, center, pan.w * 0.7, pan.h * 0.9);
  expect((await roomInfo(page)).tasks.pan.ratio).toBeGreaterThan(0.2);
  const sponge = await page.evaluate(() => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    const s = room.children.getByName('sponge');
    return { x: s.x, y: s.y };
  });
  expect(Math.hypot(sponge.x - pan.tool.x, sponge.y - pan.tool.y)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('odpadky propadnou do koše, myčka se zavře, umyje a otevře, oslava počká', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  const info = await roomInfo(page);

  // láhev do žlutého koše: zmizí uvnitř
  const bottle = info.tasks.trash.items.find((i: { id: string }) => i.id === 'bottle');
  const plastic = info.tasks.trash.targets.find((t: { id: string }) => t.id === 'plastic');
  await drag(page, bottle, plastic);
  await expect
    .poll(async () => (await roomInfo(page)).tasks.trash.items.find((i: { id: string }) => i.id === 'bottle').visible)
    .toBe(false);

  // zbytek kuchyně kromě myčky hotový "zkratkou", myčku naplní prst
  await page.evaluate(() => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    for (const t of room.tasks) if (t.def.id !== 'dishwasher') t.forceComplete();
  });
  const dw = info.tasks.dishwasher;
  for (const item of dw.items) await drag(page, item, zoneOf(dw, item));

  const after = await roomInfo(page);
  expect(after.tasks.dishwasher.done).toBe(true);
  expect(after.tasks.dishwasher.finishMs).toBeGreaterThan(2000); // myčka se zavře a myje
  await page.waitForTimeout(1500);
  expect((await roomInfo(page)).celebrated).toBe(false); // ještě myje
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 8000 }).toBe(true);
  // myčka se zase otevřela a nádobí je vidět (umyté)
  const dishes = (await roomInfo(page)).tasks.dishwasher.items;
  expect(dishes.every((d: { visible: boolean }) => d.visible)).toBe(true);
  const textures = await page.evaluate(() => {
    const room = window.__pomocnicek!.game.scene.getScene('Room') as any;
    const dw = room.tasks.find((t: any) => t.def.id === 'dishwasher');
    return dw.items.map((s: any) => s.img.texture.key);
  });
  expect(textures.every((k: string) => k.endsWith('_clean'))).toBe(true);
  expect(errors).toEqual([]);
});

test('po nečinnosti se ukáže nápověda, dotyk ji schová', async ({ page }) => {
  await page.goto(`${KITCHEN}&hint=1`);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await expect.poll(async () => (await roomInfo(page)).hintActive, { timeout: 5000 }).toBe(true);
  // s delší prodlevou: po dotyku nápověda zmizí
  await page.goto(`${KITCHEN}&hint=3`);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await expect.poll(async () => (await roomInfo(page)).hintActive, { timeout: 8000 }).toBe(true);
  await tap(page, { x: 640, y: 560 });
  await expect.poll(async () => (await roomInfo(page)).hintActive, { timeout: 1000 }).toBe(false);
});

test('nápověda nepřeruší úvod, i když dítě dlouho stálo na mapě', async ({ page }) => {
  // Hodiny scény místnosti stojí do jejího prvního snímku na čase startu hry. Časovač nápovědy
  // od nich dřív počítal, takže po delší chvíli na úvodu / mapě nápověda skočila hned při vstupu
  // a přerušila úvodní věty (zbylé instrukce pak vůbec nezazněly).
  await page.goto('/?mute&hint=3');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await page.waitForTimeout(3500); // déle než prodleva nápovědy
  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await tap(page, { x: 210, y: 290 }); // kuchyň
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1000);
  expect((await roomInfo(page)).hintActive).toBe(false);
  // úvod + tři úkoly, žádná věta z nápovědy navíc
  expect(await page.evaluate(() => window.__pomocnicek!.voiceLog.length)).toBe(4);
});

test('ikona úkolu přehraje instrukci znovu', async ({ page }) => {
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(300);
  await tap(page, { x: 640, y: 66 }); // prostřední ikona = pánev
  const last = await page.evaluate(() => window.__pomocnicek!.voiceLog.at(-1));
  expect(last).toContain('Pánev');
});

test('komentáře jsou ve výchozím stavu utlumené', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/'); // bez ?mute, bez ?voice
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await tap(page, { x: 210, y: 290 }); // kuchyň
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.waitForTimeout(1500);
  // věty se zapíšou do logu, ale nic se nepřehraje
  expect(await page.evaluate(() => window.__pomocnicek!.voiceLog.length)).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => ({ ...window.__pomocnicek!.voiceStats }))).toEqual({ recorded: 0, tts: 0, failed: 0 });
  expect(errors).toEqual([]);
});

test('hlas hraje z nahrávek (ne ze syntézy prohlížeče)', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?voice'); // bez ?mute, komentáře zapnuté
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  await tap(page, { x: 640, y: 540 }); // ▶ odemkne zvuk
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  await tap(page, { x: 210, y: 290 }); // kuchyň → úvodní věta + úkoly
  const stats = () => page.evaluate(() => ({ ...window.__pomocnicek!.voiceStats }));
  await expect.poll(async () => (await stats()).recorded, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
  const s = await stats();
  expect(s.failed).toBe(0);
  expect(s.tts).toBe(0);
  expect(errors).toEqual([]);
});

test('funguje offline po prvním načtení (PWA)', async ({ page, context }) => {
  await page.goto('/?mute');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // počkej, až service worker převezme stránku
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  // i nahrávky hlasu jsou v offline mezipaměti service workeru
  const files = Object.values(voiceManifest.files);
  expect(files.length).toBeGreaterThan(0);
  const ok = await page.evaluate(
    async (paths) => Promise.all(paths.map(async (f) => (await fetch(`audio/${f}`)).ok)),
    files,
  );
  expect(ok.every(Boolean)).toBe(true);
  await context.setOffline(false);
});

test('manifest umožní přidat na plochu', async ({ page, request }) => {
  await page.goto('/?mute');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(href!)).json();
  expect(manifest.display).toBe('fullscreen');
  expect(manifest.icons.length).toBeGreaterThan(0);
});

test('kresby nejsou useknuté o okraj textury', async ({ page }) => {
  // Neprůhledný pixel na okraji = kresba přesahuje texturu a je useknutá (madlo kbelíku,
  // ruka Pomocníčka, pánev na nálepce…). Výjimky vyplňují celou plochu záměrně
  // (podlaha pod shrnutým koncem koberce je useknutá v přehybu).
  const fullBleed = ['room_kitchen', 'room_livingroom', 'bg_outdoor', 'dishwasher', 'dishwasher_flap', 'dishwasher_door', 'brush', 'rug_under'];
  await page.goto('/?mute');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);
  const clipped = await page.evaluate((skip) => {
    const tm = window.__pomocnicek!.game.textures;
    const out: string[] = [];
    for (const key of tm.getTextureKeys()) {
      const src = tm.get(key).getSourceImage();
      // UUID = textura, kterou si Phaser vyrobí sám (text, render texture), ne naše kresba
      const generated = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(key);
      if (generated || skip.includes(key) || !(src instanceof HTMLCanvasElement)) continue;
      const { width: w, height: h } = src;
      const d = src.getContext('2d')!.getImageData(0, 0, w, h).data;
      const opaque = (x: number, y: number) => d[(y * w + x) * 4 + 3] > 200;
      let edge = false;
      for (let x = 0; x < w && !edge; x++) edge = opaque(x, 0) || opaque(x, h - 1);
      for (let y = 0; y < h && !edge; y++) edge = opaque(0, y) || opaque(w - 1, y);
      if (edge) out.push(key);
    }
    return out;
  }, fullBleed);
  expect(clipped).toEqual([]);
});

test('dokončená místnost zůstane po návratu uklizená, šipka ji rozhází znovu', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(KITCHEN);
  await expect.poll(() => activeScenes(page)).toEqual(['Room']);
  await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Room') as any).debugCompleteAll());
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 15_000 }).toBe(true);

  // zpátky do kuchyně: všechno je hotové a uklizené, žádná oslava ani nápověda
  await page.reload();
  await expect.poll(async () => (await roomInfo(page)).tidyReady).toBe(true);
  let info = await roomInfo(page);
  expect(info.tidy).toBe(true);
  expect(Object.values(info.tasks).every((t: any) => t.done)).toBe(true);
  const plays = await page.evaluate(() => window.__pomocnicek!.state.progress.plays.kitchen);
  await page.waitForTimeout(800);
  expect((await roomInfo(page)).hintActive).toBe(false);

  // šipka vpravo nahoře: místnost je zase rozházená a dá se uklidit znovu
  const replay = await page.evaluate(() => {
    const b = (window.__pomocnicek!.game.scene.getScene('Room') as any).children.getByName('replay');
    return { x: b.x, y: b.y };
  });
  await tap(page, replay);
  await expect.poll(async () => (await roomInfo(page)).tidy).toBe(false);
  info = await roomInfo(page);
  expect(Object.values(info.tasks).some((t: any) => t.done)).toBe(false);
  expect(await page.evaluate(() => window.__pomocnicek!.state.progress.plays.kitchen)).toBe(plays);
  expect(errors).toEqual([]);
});
