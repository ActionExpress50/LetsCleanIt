// Vyrobí PNG ikony z public/icons/icon.svg (spouští se ručně: node scripts/make-icons.mjs):
//  - public/icons/icon-192.png, icon-512.png  (webová hra / PWA)
//  - android/app/src/main/res/mipmap-*/      (ikona Android aplikace, i adaptivní)
//  - store/icon-512.png                      (ikona pro Google Play, čtverec bez průhlednosti)
// Prohlížeč jinde než výchozí: CHROMIUM_PATH=/cesta/k/chromium node scripts/make-icons.mjs
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

const root = new URL('../', import.meta.url);
const svg = readFileSync(new URL('public/icons/icon.svg', root), 'utf8');
const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
/** Kresba bez podkladu (domeček a hvězda), podklad dodá Android sám. */
const art = inner.replace(/<rect width="512" height="512"[^>]*\/>/, '');
const BG = '#ffb347';

const svgOf = (viewBox, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`;
const variants = {
  /** původní ikona se zaoblenými rohy */
  rounded: svg,
  /** plný čtverec (Google Play si rohy zaoblí sám) */
  square: svgOf('0 0 512 512', `<rect width="512" height="512" fill="${BG}"/>${art}`),
  /** kulatá ikona pro starší Androidy */
  round: svgOf('0 0 512 512', `<circle cx="256" cy="256" r="256" fill="${BG}"/><g transform="translate(256 262) scale(0.82) translate(-256 -262)">${art}</g>`),
  /** popředí adaptivní ikony: kresba se musí vejít do bezpečné zóny (66 ze 108 dp) */
  foreground: svgOf('-19 -10 550 550', art),
};

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function render(variant, size, out) {
  const file = new URL(out, root);
  mkdirSync(dirname(file.pathname), { recursive: true });
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const body = variants[variant].replace('<svg ', `<svg width="${size}" height="${size}" `);
  await page.setContent(`<style>html,body{margin:0}</style>${body}`);
  await page.screenshot({ path: file.pathname, omitBackground: variant !== 'square' });
  await page.close();
}

for (const size of [192, 512]) await render('rounded', size, `public/icons/icon-${size}.png`);
await render('square', 512, 'store/icon-512.png');

const res = 'android/app/src/main/res';
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(densities)) {
  await render('rounded', 48 * k, `${res}/mipmap-${d}/ic_launcher.png`);
  await render('round', 48 * k, `${res}/mipmap-${d}/ic_launcher_round.png`);
  await render('foreground', 108 * k, `${res}/mipmap-${d}/ic_launcher_foreground.png`);
}
await browser.close();
console.log('ikony hotové');
