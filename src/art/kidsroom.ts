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
  /** matrace v textuře postele: horní plocha začíná v `y`, přední strana končí v `y + h` */
  mattress: { x: 62, y: 86, w: 368, h: 70 },
  /** kam se při stlaní co položí (střed v návrhových souřadnicích) */
  bedSlots: {
    sheet: { x: 295, y: 558 },
    pillow: { x: 158, y: 524 },
    duvet: { x: 339, y: 566 },
    bunny: { x: 217, y: 537 },
  },
  window: { x: 96, y: 176, w: 170, h: 150 },
  /** pomalovaná zeď (objekt pro drhnutí, sám je průhledný) */
  scribble: { x: 468, y: 336, w: 250, h: 160 },
  shelf: { x: 790, y: 310, w: 250, h: 150 },
  /** kde stojí knížky na poličce: x hřbetů a spodek (horní hrana desky) */
  books: { xs: [740, 772, 804, 836], bottom: 347 },
  /** raketka a květináček na poličce (spodek = deska poličky) */
  rocket: { x: 693, y: 347 },
  pot: { x: 885, y: 347 },
  nightstand: { x: 600, y: 604, w: 110, h: 112 },
  lamp: { x: 590, y: 498 },
  table: { x: 870, y: 650, w: 210, h: 100 },
  crayonBox: { x: 880, y: 565, w: 110, h: 80 },
  /** obrázek na stolku (leží, střed) */
  paper: { x: 806, y: 601 },
  wardrobe: { x: 1126, y: 428, w: 240, h: 404 },
  /** vnitřek skříně: tyč na ramínka a police (výška od horní hrany textury) */
  rod: 54,
  wardrobeShelf: 262,
} as const;

/** Horní hrana přední stěny krabičky na pastelky (zlomek výšky, jako u krabic na hračky). */
export const CRAYON_RIM = 0.3;

/** Raketka na poličce: textura a kde v ní jsou spodky ploutví (pod nimi je místo na plamen). */
export const ROCKET = { w: 48, h: 110, foot: 82 } as const;
/** Květináček: textura a kytičky na stoncích (vůči spodku květináče uprostřed). */
export const POT = { w: 48, h: 76 } as const;
export const POT_HEADS: readonly [number, number][] = [[-11, -50], [11, -54], [0, -68]];
/** Kde visí kytičky, když zvadnou (svěšené do stran a dolů). */
export const POT_WILT: readonly [number, number][] = [[-19, -30], [19, -33], [9, -44]];
const POT_HEAD_COLORS = [PINK, YELLOW, LILAC];
export const POT_HEAD_FRAMES = ['pink', 'yellow', 'lilac'] as const;

/** Háček ramínka: střed oblouku v textuře šatů / trička na ramínku (visí z tyče). */
export const HANGER_HOOK = 12;

// ---------- postel ----------

/**
 * Postel je kreslená trochu shora: vidět je horní plocha matrace (ubíhá dozadu ke zdi, doprava
 * nahoru o `BED_DEPTH`), přední strana matrace a pod ní pevný rám se šuplíky až na zem.
 * Čelo vlevo a pelest vpravo jsou desky s tloušťkou (čelo ukazuje vnitřní stranu, pelest vnější).
 */
export const BED_DEPTH = { dx: 21, dy: -36 } as const;
/** Matrace v souřadnicích textury postele: přední horní hrana `front`, spodek přední strany `bottom`. */
const MAT = { left: 62, right: 430, front: 122, bottom: 156 } as const;
/** Čelo (vlevo) a pelest (vpravo): přední plocha desky. */
const HEADBOARD = { x: 16, w: 44, top: 44 } as const;
const FOOTBOARD = { x: 430, w: 44, top: 100 } as const;
const BED_FLOOR = 240;

/**
 * Deska postele (čelo / pelest) jako kvádr: přední plocha, horní hrana a boční stěna ubíhající
 * dozadu. Plochy se vyplní bez obrysu a pak se obtáhne jeden společný obrys a vnitřní hrany,
 * ať na sebe přesně navazují. Čelo ukazuje vnitřní stranu (k matraci), pelest vnější.
 */
function bedBoard(ctx: Ctx, b: { x: number; w: number; top: number }, side: 'inner' | 'outer'): void {
  const { dx, dy } = BED_DEPTH;
  const x0 = b.x;
  const x1 = b.x + b.w;
  const t = b.top;
  const f = BED_FLOOR;
  // obrys celé desky se zaoblenými rohy; plochy se vybarví uvnitř něj, takže rohy jsou kulaté
  const R = 10;
  const silhouette = () =>
    poly(ctx, [[x0, f], [x0, t], [x0 + dx, t + dy], [x1 + dx, t + dy], [x1 + dx, f + dy], [x1, f]], R);
  clipped(ctx, silhouette, () => {
    // boční stěna
    poly(ctx, [[x1, t], [x1 + dx + 10, t + dy - 10], [x1 + dx + 10, f + dy + 10], [x1, f + 10]]);
    paint(ctx, vshade(ctx, side === 'inner' ? lighten(LILAC, 0.18) : darken(LILAC, 0.1), t + dy, f, 0.15), { line: false });
    // horní hrana
    poly(ctx, [[x0 - 10, t], [x1, t], [x1 + dx, t + dy], [x0 + dx - 10, t + dy - 10]]);
    paint(ctx, lighten(LILAC, 0.32), { line: false });
    // přední plocha
    poly(ctx, [[x0 - 10, t], [x1, t], [x1, f + 10], [x0 - 10, f + 10]]);
    paint(ctx, hshade(ctx, LILAC, x0, x1, 0.25), { line: false });
    // zaoblené hrany: světlý odlesk podél přední horní hrany a svislé hrany vpravo
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + 6, t + 3);
    ctx.lineTo(x1 - 3, t + 3);
    ctx.lineTo(x1 - 3, f - 8);
    outline(ctx, 4, 'rgba(255,255,255,0.45)');
    // vnitřní hrany (měkčí, tenčí čára)
    ctx.beginPath();
    ctx.moveTo(x0, t);
    ctx.lineTo(x1, t);
    ctx.lineTo(x1, f);
    ctx.moveTo(x1, t);
    ctx.lineTo(x1 + dx, t + dy);
    outline(ctx, 3, 'rgba(91,58,41,0.75)');
  });
  silhouette();
  outline(ctx, 5);
  // ozdoby: vnitřní pole a hvězdička vpředu, hvězdička na vnitřní straně čela, kulička nahoře
  rrect(ctx, x0 + 9, t + 14, b.w - 18, f - t - 50, 9);
  paint(ctx, lighten(LILAC, 0.25), { line: 3 });
  star(ctx, x0 + b.w / 2, t + 36, 11, 5);
  paint(ctx, YELLOW, { line: 3 });
  if (side === 'inner') {
    star(ctx, x1 + dx / 2, t + dy / 2 + 40, 9, 4);
    paint(ctx, lighten(YELLOW, 0.2), { line: 2.5 });
  }
  const kx = (x0 + x1 + dx) / 2;
  const ky = t + dy / 2;
  circle(ctx, kx, ky - 4, 8.5);
  paint(ctx, rshade(ctx, YELLOW, kx, ky - 4, 8.5), { line: 3.5 });
}

function bed(ctx: Ctx): void {
  const { dx, dy } = BED_DEPTH;
  softShadow(ctx, 262, BED_FLOOR - 4, 244, 14, 0.32);
  // čelo vlevo je za matrací (jeho vnitřní strana), proto první
  bedBoard(ctx, HEADBOARD, 'inner');
  // rám pod matrací až na zem, se dvěma šuplíky (žádné nožičky)
  rrect(ctx, MAT.left - 2, MAT.bottom - 6, MAT.right - MAT.left + 4, BED_FLOOR - MAT.bottom + 2, 8);
  paint(ctx, vshade(ctx, PINK, MAT.bottom - 6, BED_FLOOR, 0.22), { line: 5 });
  ctx.fillStyle = 'rgba(91,58,41,0.18)';
  ctx.fillRect(MAT.left + 2, BED_FLOOR - 12, MAT.right - MAT.left - 4, 8);
  const dw = (MAT.right - MAT.left - 36) / 2;
  for (const x of [MAT.left + 12, MAT.left + 24 + dw]) {
    rrect(ctx, x, MAT.bottom + 10, dw, BED_FLOOR - MAT.bottom - 30, 8);
    paint(ctx, vshade(ctx, lighten(PINK, 0.35), MAT.bottom + 10, BED_FLOOR - 20, 0.12), { line: 3 });
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let hx = x + 22; hx < x + dw - 10; hx += 30) {
      heart(ctx, hx, MAT.bottom + 26, 5);
      ctx.fill();
    }
    circle(ctx, x + dw / 2, MAT.bottom + 46, 6);
    paint(ctx, rshade(ctx, YELLOW, x + dw / 2, MAT.bottom + 46, 6), { line: 2.5 });
  }
  // matrace: nadýchaný kvádr (horní plocha, zaoblená přední hrana, přední strana ve stínu)
  ctx.fillStyle = 'rgba(91,58,41,0.22)';
  ctx.fillRect(MAT.left + 4, MAT.bottom - 2, MAT.right - MAT.left - 8, 8);
  mattressShape(ctx);
  paint(ctx, '#f2f8ff', { line: 4.5 });
  clipped(ctx, () => mattressShape(ctx), () => {
    // přední strana: odshora světlá (zaoblená hrana) dolů tmavší
    const g = ctx.createLinearGradient(0, MAT.front - 6, 0, MAT.bottom + 4);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.25, 'rgba(214,231,250,0.6)');
    g.addColorStop(1, 'rgba(150,185,225,0.75)');
    ctx.fillStyle = g;
    ctx.fillRect(MAT.left - 4, MAT.front - 4, MAT.right - MAT.left + 8, MAT.bottom - MAT.front + 10);
    // horní plocha: vzadu u zdi lehce ve stínu
    const t = ctx.createLinearGradient(0, MAT.front + dy, 0, MAT.front - 4);
    t.addColorStop(0, 'rgba(170,195,225,0.35)');
    t.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = t;
    ctx.fillRect(MAT.left - 4, MAT.front + dy - 4, MAT.right - MAT.left + dx + 8, -dy);
  });
  shine(ctx, MAT.left + 14, MAT.front - 3, MAT.right - MAT.left - 60, 3.5, 0.8);
  ctx.save();
  ctx.setLineDash([6, 6]);
  for (let x = MAT.left + 40; x < MAT.right - 20; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, MAT.front + 6);
    ctx.lineTo(x, MAT.bottom - 6);
    outline(ctx, 2, '#8db6de');
    ctx.beginPath();
    ctx.moveTo(x + 6, MAT.front - 8);
    ctx.lineTo(x + dx - 4, MAT.front + dy + 6);
    outline(ctx, 2, '#c3dbf0');
  }
  ctx.restore();
  // pelest vpravo je před matrací
  bedBoard(ctx, FOOTBOARD, 'outer');
}

/**
 * Obrys matrace: horní plocha ubíhá dozadu, přední hrana je zaoblená a přední strana se
 * uprostřed trochu vyboulí (je měkká).
 */
function mattressShape(ctx: Ctx, pad = 0): void {
  const { dx, dy } = BED_DEPTH;
  const L = MAT.left - pad;
  const R = MAT.right + pad;
  const F = MAT.front;
  const B = MAT.bottom + pad;
  ctx.beginPath();
  ctx.moveTo(L + dx + 6, F + dy - pad);
  ctx.lineTo(R + dx - 4, F + dy - pad);
  ctx.quadraticCurveTo(R + dx + 2, F + dy - pad, R + dx - 2, F + dy + 8);
  ctx.lineTo(R + 2, F - 6);
  ctx.quadraticCurveTo(R + 4, F + 2, R + 2, F + 10);
  ctx.lineTo(R + 1, B - 10);
  ctx.quadraticCurveTo(R, B, R - 12, B);
  ctx.quadraticCurveTo((L + R) / 2, B + 4, L + 12, B);
  ctx.quadraticCurveTo(L, B, L - 1, B - 10);
  ctx.lineTo(L - 2, F + 10);
  ctx.quadraticCurveTo(L - 3, F - 2, L + 4, F - 8);
  ctx.lineTo(L + dx, F + dy + 6);
  ctx.quadraticCurveTo(L + dx + 1, F + dy - pad, L + dx + 6, F + dy - pad);
  ctx.closePath();
}

/**
 * Ořez povlečení u pelesti: pelest stojí před matrací, takže ji zakrývá přední stěna pelesti
 * (svislá hrana) a nad ní horní hrana pelesti, která ubíhá dozadu.
 */
function beforeFootboard(ctx: Ctx): void {
  const { dx, dy } = BED_DEPTH;
  const x = FOOTBOARD.x + 1;
  const at = (y: number) => x + ((FOOTBOARD.top - y) * dx) / -dy;
  ctx.beginPath();
  ctx.moveTo(-100, -100);
  ctx.lineTo(at(-100), -100);
  ctx.lineTo(x, FOOTBOARD.top);
  ctx.lineTo(x, 400);
  ctx.lineTo(-100, 400);
  ctx.closePath();
}

/**
 * Zaoblená přední hrana peřiny: nad hranou světlý odlesk, pod ní plynule do stínu převisu,
 * takže peřina vypadá nadýchaná, ne jako tenký papír.
 */
function roundFrontEdge(ctx: Ctx, x0: number, x1: number, bottom: number, shadow: string): void {
  const g = ctx.createLinearGradient(0, MAT.front - 12, 0, MAT.front + 18);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.15)');
  g.addColorStop(1, shadow);
  ctx.fillStyle = g;
  ctx.fillRect(x0, MAT.front - 12, x1 - x0, bottom - MAT.front + 12);
}

/** Kde jsou textury povlečení vůči textuře postele (levý horní roh). */
const SHEET_AT = { x: 50, y: 76 } as const;
const DUVET_AT = { x: 136, y: 80 } as const;
const PILLOW_AT = { x: 50, y: 40 } as const;
/** Polštář na posteli: levý kraj `x`, délka podél postele `len`, výška `thick` (přes šířku matrace ubíhá dozadu). */
const PILLOW_ON = { x: 68, len: 82, thick: 24 } as const;
const BUNNY_SLEEP_AT = { x: 74, y: 28 } as const;

/** Prostěradlo napnuté přes matraci (puntíky): horní plocha i přední strana. */
function sheetSpread(ctx: Ctx): void {
  const { dx, dy } = BED_DEPTH;
  ctx.translate(-SHEET_AT.x, -SHEET_AT.y);
  beforeFootboard(ctx);
  ctx.clip();
  const shape = () => mattressShape(ctx, 2);
  shape();
  paint(ctx, '#ffffff', { line: 4.5 });
  clipped(ctx, shape, () => {
    ctx.fillStyle = SKY;
    for (let y = MAT.front + 10; y < MAT.bottom; y += 14) {
      for (let x = MAT.left + 12 + ((y / 14) % 2) * 10; x < MAT.right; x += 22) {
        circle(ctx, x, y, 3.3);
        ctx.fill();
      }
    }
    for (let k = 1; k <= 3; k++) {
      const y = MAT.front + (dy * k) / 4;
      const sx = (dx * k) / 4;
      for (let x = MAT.left + 14 + (k % 2) * 10; x < MAT.right; x += 22) {
        ellipse(ctx, x + sx, y, 3.3, 2.2);
        ctx.fill();
      }
    }
    // stín: přední strana dolů tmavší, horní plocha vzadu u zdi
    const g = ctx.createLinearGradient(0, MAT.front - 6, 0, MAT.bottom + 4);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.3, 'rgba(160,190,220,0.12)');
    g.addColorStop(1, 'rgba(110,140,180,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(MAT.left - 6, MAT.front - 4, MAT.right - MAT.left + 12, MAT.bottom - MAT.front + 12);
    const t = ctx.createLinearGradient(0, MAT.front + dy, 0, MAT.front - 4);
    t.addColorStop(0, 'rgba(150,175,210,0.3)');
    t.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = t;
    ctx.fillRect(MAT.left - 6, MAT.front + dy - 6, MAT.right - MAT.left + dx + 12, -dy + 2);
  });
  shine(ctx, MAT.left + 14, MAT.front - 4, MAT.right - MAT.left - 60, 3.5, 0.9);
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

/** Polštář na zemi (pohozený, vidět zepředu). */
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

/**
 * Polštář položený na posteli u čela: leží napříč postelí přes skoro celou šířku matrace
 * (ubíhá dozadu ke zdi). Kreslí se v půdorysu (u podél postele, v do hloubky) a promítne se
 * šikmo jako postel. Je nadýchaný: vrstvy od matrace nahoru jsou uprostřed výšky nejširší,
 * strany se vyboulí a rohy jsou stažené do cípků. Srdíčko leží na vršku, špičkou k peřině.
 */
function bedPillowOn(ctx: Ctx): void {
  const { dx, dy } = BED_DEPTH;
  ctx.translate(-PILLOW_AT.x, -PILLOW_AT.y);
  const { x: x0, len: L, thick: T } = PILLOW_ON;
  const W = 60; // hloubka v půdorysu
  const s0 = 0.03;
  const k = 0.92; // přes jakou část šířky matrace leží
  const ox = x0 + dx * s0;
  const oy = MAT.front - 1 + dy * s0;
  /** Přepne kreslení do půdorysu polštáře ve výšce h (posun obrysu o e ven). */
  const plan = (h: number, draw: () => void) => {
    ctx.save();
    ctx.transform(1, 0, (dx * k) / W, (dy * k) / W, ox, oy - h);
    draw();
    ctx.restore();
  };
  /** Obrys polštáře: vyboulené strany, stažené rohy; e = o kolik je vrstva širší. */
  const shape = (e: number) => {
    const b = 9 + e;
    const l = -e * 0.6;
    const r = L + e * 0.6;
    const f = -e;
    const k2 = W + e;
    ctx.beginPath();
    ctx.moveTo(l, f);
    ctx.quadraticCurveTo(L / 2, f - b, r, f);
    ctx.quadraticCurveTo(r + b, W / 2, r, k2);
    ctx.quadraticCurveTo(L / 2, k2 + b, l, k2);
    ctx.quadraticCurveTo(l - b, W / 2, l, f);
    ctx.closePath();
  };
  const swell = (h: number) => 5 * Math.sin((Math.PI * h) / T);
  /** Obrys vrstvy ve výšce h jako cesta (čáry se pak kreslí bez zkosení). */
  const layer = (h: number) => plan(h, () => shape(swell(h)));
  // stín na prostěradle
  plan(0, () => {
    ctx.save();
    ctx.translate(3, -4);
    shape(2);
    ctx.fillStyle = 'rgba(80,60,90,0.22)';
    ctx.fill();
    ctx.restore();
  });
  // obrys celého tělesa (tlustá čára pod všemi vrstvami)
  for (let h = 0; h <= T; h += 1) {
    layer(h);
    outline(ctx, 9);
  }
  // boky: vrstvy odspodu nahoru, dole ve stínu, nahoře světlejší
  for (let h = 0; h <= T; h += 1) {
    plan(h, () => {
      shape(swell(h));
      const t = h / T;
      ctx.fillStyle = `rgb(${Math.round(232 + 20 * t)},${Math.round(196 + 44 * t)},${Math.round(214 + 32 * t)})`;
      ctx.fill();
    });
  }
  // šev kolem dokola v půlce výšky (jen jeho přední a pravá část je vidět)
  layer(T / 2);
  outline(ctx, 2.5, 'rgba(200,120,160,0.75)');
  // znovu vrstvy nad švem, ať šev vzadu nepřekrývá vršek
  for (let h = T / 2 + 1; h <= T; h += 1) {
    plan(h, () => {
      shape(swell(h));
      const t = h / T;
      ctx.fillStyle = `rgb(${Math.round(232 + 20 * t)},${Math.round(196 + 44 * t)},${Math.round(214 + 32 * t)})`;
      ctx.fill();
    });
  }
  // vršek: vyboulená světlá plocha
  plan(T, () => {
    shape(0);
    // vršek je uprostřed nejvýš: světlý střed, ke krajům do růžova
    const g = ctx.createRadialGradient(L * 0.42, W * 0.58, 3, L / 2, W / 2, L * 0.6);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#fff3f8');
    g.addColorStop(1, '#f4d3e2');
    ctx.fillStyle = g;
    ctx.fill();
  });
  // srdíčko leží naplocho, špičkou doprava k peřině
  plan(T, () => {
    ctx.translate(L * 0.2, W * 0.24);
    // v hloubce je půdorys hodně zkrácený, srdíčko se tam roztáhne, ať je pořád čitelné
    ctx.scale(1, 1.7);
    ctx.rotate(-Math.PI / 2);
    heart(ctx, 0, 0, 12);
  });
  paint(ctx, PINK, { line: 2.5 });
  // záhyby u cípků
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [L, 0, -1, 1], [L, W, -1, -1], [0, W, 1, -1]] as const) {
    plan(T, () => {
      ctx.beginPath();
      ctx.moveTo(cx + sx * 3, cy + sy * 3);
      ctx.lineTo(cx + sx * 12, cy + sy * 9);
    });
    outline(ctx, 2, 'rgba(205,140,175,0.7)');
  }
  const g = P2(ox, oy, k, W, L * 0.62, W * 0.8, T);
  gloss(ctx, g[0], g[1], 12, 3.5, 0.7, -0.15);
}

/** Bod v půdorysu polštáře (u, v ve výšce h) na obrazovce. */
function P2(ox: number, oy: number, k: number, W: number, u: number, v: number, h: number): [number, number] {
  const { dx, dy } = BED_DEPTH;
  return [ox + u + (dx * k * v) / W, oy + (dy * k * v) / W - h];
}

/**
 * Peřina rozprostřená přes postel: leží na matraci a přes přední hranu visí dolů.
 * U polštáře je kraj přehnutý (je vidět rub).
 */
function duvetSpread(ctx: Ctx): void {
  const { dx, dy } = BED_DEPTH;
  ctx.translate(-DUVET_AT.x, -DUVET_AT.y);
  beforeFootboard(ctx);
  ctx.clip();
  const left = DUVET_FOLD.left;
  const right = MAT.right + 4;
  const hem = MAT.bottom + 14;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(left + dx, MAT.front + dy - 2);
    ctx.lineTo(right + dx, MAT.front + dy - 2);
    ctx.lineTo(right + 2, MAT.front - 2);
    // u pelesti se spodní roh peřiny zakulatí (peřina se o pelest opře)
    const fb = FOOTBOARD.x;
    ctx.lineTo(fb + 2, hem - 18);
    ctx.quadraticCurveTo(fb + 1, hem - 1, fb - 14, hem - 2);
    // zvlněný spodní lem
    const n = 5;
    const end = fb - 14;
    for (let i = 0; i < n; i++) {
      const xa = end - ((end - left + 2) * (i + 0.5)) / n;
      const xb = end - ((end - left + 2) * (i + 1)) / n;
      ctx.quadraticCurveTo(xa, hem + (i % 2 ? 6 : 2), xb, hem - 2);
    }
    // kraj peřiny je přes hranu matrace zakulacený
    ctx.lineTo(left - 3, MAT.front + 10);
    ctx.quadraticCurveTo(left - 5, MAT.front - 6, left + 6, MAT.front - 10);
    ctx.closePath();
  };
  shape();
  paint(ctx, vshade(ctx, '#ffd6e4', MAT.front + dy, hem, 0.12), { line: 5 });
  clipped(ctx, shape, () => {
    // hrana je zaoblená, přední převis je ve stínu
    roundFrontEdge(ctx, left - 10, right + dx + 10, hem + 10, 'rgba(200,110,150,0.18)');
    // u pelesti se peřina lehce stáčí dolů do stínu, ať nepůsobí useknutě
    const sh = ctx.createLinearGradient(FOOTBOARD.x - 18, 0, FOOTBOARD.x + 1, 0);
    sh.addColorStop(0, 'rgba(170,80,120,0)');
    sh.addColorStop(1, 'rgba(170,80,120,0.22)');
    ctx.fillStyle = sh;
    ctx.fillRect(FOOTBOARD.x - 18, MAT.front + dy - 10, 20, hem - MAT.front - dy + 20);
    const r = rand(61);
    for (let i = 0; i < 16; i++) {
      const front = i % 2 === 0;
      const x = left + 50 + r() * (right - left - 60);
      const y = front ? MAT.front + 8 + r() * 26 : MAT.front + dy * (0.2 + r() * 0.6);
      const sx = front ? 0 : (dx * (MAT.front - y)) / -dy;
      star(ctx, x + sx, y, 7, 3);
      ctx.fillStyle = i % 3 ? YELLOW : '#ffffff';
      ctx.fill();
    }
  });
  duvetFold(ctx);
  shine(ctx, DUVET_FOLD.left + DUVET_FOLD.w + 40, MAT.front + dy / 2 - 4, 140, 4, 0.55);
}

/** Přehnutý kraj peřiny u polštáře (v souřadnicích textury postele). */
const DUVET_FOLD = { left: 144, w: 34 } as const;

/**
 * Přehnutý kraj peřiny (rub, světlejší): pás přes horní plochu i převis. Kreslí ho peřina
 * a znovu zajíček, kterého peřina přikryje (pod pásem má tělíčko, pás se nad ním vyboulí).
 */
function duvetFold(ctx: Ctx, hump?: { x: number; y: number }): void {
  const { dx, dy } = BED_DEPTH;
  const L = DUVET_FOLD.left;
  const R = L + DUVET_FOLD.w;
  const hem = MAT.bottom + 12;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(L + dx + 6, MAT.front + dy - 2);
    if (hump) {
      // nad tělíčkem je pás nadzvednutý, i jeho zadní kraj
      ctx.quadraticCurveTo((L + R) / 2 + dx + 2, MAT.front + dy - 16, R + dx - 4, MAT.front + dy - 2);
    } else {
      ctx.lineTo(R + dx - 4, MAT.front + dy - 2);
    }
    ctx.quadraticCurveTo(R + dx + 1, MAT.front + dy - 2, R + dx - 2, MAT.front + dy + 4);
    // přes hranu matrace se pás zakulatí (vpravo i vlevo)
    ctx.lineTo(R + 1, MAT.front - 8);
    ctx.quadraticCurveTo(R + 4, MAT.front - 2, R + 2, MAT.front + 8);
    ctx.lineTo(R + 1, hem - 8);
    ctx.quadraticCurveTo(R + 1, hem - 2, R - 5, hem - 2);
    ctx.lineTo(L + 4, hem);
    ctx.quadraticCurveTo(L - 2, hem, L - 2, hem - 6);
    ctx.lineTo(L - 3, MAT.front + 10);
    ctx.quadraticCurveTo(L - 5, MAT.front - 6, L + 6, MAT.front - 10);
    ctx.lineTo(L + dx + 1, MAT.front + dy + 2);
    ctx.quadraticCurveTo(L + dx + 1, MAT.front + dy - 2, L + dx + 6, MAT.front + dy - 2);
    ctx.closePath();
  };
  shape();
  paint(ctx, '#ffe9f1', { line: 3.5 });
  clipped(ctx, shape, () => {
    roundFrontEdge(ctx, L - 10, R + dx + 10, hem + 10, 'rgba(220,140,175,0.2)');
    if (hump) {
      // pod peřinou je zajíček: pás se nad ním vyboulí (stejná látka), pod boulí je stín
      const by = hump.y - 8;
      ellipse(ctx, hump.x + 2, by + 10, 26, 12);
      ctx.fillStyle = 'rgba(200,110,150,0.22)';
      ctx.fill();
      ellipse(ctx, hump.x, by, 26, 16);
      ctx.fillStyle = vshade(ctx, '#fff4f8', by - 16, by + 16, 0.12);
      ctx.fill();
      shine(ctx, hump.x - 10, by - 8, 18, 3, 0.7);
      ctx.beginPath();
      ctx.ellipse(hump.x, by, 26, 16, 0, Math.PI * 0.05, Math.PI * 0.75);
      outline(ctx, 2.5, 'rgba(200,120,150,0.55)');
    }
  });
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

const BUNNY_FUR = '#f3eef8';

/** Plyšový zajíček (sedí). */
function bunny(ctx: Ctx): void {
  const C = BUNNY_FUR;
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

/**
 * Zajíček zachumlaný v posteli: hlava leží na polštáři, oči zavřené, tělíčko je pod přehnutým
 * krajem peřiny (zajíček ho kreslí znovu, s boulí nad tělíčkem) a přes kraj kouká tlapka.
 */
function bunnySleep(ctx: Ctx): void {
  const C = BUNNY_FUR;
  const { dx, dy } = BED_DEPTH;
  ctx.translate(-BUNNY_SLEEP_AT.x, -BUNNY_SLEEP_AT.y);
  const hx = 140;
  const hy = 78;
  const body = { x: DUVET_FOLD.left + DUVET_FOLD.w / 2 + dx / 2, y: MAT.front + dy / 2 };
  // tělíčko leží zleva doprava pod peřinou: peřina se nad ním vyboulí až k nožičkám
  const PINKY = '#ffd6e4';
  const hump = { x0: body.x + 4, x1: body.x + 82, y: body.y - 4 };
  softShadow(ctx, (hump.x0 + hump.x1) / 2 + 4, hump.y + 12, (hump.x1 - hump.x0) / 2 + 6, 5, 0.22);
  ctx.beginPath();
  ctx.moveTo(hump.x0, hump.y + 12);
  ctx.quadraticCurveTo(hump.x0 + 6, hump.y - 18, hump.x0 + 40, hump.y - 18);
  ctx.quadraticCurveTo(hump.x1 - 30, hump.y - 19, hump.x1 - 20, hump.y - 7);
  // nožičky na konci
  ctx.quadraticCurveTo(hump.x1 - 8, hump.y - 18, hump.x1 + 4, hump.y - 4);
  ctx.quadraticCurveTo(hump.x1 + 10, hump.y + 8, hump.x1, hump.y + 12);
  ctx.closePath();
  ctx.fillStyle = vshade(ctx, PINKY, hump.y - 18, hump.y + 12, 0.16);
  ctx.fill();
  // obrys jen nahoře (dole boule splyne s peřinou)
  ctx.beginPath();
  ctx.moveTo(hump.x0, hump.y + 12);
  ctx.quadraticCurveTo(hump.x0 + 6, hump.y - 18, hump.x0 + 40, hump.y - 18);
  ctx.quadraticCurveTo(hump.x1 - 30, hump.y - 19, hump.x1 - 20, hump.y - 7);
  ctx.quadraticCurveTo(hump.x1 - 8, hump.y - 18, hump.x1 + 4, hump.y - 4);
  ctx.quadraticCurveTo(hump.x1 + 10, hump.y + 8, hump.x1, hump.y + 12);
  outline(ctx, 3.5, 'rgba(150,80,110,0.85)');
  shine(ctx, hump.x0 + 26, hump.y - 13, 34, 3, 0.6);
  for (const [sx, sy, c] of [[hump.x0 + 30, hump.y + 2, YELLOW], [hump.x0 + 62, hump.y - 2, '#ffffff']] as const) {
    star(ctx, sx, sy, 6, 2.6);
    ctx.fillStyle = c;
    ctx.fill();
  }
  duvetFold(ctx, body);
  // uši leží naplocho na polštáři dozadu (nad srdíčkem)
  for (const [ox, oy, a] of [[-10, -10, -1.05], [-3, -17, -0.8]] as const) {
    ctx.save();
    ctx.translate(hx + ox, hy + oy);
    ctx.rotate(a);
    ellipse(ctx, 0, -13, 7.5, 18);
    paint(ctx, vshade(ctx, C, -31, 5, 0.15), { line: 4 });
    ellipse(ctx, 0, -11, 3.4, 11);
    paint(ctx, '#ffc2d4', { line: false });
    ctx.restore();
  }
  // hlava leží na boku (natočená), bradou se dotýká peřiny
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-0.22);
  circle(ctx, 0, 0, 21);
  paint(ctx, rshade(ctx, C, -5, -5, 21, 0.15), { line: 4.5 });
  face(ctx, 0, 1, 25, 'blink');
  ctx.restore();
  // tlapka přes kraj peřiny
  ellipse(ctx, DUVET_FOLD.left + 11, MAT.front - 20, 7.5, 5.5);
  paint(ctx, C, { line: 3.5 });
}

/** Ikona: ustlaná postel. */
function bedIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(2, 34);
  ctx.scale(106 / 500, 106 / 500);
  bed(ctx);
  const at = (p: { x: number; y: number }, draw: () => void) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    draw();
    ctx.restore();
  };
  at(SHEET_AT, () => sheetSpread(ctx));
  at(PILLOW_AT, () => bedPillowOn(ctx));
  at(BUNNY_SLEEP_AT, () => bunnySleep(ctx));
  at(DUVET_AT, () => duvetSpread(ctx));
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

/**
 * Polička na zdi (rozměr = cíl): deska je vidět trochu shora, ať je jasné, že na ní věci stojí.
 * Raketa a květináč na kraji jsou samostatné obrázky (raketa umí odletět, kytičky se prohazují).
 */
function bookshelf(ctx: Ctx): void {
  const S = KIDSROOM.shelf;
  const top = S.y - S.h / 2;
  const board = KIDSROOM.books.bottom - top;
  const back = board - SHELF_TOP;
  const front = board + 5;
  const slant = 7;
  softShadow(ctx, S.w / 2, front + 30, S.w / 2 - 10, 6, 0.2);
  for (const x of [30, S.w - 34]) {
    poly(ctx, [[x - 8, front + 14], [x + 8, front + 14], [x + 2, front + 30], [x - 2, front + 30]], 2);
    paint(ctx, darken(WOOD, 0.1), { line: 3.5 });
  }
  // pravý bok desky, přední hrana a horní plocha (ubíhá ke zdi)
  poly(ctx, [[S.w - 12, front], [S.w - 12 + slant, back], [S.w - 12 + slant, back + 14], [S.w - 12, front + 14]], 2);
  paint(ctx, darken(WOOD, 0.18), { line: 3.5 });
  poly(ctx, [[4, front], [S.w - 12, front], [S.w - 12 + slant, back], [4 + slant, back]], 3);
  paint(ctx, vshade(ctx, lighten(WOOD, 0.22), back, front, 0.1), { line: 4 });
  rrect(ctx, 4, front, S.w - 16, 14, 4);
  paint(ctx, vshade(ctx, WOOD, front, front + 14, 0.25), { line: 4.5 });
  shine(ctx, 12, front + 3, S.w - 70, 3, 0.5);
}

/** Jak hluboko je horní plocha poličky vidět (px nad spodkem knížek). */
const SHELF_TOP = 9;

/** Raketka: stojí na třech ploutvích, spodek ploutví = spodek textury (4 px rezerva). */
function rocket(ctx: Ctx, flame: boolean): void {
  const cx = 24;
  const b = ROCKET.foot;
  if (flame) {
    ctx.beginPath();
    ctx.moveTo(cx - 9, b - 10);
    ctx.quadraticCurveTo(cx - 6, b + 10, cx, b + 22);
    ctx.quadraticCurveTo(cx + 6, b + 10, cx + 9, b - 10);
    ctx.closePath();
    paint(ctx, vshade(ctx, '#ffd23f', b - 10, b + 22, -0.3), { line: 3, stroke: '#ff8a3d' });
  }
  // ploutve (zadní uprostřed, boční po stranách) sahají až na poličku
  for (const s of [-1, 1]) {
    poly(ctx, [[cx + s * 10, b - 34], [cx + s * 21, b - 4], [cx + s * 21, b], [cx + s * 8, b - 12]], 2);
    paint(ctx, RED, { line: 3 });
  }
  // tělo
  ctx.beginPath();
  ctx.moveTo(cx, b - 74);
  ctx.quadraticCurveTo(cx + 17, b - 54, cx + 12, b - 12);
  ctx.lineTo(cx - 12, b - 12);
  ctx.quadraticCurveTo(cx - 17, b - 54, cx, b - 74);
  ctx.closePath();
  paint(ctx, hshade(ctx, '#ffffff', cx - 14, cx + 14, 0.2), { line: 4 });
  // tryska
  poly(ctx, [[cx - 9, b - 13], [cx + 9, b - 13], [cx + 7, b - 4], [cx - 7, b - 4]], 2);
  paint(ctx, vshade(ctx, '#b8c4d6', b - 13, b - 4), { line: 3 });
  // prostřední ploutev zepředu
  rrect(ctx, cx - 2.5, b - 30, 5, 26, 2.5);
  paint(ctx, darken(RED, 0.1), { line: 2.5 });
  circle(ctx, cx, b - 48, 6.5);
  paint(ctx, SKY, { line: 3 });
  gloss(ctx, cx - 2, b - 50, 2.5, 1.8, 0.8);
}

/**
 * Květináček se třemi stonky; kytičky jsou zvlášť (na ťuknutí zvadnou a zase ožijí).
 * `wilt` = stonky ohnuté dolů, lístky svěšené.
 */
function shelfPot(ctx: Ctx, wilt: boolean): void {
  const cx = POT.w / 2;
  const b = POT.h - 4;
  const soil = b - 26;
  const heads = wilt ? POT_WILT : POT_HEADS;
  ctx.lineCap = 'round';
  heads.forEach(([hx, hy], i) => {
    const sx = cx + POT_HEADS[i][0] * 0.3;
    // svadlý stonek vyroste nahoru a ohne se dolů ke kytičce
    const qx = wilt ? cx + POT_HEADS[i][0] * 0.9 : cx + hx * 0.6;
    const qy = wilt ? b + POT_HEADS[i][1] * 0.95 : soil + hy * 0.55;
    for (const [wd, col] of [[5.5, '#5b3a29'], [2.5, wilt ? '#9fb36a' : GREEN]] as const) {
      ctx.beginPath();
      ctx.moveTo(sx, soil);
      ctx.quadraticCurveTo(qx, qy, cx + hx, b + hy + (wilt ? -3 : 4));
      outline(ctx, wd, col);
    }
  });
  // lístky
  for (const sgn of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + sgn * 4, soil - 6);
    ctx.rotate(sgn * (wilt ? 2.0 : 0.9));
    ellipse(ctx, 0, -7, 4.5, 8);
    paint(ctx, wilt ? '#9fb36a' : GREEN, { line: 2.5 });
    ctx.restore();
  }
  // hlína a květináč
  ellipse(ctx, cx, soil + 1, 12, 3.5);
  paint(ctx, '#7a4a2c', { line: 2.5 });
  poly(ctx, [[cx - 14, soil], [cx + 14, soil], [cx + 10, b], [cx - 10, b]], 3);
  paint(ctx, vshade(ctx, '#e07a4f', soil, b), { line: 3.5 });
  rrect(ctx, cx - 16, soil - 2, 32, 8, 3);
  paint(ctx, vshade(ctx, lighten('#e07a4f', 0.15), soil - 2, soil + 6), { line: 3 });
}

/** Kytička na stonku (kulička s okvětím), barva podle výřezu. */
function potHeads(ctx: Ctx): void {
  POT_HEAD_COLORS.forEach((c, i) => {
    const cx = 12 + i * 24;
    const cy = 12;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      circle(ctx, cx + Math.cos(a) * 5.5, cy + Math.sin(a) * 5.5, 4.2);
      paint(ctx, c, { line: 2 });
    }
    circle(ctx, cx, cy, 4);
    paint(ctx, rshade(ctx, '#fff3a0', cx, cy, 4), { line: 2 });
  });
}

// ---------- oblečení a skříň ----------

/** Šaty položené na zemi (nebo na ramínku, `hang`). */
function dress(ctx: Ctx, hang: boolean): void {
  const cx = hang ? 38 : 55;
  const top = hang ? 26 : 10;
  if (hang) hanger(ctx, cx, HANGER_HOOK - 8);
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
  const top = hang ? 26 : 8;
  if (hang) hanger(ctx, cx, HANGER_HOOK - 8);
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

/** Dvířko skříně: vnitřní rozměr (bez 3 px okraje textury). */
const DOOR_IN = { w: KIDSROOM.wardrobe.w / 2 - CUPBOARD_FRAME, h: KIDSROOM.wardrobe.h - 2 * CUPBOARD_FRAME } as const;
/**
 * Hvězdička na zavřeném dvířku (v souřadnicích textury levého dvířka): nahoře v horním poli,
 * dole ve spodním poli. Na ťuknutí sjede dolů a zase vyjede nahoru.
 */
export const WARDROBE_STAR = {
  x: 3 + DOOR_IN.w / 2 - 2,
  top: 18 + DOOR_IN.h * 0.21,
  bottom: 30 + DOOR_IN.h * 0.42 + (DOOR_IN.h * 0.5 - 40) / 2,
} as const;

/**
 * Dvířko skříně (levé; pravé je zrcadlené). `inside` = otevřené, vidět zevnitř.
 * `withStar` = s hvězdičkou (bez ní, když hvězdička zrovna cestuje jako samostatný obrázek).
 */
function wardrobeDoor(ctx: Ctx, inside: boolean, withStar = true): void {
  const { w, h } = DOOR_IN;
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
  if (withStar) doorStar(ctx, WARDROBE_STAR.x, WARDROBE_STAR.top);
  circle(ctx, w - 12, h / 2 + 4, 7);
  paint(ctx, rshade(ctx, PINK, w - 12, h / 2 + 4, 7), { line: 3 });
}

function doorStar(ctx: Ctx, x: number, y: number): void {
  star(ctx, x, y, 16, 7);
  paint(ctx, YELLOW, { line: 3 });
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

const PURPLE = '#a06cdc';

/** Látka penálu a zip. */
const POUCH = '#ffd23f';
const ZIP = { teeth: '#8a6a52', metal: '#c9d3df' } as const;
/** Zip penálu: zapnutý pás přes otvor (výška textury) a jezdec s poutkem. */
export const CRAYON_ZIP = { band: 18, bandTop: -10, slider: { w: 20, h: 30 } } as const;

/** Zoubky zipu podél vodorovné čáry (`interlock` = zapnutý, zoubky do sebe zapadají). */
function zipTeeth(ctx: Ctx, x0: number, x1: number, y: number, interlock = false): void {
  ctx.fillStyle = ZIP.teeth;
  for (let x = x0, i = 0; x < x1; x += 4.5, i++) {
    const dy = interlock ? (i % 2 ? -2.2 : 0.4) : -1.2;
    ctx.fillRect(x, y + dy, 3, 2.6);
  }
}

/**
 * Látkový penál na zip (přední strana / vnitřek se zadním okrajem). Na začátku je rozepnutý,
 * jezdec zipu (`zip`) je vlevo; až jsou pastelky uvnitř, jezdec přejede doprava a za ním
 * se otvor zapne (`lid` = zapnutý pás, odkrývá se zleva).
 */
function crayonBox(ctx: Ctx, part: 'front' | 'inside' | 'lid' | 'zip'): void {
  const { w, h } = KIDSROOM.crayonBox;
  const rim = h * CRAYON_RIM;
  if (part === 'inside') {
    // tmavý vnitřek a zadní okraj se zoubky (je trochu výš než přední)
    rrect(ctx, 9, rim - 9, w - 18, 22, 8);
    paint(ctx, vshade(ctx, darken(POUCH, 0.45), rim - 9, rim + 13, 0.2), { line: 3.5 });
    rrect(ctx, 9, rim - 11, w - 18, 6, 3);
    paint(ctx, darken(POUCH, 0.08), { line: 3 });
    zipTeeth(ctx, 16, w - 16, rim - 6);
    return;
  }
  if (part === 'lid') {
    // zapnutý zip: pás látky přes otvor, uprostřed zoubky do sebe
    const H = CRAYON_ZIP.band;
    rrect(ctx, 8, 2, w - 16, H - 4, 7);
    paint(ctx, vshade(ctx, lighten(POUCH, 0.12), 2, H - 2, 0.15), { line: 3.5 });
    zipTeeth(ctx, 14, w - 14, H / 2, true);
    return;
  }
  if (part === 'zip') {
    const { w: zw } = CRAYON_ZIP.slider;
    const cx = zw / 2;
    rrect(ctx, cx - 7, 3, 14, 10, 4);
    paint(ctx, vshade(ctx, ZIP.metal, 3, 13, 0.3), { line: 3 });
    // poutko visí dolů, na konci srdíčko
    rrect(ctx, cx - 2.5, 11, 5, 9, 2);
    paint(ctx, ZIP.metal, { line: 2.5 });
    heart(ctx, cx, 23, 5);
    paint(ctx, PINK, { line: 2.5 });
    return;
  }
  softShadow(ctx, w / 2, h - 5, w / 2 - 8, 4, 0.25);
  // měkký penál: boky se trochu vyboulí, rohy jsou kulaté
  ctx.beginPath();
  ctx.moveTo(14, rim);
  ctx.lineTo(w - 14, rim);
  ctx.quadraticCurveTo(w - 4, rim, w - 5, rim + 12);
  ctx.quadraticCurveTo(w - 2, (rim + h) / 2, w - 7, h - 14);
  ctx.quadraticCurveTo(w - 8, h - 6, w - 20, h - 6);
  ctx.lineTo(20, h - 6);
  ctx.quadraticCurveTo(8, h - 6, 7, h - 14);
  ctx.quadraticCurveTo(2, (rim + h) / 2, 5, rim + 12);
  ctx.quadraticCurveTo(4, rim, 14, rim);
  ctx.closePath();
  paint(ctx, vshade(ctx, POUCH, rim, h - 6, 0.2), { line: 4 });
  // přední okraj se zoubky zipu
  zipTeeth(ctx, 16, w - 16, rim + 3);
  // šev a duha na penálu (všech šest barev)
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(14, rim + 9);
  ctx.lineTo(w - 14, rim + 9);
  outline(ctx, 1.8, darken(POUCH, 0.25));
  ctx.restore();
  const cols = [RED, '#ffa94d', '#fff3a0', GREEN, '#4a8fe0', PURPLE];
  cols.forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(w / 2, h - 12, 27 - i * 4.2, Math.PI, 0);
    outline(ctx, 4, c);
  });
  shine(ctx, 14, rim + 13, w - 50, 3, 0.5);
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
  // zhasnutá spinká, rozsvícená se usměje od ucha k uchu
  face(ctx, cx - 10, 38, 18, on ? 'joy' : 'sleep');
}

/** Hvězdička, která se rozsvítí na stropě a na zdi. */
function nightStar(ctx: Ctx): void {
  star(ctx, 20, 20, 17, 7.5);
  paint(ctx, rshade(ctx, '#fff3a0', 20, 20, 17, 0.3), { line: 3, stroke: '#e0a800' });
}

// ---------- pozadí ----------

function bunting(ctx: Ctx): void {
  ctx.translate(0, -BUNTING.y);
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


/**
 * Duha v okně (samostatný obrázek přes sklo, velký jako okno): vidět jen ve skle, příčka a rám
 * zůstanou čisté. Na ťuknutí se zatáhne, zaprší a duha zase vykoukne.
 */
function windowRainbow(ctx: Ctx): void {
  const { w, h } = KIDSROOM.window;
  clipped(ctx, () => rrect(ctx, WINDOW_GLASS, WINDOW_GLASS, w - 2 * WINDOW_GLASS, h - 2 * WINDOW_GLASS, 9), () => {
    RAINBOW.forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(w * 0.62, h + 12, 84 - i * 9, Math.PI, 0);
      outline(ctx, 9, c);
    });
  });
  ctx.clearRect(w / 2 - 4.5, 0, 9, h);
}

/** Barvy duhy (všech šest, i fialová). */
const RAINBOW = [RED, '#ffa94d', YELLOW, GREEN, '#4a8fe0', '#a06cdc'];
/** Kde v okně začíná sklo (rám je kolem dokola tak široký). */
export const WINDOW_GLASS = 7;

/** Jak moc je ležící papír zploštělý proti papíru ve vzduchu (pohled trochu shora). */
export const PAPER_FLAT = 0.3;

/** Papír s obrázkem na stolku: `flat` = leží, jinak je vidět celý (když ho fouká vítr). */
function paper(ctx: Ctx, flat: boolean): void {
  if (flat) {
    // ležící papír = stejný obrázek zploštělý (při dopadu na stolek na sebe navazují)
    ctx.translate(3, (22 - 52 * PAPER_FLAT) / 2);
    ctx.scale(1, PAPER_FLAT);
    paper(ctx, false);
    return;
  }
  // obrázek od dítěte: sluníčko, domeček a tráva
  rrect(ctx, 3, 3, 60, 46, 3);
  paint(ctx, '#ffffff', { line: 3 });
  ctx.lineCap = 'round';
  circle(ctx, 16, 15, 6);
  paint(ctx, YELLOW, { line: 2 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(16 + Math.cos(a) * 8, 15 + Math.sin(a) * 8);
    ctx.lineTo(16 + Math.cos(a) * 11, 15 + Math.sin(a) * 11);
    outline(ctx, 2, '#ffb000');
  }
  poly(ctx, [[34, 26], [44, 16], [54, 26]], 1);
  paint(ctx, RED, { line: 2 });
  rrect(ctx, 36, 26, 16, 14, 1);
  paint(ctx, '#ffd6a0', { line: 2 });
  ctx.beginPath();
  ctx.moveTo(8, 42);
  for (let x = 8; x <= 58; x += 5) ctx.lineTo(x, x % 10 ? 38 : 43);
  outline(ctx, 2, GREEN);
}

/** Vlaječky přes celou zeď (samostatný obrázek: visí před oknem i před deštěm v okně). */
export const BUNTING = { x: 0, y: 140, w: W, h: 100 } as const;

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
  // židlička za stolem (stojí dál od nás: opěradlo kouká nad deskou, nohy jsou vidět pod ní)
  const cx = x + T.w - 52;
  softShadow(ctx, cx, y + 84, 34, 5, 0.25);
  for (const lx of [cx - 24, cx + 18]) {
    rrect(ctx, lx, y + 30, 7, 56, 3);
    paint(ctx, hshade(ctx, darken(MINT, 0.1), lx, lx + 7), { line: 3 });
  }
  rrect(ctx, cx - 30, y + 24, 60, 12, 5);
  paint(ctx, vshade(ctx, MINT, y + 24, y + 36, 0.2), { line: 3.5 });
  for (const px of [cx - 26, cx + 20]) {
    rrect(ctx, px, y - 34, 7, 58, 3);
    paint(ctx, hshade(ctx, darken(MINT, 0.05), px, px + 7), { line: 3 });
  }
  rrect(ctx, cx - 31, y - 60, 62, 32, 12);
  paint(ctx, vshade(ctx, MINT, y - 60, y - 28, 0.2), { line: 4 });
  heart(ctx, cx, y - 44, 8);
  paint(ctx, '#ffffff', { line: 2.5 });
  for (const lx of [x + 16, x + T.w - 28]) {
    rrect(ctx, lx, y + 12, 12, T.h - 12, 5);
    paint(ctx, hshade(ctx, WOOD, lx, lx + 12), { line: 3.5 });
  }
  rrect(ctx, x, y, T.w, 18, 7);
  paint(ctx, vshade(ctx, '#ffb3c8', y, y + 18, 0.2), { line: 4.5 });
  shine(ctx, x + 10, y + 3, T.w - 50, 3, 0.5);
  // obrázek na stole je samostatný (`kr_paper`), na ťuknutí ho zvedne vítr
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

  // vlaječky jsou samostatný obrázek před oknem (BUNTING)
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
  sheet_spread: { w: 410, h: 92, draw: sheetSpread },
  bed_pillow: { w: 112, h: 64, draw: bedPillow },
  bed_pillow_on: { w: 136, h: 96, draw: bedPillowOn },
  duvet: { w: 152, h: 94, draw: duvetHeap },
  duvet_spread: { w: 326, h: 100, draw: duvetSpread },
  bunny: { w: 84, h: 112, draw: bunny },
  bunny_sleep: { w: 206, h: 146, draw: bunnySleep },
  ...Object.fromEntries(
    Object.entries(BOOKS).flatMap(([k, c], i) => [
      [`book_${k}`, { w: 92, h: 76, draw: (ctx: Ctx) => bookCover(ctx, c, i) }],
      [`book_${k}_spine`, { w: 34, h: 104, draw: (ctx: Ctx) => bookSpine(ctx, c) }],
    ]),
  ),
  bookshelf: { w: KIDSROOM.shelf.w, h: KIDSROOM.shelf.h, draw: bookshelf },
  kr_rocket: { w: ROCKET.w, h: ROCKET.h, draw: (ctx) => rocket(ctx, false) },
  kr_rocket_fly: { w: ROCKET.w, h: ROCKET.h, draw: (ctx) => rocket(ctx, true) },
  kr_pot: { w: POT.w, h: POT.h, draw: (ctx) => shelfPot(ctx, false) },
  kr_pot_wilt: { w: POT.w, h: POT.h, draw: (ctx) => shelfPot(ctx, true) },
  kr_pot_head: {
    w: 72, h: 24,
    frames: Object.fromEntries(POT_HEAD_FRAMES.map((k, i) => [k, [i * 24, 0, 24, 24]])) as Record<string, [number, number, number, number]>,
    draw: potHeads,
  },
  kr_rainbow: { w: KIDSROOM.window.w, h: KIDSROOM.window.h, draw: windowRainbow },
  kr_bunting: { w: BUNTING.w, h: BUNTING.h, draw: bunting },
  kr_paper: { w: 72, h: 22, draw: (ctx) => paper(ctx, true) },
  kr_paper_up: { w: 66, h: 52, draw: (ctx) => paper(ctx, false) },
  kr_door_star: { w: 40, h: 40, draw: (ctx) => doorStar(ctx, 20, 20) },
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
  wardrobe_door_plain: { w: DOOR_W, h: DOOR_H, draw: (ctx) => wardrobeDoor(ctx, false, false) },
  ...Object.fromEntries(
    Object.entries(CRAYONS).map(([k, c]) => [`crayon_${k}`, { w: 26, h: 114, draw: (ctx: Ctx) => crayon(ctx, c) }]),
  ),
  crayon_box: { w: KIDSROOM.crayonBox.w, h: KIDSROOM.crayonBox.h, draw: (ctx) => crayonBox(ctx, 'front') },
  crayon_box_inside: { w: KIDSROOM.crayonBox.w, h: KIDSROOM.crayonBox.h, draw: (ctx) => crayonBox(ctx, 'inside') },
  crayon_box_lid: { w: KIDSROOM.crayonBox.w, h: CRAYON_ZIP.band, draw: (ctx) => crayonBox(ctx, 'lid') },
  crayon_box_zip: { w: CRAYON_ZIP.slider.w, h: CRAYON_ZIP.slider.h, draw: (ctx) => crayonBox(ctx, 'zip') },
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

