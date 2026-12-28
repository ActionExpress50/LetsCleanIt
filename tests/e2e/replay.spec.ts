import { expect, test, type Page } from '@playwright/test';
import house from '../../src/data/house.json' with { type: 'json' };
import { activeScenes, collectErrors, roomInfo } from './helpers';

// Scéna místnosti je jen jedna: co po sobě při odchodu neuklidí, zlobí až při dalším vstupu
// (zahrada a garáž takhle při druhém průchodu úplně zamrzly).
test.describe.configure({ mode: 'parallel' });

const enter = async (page: Page, roomId: string, replay: boolean) => {
  await page.evaluate(
    ([id, again]) => {
      window.__pomocnicek!.game.scene.getScenes(true)[0].scene.start('Room', { roomId: id, replay: again });
    },
    [roomId, replay] as const,
  );
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 10_000 }).toBe(!replay);
};

/** Dokončí všechny úkoly zevnitř herní smyčky, jako při hraní (chyba by tam hru zastavila). */
const completeAll = async (page: Page) => {
  await page.evaluate(() => {
    const scene = window.__pomocnicek!.game.scene.getScene('Room') as any;
    scene.time.delayedCall(50, () => scene.debugCompleteAll());
  });
  await expect.poll(async () => (await roomInfo(page)).celebrated, { timeout: 30_000 }).toBe(true);
};

/** Herní smyčka běží: přibývají snímky. */
const expectRunning = async (page: Page) => {
  const frame = () => page.evaluate(() => window.__pomocnicek!.game.loop.frame);
  const before = await frame();
  await expect.poll(frame, { timeout: 5000 }).toBeGreaterThan(before + 5);
};

for (const { id } of house.rooms) {
  test(`místnost jde uklidit znovu a znovu, hra nezamrzne: ${id}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`/?mute&seed=1&room=${id}`);
    await expect.poll(() => activeScenes(page)).toEqual(['Room']);
    await completeAll(page);
    for (let i = 0; i < 2; i++) {
      await enter(page, id, false); // návrat do uklizené místnosti
      await expect.poll(async () => (await roomInfo(page)).tidyReady, { timeout: 10_000 }).toBe(true);
      await enter(page, id, true); // „uklidit znovu“
      await completeAll(page);
    }
    await expectRunning(page);
    expect(errors).toEqual([]);
  });
}
