/**
 * Velká pozadí (1280×800): kuchyň, venku (úvod + mapa) a dům na mapě.
 * Pozadí kuchyně kreslí i linku s dřezem (rozvržení v `kitchen.ts`).
 */
import {
  type Ctx, blob, circle, clipped, ellipse, gloss, outline, paint, poly, rand, rrect, rshade, shine,
  vshade,
} from './paint';
import { heart } from './objects';
import { KITCHEN, kitchenCounter, kitchenUpper } from './kitchen';
import { woodFloor } from './room';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

// ---------- kuchyň ----------

/** Okno nad dřezem (sklo) a kytička na parapetu (střed květu, pata stonku v květináči). */
export const KITCHEN_WINDOW = { x: 472, y: 164, w: 210, h: 86 } as const;
export const SILL_FLOWER = { x: KITCHEN_WINDOW.x + KITCHEN_WINDOW.w - 50, base: KITCHEN_WINDOW.y + KITCHEN_WINDOW.h - 28, blossom: 52 } as const;

function kitchenWindow(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  // obloha s mráčkem a stromem
  rrect(ctx, x, y, w, h, 10);
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#7ec8f5');
  sky.addColorStop(1, '#d6f0ff');
  paint(ctx, sky, { line: false });
  clipped(ctx, () => rrect(ctx, x, y, w, h, 10), () => {
    circle(ctx, x + w - 46, y + 52, 26);
    paint(ctx, rshade(ctx, '#ffe066', x + w - 46, y + 52, 26, 0.3), { line: false });
    for (const [cx, cy, r] of [[x + 50, y + 70, 20], [x + 76, y + 62, 26], [x + 104, y + 72, 18]] as const) {
      circle(ctx, cx, cy, r);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ellipse(ctx, x + w / 2, y + h + 20, w * 0.75, 70);
    paint(ctx, '#8fd17a', { line: false });
    rrect(ctx, x + 40, y + h - 80, 14, 80, 4);
    paint(ctx, '#9c6435', { line: false });
    const r = rand(21);
    blob(ctx, x + 47, y + h - 96, 42, r, 9, 0.25);
    paint(ctx, '#5fae52', { line: false });
  });
  // rám a příčle
  rrect(ctx, x, y, w, h, 10);
  outline(ctx, 14, '#5b3a29');
  rrect(ctx, x, y, w, h, 10);
  outline(ctx, 8, '#ffffff');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
  // parapet
  rrect(ctx, x - 18, y + h, w + 36, 18, 6);
  paint(ctx, vshade(ctx, '#ffffff', y + h, y + h + 18, 0.15), { line: 5 });
  // kytička v květináči na parapetu je živá dekorace (src/ui/SillFlower.ts), na ťuknutí jí upadne lísteček
  // záclonky (pravá = zrcadlo levé)
  for (const mirror of [false, true]) {
    ctx.save();
    if (mirror) {
      ctx.translate(x + w / 2, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(x + w / 2), 0);
    }
    ctx.beginPath();
    ctx.moveTo(x - 24, y - 18);
    ctx.lineTo(x + 44, y - 18);
    ctx.quadraticCurveTo(x + 14, y + h * 0.35, x + 6, y + h * 0.6);
    ctx.quadraticCurveTo(x - 4, y + h * 0.72, x - 24, y + h * 0.8);
    ctx.closePath();
    paint(ctx, vshade(ctx, '#ff9fb5', y - 18, y + h * 0.8, 0.2), { line: 5 });
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const [dx, dy] of [[0, 20], [20, 46], [-6, 80], [6, 120]] as const) {
      circle(ctx, x + dx, y + dy, 4);
      ctx.fill();
    }
    rrect(ctx, x - 22, y + h * 0.56, 34, 10, 5);
    paint(ctx, '#ffd23f', { line: 3 });
    ctx.restore();
  }
  rrect(ctx, x - 40, y - 26, w + 80, 12, 6);
  paint(ctx, vshade(ctx, '#c98b4f', y - 26, y - 14), { line: 4 });
}

/** Nástěnné hodiny v kuchyni (střed a poloměr). Ručičky staví `decor` s texturou `clock_pin`. */
export const KITCHEN_CLOCK = { x: 1010, y: 120, r: 50 } as const;

/** Ciferník hodin (bez ručiček). */
function clock(ctx: Ctx, cx: number, cy: number, r: number): void {
  ellipse(ctx, cx + 4, cy + 8, r, r);
  ctx.fillStyle = 'rgba(90,60,30,0.15)';
  ctx.fill();
  circle(ctx, cx, cy, r);
  paint(ctx, rshade(ctx, '#ff8a65', cx, cy, r, 0.3), { line: 6 });
  circle(ctx, cx, cy, r * 0.8);
  paint(ctx, '#fffaf0', { line: 4 });
  ctx.fillStyle = '#5b3a29';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circle(ctx, cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66, i % 3 === 0 ? 4.5 : 2.5);
    ctx.fill();
  }
  // ručičky a středový knoflík jsou vlastní textury (`clock_hour`, `clock_minute`, `clock_pin`),
  // hra je natáčí podle skutečného času (src/ui/WallClock.ts)
  gloss(ctx, cx - r * 0.4, cy - r * 0.45, r * 0.28, r * 0.12, 0.5, -0.7);
}

/** Kolik px od spodku textury ručičky je osa otáčení. */
export const CLOCK_HAND_PIVOT = 6;

/** Ručička hodin: zaoblená čára od osy (dole) nahoru, textura vysoká `h`. */
function clockHand(ctx: Ctx, h: number, len: number, width: number): void {
  const y0 = h - CLOCK_HAND_PIVOT;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#5b3a29';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(8, y0);
  ctx.lineTo(8, y0 - len);
  ctx.stroke();
}

/** Obrázek od dítěte na zdi kuchyně (levý horní roh a rozměr rámečku). */
export const KITCHEN_PICTURE = { x: 1090, y: 184, w: 140, h: 118 } as const;
/**
 * Části obrázku, které se hýbou: střed každé textury vůči levému hornímu rohu rámečku.
 * Kreslí se „pastelkou“ (silné čáry bez výplně) jako zbytek obrázku.
 */
export const PICTURE_PARTS = {
  sun: { x: KITCHEN_PICTURE.w - 36, y: 36 },
  roof: { x: 56, y: 51 },
  wall: { x: 56, y: 77 },
  door: { x: 56, y: 85 },
} as const;

function crayon(ctx: Ctx, color: string): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
}

/** Sluníčko z obrázku (střed textury = střed sluníčka), případně s úsměvem. */
function picSun(ctx: Ctx, smile: boolean): void {
  crayon(ctx, '#f4b400');
  circle(ctx, 26, 26, 11);
  if (smile) {
    ctx.fillStyle = '#ffe27a';
    ctx.fill();
  }
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(26 + Math.cos(a) * 15, 26 + Math.sin(a) * 15);
    ctx.lineTo(26 + Math.cos(a) * 21, 26 + Math.sin(a) * 21);
    ctx.stroke();
  }
  if (!smile) return;
  ctx.fillStyle = '#5b3a29';
  for (const dx of [-4, 4]) {
    circle(ctx, 26 + dx, 23, 1.8);
    ctx.fill();
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#5b3a29';
  ctx.beginPath();
  ctx.arc(26, 26, 5, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
}

/** Dětský obrázek v rámečku: domeček, sluníčko a srdíčko. */
function drawing(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(90,60,30,0.15)';
  rrect(ctx, x + 6, y + 8, w, h, 8);
  ctx.fill();
  rrect(ctx, x, y, w, h, 8);
  paint(ctx, vshade(ctx, '#e0a45c', y, y + h, 0.2), { line: 5 });
  rrect(ctx, x + 12, y + 12, w - 24, h - 24, 4);
  paint(ctx, '#ffffff', { line: 3 });
  // domeček a sluníčko jsou vlastní textury (`pic_*`), na ťuknutí ožijí (src/ui/WallPicture.ts)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#7cc96b';
  ctx.beginPath();
  ctx.moveTo(x + 18, y + h - 18);
  ctx.quadraticCurveTo(x + w / 2, y + h - 30, x + w - 18, y + h - 18);
  ctx.stroke();
  heart(ctx, x + w - 40, y + h - 40, 8);
  paint(ctx, '#ff6b8a', { line: false });
  // připínáček
  circle(ctx, x + w / 2, y + 6, 7);
  paint(ctx, rshade(ctx, '#e8574f', x + w / 2, y + 6, 7), { line: 3 });
}

function kitchen(ctx: Ctx): void {
  const wall = '#fbe3b8';
  const K = KITCHEN;
  // zeď s jemnými proužky
  ctx.fillStyle = vshade(ctx, wall, 0, K.floorSeam, 0.12);
  ctx.fillRect(0, 0, W, K.floorSeam);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let x = 0; x < W; x += 48) ctx.fillRect(x, 0, 20, K.floorSeam);
  // stín u stropu
  const top = ctx.createLinearGradient(0, 0, 0, 60);
  top.addColorStop(0, 'rgba(120,80,40,0.18)');
  top.addColorStop(1, 'rgba(120,80,40,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 60);

  // okno nad dřezem, hodiny, obrázek od dítěte
  const KW = KITCHEN_WINDOW;
  kitchenWindow(ctx, KW.x, KW.y, KW.w, KW.h);
  clock(ctx, KITCHEN_CLOCK.x, KITCHEN_CLOCK.y, KITCHEN_CLOCK.r);
  const P = KITCHEN_PICTURE;
  drawing(ctx, P.x, P.y, P.w, P.h);

  // lišta u podlahy a podlaha
  rrect(ctx, -10, K.floorSeam - 14, W + 20, 16, 4);
  paint(ctx, vshade(ctx, '#ffffff', K.floorSeam - 14, K.floorSeam + 2, 0.15), { line: 4 });
  woodFloor(ctx, K.floorSeam, '#d9a86c');

  // linka s deskou, dřezem a skříňkami; horní skříňky
  kitchenCounter(ctx);
  kitchenUpper(ctx);

  // jemná vinětace
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.75);
  v.addColorStop(0, 'rgba(80,45,20,0)');
  v.addColorStop(1, 'rgba(80,45,20,0.18)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

// ---------- venku ----------

function flower(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.strokeStyle = '#4f9a42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + r * 2.6);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    circle(ctx, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.6);
    ctx.fillStyle = color;
    ctx.fill();
  }
  circle(ctx, x, y, r * 0.45);
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
}

/**
 * Venku ve třech vrstvách, aby se dalo schovat za strom (veverka) a nechat padat jablíčka do trávy:
 * `back` = obloha, slunce, kopce (bg_outdoor), `tree` = jabloň bez jablíček, `front` = tráva, plot, kytičky.
 * Náhodná čísla se odebírají ve stejném pořadí pro každou vrstvu, takže vrstvy k sobě sedí.
 */
export type OutdoorLayer = 'back' | 'tree' | 'front';
/** Výřez textury jabloně a popředí v souřadnicích obrazovky. */
export const OUTDOOR_TREE = { x: 1100, y: 155, w: 180, h: 500 } as const;
export const OUTDOOR_FRONT_Y = 576;
/** Kde visí jablíčka (sprity, ať můžou spadnout). */
export const TREE_APPLES: readonly [number, number][] = [[1200, 300], [1240, 230], [1268, 340], [1180, 360]];

function outdoor(ctx: Ctx, layer: OutdoorLayer): void {
  const r = rand(4);
  const skip = (n: number) => {
    for (let i = 0; i < n; i++) r();
  };
  if (layer === 'tree') {
    skip(4 * 7); // keříky na kopcích
    outdoorTree(ctx, r);
    return;
  }
  if (layer === 'front') {
    skip(4 * 7 + 4 * 9);
    outdoorFront(ctx, r);
    return;
  }
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#6cc0f2');
  sky.addColorStop(1, '#dcf3ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // slunce
  const glow = ctx.createRadialGradient(1170, 100, 40, 1170, 100, 200);
  glow.addColorStop(0, 'rgba(255,240,160,0.8)');
  glow.addColorStop(1, 'rgba(255,240,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(900, 0, 380, 330);
  ctx.strokeStyle = 'rgba(255,214,80,0.9)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(1170 + Math.cos(a) * 74, 100 + Math.sin(a) * 74);
    ctx.lineTo(1170 + Math.cos(a) * 98, 100 + Math.sin(a) * 98);
    ctx.stroke();
  }
  circle(ctx, 1170, 100, 60);
  paint(ctx, rshade(ctx, '#ffd23f', 1170, 100, 60, 0.35), { line: 6, stroke: '#e0a800' });

  // vzdálené kopce
  for (const [cx, cy, rx, ry, c] of [
    [200, 660, 420, 150, '#b6e3a0'],
    [760, 680, 520, 150, '#a8dc8c'],
    [1220, 650, 360, 160, '#b6e3a0'],
  ] as const) {
    ellipse(ctx, cx, cy, rx, ry);
    paint(ctx, vshade(ctx, c, cy - ry, cy, 0.1), { line: false });
  }
  for (const [x, y] of [[120, 545], [330, 528], [880, 548], [1090, 520]] as const) {
    rrect(ctx, x - 3, y, 6, 22, 2);
    ctx.fillStyle = '#8a6a4a';
    ctx.fill();
    blob(ctx, x, y - 8, 16, r, 7, 0.25);
    ctx.fillStyle = '#7fc46a';
    ctx.fill();
  }
}

function outdoorTree(ctx: Ctx, r: () => number): void {
  // strom vpravo (u zahrady)
  rrect(ctx, 1218, 380, 34, 270, 10);
  paint(ctx, vshade(ctx, '#9c6435', 380, 650, 0.2), { line: 6 });
  for (const [x, y, rr] of [[1190, 330, 70], [1262, 300, 70], [1230, 250, 74], [1250, 380, 54]] as const) {
    blob(ctx, x, y, rr, r, 9, 0.18);
    paint(ctx, rshade(ctx, '#5fae52', x, y, rr, 0.25), { line: 6 });
  }
}

function outdoorFront(ctx: Ctx, r: () => number): void {
  // tráva
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= W; x += 40) ctx.quadraticCurveTo(x + 20, 628 + r() * 8, x + 40, 640);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  paint(ctx, vshade(ctx, '#7cc96b', 630, H, 0.15), { line: 5, stroke: '#4f9a42' });

  // plot u zahrady
  for (let x = 975; x < W; x += 34) {
    poly(ctx, [[x, 600], [x + 12, 586], [x + 24, 600], [x + 24, 664], [x, 664]], 3);
    paint(ctx, vshade(ctx, '#ffffff', 586, 664, 0.12), { line: 4 });
  }
  rrect(ctx, 968, 612, 320, 10, 4);
  paint(ctx, '#f2ead8', { line: 4 });
  rrect(ctx, 968, 644, 320, 10, 4);
  paint(ctx, '#f2ead8', { line: 4 });

  // trsy trávy a kytičky
  ctx.strokeStyle = '#4f9a42';
  ctx.lineWidth = 3;
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    const y = 660 + r() * 130;
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x - 9, y - 12);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 16);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 10, y - 11);
    ctx.stroke();
  }
  const colors = ['#ff8fb1', '#ffffff', '#c77dff', '#ff6b6b', '#8fd3ff'];
  for (let i = 0; i < 22; i++) {
    const x = 20 + r() * (W - 40);
    const y = 664 + r() * 110;
    const size = 6 + r() * 4;
    // vedle dveří chaloupky na úvodu sedí kočička – kytička pod ní vypadala jako louže
    if (x > 920 && x < 975 && y < 695) continue;
    flower(ctx, x, y, size, colors[i % colors.length]);
  }
}

/** Dům na mapě. Kreslí se do textury 940×640, umístěné na (20, 20). */
function house(ctx: Ctx): void {
  // komín (za střechou)
  rrect(ctx, 716, 34, 56, 110, 4);
  paint(ctx, vshade(ctx, '#c0583f', 34, 144, 0.2), { line: 7 });
  rrect(ctx, 706, 24, 76, 20, 5);
  paint(ctx, vshade(ctx, '#8a8a8a', 24, 44, 0.2), { line: 6 });
  // tělo domu
  rrect(ctx, 30, 156, 880, 474, 6);
  paint(ctx, vshade(ctx, '#fff4dc', 140, 630, 0.1), { line: 8 });
  clipped(ctx, () => rrect(ctx, 30, 156, 880, 474, 6), () => {
    ctx.fillStyle = 'rgba(190,140,80,0.12)';
    for (let y = 170; y < 630; y += 26) ctx.fillRect(30, y, 880, 3);
    const g = ctx.createLinearGradient(0, 150, 0, 210);
    g.addColorStop(0, 'rgba(120,70,30,0.25)');
    g.addColorStop(1, 'rgba(120,70,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(30, 150, 880, 60);
    ctx.fillStyle = vshade(ctx, '#c9b8a6', 606, 630, 0.15);
    ctx.fillRect(30, 606, 880, 24);
  });
  rrect(ctx, 30, 156, 880, 474, 6);
  outline(ctx, 8);
  // střecha s taškami
  // střecha přesahuje zdi (30–910) na obě strany a končí svislým okapem; zaoblený je jen
  // hřeben – zaoblení ostrých rohů dole by střechu zkrátilo pod šířku domu
  const roof = () => {
    ctx.beginPath();
    ctx.moveTo(6, 166);
    ctx.lineTo(6, 150);
    ctx.arcTo(470, 8, 934, 150, 14);
    ctx.lineTo(934, 150);
    ctx.lineTo(934, 166);
    ctx.closePath();
  };
  roof();
  paint(ctx, vshade(ctx, '#e8574f', 8, 156, 0.2), { line: false });
  clipped(ctx, roof, () => {
    ctx.strokeStyle = 'rgba(120,30,25,0.35)';
    ctx.lineWidth = 3;
    for (let row = 0; row < 9; row++) {
      const y = 22 + row * 19;
      const off = row % 2 ? 16 : 0;
      for (let x = -32 + off; x < 960; x += 32) {
        ctx.beginPath();
        ctx.arc(x + 16, y, 16, 0, Math.PI);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    poly(ctx, [[6, 166], [6, 150], [470, 8], [470, 40], [64, 166]]);
    ctx.fill();
  });
  roof();
  outline(ctx, 8);
  // místo kulatého okénka je teď v podkroví karta „Podkroví“ (atticCard, MapScene)
  shine(ctx, 30, 156, 880, 5, 0.25);
}

/**
 * Karta podkroví na mapě: tvar domečku (štít), aby seděla do střechy. Tohle je zamčená,
 * šedá podoba (odemkne se po zahradě); odemčená je `attic_card_open` v `src/art/attic.ts`.
 * Textura 240×150, střed se klade na (490, 112) – pod hřeben střechy.
 */
function atticCard(ctx: Ctx): void {
  const shape = (dx = 0, dy = 0) =>
    poly(ctx, [[12 + dx, 136 + dy], [12 + dx, 72 + dy], [120 + dx, 12 + dy], [228 + dx, 72 + dy], [228 + dx, 136 + dy]], 16);
  shape(4, 7);
  ctx.fillStyle = 'rgba(91,58,41,0.2)';
  ctx.fill();
  shape();
  paint(ctx, '#e9e4dc', { line: false });
  // okno do podkroví s trámy
  const win = () => poly(ctx, [[26, 100], [26, 80], [120, 28], [214, 80], [214, 100]], 12);
  win();
  paint(ctx, '#cfc8be', { line: false });
  clipped(ctx, win, () => {
    ctx.strokeStyle = 'rgba(91,58,41,0.12)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(120, 28);
    ctx.lineTo(120, 100);
    ctx.moveTo(26, 88);
    ctx.lineTo(214, 88);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(78, 74, 34, 10, -0.45, 0, Math.PI * 2);
    ctx.fill();
  });
  win();
  outline(ctx, 3, 'rgba(91,58,41,0.35)');
  shape();
  outline(ctx, 6);
}

/** Malá chaloupka pro úvodní obrazovku: okna, dveře, truhlíky s kytkami. */
function cottage(ctx: Ctx): void {
  rrect(ctx, 228, 26, 34, 70, 4);
  paint(ctx, vshade(ctx, '#c0583f', 26, 96, 0.2), { line: 5 });
  rrect(ctx, 222, 18, 46, 14, 4);
  paint(ctx, '#8a8a8a', { line: 5 });
  rrect(ctx, 34, 120, 272, 176, 6);
  paint(ctx, vshade(ctx, '#fff4dc', 120, 296, 0.12), { line: 6 });
  clipped(ctx, () => rrect(ctx, 34, 120, 272, 176, 6), () => {
    ctx.fillStyle = 'rgba(190,140,80,0.14)';
    for (let y = 138; y < 296; y += 18) ctx.fillRect(34, y, 272, 2.5);
  });
  // střecha
  const roof = () => poly(ctx, [[10, 132], [170, 14], [330, 132]], 10);
  roof();
  paint(ctx, vshade(ctx, '#e8574f', 14, 132, 0.2), { line: false });
  clipped(ctx, roof, () => {
    ctx.strokeStyle = 'rgba(120,30,25,0.35)';
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 8; row++) {
      const y = 30 + row * 15;
      for (let x = -12 + (row % 2) * 12; x < 340; x += 24) {
        ctx.beginPath();
        ctx.arc(x + 12, y, 12, 0, Math.PI);
        ctx.stroke();
      }
    }
  });
  roof();
  outline(ctx, 6);
  // dveře
  rrect(ctx, 146, 194, 52, 102, 24);
  paint(ctx, vshade(ctx, '#9c6435', 194, 296, 0.2), { line: 5 });
  circle(ctx, 186, 248, 5);
  paint(ctx, '#ffd23f', { line: 2.5 });
  heart(ctx, 172, 222, 8);
  paint(ctx, '#ff8fb1', { line: false });
  // okna s truhlíky
  for (const x of [60, 222]) {
    rrect(ctx, x, 166, 62, 58, 8);
    paint(ctx, rshade(ctx, '#bfe6ff', x + 31, 195, 40, 0.3), { line: 5 });
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 31, 168);
    ctx.lineTo(x + 31, 222);
    ctx.moveTo(x + 2, 195);
    ctx.lineTo(x + 60, 195);
    ctx.stroke();
    gloss(ctx, x + 16, 178, 8, 4, 0.7);
    for (let k = 0; k < 4; k++) {
      circle(ctx, x + 8 + k * 15, 226, 7);
      paint(ctx, k % 2 ? '#ffd23f' : '#ff8fb1', { line: 2.5 });
    }
    rrect(ctx, x - 4, 228, 70, 16, 4);
    paint(ctx, vshade(ctx, '#c98b4f', 228, 244), { line: 4 });
  }
  // kulaté okénko ve štítu
  circle(ctx, 170, 84, 20);
  paint(ctx, rshade(ctx, '#8fd3ff', 170, 84, 20, 0.3), { line: 5 });
}

export const BACKDROPS: Record<string, ArtDef> = {
  cottage: { w: 340, h: 300, draw: cottage },
  room_kitchen: { w: W, h: H, draw: kitchen },
  /** Stonek kytičky s lístky (pata stonku dole uprostřed). */
  flower_stem: { w: 48, h: 60, draw: (ctx) => {
    ctx.translate(4, 0);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(20, 55);
    ctx.quadraticCurveTo(17, 30, 20, 7);
    outline(ctx, 8);
    ctx.beginPath();
    ctx.moveTo(20, 55);
    ctx.quadraticCurveTo(17, 30, 20, 7);
    outline(ctx, 4, '#5fae52');
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(19, side < 0 ? 40 : 30);
      ctx.rotate(side * 0.7);
      ctx.beginPath();
      ctx.ellipse(side * 10, 0, 10, 5, 0, 0, Math.PI * 2);
      paint(ctx, '#7cc96b', { line: 3 });
      ctx.restore();
    }
  } },
  /** Okvětní lístek (střed květu je dole uprostřed textury, lísteček míří nahoru). */
  flower_petal: { w: 20, h: 26, draw: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(10, 24);
    ctx.bezierCurveTo(1, 18, 1, 4, 10, 2);
    ctx.bezierCurveTo(19, 4, 19, 18, 10, 24);
    ctx.closePath();
    paint(ctx, vshade(ctx, '#ff8fb1', 2, 24, 0.2), { line: 3 });
    ctx.beginPath();
    ctx.moveTo(10, 20);
    ctx.lineTo(10, 9);
    outline(ctx, 1.5, 'rgba(255,255,255,0.7)');
  } },
  /** Střed květu. */
  flower_center: { w: 22, h: 22, draw: (ctx) => {
    circle(ctx, 11, 11, 8);
    paint(ctx, rshade(ctx, '#ffd23f', 11, 11, 8, 0.25), { line: 3 });
    ctx.fillStyle = 'rgba(214,140,20,0.6)';
    for (const [x, y] of [[9, 9], [13, 10], [11, 13]] as const) {
      circle(ctx, x, y, 1.3);
      ctx.fill();
    }
  } },
  /** Květináč (stojí na parapetu před stonkem). */
  flower_pot: { w: 48, h: 36, draw: (ctx) => {
    poly(ctx, [[4, 4], [44, 4], [38, 33], [10, 33]], 4);
    paint(ctx, vshade(ctx, '#e07a4f', 4, 33), { line: 4 });
    rrect(ctx, 2, 3, 44, 9, 3);
    paint(ctx, vshade(ctx, '#ec8d63', 3, 12), { line: 3.5 });
  } },
  /** Lístek ze stromu, který odfoukne vítr (dvě barvy jako snímky). */
  wind_leaf: {
    w: 48, h: 20, frames: { green: [0, 0, 24, 20], orange: [24, 0, 24, 20] },
    draw: (ctx) => {
      ([['#5fae52', 12], ['#f0a33a', 36]] as const).forEach(([c, x]) => {
        ctx.beginPath();
        ctx.moveTo(x - 9, 10);
        ctx.quadraticCurveTo(x, -1, x + 9, 10);
        ctx.quadraticCurveTo(x, 21, x - 9, 10);
        ctx.closePath();
        paint(ctx, c, { line: 2.5 });
        ctx.beginPath();
        ctx.moveTo(x - 7, 10);
        ctx.lineTo(x + 7, 10);
        outline(ctx, 1.2, 'rgba(255,255,255,0.6)');
      });
    },
  },
  // ručičky míří nahoru (12 hodin), otáčí se kolem spodního bodu (CLOCK_HAND_PIVOT)
  clock_hour: { w: 16, h: 40, draw: (ctx) => clockHand(ctx, 40, KITCHEN_CLOCK.r * 0.44, 6.5) },
  clock_minute: { w: 16, h: 50, draw: (ctx) => clockHand(ctx, 50, KITCHEN_CLOCK.r * 0.64, 4.5) },
  pic_sun: { w: 52, h: 52, draw: (ctx) => picSun(ctx, false) },
  pic_sun_smile: { w: 52, h: 52, draw: (ctx) => picSun(ctx, true) },
  // střecha, stěna a dvířka domečku (rozpadne se a zase složí)
  pic_roof: { w: 52, h: 30, draw: (ctx) => {
    crayon(ctx, '#e8574f');
    ctx.beginPath();
    ctx.moveTo(4, 26);
    ctx.lineTo(26, 4);
    ctx.lineTo(48, 26);
    ctx.stroke();
  } },
  pic_wall: { w: 44, h: 38, draw: (ctx) => {
    crayon(ctx, '#3d7dd8');
    ctx.strokeRect(4, 4, 36, 30);
  } },
  pic_door: { w: 18, h: 22, draw: (ctx) => {
    crayon(ctx, '#c98d55');
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 10, 14);
  } },
  clock_pin: { w: 18, h: 18, draw: (ctx) => {
    circle(ctx, 9, 9, 5.5);
    paint(ctx, '#e8574f', { line: 3 });
  } },
  bg_outdoor: { w: W, h: H, draw: (ctx) => outdoor(ctx, 'back') },
  outdoor_tree: { w: OUTDOOR_TREE.w, h: OUTDOOR_TREE.h, draw: (ctx) => {
    ctx.translate(-OUTDOOR_TREE.x, -OUTDOOR_TREE.y);
    outdoor(ctx, 'tree');
  } },
  outdoor_front: { w: W, h: H - OUTDOOR_FRONT_Y, draw: (ctx) => {
    ctx.translate(0, -OUTDOOR_FRONT_Y);
    outdoor(ctx, 'front');
  } },
  house: { w: 940, h: 640, draw: house },
  attic_card: { w: 240, h: 150, draw: atticCard },
};
