// Obrázky do Google Play: snímky obrazovky (1920×1080, poslouží pro telefon i tablety)
// a hlavní obrázek (feature graphic, 1024×500). Ikona 512×512 vzniká v make-icons.mjs.
// Spuštění: npm run build && node scripts/store-screenshots.mjs   → složka store/
// Prohlížeč jinde než výchozí: CHROMIUM_PATH=/cesta/k/chromium node scripts/store-screenshots.mjs
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 4179;
const BASE = `http://localhost:${PORT}`;
const OUT = 'store/screenshots';
mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {
    /* ještě neběží */
  }
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, hasTouch: true });
const page = await context.newPage();

const activeScenes = () =>
  page.evaluate(() => window.__pomocnicek?.game.scene.getScenes(true).map((s) => s.sys.settings.key) ?? []);
async function waitFor(scene) {
  for (let i = 0; i < 60 && !(await activeScenes()).includes(scene); i++) await page.waitForTimeout(200);
  await page.waitForTimeout(1500); // dojedou přechody a animace
}
async function shot(name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`${OUT}/${name}.png`);
}

// 1) úvodní obrazovka + hlavní obrázek (výřez z ní)
await page.goto(`${BASE}/?mute&seed=42`);
await waitFor('Title');
await shot('01-uvod');
// hlavní obrázek: pás 1280×625 z úvodní obrazovky (poměr 1024:500), bez tlačítka ▶, zmenšený na 1024×500
await page.setViewportSize({ width: 1280, height: 800 });
await page.evaluate(() => window.__pomocnicek.game.scene.getScene('Title').children.getByName('play')?.setVisible(false));
await page.waitForTimeout(800);
const canvasBox = await page.locator('canvas').boundingBox();
const band = await page.screenshot({ clip: { x: canvasBox.x, y: canvasBox.y + 40, width: 1280, height: 625 } });
const art = await context.newPage();
await art.setViewportSize({ width: 1024, height: 500 });
await art.setContent(`<style>html,body{margin:0}</style><img width="1024" height="500" src="data:image/png;base64,${band.toString('base64')}">`);
await art.screenshot({ path: 'store/feature-graphic.png' });
await art.close();
console.log('store/feature-graphic.png');
await page.setViewportSize({ width: 1920, height: 1080 });

// 2) mapa domu s prvními uklizenými místnostmi
await page.evaluate(() => {
  const st = window.__pomocnicek.state;
  st.completeRoom('kitchen', 'sticker_kitchen');
  st.completeRoom('livingroom', 'sticker_livingroom');
});
await page.reload();
await waitFor('Title');
await page.evaluate(() => window.__pomocnicek.game.scene.getScene('Title').scene.start('Map'));
await waitFor('Map');
await shot('02-mapa');

// 3+) místnosti
const rooms = [
  ['03-kuchyn', 'kitchen'],
  ['04-obyvak', 'livingroom'],
  ['05-koupelna', 'bathroom'],
  ['06-detsky-pokoj', 'kidsroom'],
  ['07-garaz', 'garage'],
  ['08-zahrada', 'garden'],
];
for (const [name, room] of rooms) {
  await page.goto(`${BASE}/?mute&seed=42&room=${room}`);
  await waitFor('Room');
  await shot(name);
}

await browser.close();
server.kill();
