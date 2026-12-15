import { expect, test } from '@playwright/test';
import { activeScenes, collectErrors, tap } from './helpers';

const EVENTS = ['bird', 'window', 'door', 'rain', 'apple', 'squirrel', 'petal', 'sun', 'wave'] as const;

test('úvod žije: každá drobná příhoda proběhne bez chyb a ▶ dál funguje', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await expect.poll(() => activeScenes(page)).toEqual(['Title']);

  const counts = () =>
    page.evaluate(() => ({ ...(window.__pomocnicek!.game.scene.getScene('Title') as any).life.counts }));
  // ruční spuštění všech příhod (některé už mohly běžet samy – pak se nespustí znovu);
  // samovolné příhody vypnout, jinak by úvod nikdy nebyl v klidu
  await page.evaluate((events) => {
    const life = (window.__pomocnicek!.game.scene.getScene('Title') as any).life;
    life.auto = false;
    for (const e of events) life.trigger(e);
  }, [...EVENTS]);
  const c = await counts();
  for (const e of EVENTS) expect(c[e], e).toBeGreaterThan(0);

  // veverka 3× vykoukne a zase se schová, jablíčko vyroste znovu
  await expect
    .poll(() => page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Title') as any).life.busy.size), {
      timeout: 15_000,
    })
    .toBe(0);
  expect(
    await page.evaluate(() => (window.__pomocnicek!.game.scene.getScene('Title') as any).life.squirrel.visible),
  ).toBe(false);

  await tap(page, { x: 640, y: 540 }); // ▶
  await expect.poll(() => activeScenes(page)).toEqual(['Map']);
  expect(errors).toEqual([]);
});
