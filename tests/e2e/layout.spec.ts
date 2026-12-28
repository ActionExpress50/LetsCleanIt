import { expect, test, type Page } from '@playwright/test';
import { activeScenes, collectErrors, tap } from './helpers';

/** Obdélník plátna hry na stránce. */
const canvasBox = async (page: Page) => (await page.locator('canvas').boundingBox())!;

/** Napodobí výřez pro kameru / systémové lišty (to, co telefon předává jako env(safe-area-inset-*)). */
async function setInsets(page: Page, insets: { top?: number; right?: number; bottom?: number; left?: number }) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
}

async function openTitle(page: Page) {
  await page.goto('/?mute&seed=42');
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

test('telefon s výřezem: hra zůstane uprostřed a výřez ji nepřekryje', async ({ page }) => {
  await page.setViewportSize({ width: 915, height: 412 });
  await setInsets(page, { left: 50 });
  await openTitle(page);
  const b = await canvasBox(page);
  expect(b.x).toBeGreaterThanOrEqual(50);
  expect(b.height).toBeCloseTo(412, 0); // výška se kvůli výřezu na boku nezmenší
  expect(Math.abs(b.x + b.width / 2 - 915 / 2)).toBeLessThanOrEqual(1);
});

test('tablet s výřezem nahoře: hra začíná až pod ním a jde ovládat', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await setInsets(page, { top: 40, bottom: 24 });
  await openTitle(page);
  const b = await canvasBox(page);
  expect(b.y).toBeGreaterThanOrEqual(40);
  expect(b.y + b.height).toBeLessThanOrEqual(800 - 24 + 1);
  await tap(page, { x: 640, y: 540 });
  await expect.poll(() => activeScenes(page)).toContain('Map');
});

test('otočení tabletu a změna velikosti okna za běhu: hra se vejde celá a dál jde ovládat', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openTitle(page);
  for (const [width, height] of [[800, 1280], [640, 800], [1280, 800], [420, 700]] as const) {
    await page.setViewportSize({ width, height });
    const scale = Math.min(width / 1280, height / 800);
    await expect.poll(async () => Math.round((await canvasBox(page)).width)).toBe(Math.round(1280 * scale));
    const b = await canvasBox(page);
    expect(b.x).toBeGreaterThanOrEqual(-1);
    expect(b.y).toBeGreaterThanOrEqual(-1);
    expect(b.y + b.height).toBeLessThanOrEqual(height + 1);
    expect(Math.abs(b.y + b.height / 2 - height / 2)).toBeLessThanOrEqual(1);
  }
  await tap(page, { x: 640, y: 540 }); // ▶ v okně nastojato
  await expect.poll(() => activeScenes(page)).toContain('Map');
  expect(errors).toEqual([]);
});

test('skutečné otočení displeje: hra se přepočítá, nezůstane oříznutá ani maličká', async ({ browser }) => {
  // Na mobilu chodí kromě `resize` i změna orientace a Phaser po ní sám drží starou velikost.
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await openTitle(page);
  const cdp = await context.newCDPSession(page);
  for (const [width, height] of [[800, 1280], [1280, 800], [800, 1280]] as const) {
    const landscape = width > height;
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: true,
      screenOrientation: { type: landscape ? 'landscapePrimary' : 'portraitPrimary', angle: landscape ? 0 : 90 },
    });
    await page.waitForTimeout(800); // déle než pravidelná kontrola velikosti v Phaseru (500 ms)
    const b = await canvasBox(page);
    expect([b.x, b.y, b.width, b.height].map(Math.round)).toEqual(landscape ? [0, 0, 1280, 800] : [0, 390, 800, 500]);
  }
  await context.close();
});
