/**
 * Kuchyň z pohledu člověka, který stojí před linkou: pracovní deska je vidět trochu shora,
 * dřez je do ní zapuštěný, myčka je vestavěná pod deskou a nádobí leží na desce, v dřezu
 * a na zemi. Rozměry tady musí sedět s rozmístěním v `src/data/rooms/kitchen.json`
 * (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, ellipse, gloss, hshade, lighten, outline, paint, poly, rand, rrect,
  shine, softShadow, vshade,
} from './paint';
import type { ArtDef } from './types';

/** Rozvržení linky v návrhových souřadnicích 1280×800. */
export const KITCHEN = {
  /** pravý konec linky */
  counterRight: 975,
  /** zadní a přední hrana pracovní desky (deska je vidět shora) */
  topBack: 360,
  topFront: 450,
  /** spodek přední hrany desky = horní okraj dvířek */
  edgeBottom: 470,
  /** spodek skříněk a sokl */
  cabinetBottom: 646,
  plinthBottom: 662,
  /** kde se zeď potkává s podlahou (za linkou a vedle ní) */
  floorSeam: 610,
  /** otvor dřezu v desce */
  sink: { x: 446, y: 370, w: 262, h: 76 },
  /** vestavěná myčka pod deskou (otevřená, vidět koše) */
  dishwasher: { x: 22, y: 470, w: 250, h: 176 },
} as const;

/**
 * Myčka: koše v souřadnicích textury (250×176). Horní koš na hrnky a misky,
 * dolní na talíře, košík na příbory vpravo dole.
 */
export const DW_ZONES = {
  upper: { x: 125, y: 46, w: 230, h: 72 },
  lower: { x: 100, y: 128, w: 176, h: 80 },
  cutlery: { x: 216, y: 130, w: 52, h: 76 },
} as const;
/** Kontrolka a vír na zavřených dvířkách (souřadnice textury dvířek 250×176). */
export const DW_DOOR = { led: { x: 218, y: 18 }, swirl: { x: 125, y: 100 } } as const;

const STEEL = '#c3ced8';
const BLUE = '#5aa9e6';
const FRONT = '#b4e0d6';

function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

// ---------- nádobí ----------

/** Talíř ležící na desce: elipsa (vidět trochu shora) se spodním okrajem. */
function plateFlat(ctx: Ctx, clean: boolean): void {
  softShadow(ctx, 52, 42, 48, 12, 0.3);
  // Jedna elipsa s jedním obrysem. (Spodní okraj jako druhá elipsa dělal dole
  // zdvojenou čáru, stejně jako dřív tlačítko domečku.) Tloušťku naznačí stín uvnitř.
  ellipse(ctx, 52, 30, 48, 22);
  const rim = ctx.createLinearGradient(0, 8, 0, 52);
  rim.addColorStop(0, '#ffffff');
  rim.addColorStop(0.75, '#eef3f8');
  rim.addColorStop(1, '#c9d6e3');
  paint(ctx, rim, { line: 4 });
  ellipse(ctx, 52, 31, 30, 13);
  const g = ctx.createLinearGradient(0, 18, 0, 44);
  g.addColorStop(0, '#dbe4ee');
  g.addColorStop(1, '#ffffff');
  paint(ctx, g, { line: 2, stroke: '#b9c7d6' });
  ctx.fillStyle = BLUE;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ellipse(ctx, 52 + Math.cos(a) * 40, 29 + Math.sin(a) * 18, i % 2 ? 2 : 2.8, i % 2 ? 1.4 : 2);
    ctx.fill();
  }
  if (clean) {
    sparkle(ctx, 70, 22, 8);
    sparkle(ctx, 36, 36, 5);
  } else {
    const r = rand(7);
    ctx.save();
    ctx.translate(0, 31);
    ctx.scale(1, 0.45);
    blob(ctx, 46, 0, 13, r, 8, 0.4);
    paint(ctx, '#e3a35c', { line: false });
    blob(ctx, 45, -3, 6, r, 6, 0.4);
    paint(ctx, '#f6c98a', { line: false });
    circle(ctx, 66, 10, 6);
    paint(ctx, '#c8794a', { line: false });
    circle(ctx, 60, -12, 5);
    paint(ctx, '#7cc96b', { line: 1.5, stroke: '#4f9a42' });
    ctx.restore();
  }
  gloss(ctx, 26, 20, 10, 4, 0.7, -0.2);
}

/** Talíř stojící na hraně v koši myčky (vidět zboku, trochu natočený). */
function plateRack(ctx: Ctx, clean: boolean): void {
  ellipse(ctx, 18, 52, 13, 46);
  paint(ctx, hshade(ctx, '#f7f9fc', 5, 31, 0.2), { line: 3.5 });
  ellipse(ctx, 20, 52, 6, 30);
  paint(ctx, clean ? '#eef3f8' : '#e8d2b4', { line: 1.5, stroke: '#b9c7d6' });
  ctx.fillStyle = BLUE;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    if (Math.cos(a) < -0.2) continue; // zadní strana okraje není vidět
    ellipse(ctx, 18 + Math.cos(a) * 9.5, 52 + Math.sin(a) * 38, 1.6, 2.2);
    ctx.fill();
  }
  if (clean) sparkle(ctx, 24, 24, 7);
  shine(ctx, 9, 30, 3, 30, 0.6);
}

function spoon(ctx: Ctx, clean: boolean): void {
  rrect(ctx, 20, 46, 10, 70, 5);
  paint(ctx, hshade(ctx, STEEL, 20, 30, 0.4), { line: 3.5 });
  ellipse(ctx, 25, 25, 17, 22);
  paint(ctx, hshade(ctx, STEEL, 8, 42, 0.35), { line: 4 });
  ellipse(ctx, 25, 25, 11, 15);
  paint(ctx, clean ? 'rgba(255,255,255,0.45)' : '#c98a4a', { line: false });
  if (clean) sparkle(ctx, 33, 15, 7);
  else {
    circle(ctx, 22, 22, 3);
    paint(ctx, '#f6c98a', { line: false });
  }
  shine(ctx, 23, 56, 3, 46, 0.6);
}

// ---------- myčka ----------

/** Drátěná mřížka koše (svislé dráty + spodní a prostřední tyč). */
function rack(ctx: Ctx, x0: number, x1: number, top: number, bottom: number, step: number): void {
  ctx.strokeStyle = '#eef3f7';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  for (let x = x0 + 6; x < x1 - 2; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, (top + bottom) / 2 + 6);
  ctx.lineTo(x1, (top + bottom) / 2 + 6);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x0, bottom);
  ctx.lineTo(x1, bottom);
  ctx.stroke();
  // kolečka koše
  for (const x of [x0 + 14, x1 - 14]) {
    circle(ctx, x, bottom + 5, 4);
    paint(ctx, '#7d8a96', { line: 2, stroke: '#4a5560' });
  }
}

function dishwasherInside(ctx: Ctx): void {
  rrect(ctx, 2, 0, 246, 174, 8);
  paint(ctx, '#7d8a96', { line: 5 });
  rrect(ctx, 10, 4, 230, 166, 6);
  const tub = ctx.createLinearGradient(0, 4, 0, 170);
  tub.addColorStop(0, '#4f5d6a');
  tub.addColorStop(1, '#8b9aa8');
  paint(ctx, tub, { line: 3, stroke: '#4a5560' });
  // horní koš (hrnky, misky)
  const u = DW_ZONES.upper;
  rack(ctx, 14, 236, u.y - 26, u.y + 26, 22);
  // dolní koš: hrotíky na talíře
  const l = DW_ZONES.lower;
  rack(ctx, 14, l.x + l.w / 2 + 4, l.y - 22, l.y + 32, 16);
  // košík na příbory
  const c = DW_ZONES.cutlery;
  rrect(ctx, c.x - c.w / 2, c.y - 14, c.w, 50, 6);
  paint(ctx, 'rgba(238,243,247,0.35)', { line: 3, stroke: '#eef3f7' });
  ctx.strokeStyle = '#eef3f7';
  ctx.lineWidth = 2;
  for (let x = c.x - c.w / 2 + 10; x < c.x + c.w / 2; x += 11) {
    ctx.beginPath();
    ctx.moveTo(x, c.y - 14);
    ctx.lineTo(x, c.y + 36);
    ctx.stroke();
  }
  // bublinky
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  for (const [x, y, r] of [[226, 28, 5], [216, 40, 3], [22, 96, 4]] as const) {
    circle(ctx, x, y, r);
    ctx.stroke();
  }
}

/** Sklopená dvířka myčky, vidět shora (lichoběžník k divákovi). */
function dishwasherFlap(ctx: Ctx): void {
  poly(ctx, [[8, 2], [242, 2], [250, 52], [0, 52]], 6);
  paint(ctx, vshade(ctx, '#dde5ec', 2, 52, 0.2), { line: 5, stroke: '#4a5560' });
  poly(ctx, [[22, 8], [228, 8], [234, 40], [16, 40]], 4);
  paint(ctx, vshade(ctx, '#aab7c3', 8, 40, 0.15), { line: 2.5, stroke: '#7d8a96' });
  shine(ctx, 30, 12, 180, 4, 0.5);
}

/** Zavřená dvířka (čelo jako ostatní skříňky, nahoře ovládání). */
function dishwasherDoor(ctx: Ctx): void {
  rrect(ctx, 3, 2, 244, 171, 6);
  paint(ctx, vshade(ctx, FRONT, 2, 173, 0.12), { line: 5 });
  // ovládací lišta
  rrect(ctx, 3, 2, 244, 32, 6);
  paint(ctx, vshade(ctx, '#e8eef3', 2, 34, 0.15), { line: 4 });
  for (const x of [150, 172, 194]) {
    circle(ctx, x, DW_DOOR.led.y, 5);
    paint(ctx, '#cfd8e0', { line: 2, stroke: '#4a5560' });
  }
  // madlo
  rrect(ctx, 60, 44, 130, 12, 6);
  paint(ctx, hshade(ctx, STEEL, 60, 190, 0.4), { line: 3.5 });
  // znak: talíř s bublinkami
  circle(ctx, DW_DOOR.swirl.x, DW_DOOR.swirl.y, 34);
  paint(ctx, 'rgba(255,255,255,0.5)', { line: 3, stroke: '#6fa89a' });
  shine(ctx, 12, 40, 5, 110, 0.35);
}

// ---------- pánev ----------

/**
 * Pánev ležící na desce, vidět trochu shora – stejně jako talíře: okraj je plochá elipsa
 * (poměr výšky a šířky jako u talíře), pod ním je vidět bok pánve, rukojeť míří doprava.
 * `area` = vnitřek pánve (kde je špína) jako zlomky šířky a výšky textury.
 */
export const PAN = {
  w: 230,
  h: 96,
  area: { cx: 80 / 230, cy: 43 / 96, rx: 60 / 230, ry: 23 / 96 },
} as const;

function panSide(ctx: Ctx, clean: boolean): void {
  const cx = 80;
  const rimY = 40;
  const rx = 74;
  const ry = 32;
  const wall = 16;
  softShadow(ctx, cx + 8, rimY + wall + ry - 6, rx + 10, 12, 0.3);
  // rukojeť (za pánví, ať spoj zakryje bok)
  ctx.save();
  ctx.translate(cx + rx - 6, rimY + 6);
  ctx.rotate(-0.16);
  rrect(ctx, 6, -9, 70, 18, 9);
  paint(ctx, vshade(ctx, '#9c6435', -9, 9, 0.3), { line: 5 });
  circle(ctx, 63, 0, 4.5);
  paint(ctx, '#4a2e17', { line: false });
  rrect(ctx, -4, -7, 20, 14, 4);
  paint(ctx, vshade(ctx, '#5c636b', -7, 7), { line: 3.5 });
  ctx.restore();
  // bok pánve: od okraje dolů o tloušťku stěny
  ctx.beginPath();
  ctx.moveTo(cx - rx, rimY);
  ctx.lineTo(cx - rx, rimY + wall);
  ctx.ellipse(cx, rimY + wall, rx, ry, 0, Math.PI, 0, true);
  ctx.lineTo(cx + rx, rimY);
  ctx.ellipse(cx, rimY, rx, ry, 0, 0, Math.PI, true);
  ctx.closePath();
  paint(ctx, vshade(ctx, '#3a3f45', rimY, rimY + wall + ry, 0.3), { line: 5 });
  // horní okraj a vnitřek
  ellipse(ctx, cx, rimY, rx, ry);
  paint(ctx, '#50575e', { line: 5 });
  ellipse(ctx, cx, rimY + 3, rx - 12, ry - 9);
  const g = ctx.createLinearGradient(0, rimY - ry + 9, 0, rimY + ry - 6);
  g.addColorStop(0, '#3f454c');
  g.addColorStop(1, '#727a83');
  paint(ctx, g, { line: 2.5, stroke: 'rgba(0,0,0,0.4)' });
  // odlesk na okraji
  ctx.beginPath();
  ctx.ellipse(cx, rimY, rx - 5, ry - 4, 0, Math.PI * 1.05, Math.PI * 1.5);
  outline(ctx, 4, 'rgba(255,255,255,0.35)');
  if (!clean) return;
  // umytá pánev se usměje (obličej na dně, zploštělý jako dno)
  ctx.save();
  ctx.translate(cx, rimY + 4);
  ctx.scale(1, 0.62);
  for (const sx of [-1, 1]) {
    circle(ctx, sx * 18, -6, 8);
    paint(ctx, '#ffffff', { line: false });
    circle(ctx, sx * 18 + 1.5, -4.5, 4.5);
    paint(ctx, '#2b2b2b', { line: false });
    ellipse(ctx, sx * 33, 8, 7, 4.5);
    paint(ctx, 'rgba(255,130,140,0.65)', { line: false });
  }
  ctx.beginPath();
  ctx.arc(0, 4, 13, Math.PI * 0.15, Math.PI * 0.85);
  outline(ctx, 4, '#ffffff');
  ctx.restore();
  gloss(ctx, cx - 30, rimY - 12, 16, 5, 0.35, -0.1);
  sparkle(ctx, cx + 44, rimY - 14, 9);
  sparkle(ctx, cx - 48, rimY + 14, 6);
}

// ---------- pozadí ----------

function tiles(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  rrect(ctx, x, y, w, h, 0);
  ctx.fillStyle = '#e4f4f0';
  ctx.fill();
  clipped(ctx, () => rrect(ctx, x, y, w, h, 0), () => {
    const s = 36;
    for (let row = 0; row * s < h; row++) {
      for (let col = -1; col * s < w; col++) {
        const tx = x + col * s + (row % 2 ? s / 2 : 0);
        const ty = y + row * s;
        rrect(ctx, tx + 2, ty + 2, s - 4, s - 4, 4);
        ctx.fillStyle = (row + col) % 3 === 0 ? '#cdeee6' : '#ffffff';
        ctx.fill();
      }
    }
  });
}

function wallCabinets(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  softShadow(ctx, x + w / 2, y + h + 8, w / 2, 10, 0.25);
  rrect(ctx, x, y, w, h, 8);
  paint(ctx, vshade(ctx, FRONT, y, y + h, 0.12), { line: 5 });
  const doors = Math.round(w / 130);
  const dw = w / doors;
  for (let i = 0; i < doors; i++) {
    rrect(ctx, x + i * dw + 8, y + 8, dw - 16, h - 16, 6);
    paint(ctx, vshade(ctx, lighten(FRONT, 0.15), y, y + h, 0.1), { line: 3, stroke: '#5e9a8c' });
    const hx = i % 2 ? x + i * dw + 22 : x + (i + 1) * dw - 26;
    rrect(ctx, hx, y + h - 60, 8, 40, 4);
    paint(ctx, hshade(ctx, STEEL, hx, hx + 8), { line: 2.5 });
  }
}

function faucet(ctx: Ctx, cx: number, base: number): void {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.lineTo(cx, base - 58);
    ctx.quadraticCurveTo(cx, base - 84, cx + 26, base - 84);
    ctx.quadraticCurveTo(cx + 50, base - 84, cx + 50, base - 56);
    ctx.lineTo(cx + 50, base - 46);
  };
  path();
  outline(ctx, 20);
  path();
  ctx.lineWidth = 11;
  ctx.strokeStyle = hshade(ctx, STEEL, cx - 8, cx + 58, 0.4);
  ctx.lineCap = 'round';
  ctx.stroke();
  rrect(ctx, cx - 18, base - 10, 36, 14, 6);
  paint(ctx, vshade(ctx, STEEL, base - 10, base + 4, 0.3), { line: 4 });
  for (const [dx, c] of [[-34, '#ff8a80'], [34, '#80c8ff']] as const) {
    rrect(ctx, cx + dx - 11, base - 14, 22, 16, 6);
    paint(ctx, vshade(ctx, c, base - 14, base + 2, 0.3), { line: 3.5 });
  }
}

/** Linka: obklad, pracovní deska s dřezem, skříňky, sokl. Myčku kreslí její vlastní textura. */
export function kitchenCounter(ctx: Ctx): void {
  const K = KITCHEN;
  const R = K.counterRight;
  tiles(ctx, 0, 262, R, K.topBack - 262);
  ctx.fillStyle = 'rgba(90,60,40,0.12)';
  ctx.fillRect(0, K.topBack - 10, R, 10);

  // stín linky na podlaze
  softShadow(ctx, R / 2, K.plinthBottom + 6, R / 2 + 40, 26, 0.35);

  // pracovní deska (shora)
  ctx.fillStyle = vshade(ctx, '#f1d3a6', K.topBack, K.topFront, 0.12);
  ctx.fillRect(0, K.topBack, R, K.topFront - K.topBack);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  const r = rand(5);
  for (let i = 0; i < 14; i++) {
    ctx.fillRect(r() * R, K.topBack + 8 + r() * 76, 60 + r() * 120, 2);
  }
  ctx.beginPath();
  ctx.moveTo(0, K.topBack);
  ctx.lineTo(R, K.topBack);
  ctx.lineTo(R, K.topFront);
  outline(ctx, 4, 'rgba(91,58,41,0.6)');

  // dřez zapuštěný do desky
  const s = K.sink;
  rrect(ctx, s.x, s.y, s.w, s.h, 16);
  paint(ctx, vshade(ctx, '#e6edf3', s.y, s.y + s.h, 0.15), { line: 4 });
  rrect(ctx, s.x + 12, s.y + 8, s.w - 24, s.h - 16, 12);
  const basin = ctx.createLinearGradient(0, s.y + 8, 0, s.y + s.h - 8);
  basin.addColorStop(0, '#7f93a4');
  basin.addColorStop(0.45, '#aebfcd');
  basin.addColorStop(1, '#d4e0ea');
  paint(ctx, basin, { line: 3, stroke: '#6f8394' });
  ellipse(ctx, s.x + s.w / 2, s.y + s.h - 22, 12, 5);
  paint(ctx, '#6f8394', { line: 2, stroke: '#4a5560' });
  shine(ctx, s.x + 18, s.y + 3, s.w - 36, 3, 0.7);
  faucet(ctx, s.x + s.w / 2 - 25, K.topBack + 6);

  // přední hrana desky
  rrect(ctx, -6, K.topFront, R + 6, K.edgeBottom - K.topFront, 4);
  paint(ctx, vshade(ctx, '#d59a5a', K.topFront, K.edgeBottom, 0.25), { line: 4 });
  shine(ctx, 4, K.topFront + 3, R - 12, 3, 0.4);

  // skříňky (myčka vlevo má vlastní texturu, tady je pod ní jen tmavý otvor)
  ctx.fillStyle = '#5b3a29';
  ctx.fillRect(0, K.edgeBottom, R, K.cabinetBottom - K.edgeBottom);
  const d = K.dishwasher;
  const fronts: [number, number][] = [[0, d.x], [d.x + d.w, 450], [450, 700], [700, R]];
  for (const [x0, x1] of fronts) {
    if (x1 - x0 < 30) continue;
    const doors = x1 - x0 > 200 ? 2 : 1;
    const dw = (x1 - x0) / doors;
    for (let i = 0; i < doors; i++) {
      const x = x0 + i * dw;
      rrect(ctx, x + 3, K.edgeBottom + 3, dw - 6, K.cabinetBottom - K.edgeBottom - 6, 6);
      paint(ctx, vshade(ctx, FRONT, K.edgeBottom, K.cabinetBottom, 0.12), { line: 3.5, stroke: '#5e9a8c' });
      const hx = doors === 2 ? (i === 0 ? x + dw - 22 : x + 14) : x + dw / 2 - 20;
      if (doors === 2) {
        rrect(ctx, hx, K.edgeBottom + 22, 8, 44, 4);
        paint(ctx, hshade(ctx, STEEL, hx, hx + 8), { line: 2.5 });
      } else {
        rrect(ctx, hx, K.edgeBottom + 22, 40, 8, 4);
        paint(ctx, vshade(ctx, STEEL, K.edgeBottom + 22, K.edgeBottom + 30), { line: 2.5 });
      }
    }
  }
  // sokl
  rrect(ctx, 0, K.cabinetBottom, R, K.plinthBottom - K.cabinetBottom, 2);
  paint(ctx, vshade(ctx, '#7a5a44', K.cabinetBottom, K.plinthBottom, 0.2), { line: 3 });
  // bok linky
  rrect(ctx, R - 6, K.topBack, 10, K.plinthBottom - K.topBack, 3);
  paint(ctx, '#d59a5a', { line: 3.5 });
}

export function kitchenUpper(ctx: Ctx): void {
  wallCabinets(ctx, 150, 30, 270, 200);
}

export const KITCHEN_ART: Record<string, ArtDef> = {
  plate: { w: 104, h: 60, draw: (ctx) => plateFlat(ctx, false) },
  plate_clean: { w: 104, h: 60, draw: (ctx) => plateFlat(ctx, true) },
  plate_rack: { w: 36, h: 104, draw: (ctx) => plateRack(ctx, false) },
  plate_rack_clean: { w: 36, h: 104, draw: (ctx) => plateRack(ctx, true) },
  spoon: { w: 50, h: 120, draw: (ctx) => spoon(ctx, false) },
  spoon_clean: { w: 50, h: 120, draw: (ctx) => spoon(ctx, true) },
  pan: { w: PAN.w, h: PAN.h, draw: (ctx) => panSide(ctx, false) },
  pan_clean: { w: PAN.w, h: PAN.h, draw: (ctx) => panSide(ctx, true) },
  dishwasher: { w: 250, h: 176, draw: dishwasherInside },
  dishwasher_flap: { w: 250, h: 56, draw: dishwasherFlap },
  dishwasher_door: { w: 250, h: 176, draw: dishwasherDoor },
};

