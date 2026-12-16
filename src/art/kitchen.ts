/**
 * Kuchyň z pohledu člověka, který stojí před linkou: pracovní deska je vidět trochu shora,
 * dřez je do ní zapuštěný, myčka je vestavěná pod deskou a nádobí leží na desce, v dřezu
 * a na zemi. Rozměry tady musí sedět s rozmístěním v `src/data/rooms/kitchen.json`
 * (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, face, gloss, hshade, lighten, outline, paint, poly, rand, rrect,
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
  lower: { x: 95, y: 128, w: 166, h: 80 },
  cutlery: { x: 211, y: 130, w: 48, h: 76 },
} as const;
/** Horní skříňka na nádobí (tělo v návrhových souřadnicích). Textura má okraj 3 px. */
export const CUPBOARD = { x: 150, y: 30, w: 270, h: 200 } as const;
/** Rám skříňky kolem dvířek a police uprostřed (px od horního okraje těla). */
export const CUPBOARD_FRAME = 8;
const CUPBOARD_SHELF = 101;
/** Šuplík na příbory pod deskou vedle myčky: čelo (zavřené) a hloubka vnitřku vidět shora. */
export const DRAWER = { x: 272, y: 470, w: 178, h: 56, depth: 96 } as const;
/** Věšáček na hrnky mezi oknem a hodinami: lišta a háčky (návrhové souřadnice). */
export const CUP_RAIL = { x: 840, y: 168, w: 224, hooks: [780, 840, 900], hookTip: 200 } as const;
/** Prkénko s háčky na pravé zdi: na levém visí pánev, na pravém utěrka. */
export const WALL_HOOKS = { x: 1010, y: 330, w: 240, h: 24, pan: 1068, towel: 1192, tip: 372 } as const;
/** Pánev visící na háčku (pohled zepředu): otvor v rukojeti = kde visí. */
export const PAN_HANG = { w: 124, h: 216, hole: { x: 62, y: 16 } } as const;
/** Utěrka na háčku: poutko nahoře. */
export const TOWEL = { w: 104, h: 166, loop: { x: 52, y: 8 } } as const;

/**
 * Kontrolka a displej s proužkem (jak dlouho se ještě myje) na ovládací liště zavřených dvířek
 * (souřadnice textury dvířek 250×176). Myčka nemá okénko dovnitř jako pračka.
 */
export const DW_DOOR = { led: { x: 218, y: 18 }, display: { x: 20, y: 9, w: 92, h: 18 } } as const;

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
  rack(ctx, 14, l.x + l.w / 2 - 6, l.y - 22, l.y + 32, 16);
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
  // displej (proužek mytí je vlastní textura `dw_progress`)
  const dp = DW_DOOR.display;
  rrect(ctx, dp.x, dp.y, dp.w, dp.h, 5);
  paint(ctx, '#2f3a44', { line: 2.5, stroke: '#4a5560' });
  // madlo
  rrect(ctx, 60, 44, 130, 12, 6);
  paint(ctx, hshade(ctx, STEEL, 60, 190, 0.4), { line: 3.5 });
  // plná dvířka (bez okénka), jen jemná drážka dole
  rrect(ctx, 16, 150, 218, 6, 3);
  ctx.fillStyle = 'rgba(94,154,140,0.35)';
  ctx.fill();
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

/** Pánev visící na háčku, vidět zepředu: rukojeť s otvorem nahoře, dole kulatá pánev s úsměvem. */
function panHang(ctx: Ctx): void {
  const cx = PAN_HANG.w / 2;
  const cy = 152;
  const r = 56;
  // rukojeť
  rrect(ctx, cx - 11, 4, 22, 86, 11);
  paint(ctx, hshade(ctx, '#9c6435', cx - 11, cx + 11, 0.3), { line: 5 });
  circle(ctx, PAN_HANG.hole.x, PAN_HANG.hole.y, 5.5);
  paint(ctx, '#4a2e17', { line: false });
  rrect(ctx, cx - 9, 80, 18, 22, 4);
  paint(ctx, hshade(ctx, '#5c636b', cx - 9, cx + 9), { line: 3.5 });
  // pánev
  circle(ctx, cx, cy, r);
  paint(ctx, rshadeDark(ctx, cx, cy, r), { line: 5 });
  circle(ctx, cx, cy, r - 11);
  const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, '#3f454c');
  g.addColorStop(1, '#727a83');
  paint(ctx, g, { line: 2.5, stroke: 'rgba(0,0,0,0.4)' });
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, Math.PI * 1.05, Math.PI * 1.45);
  outline(ctx, 4, 'rgba(255,255,255,0.35)');
  // úsměv (pánev je umytá a utřená)
  for (const sx of [-1, 1]) {
    circle(ctx, cx + sx * 16, cy - 8, 7.5);
    paint(ctx, '#ffffff', { line: false });
    circle(ctx, cx + sx * 16 + 1.5, cy - 6.5, 4.2);
    paint(ctx, '#2b2b2b', { line: false });
    ellipse(ctx, cx + sx * 29, cy + 9, 6.5, 4.5);
    paint(ctx, 'rgba(255,130,140,0.65)', { line: false });
  }
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 13, Math.PI * 0.15, Math.PI * 0.85);
  outline(ctx, 4, '#ffffff');
  sparkle(ctx, cx + 34, cy - 30, 8);
}

function rshadeDark(ctx: Ctx, cx: number, cy: number, r: number): CanvasGradient {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
  g.addColorStop(0, '#5a6168');
  g.addColorStop(1, '#2f3439');
  return g;
}

/** Obrys pánve na zdi pod háčkem: tady pánev visí (dítě vidí, kam ji pověsit). */
function panSpot(ctx: Ctx): void {
  const cx = PAN_HANG.w / 2;
  ctx.save();
  ctx.setLineDash([9, 8]);
  ctx.lineCap = 'round';
  rrect(ctx, cx - 11, 8, 22, 84, 11);
  outline(ctx, 3.5, 'rgba(91,58,41,0.4)');
  circle(ctx, cx, 152, 56);
  ctx.fillStyle = 'rgba(91,58,41,0.08)';
  ctx.fill();
  outline(ctx, 3.5, 'rgba(91,58,41,0.4)');
  ctx.restore();
}

/** Kostkovaná utěrka visící za poutko. */
function towel(ctx: Ctx): void {
  const { loop } = TOWEL;
  ellipse(ctx, loop.x, loop.y + 8, 7, 9);
  outline(ctx, 8);
  ellipse(ctx, loop.x, loop.y + 8, 7, 9);
  outline(ctx, 3.5, '#ffffff');
  const cloth = () => {
    ctx.beginPath();
    ctx.moveTo(14, 22);
    ctx.quadraticCurveTo(52, 14, 90, 22);
    ctx.lineTo(94, 150);
    ctx.quadraticCurveTo(72, 160, 52, 154);
    ctx.quadraticCurveTo(30, 160, 10, 150);
    ctx.closePath();
  };
  cloth();
  paint(ctx, '#ffffff', { line: false });
  clipped(ctx, cloth, () => {
    ctx.fillStyle = 'rgba(232,87,79,0.55)';
    for (let x = 10; x < 96; x += 21) ctx.fillRect(x, 0, 10.5, 166);
    for (let y = 22; y < 166; y += 21) ctx.fillRect(0, y, 104, 10.5);
    // záhyby
    const shade = ctx.createLinearGradient(10, 0, 94, 0);
    shade.addColorStop(0, 'rgba(0,0,0,0.12)');
    shade.addColorStop(0.35, 'rgba(255,255,255,0.18)');
    shade.addColorStop(0.6, 'rgba(0,0,0,0.08)');
    shade.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 104, 166);
  });
  cloth();
  outline(ctx, 5);
  // lem dole
  ctx.beginPath();
  ctx.moveTo(12, 138);
  ctx.quadraticCurveTo(32, 146, 52, 142);
  ctx.quadraticCurveTo(72, 146, 92, 138);
  outline(ctx, 3, 'rgba(91,58,41,0.45)');
  face(ctx, 52, 70, 34, 'happy');
}

/** Pěna s bylinkami (zůstane v pánvi po houbičce, spláchne ji voda). Tři výřezy jako `grime`. */
function herbs(ctx: Ctx): void {
  for (let i = 0; i < 3; i++) {
    const r = rand(200 + i);
    const cx = 32 + i * 64;
    for (let k = 0; k < 6; k++) {
      circle(ctx, cx - 16 + r() * 32, 20 + r() * 24, 7 + r() * 6);
      paint(ctx, 'rgba(255,255,255,0.92)', { line: 2, stroke: 'rgba(150,190,220,0.9)' });
    }
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.translate(cx - 15 + r() * 30, 18 + r() * 28);
      ctx.rotate(r() * Math.PI);
      ellipse(ctx, 0, 0, 7, 3.6);
      paint(ctx, k % 2 ? '#5fb04f' : '#3f8a35', { line: 1.5, stroke: '#2e6a27' });
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      outline(ctx, 1, 'rgba(255,255,255,0.6)');
      ctx.restore();
    }
  }
}

/** Kapky vody (po opláchnutí, utře je utěrka). Tři výřezy jako `grime`. */
function drops(ctx: Ctx): void {
  const drop = (x: number, y: number, s: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y - 9 * s);
    ctx.bezierCurveTo(x + 7 * s, y, x + 6 * s, y + 7 * s, x, y + 7 * s);
    ctx.bezierCurveTo(x - 6 * s, y + 7 * s, x - 7 * s, y, x, y - 9 * s);
    ctx.closePath();
    paint(ctx, 'rgba(143,211,255,0.95)', { line: 2.5, stroke: '#3d7dd8' });
    ellipse(ctx, x - 2 * s, y + 1 * s, 1.6 * s, 2.6 * s);
    paint(ctx, '#ffffff', { line: false });
  };
  for (let i = 0; i < 3; i++) {
    const r = rand(300 + i);
    const cx = 32 + i * 64;
    for (let k = 0; k < 4; k++) drop(cx - 18 + r() * 36, 20 + r() * 26, 0.9 + r() * 0.6);
  }
}

/** Proud vody z kohoutku (origin nahoře). */
function water(ctx: Ctx): void {
  const g = ctx.createLinearGradient(3, 0, 25, 0);
  g.addColorStop(0, 'rgba(90,169,230,0.75)');
  g.addColorStop(0.4, 'rgba(190,230,255,0.9)');
  g.addColorStop(1, 'rgba(90,169,230,0.75)');
  ctx.beginPath();
  ctx.moveTo(7, 2);
  ctx.lineTo(21, 2);
  ctx.quadraticCurveTo(23, 60, 25, 116);
  ctx.lineTo(3, 116);
  ctx.quadraticCurveTo(5, 60, 7, 2);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(61,125,216,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  shine(ctx, 10, 8, 3, 100, 0.8);
}

// ---------- skříňka, šuplík, věšáček ----------

/** Vnitřek horní skříňky: rám, zadní stěna, police uprostřed, pár skleniček vzadu. */
function cupboard(ctx: Ctx): void {
  const { w, h } = CUPBOARD;
  const F = CUPBOARD_FRAME;
  rrect(ctx, 3, 3, w, h, 8);
  paint(ctx, vshade(ctx, FRONT, 3, 3 + h, 0.12), { line: 5 });
  // zadní stěna
  rrect(ctx, 3 + F, 3 + F, w - 2 * F, h - 2 * F, 4);
  const back = ctx.createLinearGradient(0, 3 + F, 0, 3 + h - F);
  back.addColorStop(0, '#f6e7cf');
  back.addColorStop(1, '#e8d2b0');
  paint(ctx, back, { line: 3, stroke: '#5e9a8c' });
  // stín pod horním rámem a pod policí
  ctx.fillStyle = 'rgba(91,58,41,0.18)';
  ctx.fillRect(3 + F, 3 + F, w - 2 * F, 10);
  ctx.fillRect(3 + F, 3 + CUPBOARD_SHELF + 8, w - 2 * F, 9);
  // police
  rrect(ctx, 3 + F, 3 + CUPBOARD_SHELF, w - 2 * F, 8, 2);
  paint(ctx, vshade(ctx, '#f1d3a6', 3 + CUPBOARD_SHELF, 3 + CUPBOARD_SHELF + 8, 0.2), { line: 3 });
  // dvě skleničky vzadu vpravo nahoře (skříňka není prázdná)
  for (const x of [222, 246]) {
    const y0 = 3 + CUPBOARD_SHELF;
    poly(ctx, [[x - 10, y0 - 34], [x + 10, y0 - 34], [x + 8, y0 - 1], [x - 8, y0 - 1]], 3);
    paint(ctx, 'rgba(190,230,255,0.7)', { line: 3, stroke: '#4f8fc0' });
    shine(ctx, x - 6, y0 - 30, 3, 24, 0.7);
  }
}

/** Dvířko skříňky zvenku (levé; pravé je zrcadlené) – stejné jako čela ostatních skříněk. */
function cupboardDoor(ctx: Ctx, inside: boolean): void {
  // dvířka se uprostřed potkají, ať zavřenou skříňkou není vidět dovnitř
  const w = CUPBOARD.w / 2 - CUPBOARD_FRAME;
  const h = CUPBOARD.h - 2 * CUPBOARD_FRAME;
  rrect(ctx, 3, 3, w, h, 6);
  if (inside) {
    paint(ctx, vshade(ctx, darken(FRONT, 0.08), 3, 3 + h, 0.1), { line: 3, stroke: '#5e9a8c' });
    rrect(ctx, 13, 13, w - 20, h - 20, 4);
    paint(ctx, 'rgba(255,255,255,0.18)', { line: 2, stroke: 'rgba(94,154,140,0.6)' });
    return;
  }
  paint(ctx, vshade(ctx, lighten(FRONT, 0.15), 3, 3 + h, 0.1), { line: 3, stroke: '#5e9a8c' });
  rrect(ctx, w - 18, h - 52, 8, 40, 4);
  paint(ctx, hshade(ctx, STEEL, w - 18, w - 10), { line: 2.5 });
}

/** Čelo šuplíku (jako ostatní skříňky, madlo napříč). */
function drawerFront(ctx: Ctx): void {
  const w = DRAWER.w - 6;
  const h = DRAWER.h - 6;
  rrect(ctx, 3, 3, w, h, 6);
  paint(ctx, vshade(ctx, FRONT, 3, 3 + h, 0.12), { line: 3.5, stroke: '#5e9a8c' });
  rrect(ctx, 3 + w / 2 - 22, 3 + h / 2 - 4, 44, 9, 4.5);
  paint(ctx, vshade(ctx, STEEL, 3 + h / 2 - 4, 3 + h / 2 + 5), { line: 2.5 });
}

/**
 * Vnitřek vysunutého šuplíku v perspektivě (vidět zepředu a trochu shora, jako linka):
 * nahoře tmavý otvor pod deskou, zadní stěna, dno se zkosenými boky (šuplík je vysunutý
 * k nám, takže se dopředu rozšiřuje) a přepážka (vidličky vlevo, lžíce vpravo).
 * Dole horní hrana čela, přes kterou se pak posune samotné čelo s madlem.
 */
export const DRAWER_FLOOR = { top: 26, bottom: 84 } as const;
function drawerInside(ctx: Ctx): void {
  const w = DRAWER.w;
  const { top: ft, bottom: fb } = DRAWER_FLOOR;
  // otvor pod deskou (za vysunutým šuplíkem je tma)
  rrect(ctx, 6, 1, w - 12, 19, 3);
  const hole = ctx.createLinearGradient(0, 0, 0, 20);
  hole.addColorStop(0, '#2a1a10');
  hole.addColorStop(1, '#4a3020');
  paint(ctx, hole, { line: false });
  // horní okraje boků a zadní stěny (rám šuplíku)
  const rim: [number, number][] = [[12, 9], [w - 12, 9], [w - 4, fb + 4], [4, fb + 4]];
  poly(ctx, rim, 4);
  paint(ctx, '#f1d3a6', { line: 4 });
  // zadní stěna zevnitř
  poly(ctx, [[16, 12], [w - 16, 12], [w - 22, ft], [22, ft]], 2);
  paint(ctx, vshade(ctx, '#d9b07a', 12, ft, 0.15), { line: 2.5, stroke: '#b9895a' });
  // boky zevnitř (levý světlejší, na pravý padá stín)
  poly(ctx, [[16, 12], [22, ft], [14, fb], [7, fb + 2]], 2);
  paint(ctx, '#e8c592', { line: 2.5, stroke: '#b9895a' });
  poly(ctx, [[w - 16, 12], [w - 22, ft], [w - 14, fb], [w - 7, fb + 2]], 2);
  paint(ctx, '#d4a86f', { line: 2.5, stroke: '#b9895a' });
  // dno
  const floor: [number, number][] = [[22, ft], [w - 22, ft], [w - 14, fb], [14, fb]];
  poly(ctx, floor, 2);
  const g = ctx.createLinearGradient(0, ft, 0, fb);
  g.addColorStop(0, '#d3ad79');
  g.addColorStop(1, '#ecca98');
  paint(ctx, g, { line: 2.5, stroke: '#b9895a' });
  // stín od zadní stěny
  clipped(ctx, () => poly(ctx, floor, 2), () => {
    ctx.fillStyle = 'rgba(91,58,41,0.18)';
    ctx.fillRect(0, ft, w, 8);
  });
  // přepážka uprostřed: horní hrana a bok
  const cx = w / 2;
  poly(ctx, [[cx - 2, ft - 8], [cx + 2, ft - 8], [cx + 3, fb], [cx - 3, fb]], 1);
  paint(ctx, '#d4a86f', { line: 2, stroke: '#b9895a' });
  poly(ctx, [[cx - 5, ft - 10], [cx - 1, ft - 10], [cx - 1, fb + 2], [cx - 7, fb + 2]], 1.5);
  paint(ctx, '#f1d3a6', { line: 2, stroke: '#b9895a' });
  // obrysy příborů na dně (ležící, zkrácené pohledem): kam co patří
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.lineCap = 'round';
  const line = 'rgba(91,58,41,0.35)';
  const my = (ft + fb) / 2;
  const fx = w / 4 + 2;
  rrect(ctx, fx - 3.5, my - 4, 7, 28, 3.5);
  outline(ctx, 2.5, line);
  for (let i = -1.5; i <= 1.5; i++) {
    ctx.beginPath();
    ctx.moveTo(fx + i * 4.5, my - 24);
    ctx.lineTo(fx + i * 4.5, my - 8);
    outline(ctx, 2.5, line);
  }
  const sx = (w * 3) / 4 - 2;
  ellipse(ctx, sx, my - 15, 8, 10);
  outline(ctx, 2.5, line);
  rrect(ctx, sx - 3, my - 5, 6, 28, 3);
  outline(ctx, 2.5, line);
  ctx.restore();
  // horní hrana čela (tloušťka desky), samotné čelo se posune pod ni
  rrect(ctx, 2, fb - 2, w - 4, 10, 4);
  paint(ctx, vshade(ctx, lighten(FRONT, 0.12), fb - 2, fb + 8, 0.15), { line: 3.5, stroke: '#5e9a8c' });
}

/** Lišta s háčky na hrnky (háčky dole, hrnky visí za ucho). Textura je vyšší o místo na hrnky. */
function cupRail(ctx: Ctx): void {
  const w = CUP_RAIL.w;
  const cx = w / 2;
  for (const hx of CUP_RAIL.hooks) {
    const x = hx - CUP_RAIL.x + cx;
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x, 32);
    ctx.quadraticCurveTo(x, 42, x + 7, 40);
    outline(ctx, 7);
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x, 32);
    ctx.quadraticCurveTo(x, 42, x + 7, 40);
    outline(ctx, 3.5, STEEL);
  }
  rrect(ctx, 4, 6, w - 8, 15, 7);
  paint(ctx, vshade(ctx, '#c98d55', 6, 21, 0.25), { line: 4 });
  for (const x of [12, w - 12]) {
    circle(ctx, x, 13.5, 3);
    paint(ctx, STEEL, { line: 1.5 });
  }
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
  // vedle myčky šuplík (vlastní textura `drawer`, vysouvá se) a pod ním dvířka
  const dr = DRAWER;
  rrect(ctx, dr.x + 3, dr.y + dr.h + 3, dr.w - 6, K.cabinetBottom - dr.y - dr.h - 6, 6);
  paint(ctx, vshade(ctx, FRONT, dr.y + dr.h, K.cabinetBottom, 0.12), { line: 3.5, stroke: '#5e9a8c' });
  rrect(ctx, dr.x + dr.w / 2 - 20, dr.y + dr.h + 16, 40, 8, 4);
  paint(ctx, vshade(ctx, STEEL, dr.y + dr.h + 16, dr.y + dr.h + 24), { line: 2.5 });
  const fronts: [number, number][] = [[0, d.x], [450, 700], [700, R]];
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

/** Horní skříňka je vlastní textura (`cupboard`, otvírá se), na zdi je jen její stín. */
export function kitchenUpper(ctx: Ctx): void {
  const c = CUPBOARD;
  softShadow(ctx, c.x + c.w / 2, c.y + c.h + 8, c.w / 2, 10, 0.25);
  wallHooks(ctx);
}

/** Prkénko se dvěma háčky na pravé zdi (pánev a utěrka). */
function wallHooks(ctx: Ctx): void {
  const H = WALL_HOOKS;
  softShadow(ctx, H.x + H.w / 2, H.y + H.h + 6, H.w / 2, 7, 0.2);
  for (const x of [H.pan, H.towel]) {
    ctx.beginPath();
    ctx.moveTo(x, H.y + 12);
    ctx.lineTo(x, H.tip - 8);
    ctx.quadraticCurveTo(x, H.tip + 2, x + 9, H.tip - 2);
    outline(ctx, 9);
    ctx.beginPath();
    ctx.moveTo(x, H.y + 12);
    ctx.lineTo(x, H.tip - 8);
    ctx.quadraticCurveTo(x, H.tip + 2, x + 9, H.tip - 2);
    outline(ctx, 4.5, STEEL);
  }
  rrect(ctx, H.x, H.y, H.w, H.h, 8);
  paint(ctx, vshade(ctx, '#c98d55', H.y, H.y + H.h, 0.25), { line: 4 });
  for (const x of [H.x + 12, H.x + H.w - 12]) {
    circle(ctx, x, H.y + H.h / 2, 3.2);
    paint(ctx, STEEL, { line: 1.5 });
  }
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
  pan_hang: { w: PAN_HANG.w, h: PAN_HANG.h, draw: panHang },
  pan_spot: { w: PAN_HANG.w, h: PAN_HANG.h, draw: panSpot },
  towel: { w: TOWEL.w, h: TOWEL.h, draw: towel },
  herbs: { w: 192, h: 64, frames: { h0: [0, 0, 64, 64], h1: [64, 0, 64, 64], h2: [128, 0, 64, 64] }, draw: herbs },
  drops: { w: 192, h: 64, frames: { d0: [0, 0, 64, 64], d1: [64, 0, 64, 64], d2: [128, 0, 64, 64] }, draw: drops },
  water: { w: 28, h: 120, draw: water },
  cupboard: { w: CUPBOARD.w + 6, h: CUPBOARD.h + 6, draw: cupboard },
  cupboard_door: { w: CUPBOARD.w / 2 - CUPBOARD_FRAME + 6, h: CUPBOARD.h - 2 * CUPBOARD_FRAME + 6, draw: (ctx) => cupboardDoor(ctx, false) },
  cupboard_door_in: { w: CUPBOARD.w / 2 - CUPBOARD_FRAME + 6, h: CUPBOARD.h - 2 * CUPBOARD_FRAME + 6, draw: (ctx) => cupboardDoor(ctx, true) },
  drawer: { w: DRAWER.w, h: DRAWER.h, draw: drawerFront },
  drawer_inside: { w: DRAWER.w, h: DRAWER.depth, draw: drawerInside },
  cup_rail: { w: CUP_RAIL.w, h: 110, draw: cupRail },
};

