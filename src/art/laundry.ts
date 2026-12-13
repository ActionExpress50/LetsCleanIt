/**
 * Prádelna: vlevo pračka s kulatým okénkem a nad ní polička s pracím práškem, uprostřed
 * žehlicí prkno, vpravo šňůra na prádlo, lavička na párování ponožek a košík s kočkou.
 * Rozměry a pozice tady musí sedět s rozmístěním v `src/data/rooms/laundry.json`
 * (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, face, gloss, hshade, lighten, outline, paint, poly, rand,
  rrect, rshade, shine, softShadow, star, vshade,
} from './paint';
import { heart, sparkleStar } from './objects';
import { tileFloor } from './room';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

const PINK = '#ff8fb1';
const SKY = '#8fd3ff';
const BLUE = '#4a8fe0';
const MINT = '#7fd8c3';
const YELLOW = '#ffd23f';
const ORANGE = '#ffa94d';
const GREEN = '#7cc96b';
const RED = '#ff6b6b';
const CHROME = '#c9d6e0';
const WOOD = '#e8b77d';

/** Rozvržení prádelny v návrhových souřadnicích 1280×800 (středy objektů). */
export const LAUNDRY = {
  floorSeam: 560,
  washer: { x: 230, y: 506, w: 250, h: 300 },
  /** šuplík na prášek (vysunutý, plní se práškem) */
  drawer: { x: 164, y: 389, w: 100, h: 80 },
  shelf: { x: 96, y: 300, w: 270 },
  detergent: { x: 300, y: 250 },
  /** šňůra: konce na zdi, prověšení uprostřed */
  line: { x: 975, y: 300, w: 560, h: 200, ends: 24, sag: 30 },
  linePegs: [790, 905, 1020, 1135],
  /** žehlicí prkno: střed desky, šířka, výška desky (vidět trochu shora) */
  board: { x: 668, y: 566, w: 430, h: 96 },
  shirt: { x: 655, y: 562, w: 230, h: 112 },
  iron: { x: 832, y: 566 },
  bench: { x: 1060, y: 540, w: 330 },
  socks: [950, 1060, 1170],
  basket: { x: 1168, y: 704 },
} as const;

/** Buben pračky vůči středu textury pračky, poloměr otvoru a průměr dvířek. */
export const WASHER_DRUM = { dx: 0, dy: 30, r: 78, door: 196 } as const;

/** Prádlo na šňůře: rozměr textury a kde je horní hrana látky (kolíčky jsou nad ní). */
export const HANG = { w: 100, h: 140, top: 12 } as const;

/** Výška šňůry v bodě x (návrhové souřadnice). */
export function ropeY(x: number): number {
  const L = LAUNDRY.line;
  const t = (x - L.x) / (L.w / 2);
  return L.y - L.h / 2 + L.ends + L.sag * (1 - t * t);
}

// ---------- pračka ----------

function washer(ctx: Ctx): void {
  const { w, h } = LAUNDRY.washer;
  softShadow(ctx, w / 2, h - 6, w / 2 - 10, 9, 0.3);
  for (const x of [26, w - 46]) {
    rrect(ctx, x, h - 18, 20, 14, 4);
    paint(ctx, '#8a8f9a', { line: 3 });
  }
  rrect(ctx, 5, 5, w - 10, h - 18, 24);
  paint(ctx, vshade(ctx, '#ffffff', 5, h - 13, 0.1), { line: 5 });
  // ovládací panel
  rrect(ctx, 12, 12, w - 24, 52, 14);
  paint(ctx, vshade(ctx, '#eef6ff', 12, 64, 0.1), { line: 3 });
  // zavřený šuplík na prášek (vysunutý je samostatný obrázek)
  rrect(ctx, 18, 18, 82, 30, 7);
  paint(ctx, vshade(ctx, '#f6f9fc', 18, 48, 0.15), { line: 3 });
  rrect(ctx, 40, 38, 38, 6, 3);
  paint(ctx, CHROME, { line: 1.5 });
  // displej a knoflík
  rrect(ctx, 112, 24, 54, 26, 6);
  paint(ctx, '#2e3b4a', { line: 3 });
  for (const [x, c] of [[124, MINT], [139, YELLOW], [154, PINK]] as const) {
    circle(ctx, x, 37, 4.5);
    paint(ctx, c, { line: false });
  }
  circle(ctx, 204, 38, 18);
  paint(ctx, rshade(ctx, SKY, 204, 38, 18, 0.35), { line: 4 });
  rrect(ctx, 201, 22, 6, 14, 3);
  paint(ctx, '#ffffff', { line: 2 });
  // okénko: chromový rám a buben
  const cx = w / 2;
  const cy = h / 2 + WASHER_DRUM.dy;
  circle(ctx, cx, cy, WASHER_DRUM.r + 16);
  paint(ctx, rshade(ctx, CHROME, cx, cy, WASHER_DRUM.r + 16, 0.35), { line: 4.5 });
  circle(ctx, cx, cy, WASHER_DRUM.r);
  const drum = ctx.createRadialGradient(cx, cy - 20, 10, cx, cy, WASHER_DRUM.r);
  drum.addColorStop(0, '#9aa7b4');
  drum.addColorStop(1, '#5d6a78');
  paint(ctx, drum, { line: 3.5 });
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    for (const k of [0.55, 0.8]) {
      circle(ctx, cx + Math.cos(a + k) * WASHER_DRUM.r * k, cy + Math.sin(a + k) * WASHER_DRUM.r * k, 2.4);
      ctx.fill();
    }
  }
  shine(ctx, 18, 76, 8, 150, 0.5);
}

/** Dvířka pračky: chromový kruh se sklem a madlem vpravo. Pant je vlevo. */
function washerDoor(ctx: Ctx): void {
  const R = WASHER_DRUM.door / 2;
  const c = R;
  // chromový prstenec (sklo uprostřed je průhledné, ať je vidět točící se prádlo)
  ctx.beginPath();
  ctx.arc(c, c, R - 3, 0, Math.PI * 2);
  ctx.arc(c, c, WASHER_DRUM.r - 4, 0, Math.PI * 2, true);
  ctx.fillStyle = rshade(ctx, '#e6edf3', c, c, R, 0.3);
  ctx.fill('evenodd');
  circle(ctx, c, c, R - 3);
  outline(ctx, 4.5);
  circle(ctx, c, c, WASHER_DRUM.r - 4);
  paint(ctx, 'rgba(170,215,245,0.45)', { line: 3.5, stroke: '#7a8c9c' });
  clipped(ctx, () => circle(ctx, c, c, WASHER_DRUM.r - 4), () => {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    poly(ctx, [[c - 60, c + 40], [c - 30, c + 50], [c + 30, c - 60], [c, c - 70]]);
    ctx.fill();
  });
  rrect(ctx, 2 * R - 22, c - 22, 14, 44, 7);
  paint(ctx, hshade(ctx, CHROME, 2 * R - 22, 2 * R - 8, 0.3), { line: 3.5 });
}

/** Za sklem se točí prádlo v pěně. */
function washerSwirl(ctx: Ctx): void {
  const r = WASHER_DRUM.r - 4;
  const c = r + 2;
  clipped(ctx, () => circle(ctx, c, c, r), () => {
    ctx.fillStyle = 'rgba(120,190,240,0.9)';
    ctx.fillRect(0, 0, 2 * c, 2 * c);
    const cols = [ORANGE, GREEN, YELLOW, '#ffffff', PINK, BLUE];
    cols.forEach((col, i) => {
      const a = (i / cols.length) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.arc(c, c, r * 0.9, a, a + 0.55);
      ctx.closePath();
      paint(ctx, col, { line: 3 });
    });
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const rr = rand(17);
    for (let i = 0; i < 26; i++) {
      circle(ctx, c + (rr() - 0.5) * 2 * r, c + (rr() - 0.5) * 2 * r, 4 + rr() * 7);
      ctx.fill();
    }
  });
}

/** Vysunutý šuplík na prášek (`full` = se sypaným práškem). */
function washerDrawer(ctx: Ctx, full: boolean): void {
  rrect(ctx, 6, 10, 84, 30, 7);
  paint(ctx, vshade(ctx, '#f6f9fc', 10, 40, 0.15), { line: 4 });
  rrect(ctx, 12, 4, 72, 18, 5);
  paint(ctx, full ? vshade(ctx, '#7ec8f5', 4, 22, 0.3) : '#3e4a58', { line: 3 });
  if (full) {
    const r = rand(9);
    for (let i = 0; i < 18; i++) {
      circle(ctx, 16 + r() * 64, 7 + r() * 12, 1.8 + r() * 1.5);
      paint(ctx, i % 3 ? '#ffffff' : BLUE, { line: false });
    }
    sparkleStar(ctx, 72, 8, 6);
  }
  rrect(ctx, 32, 30, 32, 6, 3);
  paint(ctx, CHROME, { line: 1.5 });
}

/** Krabice pracího prášku: nahoře vlevo otvor (tím se sype, origin). */
function detergent(ctx: Ctx): void {
  softShadow(ctx, 44, 102, 34, 4, 0.25);
  rrect(ctx, 10, 14, 68, 86, 8);
  paint(ctx, vshade(ctx, BLUE, 14, 100, 0.2), { line: 4.5 });
  poly(ctx, [[10, 14], [30, 4], [42, 14]], 2);
  paint(ctx, '#ffffff', { line: 3.5 });
  // logo: bublinky a srdíčko
  circle(ctx, 44, 58, 22);
  paint(ctx, '#ffffff', { line: 3 });
  heart(ctx, 44, 60, 11);
  paint(ctx, PINK, { line: 2.5 });
  for (const [x, y, r] of [[22, 30, 5], [66, 34, 6], [64, 86, 5]] as const) {
    circle(ctx, x, y, r);
    paint(ctx, 'rgba(255,255,255,0.85)', { line: 2, stroke: '#2f6fb8' });
  }
  rrect(ctx, 14, 88, 60, 8, 3);
  paint(ctx, YELLOW, { line: 2 });
}

// ---------- prádlo ----------

type Garment = 'tshirt' | 'shorts' | 'apron' | 'scarf';

const GARMENT_COLOR: Record<Garment, string> = { tshirt: ORANGE, shorts: GREEN, apron: YELLOW, scarf: '#b68cf0' };

/** Obrys kusu prádla v prostoru 0..100 × 0..100 (střed 50, 50). */
function garmentPath(ctx: Ctx, kind: Garment): void {
  ctx.beginPath();
  if (kind === 'tshirt') {
    ctx.moveTo(36, 10);
    ctx.quadraticCurveTo(50, 20, 64, 10);
    ctx.lineTo(92, 26);
    ctx.lineTo(84, 44);
    ctx.lineTo(74, 40);
    ctx.lineTo(76, 92);
    ctx.lineTo(24, 92);
    ctx.lineTo(26, 40);
    ctx.lineTo(16, 44);
    ctx.lineTo(8, 26);
  } else if (kind === 'shorts') {
    ctx.moveTo(14, 14);
    ctx.lineTo(86, 14);
    ctx.lineTo(94, 84);
    ctx.lineTo(58, 86);
    ctx.lineTo(50, 50);
    ctx.lineTo(42, 86);
    ctx.lineTo(6, 84);
  } else if (kind === 'apron') {
    ctx.moveTo(34, 8);
    ctx.lineTo(66, 8);
    ctx.lineTo(68, 34);
    ctx.quadraticCurveTo(84, 36, 86, 46);
    ctx.lineTo(84, 90);
    ctx.quadraticCurveTo(50, 98, 16, 90);
    ctx.lineTo(14, 46);
    ctx.quadraticCurveTo(16, 36, 32, 34);
  } else {
    ctx.moveTo(6, 14);
    ctx.lineTo(94, 14);
    ctx.lineTo(50, 92);
  }
  ctx.closePath();
}

function garmentDetail(ctx: Ctx, kind: Garment, color: string): void {
  if (kind === 'tshirt') {
    star(ctx, 50, 56, 14, 6.5);
    paint(ctx, '#ffffff', { line: 3 });
  } else if (kind === 'shorts') {
    rrect(ctx, 14, 14, 72, 10, 3);
    paint(ctx, darken(color, 0.15), { line: 3 });
    circle(ctx, 30, 40, 5);
    paint(ctx, '#ffffff', { line: 2 });
  } else if (kind === 'apron') {
    rrect(ctx, 34, 56, 32, 22, 5);
    paint(ctx, lighten(color, 0.4), { line: 3 });
    heart(ctx, 50, 66, 6);
    paint(ctx, PINK, { line: 2 });
    ctx.beginPath();
    ctx.moveTo(34, 8);
    ctx.quadraticCurveTo(50, 0, 66, 8);
    outline(ctx, 3.5);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (const [x, y] of [[30, 26], [50, 26], [70, 26], [40, 44], [60, 44], [50, 62]] as const) {
      circle(ctx, x, y, 4);
      ctx.fill();
    }
  }
}

/**
 * Kus prádla. `dirty` = s fleky (leží na zemi), `clean` = vyprané (v pračce a v ruce),
 * `hang` = visí na šňůře na dvou kolíčcích.
 */
function garment(ctx: Ctx, kind: Garment, state: 'dirty' | 'clean' | 'hang'): void {
  const color = GARMENT_COLOR[kind];
  if (state === 'hang') {
    ctx.translate(0, HANG.top);
    ctx.scale(1, (HANG.h - HANG.top - 4) / 100);
  } else {
    softShadow(ctx, 50, 94, 40, 5, 0.2);
  }
  garmentPath(ctx, kind);
  paint(ctx, vshade(ctx, color, 8, 92, 0.2), { line: 4.5 });
  garmentDetail(ctx, kind, color);
  if (state === 'dirty') {
    const r = rand(kind.length * 13);
    clipped(ctx, () => garmentPath(ctx, kind), () => {
      for (let i = 0; i < 4; i++) {
        blob(ctx, 24 + r() * 52, 30 + r() * 52, 7 + r() * 6, r, 8, 0.4);
        ctx.fillStyle = 'rgba(110,70,35,0.75)';
        ctx.fill();
      }
    });
  }
  if (state === 'clean') {
    sparkleStar(ctx, 76, 24, 8);
    sparkleStar(ctx, 28, 70, 6);
  }
  if (state === 'hang') {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const x of [26, 74]) {
      rrect(ctx, x - 5, 2, 10, 24, 3);
      paint(ctx, hshade(ctx, x < 50 ? PINK : MINT, x - 5, x + 5, 0.3), { line: 3 });
    }
  }
}

// ---------- šňůra ----------

function clothesline(ctx: Ctx): void {
  const L = LAUNDRY.line;
  const left = L.x - L.w / 2;
  const top = L.y - L.h / 2;
  for (const x of [12, L.w - 12]) {
    circle(ctx, x, L.ends, 7);
    paint(ctx, rshade(ctx, WOOD, x, L.ends, 7), { line: 3 });
  }
  ctx.beginPath();
  for (let x = 12; x <= L.w - 12; x += 4) {
    const y = ropeY(left + x) - top;
    if (x === 12) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  outline(ctx, 6);
  ctx.beginPath();
  for (let x = 12; x <= L.w - 12; x += 4) {
    const y = ropeY(left + x) - top;
    if (x === 12) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  outline(ctx, 3, '#fff4dc');
}

// ---------- ponožky ----------

const SOCKS: Record<string, string> = { red: RED, blue: BLUE, green: GREEN };

/** Ponožka ležící na boku (pata vpravo dole). */
function sockPath(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(14, 6);
  ctx.lineTo(40, 6);
  ctx.lineTo(40, 50);
  ctx.quadraticCurveTo(64, 52, 66, 66);
  ctx.quadraticCurveTo(66, 82, 46, 82);
  ctx.lineTo(24, 82);
  ctx.quadraticCurveTo(12, 80, 14, 64);
  ctx.closePath();
}

function sock(ctx: Ctx, color: string, pattern: number): void {
  softShadow(ctx, 38, 84, 26, 4, 0.2);
  sockPath(ctx);
  paint(ctx, vshade(ctx, color, 6, 82, 0.2), { line: 4 });
  clipped(ctx, sockPath.bind(null, ctx), () => {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    if (pattern === 0) {
      for (let y = 22; y < 70; y += 14) ctx.fillRect(0, y, 80, 5);
    } else if (pattern === 1) {
      for (let y = 18; y < 80; y += 13) {
        for (let x = 18 + ((y / 13) % 2) * 6; x < 66; x += 12) {
          circle(ctx, x, y, 3);
          ctx.fill();
        }
      }
    } else {
      star(ctx, 27, 34, 10, 4.5);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(10, 0, 40, 12);
  });
  ellipse(ctx, 54, 70, 10, 9);
  paint(ctx, darken(color, 0.15), { line: 2.5 });
}

/** Spárované ponožky: dvě přes sebe, přeložené. */
function sockPair(ctx: Ctx, color: string, pattern: number): void {
  ctx.save();
  ctx.translate(18, 4);
  ctx.rotate(0.12);
  sock(ctx, color, pattern);
  ctx.restore();
  ctx.save();
  ctx.translate(4, 10);
  sock(ctx, color, pattern);
  ctx.restore();
  heart(ctx, 70, 20, 9);
  paint(ctx, PINK, { line: 2.5 });
}

// ---------- žehlení ----------

function shirtPath(ctx: Ctx): void {
  const { w, h } = LAUNDRY.shirt;
  ctx.beginPath();
  ctx.moveTo(w * 0.36, 8);
  ctx.quadraticCurveTo(w / 2, 22, w * 0.64, 8);
  ctx.lineTo(w - 10, 34);
  ctx.lineTo(w - 22, 62);
  ctx.lineTo(w * 0.76, 52);
  ctx.lineTo(w * 0.78, h - 8);
  ctx.lineTo(w * 0.22, h - 8);
  ctx.lineTo(w * 0.24, 52);
  ctx.lineTo(22, 62);
  ctx.lineTo(10, 34);
  ctx.closePath();
}

/** Košile na žehlicím prkně (vidět shora). */
function shirt(ctx: Ctx, clean: boolean): void {
  const { w, h } = LAUNDRY.shirt;
  shirtPath(ctx);
  paint(ctx, vshade(ctx, '#ffffff', 8, h - 8, 0.08), { line: 4.5 });
  clipped(ctx, () => shirtPath(ctx), () => {
    ctx.fillStyle = 'rgba(143,211,255,0.5)';
    for (let x = 0; x < w; x += 22) ctx.fillRect(x, 0, 8, h);
  });
  // límeček a knoflíky
  poly(ctx, [[w * 0.4, 10], [w / 2, 28], [w * 0.44, 34]], 2);
  paint(ctx, '#ffffff', { line: 3 });
  poly(ctx, [[w * 0.6, 10], [w / 2, 28], [w * 0.56, 34]], 2);
  paint(ctx, '#ffffff', { line: 3 });
  for (let y = 44; y < h - 10; y += 18) {
    circle(ctx, w / 2, y, 3.5);
    paint(ctx, PINK, { line: 1.5 });
  }
  if (clean) {
    sparkleStar(ctx, w * 0.3, 40, 9);
    sparkleStar(ctx, w * 0.7, 80, 8);
  }
}

/** Zmačkaná vrstva přes košili: záhyby a stíny (žehlička ji stírá). */
function shirtDirt(ctx: Ctx): void {
  const { w, h } = LAUNDRY.shirt;
  clipped(ctx, () => shirtPath(ctx), () => {
    ctx.fillStyle = 'rgba(150,160,180,0.35)';
    ctx.fillRect(0, 0, w, h);
    const r = rand(88);
    ctx.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const x = r() * w;
      const y = r() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 10 + r() * 10, y - 6 + r() * 12);
      ctx.lineTo(x + 20 + r() * 14, y - 6 + r() * 12);
      ctx.lineTo(x + 30 + r() * 14, y - 6 + r() * 12);
      ctx.strokeStyle = 'rgba(90,100,125,0.6)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });
}

/** Žehlička zboku, špičkou doleva. Žehlí spodkem (origin). */
function iron(ctx: Ctx): void {
  softShadow(ctx, 56, 76, 46, 5, 0.25);
  // rukojeť
  ctx.beginPath();
  ctx.moveTo(40, 36);
  ctx.quadraticCurveTo(42, 8, 70, 10);
  ctx.lineTo(94, 12);
  ctx.quadraticCurveTo(100, 14, 98, 36);
  outline(ctx, 14);
  ctx.beginPath();
  ctx.moveTo(40, 36);
  ctx.quadraticCurveTo(42, 8, 70, 10);
  ctx.lineTo(94, 12);
  ctx.quadraticCurveTo(100, 14, 98, 36);
  outline(ctx, 7, PINK);
  // tělo
  ctx.beginPath();
  ctx.moveTo(8, 66);
  ctx.quadraticCurveTo(30, 30, 72, 32);
  ctx.lineTo(102, 34);
  ctx.lineTo(104, 66);
  ctx.closePath();
  paint(ctx, vshade(ctx, SKY, 30, 66, 0.25), { line: 4.5 });
  circle(ctx, 70, 48, 6);
  paint(ctx, RED, { line: 2.5 });
  // žehlicí plocha
  ctx.beginPath();
  ctx.moveTo(4, 72);
  ctx.quadraticCurveTo(8, 64, 16, 64);
  ctx.lineTo(106, 64);
  ctx.lineTo(106, 74);
  ctx.lineTo(10, 74);
  ctx.closePath();
  paint(ctx, vshade(ctx, CHROME, 64, 74, 0.3), { line: 4 });
  gloss(ctx, 46, 40, 14, 4, 0.6, -0.1);
}

// ---------- kočka v košíku ----------

function catBasket(ctx: Ctx, awake: boolean): void {
  const cx = 85;
  softShadow(ctx, cx, 124, 78, 8, 0.3);
  // kočička (oranžová, s proužky)
  const C = '#ffb36b';
  if (awake) {
    // sedí a kouká
    ellipse(ctx, cx, 58, 40, 30);
    paint(ctx, rshade(ctx, C, cx, 58, 40, 0.2), { line: 4.5 });
    for (const s of [-1, 1]) {
      poly(ctx, [[cx + s * 30, 40], [cx + s * 36, 4], [cx + s * 12, 30]], 3);
      paint(ctx, C, { line: 4 });
      poly(ctx, [[cx + s * 28, 34], [cx + s * 32, 14], [cx + s * 18, 30]], 2);
      paint(ctx, '#ffc2d4', { line: false });
    }
    face(ctx, cx, 58, 40, 'happy');
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 14, 66);
      ctx.lineTo(cx + s * 40, 62);
      ctx.moveTo(cx + s * 14, 70);
      ctx.lineTo(cx + s * 40, 72);
      outline(ctx, 2);
    }
  } else {
    // spí stočená do klubíčka
    ellipse(ctx, cx, 72, 54, 26);
    paint(ctx, rshade(ctx, C, cx, 72, 54, 0.2), { line: 4.5 });
    for (const x of [cx - 20, cx, cx + 20]) {
      ctx.beginPath();
      ctx.moveTo(x, 50);
      ctx.quadraticCurveTo(x + 4, 60, x, 68);
      outline(ctx, 3.5, darken(C, 0.25));
    }
    circle(ctx, cx - 34, 64, 20);
    paint(ctx, rshade(ctx, C, cx - 34, 64, 20, 0.2), { line: 4 });
    poly(ctx, [[cx - 50, 56], [cx - 52, 36], [cx - 36, 46]], 2);
    paint(ctx, C, { line: 3.5 });
    face(ctx, cx - 34, 64, 22, 'blink');
  }
  // košík
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(8, 76);
    ctx.lineTo(162, 76);
    ctx.lineTo(150, 122);
    ctx.lineTo(20, 122);
    ctx.closePath();
  };
  body();
  paint(ctx, vshade(ctx, '#d9a066', 76, 122, 0.2), { line: 5 });
  clipped(ctx, body, () => {
    ctx.strokeStyle = 'rgba(120,70,30,0.45)';
    ctx.lineWidth = 3;
    for (let y = 86; y < 122; y += 10) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(170, y);
      ctx.stroke();
    }
    for (let x = 16; x < 170; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 76);
      ctx.lineTo(x - 4, 122);
      ctx.stroke();
    }
  });
  rrect(ctx, 4, 70, 162, 14, 7);
  paint(ctx, vshade(ctx, '#e8b77d', 70, 84, 0.25), { line: 4 });
}

// ---------- ikony ----------

function washIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(16, 2);
  ctx.scale(0.32, 0.35);
  washer(ctx);
  ctx.restore();
  ctx.save();
  ctx.translate(55, 4);
  ctx.scale(0.5, 0.5);
  garment(ctx, 'tshirt', 'hang');
  ctx.restore();
}

function sockIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(6, 8);
  sockPair(ctx, RED, 0);
  ctx.restore();
}

// ---------- pozadí ----------

function laundry(ctx: Ctx): void {
  const L = LAUNDRY;
  const wall = '#ffe3ec';
  ctx.fillStyle = vshade(ctx, wall, 0, L.floorSeam, 0.1);
  ctx.fillRect(0, 0, W, L.floorSeam);
  // proužky na zdi
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let x = 0; x < W; x += 56) ctx.fillRect(x, 0, 22, L.floorSeam);
  const top = ctx.createLinearGradient(0, 0, 0, 60);
  top.addColorStop(0, 'rgba(120,60,80,0.15)');
  top.addColorStop(1, 'rgba(120,60,80,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 60);

  // kulaté okénko
  const wx = 560;
  const wy = 230;
  circle(ctx, wx, wy, 62);
  const sky = ctx.createLinearGradient(0, wy - 60, 0, wy + 60);
  sky.addColorStop(0, '#7ec8f5');
  sky.addColorStop(1, '#d6f0ff');
  paint(ctx, sky, { line: false });
  clipped(ctx, () => circle(ctx, wx, wy, 62), () => {
    for (const [cx, cy, r] of [[wx - 20, wy - 10, 16], [wx, wy - 18, 20], [wx + 20, wy - 8, 14]] as const) {
      circle(ctx, cx, cy, r);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ellipse(ctx, wx, wy + 70, 90, 40);
    paint(ctx, '#8fd17a', { line: false });
  });
  circle(ctx, wx, wy, 62);
  outline(ctx, 14);
  circle(ctx, wx, wy, 62);
  outline(ctx, 8, '#ffffff');

  // polička nad pračkou s aviváží
  const S = L.shelf;
  for (const x of [S.x + 24, S.x + S.w - 24]) {
    poly(ctx, [[x - 7, S.y + 10], [x + 7, S.y + 10], [x + 2, S.y + 34], [x - 2, S.y + 34]], 2);
    paint(ctx, darken(WOOD, 0.1), { line: 3.5 });
  }
  rrect(ctx, S.x, S.y, S.w, 14, 5);
  paint(ctx, vshade(ctx, WOOD, S.y, S.y + 14, 0.25), { line: 4.5 });
  const bx = S.x + 50;
  rrect(ctx, bx - 20, S.y - 64, 40, 64, 10);
  paint(ctx, hshade(ctx, PINK, bx - 20, bx + 20, 0.3), { line: 4 });
  rrect(ctx, bx - 8, S.y - 80, 16, 18, 4);
  paint(ctx, vshade(ctx, '#ffffff', S.y - 80, S.y - 62), { line: 3 });
  heart(ctx, bx, S.y - 34, 9);
  paint(ctx, '#ffffff', { line: 2 });
  const sx = S.x + 120;
  for (let i = 0; i < 3; i++) {
    circle(ctx, sx + i * 14, S.y - 12, 9);
    paint(ctx, rshade(ctx, [MINT, YELLOW, SKY][i], sx + i * 14, S.y - 12, 9), { line: 3 });
  }

  // lišta a podlaha
  rrect(ctx, -10, L.floorSeam - 10, W + 20, 14, 4);
  paint(ctx, vshade(ctx, '#ffffff', L.floorSeam - 10, L.floorSeam + 4, 0.15), { line: 4 });
  tileFloor(ctx, L.floorSeam, '#e6f7f2', '#c9ece2');

  // žehlicí prkno (košili a žehličku kreslí úkol)
  const B = L.board;
  const left = B.x - B.w / 2;
  const by = B.y;
  for (const [x0, x1] of [[left + 110, left + 300], [left + 300, left + 110]] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, by + B.h / 2 + 4);
    ctx.lineTo(x1, 740);
    outline(ctx, 12);
    ctx.beginPath();
    ctx.moveTo(x0, by + B.h / 2 + 4);
    ctx.lineTo(x1, 740);
    outline(ctx, 6, CHROME);
  }
  softShadow(ctx, B.x, 744, B.w / 2 - 40, 10, 0.25);
  const bt = by - B.h / 2;
  const bb = by + B.h / 2;
  const board = () => {
    ctx.beginPath();
    ctx.moveTo(left, by);
    ctx.quadraticCurveTo(left + 6, bt, left + 100, bt);
    ctx.lineTo(left + B.w, bt);
    ctx.lineTo(left + B.w, bb);
    ctx.lineTo(left + 100, bb);
    ctx.quadraticCurveTo(left + 6, bb, left, by);
    ctx.closePath();
  };
  // hrana desky (tloušťka)
  ctx.save();
  ctx.translate(0, 10);
  board();
  paint(ctx, '#7ab8d9', { line: 5 });
  ctx.restore();
  board();
  paint(ctx, vshade(ctx, '#bfe9ff', bt, bb, 0.15), { line: 5 });
  clipped(ctx, board, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let y = bt + 14; y < bb; y += 22) {
      for (let x = left + 30 + ((y - bt) % 44 ? 11 : 0); x < left + B.w; x += 22) {
        circle(ctx, x, y, 3.5);
        ctx.fill();
      }
    }
  });

  // lavička na ponožky
  const N = L.bench;
  const nl = N.x - N.w / 2;
  softShadow(ctx, N.x, 640, N.w / 2, 10, 0.25);
  for (const x of [nl + 24, nl + N.w - 40]) {
    rrect(ctx, x, N.y + 10, 16, 640 - N.y - 10, 5);
    paint(ctx, hshade(ctx, WOOD, x, x + 16), { line: 3.5 });
  }
  rrect(ctx, nl, N.y, N.w, 22, 8);
  paint(ctx, vshade(ctx, MINT, N.y, N.y + 22, 0.2), { line: 4.5 });
  shine(ctx, nl + 12, N.y + 4, N.w - 60, 3, 0.5);

  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.75);
  v.addColorStop(0, 'rgba(90,40,60,0)');
  v.addColorStop(1, 'rgba(90,40,60,0.15)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

const GARMENTS: Garment[] = ['tshirt', 'shorts', 'apron', 'scarf'];

export const LAUNDRY_ART: Record<string, ArtDef> = {
  room_laundry: { w: W, h: H, draw: laundry },
  washer: { w: LAUNDRY.washer.w, h: LAUNDRY.washer.h, draw: washer },
  washer_door: { w: WASHER_DRUM.door, h: WASHER_DRUM.door, draw: washerDoor },
  washer_swirl: { w: 2 * WASHER_DRUM.r - 4, h: 2 * WASHER_DRUM.r - 4, draw: washerSwirl },
  washer_drawer: { w: 96, h: 44, draw: (ctx) => washerDrawer(ctx, false) },
  washer_drawer_full: { w: 96, h: 44, draw: (ctx) => washerDrawer(ctx, true) },
  detergent: { w: 88, h: 108, draw: detergent },
  wash_icon: { w: 110, h: 110, draw: washIcon },
  ...Object.fromEntries(
    GARMENTS.flatMap((g) => [
      [`l_${g}`, { w: 100, h: 100, draw: (ctx: Ctx) => garment(ctx, g, 'dirty') }],
      [`l_${g}_clean`, { w: 100, h: 100, draw: (ctx: Ctx) => garment(ctx, g, 'clean') }],
      [`l_${g}_hang`, { w: HANG.w, h: HANG.h, draw: (ctx: Ctx) => garment(ctx, g, 'hang') }],
    ]),
  ),
  clothesline: { w: LAUNDRY.line.w, h: LAUNDRY.line.h, draw: clothesline },
  ...Object.fromEntries(
    Object.entries(SOCKS).flatMap(([k, c], i) => [
      [`sock_${k}`, { w: 80, h: 90, draw: (ctx: Ctx) => sock(ctx, c, i) }],
      [`sock_${k}_pair`, { w: 104, h: 104, draw: (ctx: Ctx) => sockPair(ctx, c, i) }],
    ]),
  ),
  sock_icon: { w: 110, h: 110, draw: sockIcon },
  shirt_iron: { w: LAUNDRY.shirt.w, h: LAUNDRY.shirt.h, draw: (ctx) => shirt(ctx, false) },
  shirt_iron_clean: { w: LAUNDRY.shirt.w, h: LAUNDRY.shirt.h, draw: (ctx) => shirt(ctx, true) },
  shirt_iron_dirt: { w: LAUNDRY.shirt.w, h: LAUNDRY.shirt.h, draw: shirtDirt },
  iron: { w: 112, h: 84, draw: iron },
  cat_basket: { w: 170, h: 130, draw: (ctx) => catBasket(ctx, false) },
  cat_heart: { w: 40, h: 38, draw: (ctx) => {
    heart(ctx, 20, 18, 15);
    paint(ctx, PINK, { line: 3 });
  } },
  cat_zzz: { w: 36, h: 36, draw: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(28, 8);
    ctx.lineTo(8, 28);
    ctx.lineTo(28, 28);
    outline(ctx, 9);
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(28, 8);
    ctx.lineTo(8, 28);
    ctx.lineTo(28, 28);
    outline(ctx, 4.5, '#ffffff');
  } },
  cat_basket_awake: { w: 170, h: 130, draw: (ctx) => catBasket(ctx, true) },
};
