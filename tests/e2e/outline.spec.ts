import { expect, test, type Page } from '@playwright/test';
import { drag, roomInfo, toPage, type Pt } from './helpers';

/** Úkoly, kde se předmět odkládá na cíl: id předmětu, který se vezme, a cíl, který se má ohraničit. */
const ROOMS: Record<string, [task: string, item: string, target: string][]> = {
  kitchen: [
    ['dishwasher', 'plate1', 'dishwasher'],
    ['trash', 'yogurt', 'plastic'],
    ['trash', 'newspaper', 'paper'],
    ['trash', 'glassbottle', 'glass'],
  ],
  livingroom: [
    ['toys', 'ball', 'red'],
    ['toys', 'block', 'blue'],
    ['toys', 'duck', 'yellow'],
    ['pillows', 'pillow2', 'sofa'],
    ['remote', 'remote', 'cabinet'],
  ],
  bathroom: [
    ['ducks', 'duck_blue', 'tub'],
    ['brushes', 'brush_green', 'mug'],
    ['towels', 'towel_pink', 'rail'],
  ],
  kidsroom: [
    ['bed', 'bunny', 'bed'],
    ['books', 'book_green', 'shelf'],
    ['clothes', 'dress', 'wardrobe'],
    ['crayons', 'crayon_blue', 'box'],
  ],
  laundry: [
    ['wash', 'scarf', 'washer'],
    ['socks', 'sock_red', 'red'],
    ['socks', 'sock_blue', 'blue'],
    ['socks', 'sock_green', 'green'],
  ],
  garage: [
    ['tools', 'hammer', 'hammer'],
    ['tools', 'wrench', 'wrench'],
  ],
  garden: [
    ['harvest', 'apple1', 'basket'],
    ['harvest', 'berry1', 'bowl'],
    ['rabbit', 'carrot1', 'rabbit'],
  ],
  attic: [
    ['spiders', 'spider_left', 'window'],
    ['stuff', 'teddy', 'chest'],
    ['stuff', 'scarf', 'basket'],
  ],
};

async function moveTo(page: Page, p: Pt): Promise<void> {
  const q = await toPage(page, p);
  await page.mouse.move(q.x, q.y, { steps: 4 });
}

/** Kolik sytě žlutých bodů mají právě viditelná ohraničení podle tvaru. */
async function outlinePixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scene = window.__pomocnicek!.game.scene.getScene('Room') as any;
    let n = 0;
    for (const o of scene.children.list) {
      if (!o.visible || !o.texture?.key.startsWith('outline:')) continue;
      const c = o.texture.getSourceImage() as HTMLCanvasElement;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
    }
    return n;
  });
}

for (const [room, cases] of Object.entries(ROOMS)) {
  test(`${room}: místo pod předmětem se ohraničí, mimo něj ne`, async ({ page }) => {
    await page.goto(`/?mute&seed=1&room=${room}`);
    await roomInfo(page);
    for (const [task, item, target] of cases) {
      const t = (await roomInfo(page)).tasks[task];
      const from = t.items.find((i: any) => i.id === item);
      const to = t.targets.find((q: any) => q.id === target);
      await moveTo(page, from);
      await page.mouse.down();
      await moveTo(page, to);
      expect((await roomInfo(page)).tasks[task].outlined, `${item} nad ${target}`).toEqual([target]);
      const zoned = target === 'dishwasher' || target === 'wardrobe';
      if (!zoned) expect(await outlinePixels(page), `${target}: ohraničení je vidět`).toBeGreaterThan(300);
      // zpátky nad volnou podlahu / místo, odkud je
      await moveTo(page, from);
      expect((await roomInfo(page)).tasks[task].outlined, `${item} zpátky`).toEqual([]);
      expect(await outlinePixels(page)).toBe(0);
      await page.mouse.up();
      await page.waitForTimeout(350);
    }
  });
}

test('po puštění ohraničení zhasne, i když úkol ještě nejde (kachnička do prázdné vany)', async ({ page }) => {
  await page.goto('/?mute&seed=1&room=bathroom');
  const { ducks, towels } = (await roomInfo(page)).tasks;
  await drag(page, ducks.items[2], ducks.targets[0]);
  let info = (await roomInfo(page)).tasks;
  expect(info.ducks.items[2].placed).toBe(false);
  expect(info.ducks.outlined).toEqual([]);
  // správně uložený ručník: taky zhasne
  await drag(page, towels.items[0], towels.targets[0]);
  info = (await roomInfo(page)).tasks;
  expect(info.towels.items[0].placed).toBe(true);
  expect(info.towels.outlined).toEqual([]);
  expect(await outlinePixels(page)).toBe(0);
});
