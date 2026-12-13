/**
 * Dětský pokoj: vlevo postel s čelem pod oknem, nad ní pomalovaná zeď, uprostřed polička na
 * knížky a noční stolek s lampičkou, vpravo stoleček na kreslení a šatní skříň.
 * Rozměry a pozice tady musí sedět s rozmístěním v `src/data/rooms/kidsroom.json`
 * (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, face, gloss, hshade, lighten, outline, paint, poly, rand,
  rrect, rshade, shine, softShadow, star, vshade,
} from './paint';
import { heart } from './objects';
import { CUPBOARD_FRAME } from './kitchen';
import { woodFloor } from './room';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

const LILAC = '#b68cf0';
const PINK = '#ff8fb1';
const SKY = '#8fd3ff';
const MINT = '#7fd8c3';
const YELLOW = '#ffd23f';
const RED = '#ff6b6b';
const GREEN = '#7cc96b';
const WOOD = '#e8b77d';

/** Rozvržení dětského pokoje v návrhových souřadnicích 1280×800 (středy objektů). */
export const KIDSROOM = {
  floorSeam: 540,
  /** postel (textura i cíl) a kde v textuře leží matrace */
  bed: { x: 290, y: 566, w: 500, h: 260 },
  mattress: { x: 52, y: 112, w: 392, h: 46 },
  /** kam se při stlaní co položí (střed v návrhových souřadnicích) */
  bedSlots: {
    sheet: { x: 288, y: 571 },
    pillow: { x: 150, y: 532 },
    duvet: { x: 330, y: 566 },
    bunny: { x: 168, y: 498 },
  },
  window: { x: 96, y: 176, w: 170, h: 150 },
  /** pomalovaná zeď (objekt pro drhnutí, sám je průhledný) */
  scribble: { x: 468, y: 336, w: 250, h: 160 },
  shelf: { x: 790, y: 310, w: 250, h: 150 },
  /** kde stojí knížky na poličce: x hřbetů a spodek (horní hrana desky) */
  books: { xs: [740, 772, 804, 836], bottom: 347 },
  nightstand: { x: 600, y: 604, w: 110, h: 112 },
  lamp: { x: 590, y: 498 },
  table: { x: 870, y: 650, w: 210, h: 100 },
  crayonBox: { x: 880, y: 560, w: 110, h: 90 },
  wardrobe: { x: 1126, y: 428, w: 240, h: 404 },
  /** vnitřek skříně: tyč na ramínka a police (výška od horní hrany textury) */
  rod: 54,
  wardrobeShelf: 262,
} as const;

/** Horní hrana přední stěny krabičky na pastelky (zlomek výšky, jako u krabic na hračky). */
export const CRAYON_RIM = 0.3;

// ---------- postel ----------

function bed(ctx: Ctx): void {
  const M = KIDSROOM.mattress;
  softShadow(ctx, 248, 244, 230, 12, 0.3);
  // nožičky
  for (const x of [62, 420]) {
    rrect(ctx, x, 196, 22, 44, 7);
    paint(ctx, vshade(ctx, darken(WOOD, 0.1), 196, 240), { line: 4 });
  }
  // rám pod matrací
  rrect(ctx, 40, 154, 420, 48, 12);
  paint(ctx, vshade(ctx, PINK, 154, 202, 0.22), { line: 5 });
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let x = 70; x < 450; x += 40) {
    heart(ctx, x, 178, 7);
    ctx.fill();
  }
  // matrace (holá: modře prošívaná)
  rrect(ctx, M.x, M.y, M.w, M.h, 14);
  paint(ctx, vshade(ctx, '#eef6ff', M.y, M.y + M.h, 0.12), { line: 4.5 });
  ctx.save();
  ctx.setLineDash([6, 6]);
  for (let x = M.x + 40; x < M.x + M.w - 20; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, M.y + 6);
    ctx.lineTo(x, M.y + M.h - 6);
    outline(ctx, 2, '#9cc4e8');
  }
  ctx.restore();
  // čelo (vlevo, vysoké) a pelest (vpravo, nižší)
  for (const [x, y, w, h] of [[8, 26, 58, 214], [434, 86, 54, 154]] as const) {
    rrect(ctx, x, y, w, h, 24);
    paint(ctx, hshade(ctx, LILAC, x, x + w, 0.25), { line: 5 });
    rrect(ctx, x + 12, y + 16, w - 24, h - 60, 12);
    paint(ctx, lighten(LILAC, 0.25), { line: 3 });
    star(ctx, x + w / 2, y + 40, 12, 5.5);
    paint(ctx, YELLOW, { line: 3 });
    circle(ctx, x + w / 2, y - 2, 10);
    paint(ctx, rshade(ctx, YELLOW, x + w / 2, y - 2, 10), { line: 3.5 });
  }
}

/** Prostěradlo napnuté přes matraci (puntíky). */
function sheetSpread(ctx: Ctx): void {
  const w = 404;
  rrect(ctx, 3, 4, w - 6, 54, 14);
  paint(ctx, vshade(ctx, '#ffffff', 4, 58, 0.1), { line: 4.5 });
  clipped(ctx, () => rrect(ctx, 3, 4, w - 6, 54, 14), () => {
    ctx.fillStyle = SKY;
    for (let y = 14; y < 58; y += 16) {
      for (let x = 14 + ((y / 16) % 2) * 10; x < w; x += 22) {
        circle(ctx, x, y, 3.5);
        ctx.fill();
      }
    }
  });
  shine(ctx, 20, 8, w - 80, 4, 0.7);
}

/** Zmačkané prostěradlo na zemi. */
function sheetHeap(ctx: Ctx): void {
  softShadow(ctx, 62, 64, 54, 7, 0.25);
  blob(ctx, 62, 40, 52, rand(41), 10, 0.3);
  ctx.save();
  ctx.translate(62, 40);
  ctx.scale(1, 0.6);
  ctx.translate(-62, -40);
  blob(ctx, 62, 40, 54, rand(41), 10, 0.25);
  ctx.restore();
  paint(ctx, rshade(ctx, '#ffffff', 62, 36, 54, 0.15), { line: 4.5 });
  ctx.fillStyle = SKY;
  const r = rand(42);
  for (let i = 0; i < 14; i++) {
    circle(ctx, 22 + r() * 80, 24 + r() * 32, 3.2);
    ctx.fill();
  }
  ctx.strokeStyle = '#c9dcef';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[24, 40, 52, 30], [70, 50, 98, 38], [44, 58, 74, 56]] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 10, x1, y1);
    ctx.stroke();
  }
}

/** Polštář do postele. */
function bedPillow(ctx: Ctx): void {
  softShadow(ctx, 56, 58, 48, 5, 0.2);
  ctx.beginPath();
  ctx.moveTo(10, 14);
  ctx.quadraticCurveTo(56, 4, 102, 14);
  ctx.quadraticCurveTo(110, 32, 102, 50);
  ctx.quadraticCurveTo(56, 60, 10, 50);
  ctx.quadraticCurveTo(2, 32, 10, 14);
  ctx.closePath();
  paint(ctx, rshade(ctx, '#fff6fb', 56, 30, 54, 0.15), { line: 4.5 });
  heart(ctx, 56, 32, 10);
  paint(ctx, PINK, { line: 2.5 });
  gloss(ctx, 32, 16, 14, 4, 0.6, -0.1);
}

/** Peřina rozprostřená přes postel (přes kraj matrace visí dolů). */
function duvetSpread(ctx: Ctx): void {
  const w = 300;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(10, 30);
    ctx.quadraticCurveTo(10, 8, 40, 8);
    ctx.lineTo(w - 24, 10);
    ctx.quadraticCurveTo(w - 6, 12, w - 6, 34);
    ctx.lineTo(w - 4, 82);
    ctx.quadraticCurveTo(w / 2, 100, 6, 84);
    ctx.closePath();
  };
  shape();
  paint(ctx, vshade(ctx, '#ffd6e4', 8, 96, 0.15), { line: 5 });
  clipped(ctx, shape, () => {
    // hvězdičky a měsíčky
    const r = rand(61);
    for (let i = 0; i < 14; i++) {
      const x = 24 + r() * (w - 50);
      const y = 22 + r() * 60;
      star(ctx, x, y, 7, 3);
      ctx.fillStyle = i % 2 ? YELLOW : '#ffffff';
      ctx.fill();
    }
    // přehyb nahoře
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(0, 8, 46, 90);
    ctx.fillStyle = 'rgba(200,120,150,0.25)';
    ctx.fillRect(44, 8, 4, 90);
  });
  shine(ctx, 60, 14, 160, 4, 0.6);
}

/** Zmuchlaná peřina na zemi. */
function duvetHeap(ctx: Ctx): void {
  softShadow(ctx, 76, 80, 68, 8, 0.25);
  const r = rand(62);
  ctx.save();
  ctx.translate(76, 52);
  ctx.scale(1, 0.62);
  ctx.translate(-76, -52);
  blob(ctx, 76, 52, 66, r, 11, 0.26);
  ctx.restore();
  paint(ctx, rshade(ctx, '#ffd6e4', 76, 46, 66, 0.2), { line: 5 });
  const s = rand(63);
  for (let i = 0; i < 8; i++) {
    star(ctx, 26 + s() * 100, 32 + s() * 40, 7, 3);
    paint(ctx, i % 2 ? YELLOW : '#ffffff', { line: false });
  }
  ctx.strokeStyle = darken('#ffd6e4', 0.2);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[30, 52, 62, 40], [84, 66, 120, 50], [56, 76, 94, 78]] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 12, x1, y1);
    ctx.stroke();
  }
}

/** Plyšový zajíček (sedí). */
function bunny(ctx: Ctx): void {
  const C = '#f3eef8';
  ctx.translate(0, 8);
  softShadow(ctx, 42, 96, 30, 5, 0.25);
  // uši
  for (const [x, a] of [[30, -0.2], [54, 0.2]] as const) {
    ctx.save();
    ctx.translate(x, 30);
    ctx.rotate(a);
    ellipse(ctx, 0, -14, 9, 22);
    paint(ctx, vshade(ctx, C, -36, 8, 0.15), { line: 4 });
    ellipse(ctx, 0, -12, 4, 14);
    paint(ctx, '#ffc2d4', { line: false });
    ctx.restore();
  }
  // tělo a tlapky
  ellipse(ctx, 42, 76, 24, 22);
  paint(ctx, rshade(ctx, C, 42, 76, 24, 0.15), { line: 4.5 });
  for (const x of [26, 58]) {
    ellipse(ctx, x, 94, 10, 6);
    paint(ctx, C, { line: 3.5 });
  }
  ellipse(ctx, 42, 80, 11, 12);
  paint(ctx, '#ffffff', { line: false });
  // hlava
  circle(ctx, 42, 46, 21);
  paint(ctx, rshade(ctx, C, 42, 46, 21, 0.15), { line: 4.5 });
  face(ctx, 42, 46, 26, 'happy');
  // mašle
  poly(ctx, [[42, 66], [30, 60], [30, 72]], 2);
  paint(ctx, PINK, { line: 3 });
  poly(ctx, [[42, 66], [54, 60], [54, 72]], 2);
  paint(ctx, PINK, { line: 3 });
}

/** Ikona: ustlaná postel. */
function bedIcon(ctx: Ctx): void {
  const B = KIDSROOM.bed;
  const S = KIDSROOM.bedSlots;
  const left = B.x - B.w / 2;
  const top = B.y - B.h / 2;
  ctx.save();
  ctx.translate(2, 30);
  ctx.scale(106 / 500, 106 / 500);
  bed(ctx);
  const at = (p: { x: number; y: number }, w: number, h: number, draw: () => void) => {
    ctx.save();
    ctx.translate(p.x - left - w / 2, p.y - top - h / 2);
    draw();
    ctx.restore();
  };
  at(S.sheet, 404, 62, () => sheetSpread(ctx));
  at(S.pillow, 112, 64, () => bedPillow(ctx));
  at(S.duvet, 300, 100, () => duvetSpread(ctx));
  at(S.bunny, 84, 112, () => bunny(ctx));
  ctx.restore();
}

// ---------- knížky ----------

const BOOKS: Record<string, string> = { red: RED, blue: '#5aa9e6', green: GREEN, yellow: YELLOW };

/** Knížka ležící na zemi (vidět desky s obrázkem). */
function bookCover(ctx: Ctx, color: string, motif: number): void {
  softShadow(ctx, 46, 70, 40, 5, 0.25);
  rrect(ctx, 8, 10, 78, 58, 6);
  paint(ctx, '#fffaf0', { line: 4 });
  rrect(ctx, 4, 6, 78, 58, 7);
  paint(ctx, vshade(ctx, color, 6, 64, 0.2), { line: 4.5 });
  rrect(ctx, 4, 6, 12, 58, 5);
  paint(ctx, darken(color, 0.15), { line: 3 });
  // obrázek na deskách
  const cx = 50;
  const cy = 34;
  circle(ctx, cx, cy, 17);
  paint(ctx, '#ffffff', { line: 3 });
  if (motif === 0) {
    heart(ctx, cx, cy + 1, 9);
    paint(ctx, PINK, { line: 2.5 });
  } else if (motif === 1) {
    star(ctx, cx, cy + 1, 11, 5);
    paint(ctx, YELLOW, { line: 2.5 });
  } else if (motif === 2) {
    circle(ctx, cx, cy, 9);
    paint(ctx, rshade(ctx, '#ffb347', cx, cy, 9), { line: 2.5 });
  } else {
    poly(ctx, [[cx - 10, cy + 8], [cx, cy - 10], [cx + 10, cy + 8]], 2);
    paint(ctx, GREEN, { line: 2.5 });
  }
}

/** Knížka stojící na poličce (hřbet). */
function bookSpine(ctx: Ctx, color: string): void {
  rrect(ctx, 3, 3, 28, 98, 5);
  paint(ctx, hshade(ctx, color, 3, 31, 0.25), { line: 4 });
  for (const y of [16, 84]) {
    rrect(ctx, 6, y, 22, 6, 2);
    paint(ctx, 'rgba(255,255,255,0.75)', { line: false });
  }
  circle(ctx, 17, 50, 6);
  paint(ctx, '#ffffff', { line: 2.5 });
}

/** Polička na zdi (rozměr = cíl), na kraji stojí raketa a kytička. */
function bookshelf(ctx: Ctx): void {
  const S = KIDSROOM.shelf;
  const top = S.y - S.h / 2;
  const board = KIDSROOM.books.bottom - top;
  softShadow(ctx, S.w / 2, board + 26, S.w / 2 - 10, 6, 0.2);
  for (const x of [30, S.w - 30]) {
    poly(ctx, [[x - 8, board + 14], [x + 8, board + 14], [x + 2, board + 34], [x - 2, board + 34]], 2);
    paint(ctx, darken(WOOD, 0.1), { line: 3.5 });
  }
  rrect(ctx, 4, board, S.w - 8, 16, 5);
  paint(ctx, vshade(ctx, WOOD, board, board + 16, 0.25), { line: 4.5 });
  shine(ctx, 12, board + 3, S.w - 60, 3, 0.5);
  // raketa vlevo
  const rx = 26;
  ctx.beginPath();
  ctx.moveTo(rx, board - 70);
  ctx.quadraticCurveTo(rx + 16, board - 50, rx + 12, board - 16);
  ctx.lineTo(rx - 12, board - 16);
  ctx.quadraticCurveTo(rx - 16, board - 50, rx, board - 70);
  ctx.closePath();
  paint(ctx, hshade(ctx, '#ffffff', rx - 14, rx + 14, 0.2), { line: 4 });
  circle(ctx, rx, board - 44, 6);
  paint(ctx, SKY, { line: 3 });
  for (const s of [-1, 1]) {
    poly(ctx, [[rx + s * 12, board - 30], [rx + s * 20, board - 4], [rx + s * 8, board - 16]], 2);
    paint(ctx, RED, { line: 3 });
  }
  // kytička vpravo
  const px = S.w - 28;
  poly(ctx, [[px - 14, board - 26], [px + 14, board - 26], [px + 10, board], [px - 10, board]], 3);
  paint(ctx, vshade(ctx, '#e07a4f', board - 26, board), { line: 3.5 });
  for (const [dx, dy, c] of [[-8, -46, PINK], [8, -50, YELLOW], [0, -60, LILAC]] as const) {
    circle(ctx, px + dx, board + dy, 7);
    paint(ctx, c, { line: 3 });
  }
}

// ---------- oblečení a skříň ----------

/** Šaty položené na zemi (nebo na ramínku, `hang`). */
function dress(ctx: Ctx, hang: boolean): void {
  const cx = hang ? 38 : 55;
  const top = hang ? 26 : 10;
  if (hang) hanger(ctx, cx, 4);
  else softShadow(ctx, 55, 100, 46, 6, 0.2);
  const s = hang ? 0.72 : 1;
  ctx.save();
  ctx.translate(cx, top);
  ctx.scale(s, s);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(20, 0);
    ctx.lineTo(30, 14);
    ctx.lineTo(22, 26);
    ctx.lineTo(18, 34);
    ctx.lineTo(48, 108);
    ctx.quadraticCurveTo(0, 122, -48, 108);
    ctx.lineTo(-18, 34);
    ctx.lineTo(-22, 26);
    ctx.lineTo(-30, 14);
    ctx.closePath();
  };
  shape();
  paint(ctx, vshade(ctx, PINK, 0, 116, 0.2), { line: 5 });
  clipped(ctx, shape, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let y = 50; y < 116; y += 18) {
      for (let x = -44 + ((y / 18) % 2) * 9; x < 48; x += 18) {
        circle(ctx, x, y, 3.5);
        ctx.fill();
      }
    }
    ctx.fillStyle = YELLOW;
    ctx.fillRect(-30, 30, 60, 8);
  });
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI);
  outline(ctx, 4);
  ctx.restore();
}

/** Ramínko (háček nahoře uprostřed v `cx`, `y`). */
function hanger(ctx: Ctx, cx: number, y: number): void {
  ctx.beginPath();
  ctx.arc(cx, y + 8, 7, Math.PI, Math.PI * 2.4);
  outline(ctx, 4.5);
  ctx.beginPath();
  ctx.moveTo(cx, y + 15);
  ctx.lineTo(cx - 30, y + 30);
  ctx.lineTo(cx + 30, y + 30);
  ctx.closePath();
  outline(ctx, 4.5, darken(WOOD, 0.2));
}

/** Tričko s hvězdou. */
function tshirt(ctx: Ctx, hang: boolean): void {
  const cx = hang ? 40 : 52;
  const top = hang ? 28 : 8;
  if (hang) hanger(ctx, cx, 6);
  else softShadow(ctx, 52, 84, 44, 6, 0.2);
  const s = hang ? 0.78 : 1;
  ctx.save();
  ctx.translate(cx, top);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.quadraticCurveTo(0, 10, 16, 0);
  ctx.lineTo(44, 14);
  ctx.lineTo(36, 34);
  ctx.lineTo(26, 30);
  ctx.lineTo(28, 74);
  ctx.lineTo(-28, 74);
  ctx.lineTo(-26, 30);
  ctx.lineTo(-36, 34);
  ctx.lineTo(-44, 14);
  ctx.closePath();
  paint(ctx, vshade(ctx, SKY, 0, 74, 0.2), { line: 5 });
  star(ctx, 0, 38, 15, 7);
  paint(ctx, YELLOW, { line: 3 });
  ctx.restore();
}

/** Kalhoty: na zemi rozházené, ve skříni složené. */
function pants(ctx: Ctx, folded: boolean): void {
  const C = '#5b8fd8';
  if (folded) {
    rrect(ctx, 4, 6, 92, 32, 8);
    paint(ctx, vshade(ctx, C, 6, 38, 0.2), { line: 4.5 });
    ctx.beginPath();
    ctx.moveTo(10, 20);
    ctx.lineTo(90, 20);
    outline(ctx, 2.5, darken(C, 0.2));
    rrect(ctx, 70, 10, 14, 8, 2);
    paint(ctx, YELLOW, { line: 2 });
    return;
  }
  softShadow(ctx, 46, 104, 38, 5, 0.2);
  ctx.beginPath();
  ctx.moveTo(14, 6);
  ctx.lineTo(78, 6);
  ctx.lineTo(84, 100);
  ctx.lineTo(54, 100);
  ctx.lineTo(46, 38);
  ctx.lineTo(38, 100);
  ctx.lineTo(8, 100);
  ctx.closePath();
  paint(ctx, vshade(ctx, C, 6, 100, 0.2), { line: 5 });
  rrect(ctx, 14, 6, 64, 10, 3);
  paint(ctx, darken(C, 0.12), { line: 3 });
  for (const x of [22, 70]) {
    rrect(ctx, x - 6, 22, 12, 12, 3);
    outline(ctx, 2.5, lighten(C, 0.4));
  }
}

/** Svetr: na zemi rozhozený, ve skříni složený. */
function sweater(ctx: Ctx, folded: boolean): void {
  const C = GREEN;
  if (folded) {
    rrect(ctx, 4, 4, 92, 38, 9);
    paint(ctx, vshade(ctx, C, 4, 42, 0.2), { line: 4.5 });
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let x = 14; x < 92; x += 14) {
      heart(ctx, x, 22, 4);
      ctx.fill();
    }
    return;
  }
  softShadow(ctx, 58, 86, 50, 6, 0.2);
  ctx.beginPath();
  ctx.moveTo(38, 8);
  ctx.quadraticCurveTo(58, 18, 78, 8);
  ctx.lineTo(108, 40);
  ctx.lineTo(98, 54);
  ctx.lineTo(84, 40);
  ctx.lineTo(84, 82);
  ctx.lineTo(32, 82);
  ctx.lineTo(32, 40);
  ctx.lineTo(18, 54);
  ctx.lineTo(8, 40);
  ctx.closePath();
  paint(ctx, vshade(ctx, C, 8, 82, 0.2), { line: 5 });
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let x = 42; x < 82; x += 14) {
    heart(ctx, x, 52, 4);
    ctx.fill();
  }
  rrect(ctx, 32, 74, 52, 8, 3);
  paint(ctx, darken(C, 0.15), { line: 2.5 });
}

/** Šatní skříň zevnitř: tyč na ramínka nahoře, police dole (dvířka jsou vlastní textury). */
function wardrobe(ctx: Ctx): void {
  const { w, h } = KIDSROOM.wardrobe;
  const F = CUPBOARD_FRAME;
  rrect(ctx, 3, 3, w, h, 10);
  paint(ctx, vshade(ctx, '#fff1e0', 3, 3 + h, 0.1), { line: 5 });
  rrect(ctx, 3 + F, 3 + F, w - 2 * F, h - 2 * F, 4);
  const back = ctx.createLinearGradient(0, 3 + F, 0, 3 + h - F);
  back.addColorStop(0, '#e9dcff');
  back.addColorStop(1, '#d6c4f5');
  paint(ctx, back, { line: 3, stroke: '#8f72c9' });
  ctx.fillStyle = 'rgba(91,58,41,0.15)';
  ctx.fillRect(3 + F, 3 + F, w - 2 * F, 10);
  // tyč
  const rod = KIDSROOM.rod;
  rrect(ctx, 3 + F, rod - 4, w - 2 * F, 9, 4.5);
  paint(ctx, vshade(ctx, '#c9d6e0', rod - 4, rod + 5, 0.35), { line: 3 });
  // police
  const sh = KIDSROOM.wardrobeShelf;
  ctx.fillStyle = 'rgba(91,58,41,0.15)';
  ctx.fillRect(3 + F, sh + 10, w - 2 * F, 9);
  rrect(ctx, 3 + F, sh, w - 2 * F, 11, 3);
  paint(ctx, vshade(ctx, WOOD, sh, sh + 11, 0.2), { line: 3 });
  // šuplíky dole
  for (const y of [sh + 46, sh + 96]) {
    rrect(ctx, 3 + F + 6, y - 14, w - 2 * F - 12, 34, 6);
    paint(ctx, vshade(ctx, '#ffd6e4', y - 14, y + 20, 0.15), { line: 3.5 });
    circle(ctx, 3 + w / 2, y + 3, 6);
    paint(ctx, rshade(ctx, YELLOW, 3 + w / 2, y + 3, 6), { line: 2.5 });
  }
}

/** Dvířko skříně (levé; pravé je zrcadlené). `inside` = otevřené, vidět zevnitř. */
function wardrobeDoor(ctx: Ctx, inside: boolean): void {
  const w = KIDSROOM.wardrobe.w / 2 - CUPBOARD_FRAME;
  const h = KIDSROOM.wardrobe.h - 2 * CUPBOARD_FRAME;
  rrect(ctx, 3, 3, w, h, 8);
  if (inside) {
    paint(ctx, vshade(ctx, darken('#fff1e0', 0.06), 3, 3 + h, 0.1), { line: 3.5, stroke: '#b88a56' });
    rrect(ctx, 14, 14, w - 22, h - 22, 6);
    paint(ctx, 'rgba(255,255,255,0.2)', { line: 2, stroke: 'rgba(184,138,86,0.6)' });
    return;
  }
  paint(ctx, vshade(ctx, '#fff1e0', 3, 3 + h, 0.1), { line: 3.5, stroke: '#b88a56' });
  rrect(ctx, 16, 18, w - 26, h * 0.42, 10);
  paint(ctx, vshade(ctx, lighten(LILAC, 0.45), 18, 18 + h * 0.42, 0.1), { line: 3, stroke: '#b88a56' });
  rrect(ctx, 16, 30 + h * 0.42, w - 26, h * 0.5 - 40, 10);
  paint(ctx, vshade(ctx, lighten(LILAC, 0.45), 30 + h * 0.42, h - 10, 0.1), { line: 3, stroke: '#b88a56' });
  star(ctx, 3 + w / 2 - 2, 18 + h * 0.21, 16, 7);
  paint(ctx, YELLOW, { line: 3 });
  circle(ctx, w - 12, h / 2 + 4, 7);
  paint(ctx, rshade(ctx, PINK, w - 12, h / 2 + 4, 7), { line: 3 });
}

// ---------- pastelky ----------

const CRAYONS: Record<string, string> = { red: RED, blue: '#4a8fe0', yellow: YELLOW, green: GREEN };

/** Pastelka nastojato (hrot nahoře). */
function crayon(ctx: Ctx, color: string): void {
  const cx = 13;
  poly(ctx, [[cx - 8, 26], [cx, 4], [cx + 8, 26]], 2);
  paint(ctx, darken(color, 0.05), { line: 3.5 });
  rrect(ctx, cx - 9, 24, 18, 86, 4);
  paint(ctx, hshade(ctx, color, cx - 9, cx + 9, 0.3), { line: 4 });
  rrect(ctx, cx - 9, 46, 18, 40, 2);
  paint(ctx, '#fffaf0', { line: 2.5 });
  ctx.beginPath();
  ctx.moveTo(cx - 6, 56);
  ctx.quadraticCurveTo(cx, 50, cx + 6, 56);
  ctx.moveTo(cx - 6, 72);
  ctx.quadraticCurveTo(cx, 66, cx + 6, 72);
  outline(ctx, 2.5, color);
}

/** Krabička na pastelky (přední stěna / zadní stěna a dno). */
function crayonBox(ctx: Ctx, part: 'front' | 'inside'): void {
  const { w, h } = KIDSROOM.crayonBox;
  const rim = h * CRAYON_RIM;
  if (part === 'inside') {
    rrect(ctx, 8, rim - 12, w - 16, 26, 6);
    paint(ctx, vshade(ctx, darken(YELLOW, 0.4), rim - 12, rim + 14, 0.2), { line: 4 });
    return;
  }
  softShadow(ctx, w / 2, h - 6, w / 2 - 6, 5, 0.25);
  rrect(ctx, 6, rim, w - 12, h - rim - 8, 8);
  paint(ctx, vshade(ctx, YELLOW, rim, h - 8, 0.2), { line: 4.5 });
  // duha na krabičce
  const cols = [RED, '#ffa94d', GREEN, '#4a8fe0'];
  cols.forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(w / 2, h - 14, 30 - i * 6, Math.PI, 0);
    outline(ctx, 5, c);
  });
  shine(ctx, 12, rim + 5, w - 40, 3, 0.6);
}

/** Výřezy čmáranic pastelkami (tři barvy, poloměr ~28 px) – razítka na zdi. */
function scribble(ctx: Ctx): void {
  const cols = [RED, '#4a8fe0', GREEN];
  cols.forEach((c, i) => {
    const r = rand(500 + i);
    const cx = 32 + i * 64;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = c;
    ctx.lineWidth = 5;
    ctx.beginPath();
    let x = cx - 22;
    let y = 14 + r() * 8;
    ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) {
      x = cx - 22 + r() * 44;
      y = 10 + (k / 6) * 44 + (r() - 0.5) * 8;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (i === 1) {
      // kolečko a smajlík
      circle(ctx, cx + 6, 30, 12);
      ctx.stroke();
    }
  });
}

/** Ikona: zeď s čmáranicí a houbička. */
function scribbleIcon(ctx: Ctx): void {
  rrect(ctx, 6, 10, 98, 80, 12);
  paint(ctx, vshade(ctx, '#f4e9ff', 10, 90, 0.1), { line: 4 });
  clipped(ctx, () => rrect(ctx, 8, 12, 94, 76, 10), () => {
    ctx.translate(-6, 8);
    ctx.scale(0.62, 0.9);
    scribble(ctx);
  });
  ctx.save();
  ctx.translate(50, 58);
  ctx.scale(0.45, 0.45);
  rrect(ctx, 5, 44, 100, 31, 10);
  paint(ctx, vshade(ctx, '#5fbf5a', 44, 75, 0.25), { line: 8 });
  rrect(ctx, 5, 5, 100, 48, 12);
  paint(ctx, vshade(ctx, '#ffe066', 5, 53, 0.25), { line: 8 });
  ctx.restore();
}

// ---------- lampička ----------

/** Noční lampička: houbička-měsíček na stojánku. `on` = svítí. */
function nightLamp(ctx: Ctx, on: boolean): void {
  const cx = 45;
  if (on) {
    const g = ctx.createRadialGradient(cx, 40, 6, cx, 40, 44);
    g.addColorStop(0, 'rgba(255,240,170,0.9)');
    g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 90, 90);
  }
  rrect(ctx, cx - 5, 62, 10, 24, 4);
  paint(ctx, hshade(ctx, WOOD, cx - 5, cx + 5), { line: 3.5 });
  ellipse(ctx, cx, 104 - 14, 24, 7);
  paint(ctx, vshade(ctx, darken(WOOD, 0.1), 80, 98), { line: 4 });
  // měsíček
  ctx.beginPath();
  ctx.arc(cx, 38, 26, Math.PI * 0.3, Math.PI * 1.7);
  ctx.quadraticCurveTo(cx - 2, 38, cx + 15, 59);
  ctx.closePath();
  paint(ctx, rshade(ctx, on ? '#fff3a0' : '#ffe9a8', cx - 8, 38, 26, 0.3), { line: 4.5 });
  face(ctx, cx - 10, 38, 16, on ? 'happy' : 'blink');
}

/** Hvězdička, která se rozsvítí na stropě a na zdi. */
function nightStar(ctx: Ctx): void {
  star(ctx, 20, 20, 17, 7.5);
  paint(ctx, rshade(ctx, '#fff3a0', 20, 20, 17, 0.3), { line: 3, stroke: '#e0a800' });
}

// ---------- pozadí ----------

function bunting(ctx: Ctx): void {
  const cols = [PINK, YELLOW, SKY, MINT, LILAC];
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.quadraticCurveTo(W / 2, 200, W, 150);
  outline(ctx, 3, '#b88a56');
  for (let i = 0; i < 20; i++) {
    const t = (i + 0.5) / 20;
    const x = t * W;
    const y = (1 - t) * (1 - t) * 150 + 2 * (1 - t) * t * 200 + t * t * 150;
    poly(ctx, [[x - 18, y - 2], [x + 18, y - 2], [x, y + 30]], 3);
    paint(ctx, cols[i % cols.length], { line: 3 });
  }
}

function kidsWindow(ctx: Ctx): void {
  const { x, y, w, h } = KIDSROOM.window;
  rrect(ctx, x, y, w, h, 16);
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#7ec8f5');
  sky.addColorStop(1, '#d6f0ff');
  paint(ctx, sky, { line: false });
  clipped(ctx, () => rrect(ctx, x, y, w, h, 16), () => {
    for (const [cx, cy, r] of [[x + 40, y + 40, 14], [x + 58, y + 34, 18], [x + 76, y + 42, 12]] as const) {
      circle(ctx, cx, cy, r);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    // duha
    [RED, '#ffa94d', YELLOW, GREEN, '#4a8fe0'].forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(x + w * 0.62, y + h + 10, 80 - i * 9, Math.PI, 0);
      outline(ctx, 9, c);
    });
  });
  rrect(ctx, x, y, w, h, 16);
  outline(ctx, 14);
  rrect(ctx, x, y, w, h, 16);
  outline(ctx, 8, '#ffffff');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  rrect(ctx, x - 14, y + h, w + 28, 14, 5);
  paint(ctx, vshade(ctx, '#ffffff', y + h, y + h + 14, 0.15), { line: 4 });
}

function nightstand(ctx: Ctx): void {
  const N = KIDSROOM.nightstand;
  const x = N.x - N.w / 2;
  const y = N.y - N.h / 2;
  softShadow(ctx, N.x, y + N.h + 4, N.w / 2 + 6, 8, 0.3);
  rrect(ctx, x, y + 8, N.w, N.h - 8, 10);
  paint(ctx, vshade(ctx, '#ffffff', y, y + N.h, 0.12), { line: 4.5 });
  rrect(ctx, x - 6, y, N.w + 12, 14, 6);
  paint(ctx, vshade(ctx, LILAC, y, y + 14, 0.2), { line: 4 });
  for (const dy of [28, 66]) {
    rrect(ctx, x + 10, y + dy, N.w - 20, 30, 6);
    paint(ctx, vshade(ctx, lighten(LILAC, 0.5), y + dy, y + dy + 30, 0.1), { line: 3 });
    circle(ctx, N.x, y + dy + 15, 5);
    paint(ctx, YELLOW, { line: 2.5 });
  }
}

function kidsTable(ctx: Ctx): void {
  const T = KIDSROOM.table;
  const x = T.x - T.w / 2;
  const y = T.y - T.h / 2;
  softShadow(ctx, T.x, y + T.h + 4, T.w / 2, 9, 0.3);
  // židlička za stolem
  rrect(ctx, x + T.w - 50, y - 50, 60, 60, 14);
  paint(ctx, vshade(ctx, MINT, y - 50, y + 10, 0.2), { line: 4 });
  for (const lx of [x + 16, x + T.w - 28]) {
    rrect(ctx, lx, y + 12, 12, T.h - 12, 5);
    paint(ctx, hshade(ctx, WOOD, lx, lx + 12), { line: 3.5 });
  }
  rrect(ctx, x, y, T.w, 18, 7);
  paint(ctx, vshade(ctx, '#ffb3c8', y, y + 18, 0.2), { line: 4.5 });
  shine(ctx, x + 10, y + 3, T.w - 50, 3, 0.5);
  // obrázek na stole
  poly(ctx, [[x + 26, y - 2], [x + 84, y - 6], [x + 90, y + 6], [x + 30, y + 10]], 2);
  paint(ctx, '#ffffff', { line: 2.5 });
}

function kidsroom(ctx: Ctx): void {
  const K = KIDSROOM;
  const wall = '#ece0ff';
  ctx.fillStyle = vshade(ctx, wall, 0, K.floorSeam, 0.1);
  ctx.fillRect(0, 0, W, K.floorSeam);
  // tapeta: hvězdičky a měsíčky
  const r = rand(71);
  for (let i = 0; i < 46; i++) {
    const x = r() * W;
    const y = 12 + r() * (K.floorSeam - 40);
    if (r() < 0.5) star(ctx, x, y, 7, 3);
    else circle(ctx, x, y, 3.5);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  }
  const top = ctx.createLinearGradient(0, 0, 0, 60);
  top.addColorStop(0, 'rgba(90,60,120,0.16)');
  top.addColorStop(1, 'rgba(90,60,120,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 60);

  bunting(ctx);
  kidsWindow(ctx);

  // lišta a podlaha
  rrect(ctx, -10, K.floorSeam - 14, W + 20, 16, 4);
  paint(ctx, vshade(ctx, '#ffffff', K.floorSeam - 14, K.floorSeam + 2, 0.15), { line: 4 });
  woodFloor(ctx, K.floorSeam, '#e3b98a');

  // kulatý koberec
  const cx = 700;
  const cy = 735;
  softShadow(ctx, cx, cy + 6, 170, 30, 0.2);
  [[170, PINK], [140, '#fff4dc'], [118, MINT], [92, '#fff4dc'], [70, YELLOW]].forEach(([rr, c], i) => {
    ellipse(ctx, cx, cy, rr as number, (rr as number) * 0.3);
    paint(ctx, c as string, { line: i === 0 ? 4.5 : false });
  });

  nightstand(ctx);
  kidsTable(ctx);

  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.75);
  v.addColorStop(0, 'rgba(60,40,90,0)');
  v.addColorStop(1, 'rgba(60,40,90,0.16)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

const DOOR_W = KIDSROOM.wardrobe.w / 2 - CUPBOARD_FRAME + 6;
const DOOR_H = KIDSROOM.wardrobe.h - 2 * CUPBOARD_FRAME + 6;

export const KIDSROOM_ART: Record<string, ArtDef> = {
  room_kidsroom: { w: W, h: H, draw: kidsroom },
  bed: { w: KIDSROOM.bed.w, h: KIDSROOM.bed.h, draw: bed },
  bed_icon: { w: 110, h: 110, draw: bedIcon },
  sheet: { w: 124, h: 76, draw: sheetHeap },
  sheet_spread: { w: 404, h: 62, draw: sheetSpread },
  bed_pillow: { w: 112, h: 64, draw: bedPillow },
  duvet: { w: 152, h: 94, draw: duvetHeap },
  duvet_spread: { w: 300, h: 100, draw: duvetSpread },
  bunny: { w: 84, h: 112, draw: bunny },
  ...Object.fromEntries(
    Object.entries(BOOKS).flatMap(([k, c], i) => [
      [`book_${k}`, { w: 92, h: 76, draw: (ctx: Ctx) => bookCover(ctx, c, i) }],
      [`book_${k}_spine`, { w: 34, h: 104, draw: (ctx: Ctx) => bookSpine(ctx, c) }],
    ]),
  ),
  bookshelf: { w: KIDSROOM.shelf.w, h: KIDSROOM.shelf.h, draw: bookshelf },
  dress: { w: 110, h: 132, draw: (ctx) => dress(ctx, false) },
  dress_hang: { w: 76, h: 124, draw: (ctx) => dress(ctx, true) },
  tshirt: { w: 104, h: 90, draw: (ctx) => tshirt(ctx, false) },
  tshirt_hang: { w: 80, h: 96, draw: (ctx) => tshirt(ctx, true) },
  pants: { w: 92, h: 110, draw: (ctx) => pants(ctx, false) },
  pants_folded: { w: 100, h: 44, draw: (ctx) => pants(ctx, true) },
  sweater: { w: 116, h: 92, draw: (ctx) => sweater(ctx, false) },
  sweater_folded: { w: 100, h: 46, draw: (ctx) => sweater(ctx, true) },
  wardrobe: { w: KIDSROOM.wardrobe.w + 6, h: KIDSROOM.wardrobe.h + 6, draw: wardrobe },
  wardrobe_door: { w: DOOR_W, h: DOOR_H, draw: (ctx) => wardrobeDoor(ctx, false) },
  wardrobe_door_in: { w: DOOR_W, h: DOOR_H, draw: (ctx) => wardrobeDoor(ctx, true) },
  ...Object.fromEntries(
    Object.entries(CRAYONS).map(([k, c]) => [`crayon_${k}`, { w: 26, h: 114, draw: (ctx: Ctx) => crayon(ctx, c) }]),
  ),
  crayon_box: { w: KIDSROOM.crayonBox.w, h: KIDSROOM.crayonBox.h, draw: (ctx) => crayonBox(ctx, 'front') },
  crayon_box_inside: { w: KIDSROOM.crayonBox.w, h: KIDSROOM.crayonBox.h, draw: (ctx) => crayonBox(ctx, 'inside') },
  scribble: {
    w: 192, h: 64,
    frames: { s0: [0, 0, 64, 64], s1: [64, 0, 64, 64], s2: [128, 0, 64, 64] },
    draw: scribble,
  },
  scribble_icon: { w: 110, h: 100, draw: scribbleIcon },
  /** pomalovaná zeď je jen místo pro čmáranice, sama nic nekreslí */
  wall_scribble: { w: KIDSROOM.scribble.w, h: KIDSROOM.scribble.h, draw: () => {} },
  nightlamp: { w: 90, h: 104, draw: (ctx) => nightLamp(ctx, false) },
  nightlamp_on: { w: 90, h: 104, draw: (ctx) => nightLamp(ctx, true) },
  nightstar: { w: 40, h: 40, draw: nightStar },
};

