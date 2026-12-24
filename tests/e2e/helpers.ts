import type { Page } from '@playwright/test';

export interface Pt {
  x: number;
  y: number;
}

/** Převod návrhových souřadnic hry (1280×800) na pixely stránky. */
export async function toPage(page: Page, p: Pt): Promise<Pt> {
  const box = (await page.locator('canvas').boundingBox())!;
  const s = box.width / 1280;
  return { x: box.x + p.x * s, y: box.y + p.y * s };
}

export async function tap(page: Page, p: Pt): Promise<void> {
  const q = await toPage(page, p);
  await page.mouse.click(q.x, q.y);
}

export async function drag(page: Page, from: Pt, to: Pt): Promise<void> {
  const a = await toPage(page, from);
  const b = await toPage(page, to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, a.y + 5, { steps: 2 });
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(450);
}

/** Klikatě přejede prstem (myší) přes obdélník – drhnutí. */
export async function scrub(page: Page, center: Pt, w: number, h: number, step = 24): Promise<void> {
  const box = (await page.locator('canvas').boundingBox())!;
  const s = box.width / 1280;
  const P = (x: number, y: number) => ({ x: box.x + x * s, y: box.y + y * s });
  const start = P(center.x - w / 2, center.y - h / 2);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  let leftToRight = true;
  for (let y = center.y - h / 2; y <= center.y + h / 2; y += step) {
    const end = P(leftToRight ? center.x + w / 2 : center.x - w / 2, y);
    await page.mouse.move(end.x, end.y, { steps: 8 });
    leftToRight = !leftToRight;
  }
  await page.mouse.up();
}

/** Sebere nástroj (houbičku) v `tool` a klikatě s ním drhne přes obdélník, pak ho pustí. */
export async function scrubWith(page: Page, tool: Pt, center: Pt, w: number, h: number, step = 14): Promise<void> {
  const box = (await page.locator('canvas').boundingBox())!;
  const s = box.width / 1280;
  const P = (x: number, y: number) => ({ x: box.x + x * s, y: box.y + y * s });
  const a = P(tool.x, tool.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, a.y + 5, { steps: 2 });
  let leftToRight = true;
  for (let y = center.y - h / 2; y <= center.y + h / 2; y += step) {
    const start = P(leftToRight ? center.x - w / 2 : center.x + w / 2, y);
    const end = P(leftToRight ? center.x + w / 2 : center.x - w / 2, y);
    await page.mouse.move(start.x, start.y, { steps: 3 });
    await page.mouse.move(end.x, end.y, { steps: 10 });
    leftToRight = !leftToRight;
  }
  await page.mouse.up();
  await page.waitForTimeout(450);
}

export type RoomInfo = {
  room: string;
  celebrated: boolean;
  hintActive: boolean;
  /** žárovka s nápovědou se nabízí (kývá se) */
  hintInvite: boolean;
  /** dokončená místnost (má samolepku) se ukazuje uklizená */
  tidy: boolean;
  /** uklizená místnost je dokončená a odkrytá */
  tidyReady: boolean;
  tasks: Record<string, any>;
};

export async function roomInfo(page: Page): Promise<RoomInfo> {
  // Počkej, až scéna místnosti opravdu běží (na pomalém CI může create() ještě probíhat).
  await page.waitForFunction(() => {
    const g = window.__pomocnicek?.game;
    return Boolean(g?.scene.isActive('Room') && (g.scene.getScene('Room') as any).tasks?.length);
  });
  return page.evaluate(() => {
    const g = window.__pomocnicek!.game;
    return (g.scene.getScene('Room') as any).debugInfo();
  });
}

/** Kolikrát zazněl který zvuk ze souboru. */
export const samplesPlayed = (page: Page) =>
  page.evaluate(() => ({ ...window.__pomocnicek!.sampleStats.played }) as Record<string, number>);

export async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__pomocnicek!.game.scene.getScenes(true).map((s) => s.scene.key));
}

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}
