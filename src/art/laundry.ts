/**
 * Prádelna: vlevo pračka s kulatým okénkem a nad ní polička s pracím práškem, uprostřed
 * žehlicí prkno, vpravo šňůra na prádlo, lavička na párování ponožek a košík s kočkou.
 * Rozměry a pozice tady musí sedět s rozmístěním v `src/data/rooms/laundry.json`
 * (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, face, gloss, hshade, outline, paint, poly, rand,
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
  washer: { x: 195, y: 506, w: 250, h: 300 },
  /** šuplík na prášek (vysunutý, plní se práškem) */
  drawer: { x: 129, y: 389, w: 100, h: 80 },
  shelf: { x: 61, y: 300, w: 270 },
  detergent: { x: 265, y: 250 },
  /** šňůra: konce na zdi, prověšení uprostřed */
  line: { x: 975, y: 300, w: 560, h: 200, ends: 24, sag: 30 },
  linePegs: [790, 905, 1020, 1135],
  /** žehlicí prkno: střed desky, šířka, výška desky (vidět trochu shora) */
  board: { x: 668, y: 566, w: 430, h: 96 },
  /** textura prkna se stojanem (úkol ji kreslí sám, po žehlení se sklapne): levý horní roh a rozměr */
  boardArt: { x: 448, y: 512, w: 440, h: 248 },
  /** sklapnuté prkno opřené naplocho o zeď mezi pračkou a oknem (střed textury); na zdi je jeho obrys */
  boardFolded: { x: 406, y: 404, w: 128, h: 420 },
  /** polička pod oknem: tam patří složená košile a žehlička (y = horní hrana desky) */
  wallShelf: { x: 616, y: 424, w: 224 },
  shirtFolded: { x: 560, y: 402, w: 100, h: 48 },
  ironRest: { x: 672, y: 421 },
  /** koš na prádlo vlevo před pračkou (střed textury; okraj koše `rim` px od horní hrany) */
  hamper: { x: 70, y: 694, w: 136, h: 150, rim: 24 },
  /** kulaté okénko na zdi */
  window: { x: 560, y: 230, r: 62 },
  /** lahvička aviváže na poličce nad pračkou: levý spodní roh (kolem něj se překotí) */
  bottle: { x: 91, y: 300, w: 44, h: 88 },
  /** sušicí kuličky na poličce (středy) */
  balls: [[181, 288], [195, 288], [209, 288]] as [number, number][],
  /** světlo na stropě: kde visí (x) a jak dlouhá je šňůra */
  lamp: { x: 1000, w: 110, h: 170 },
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
  // vnitřní stěna rámu kolem skla (dvířka jsou vypouklá, sklo je zapuštěné)
  ctx.beginPath();
  ctx.arc(c, c, WASHER_DRUM.r + 6, 0, Math.PI * 2);
  ctx.arc(c, c, WASHER_DRUM.r - 4, 0, Math.PI * 2, true);
  ctx.fillStyle = rshade(ctx, '#aebbc7', c - 10, c - 10, WASHER_DRUM.r + 6, -0.25);
  ctx.fill('evenodd');
  circle(ctx, c, c, WASHER_DRUM.r + 6);
  outline(ctx, 2.5);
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

/** Hrana dvířek (jejich tloušťka): tmavší prstenec, který vykoukne za pootevřenými dvířky. */
function washerDoorEdge(ctx: Ctx): void {
  const R = WASHER_DRUM.door / 2;
  ctx.beginPath();
  ctx.arc(R, R, R - 3, 0, Math.PI * 2);
  ctx.arc(R, R, WASHER_DRUM.r - 4, 0, Math.PI * 2, true);
  ctx.fillStyle = '#8d9cab';
  ctx.fill('evenodd');
  circle(ctx, R, R, R - 3);
  outline(ctx, 4.5);
  circle(ctx, R, R, WASHER_DRUM.r - 4);
  outline(ctx, 3);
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

type Garment = 'tshirt' | 'shorts' | 'dress' | 'scarf';

const GARMENT_COLOR: Record<Garment, string> = { tshirt: ORANGE, shorts: GREEN, dress: YELLOW, scarf: '#b68cf0' };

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
  } else if (kind === 'dress') {
    // šatičky: úzký živůtek s ramínky a široká nabíraná sukně
    ctx.moveTo(30, 8);
    ctx.lineTo(40, 8);
    ctx.quadraticCurveTo(50, 18, 60, 8);
    ctx.lineTo(70, 8);
    ctx.lineTo(68, 26);
    ctx.quadraticCurveTo(64, 34, 64, 44);
    ctx.lineTo(92, 86);
    ctx.quadraticCurveTo(84, 94, 74, 90);
    ctx.quadraticCurveTo(62, 96, 50, 91);
    ctx.quadraticCurveTo(38, 96, 26, 90);
    ctx.quadraticCurveTo(16, 94, 8, 86);
    ctx.lineTo(36, 44);
    ctx.quadraticCurveTo(36, 34, 32, 26);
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
  } else if (kind === 'dress') {
    // puntíky na sukni, srdíčko na živůtku a mašle v pase
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [x, y] of [[30, 72], [50, 64], [70, 72], [40, 82], [60, 82], [22, 84], [78, 84]] as const) {
      circle(ctx, x, y, 3.2);
      ctx.fill();
    }
    heart(ctx, 50, 28, 6.5);
    paint(ctx, PINK, { line: 2 });
    rrect(ctx, 35, 42, 30, 7, 3);
    paint(ctx, PINK, { line: 2.5 });
    for (const s of [-1, 1]) {
      poly(ctx, [[50, 45.5], [50 + s * 11, 39], [50 + s * 11, 53]], 2);
      paint(ctx, PINK, { line: 2.5 });
    }
    circle(ctx, 50, 45.5, 3.5);
    paint(ctx, darken(PINK, 0.1), { line: 2 });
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

/** Rozměr textury ležící ponožky a dvojice. */
export const SOCK = { w: 100, h: 64, pairW: 118, pairH: 84 } as const;

/**
 * Ponožka ležící naplocho: lýtko vodorovně (lem vlevo), pata vpravo nahoře, špička míří
 * dolů k nám. Je trochu zploštělá, ať je vidět, že leží (na zemi i na lavičce).
 */
function sockPath(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(8, 12);
  ctx.lineTo(62, 12);
  ctx.quadraticCurveTo(92, 10, 93, 32);
  ctx.quadraticCurveTo(95, 54, 80, 57);
  ctx.quadraticCurveTo(64, 60, 62, 46);
  ctx.quadraticCurveTo(60, 37, 50, 37);
  ctx.lineTo(8, 37);
  ctx.quadraticCurveTo(4, 24, 8, 12);
  ctx.closePath();
}

function sock(ctx: Ctx, color: string, pattern: number): void {
  softShadow(ctx, 50, 56, 44, 6, 0.2);
  sockPath(ctx);
  paint(ctx, vshade(ctx, color, 10, 58, 0.25), { line: 4 });
  clipped(ctx, sockPath.bind(null, ctx), () => {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    if (pattern === 0) {
      for (let x = 24; x < 62; x += 13) ctx.fillRect(x, 0, 5, 64);
    } else if (pattern === 1) {
      for (let y = 18; y < 60; y += 11) {
        for (let x = 22 + ((y / 11) % 2) * 6; x < 90; x += 12) {
          circle(ctx, x, y, 2.6);
          ctx.fill();
        }
      }
    } else {
      star(ctx, 38, 24, 9, 4);
      ctx.fill();
    }
    // lem a stín spodní poloviny (ponožka je měkká a leží)
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(0, 0, 18, 64);
    ctx.fillStyle = 'rgba(70,40,30,0.12)';
    ctx.fillRect(0, 30, 100, 34);
  });
  // špička a pata v tmavší barvě
  clipped(ctx, sockPath.bind(null, ctx), () => {
    ellipse(ctx, 80, 54, 16, 10);
    paint(ctx, darken(color, 0.15), { line: 2.5 });
    ellipse(ctx, 94, 20, 12, 12);
    paint(ctx, darken(color, 0.15), { line: 2.5 });
  });
  sockPath(ctx);
  outline(ctx, 4);
}

/** Spárované ponožky: dvě na sobě, jedna kousek posunutá. */
function sockPair(ctx: Ctx, color: string, pattern: number): void {
  ctx.save();
  ctx.translate(14, 20);
  sock(ctx, color, pattern);
  ctx.restore();
  ctx.save();
  ctx.translate(2, 8);
  ctx.rotate(-0.04);
  sock(ctx, color, pattern);
  ctx.restore();
  heart(ctx, 104, 14, 9);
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

/** Obrys košile zmenšený ke středu: záhyby nesmí přetahovat přes okraj. */
function shirtInner(ctx: Ctx): void {
  const { w, h } = LAUNDRY.shirt;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(0.9, 0.84);
  ctx.translate(-w / 2, -h / 2);
  shirtPath(ctx);
  ctx.restore();
}

/**
 * Zmačkaná vrstva přes košili: měkké stínované záhyby látky (tmavý stín a světlý hřbet),
 * jen uvnitř košile. Žehlička vrstvu stírá.
 */
function shirtDirt(ctx: Ctx): void {
  const { w, h } = LAUNDRY.shirt;
  clipped(ctx, () => shirtInner(ctx), () => {
    ctx.fillStyle = 'rgba(140,155,185,0.16)';
    ctx.fillRect(0, 0, w, h);
    const r = rand(88);
    ctx.lineCap = 'round';
    // záhyby rozložené po celé košili (mřížka s náhodným posunem)
    for (let gy = 0; gy < 3; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        const cx = w * (0.12 + gx * 0.19) + (r() - 0.5) * 18;
        const cy = h * (0.22 + gy * 0.28) + (r() - 0.5) * 14;
        const a = (r() - 0.5) * 1.1;
        const len = 18 + r() * 14;
        const bend = (r() - 0.5) * 16;
        const dx = Math.cos(a) * len;
        const dy = Math.sin(a) * len;
        const fold = (ox: number, oy: number) => {
          ctx.beginPath();
          ctx.moveTo(cx - dx + ox, cy - dy + oy);
          ctx.quadraticCurveTo(cx - dy * 0.3 + bend + ox, cy + dx * 0.3 + bend + oy, cx + dx + ox, cy + dy + oy);
        };
        // měkký stín záhybu: několik tahů od širokého a průhledného po úzký (stín je pod hřbetem)
        for (const [lw, al] of [[16, 0.06], [11, 0.08], [7, 0.1], [4, 0.12]] as const) {
          fold(0, 4);
          ctx.strokeStyle = `rgba(60,75,110,${al})`;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        // světlý hřbet záhybu (měkký)
        for (const [lw, al] of [[8, 0.18], [4, 0.3]] as const) {
          fold(0, -1);
          ctx.strokeStyle = `rgba(255,255,255,${al})`;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
      }
    }
  });
}

/** Vyžehlená košile složená na poličce: obdélník s límečkem a knoflíky, pruhy jako na košili. */
function shirtFolded(ctx: Ctx): void {
  const { w, h } = LAUNDRY.shirtFolded;
  softShadow(ctx, w / 2, h - 4, w / 2 - 6, 5, 0.22);
  const body = () => rrect(ctx, 6, 10, w - 12, h - 16, 8);
  body();
  paint(ctx, vshade(ctx, '#ffffff', 10, h - 6, 0.1), { line: 4 });
  clipped(ctx, body, () => {
    ctx.fillStyle = 'rgba(143,211,255,0.5)';
    for (let x = 4; x < w; x += 16) ctx.fillRect(x, 0, 6, h);
    // přeložený spodní díl
    ctx.fillStyle = 'rgba(70,85,115,0.12)';
    ctx.fillRect(0, h - 16, w, 10);
  });
  ctx.beginPath();
  ctx.moveTo(10, h - 16);
  ctx.lineTo(w - 10, h - 16);
  outline(ctx, 2.5);
  // límeček
  poly(ctx, [[w / 2 - 22, 8], [w / 2, 22], [w / 2 - 6, 26]], 2);
  paint(ctx, '#ffffff', { line: 3 });
  poly(ctx, [[w / 2 + 22, 8], [w / 2, 22], [w / 2 + 6, 26]], 2);
  paint(ctx, '#ffffff', { line: 3 });
  circle(ctx, w / 2, 30, 3);
  paint(ctx, PINK, { line: 1.5 });
  sparkleStar(ctx, w - 18, 18, 7);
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

// ---------- žehlicí prkno ----------

/** Žehlicí prkno se stojanem (textura `iron_board`, souřadnice v ní posunuté o `boardArt`). */
function ironBoard(ctx: Ctx): void {
  const L = LAUNDRY;
  ctx.translate(-L.boardArt.x, -L.boardArt.y);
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
}

/** Obrys desky sklapnutého prkna (na výšku, špičkou nahoru), v souřadnicích jeho textury. */
function foldedDeckPath(ctx: Ctx): void {
  const { w, h } = LAUNDRY.boardFolded;
  const l = 10;
  const r = w - 14;
  const bottom = h - 30;
  ctx.beginPath();
  ctx.moveTo((l + r) / 2, 8);
  ctx.bezierCurveTo(r - 18, 10, r - 4, 60, r - 2, 130);
  ctx.lineTo(r, bottom - 10);
  ctx.quadraticCurveTo(r, bottom, r - 10, bottom);
  ctx.lineTo(l + 10, bottom);
  ctx.quadraticCurveTo(l, bottom, l, bottom - 10);
  ctx.lineTo(l + 2, 130);
  ctx.bezierCurveTo(l + 4, 60, l + 18, 10, (l + r) / 2, 8);
  ctx.closePath();
}

/**
 * Sklapnuté prkno opřené naplocho o zeď: je vidět celá puntíkatá deska (špička nahoru),
 * pod ní složené nohy stojanu s nožičkami.
 */
function ironBoardFolded(ctx: Ctx): void {
  const { w, h } = LAUNDRY.boardFolded;
  softShadow(ctx, w / 2, h - 8, w / 2 - 4, 7, 0.3);
  const bottom = h - 30;
  // složené nohy: vykukují pod deskou a stojí na zemi
  for (const x of [34, w - 38]) {
    ctx.beginPath();
    ctx.moveTo(x, bottom - 40);
    ctx.lineTo(x, h - 12);
    outline(ctx, 12);
    ctx.beginPath();
    ctx.moveTo(x, bottom - 40);
    ctx.lineTo(x, h - 12);
    outline(ctx, 6, CHROME);
    rrect(ctx, x - 12, h - 16, 24, 9, 4);
    paint(ctx, '#8a8f9a', { line: 3 });
  }
  // tloušťka desky (vpravo) a deska
  ctx.save();
  ctx.translate(6, 3);
  foldedDeckPath(ctx);
  paint(ctx, '#7ab8d9', { line: 4.5 });
  ctx.restore();
  foldedDeckPath(ctx);
  paint(ctx, hshade(ctx, '#bfe9ff', 10, w - 14, 0.2), { line: 4.5 });
  clipped(ctx, () => foldedDeckPath(ctx), () => {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let y = 28; y < h; y += 22) {
      for (let x = 18 + ((y / 22) % 2 ? 11 : 0); x < w; x += 22) {
        circle(ctx, x, y, 3.5);
        ctx.fill();
      }
    }
    // stín ke spodku (deska je opřená o zeď)
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.5, 'rgba(60,80,110,0)');
    g.addColorStop(1, 'rgba(60,80,110,0.18)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  shine(ctx, 22, 60, 7, 150, 0.4);
}

/** Čárkovaný obrys sklapnutého prkna na zdi: tady prkno bydlí. */
function boardOutline(ctx: Ctx): void {
  const F = LAUNDRY.boardFolded;
  ctx.save();
  ctx.translate(F.x - F.w / 2, F.y - F.h / 2);
  foldedDeckPath(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fill();
  ctx.setLineDash([14, 10]);
  ctx.lineCap = 'round';
  foldedDeckPath(ctx);
  outline(ctx, 4, 'rgba(91,58,41,0.45)');
  ctx.restore();
}

// ---------- koš na prádlo ----------

/** Proutěné pletení uvnitř cesty `path`. */
function wicker(ctx: Ctx, path: () => void, y0: number, y1: number, w: number): void {
  clipped(ctx, path, () => {
    ctx.strokeStyle = 'rgba(120,70,30,0.45)';
    ctx.lineWidth = 3;
    for (let y = y0 + 10; y < y1; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(w / 2, y + 6, w, y);
      ctx.stroke();
    }
    for (let x = 6; x < w; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x + (x - w / 2) * 0.08, y1);
      ctx.stroke();
    }
  });
}

/** Koš na prádlo, zadní díl: vnitřek a zadní okraj (prádlo leží před ním). */
function hamper(ctx: Ctx): void {
  const { w, h, rim } = LAUNDRY.hamper;
  softShadow(ctx, w / 2, h - 8, w / 2 - 6, 9, 0.3);
  ellipse(ctx, w / 2, rim, w / 2 - 6, 15);
  paint(ctx, '#d9a066', { line: 4.5 });
  ellipse(ctx, w / 2, rim + 3, w / 2 - 16, 10);
  paint(ctx, '#7a4c26', { line: false });
}

/** Koš na prádlo, přední díl: proutěné tělo a přední okraj (přes prádlo, které z koše kouká). */
function hamperFront(ctx: Ctx): void {
  const { w, h, rim } = LAUNDRY.hamper;
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(10, rim);
    ctx.quadraticCurveTo(w / 2, rim + 30, w - 10, rim);
    ctx.lineTo(w - 18, h - 14);
    ctx.quadraticCurveTo(w / 2, h - 4, 18, h - 14);
    ctx.closePath();
  };
  body();
  paint(ctx, vshade(ctx, '#e8b77d', rim, h, 0.3), { line: 4.5 });
  wicker(ctx, body, rim, h, w);
  // přední okraj (obruba) a uška
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, rim);
  ctx.quadraticCurveTo(w / 2, rim + 30, w - 10, rim);
  outline(ctx, 14);
  ctx.beginPath();
  ctx.moveTo(10, rim);
  ctx.quadraticCurveTo(w / 2, rim + 30, w - 10, rim);
  outline(ctx, 8, '#d9a066');
  for (const x of [26, w - 26]) {
    rrect(ctx, x - 11, rim + 24, 22, 10, 5);
    paint(ctx, '#7a4c26', { line: 2.5 });
  }
  heart(ctx, w / 2, h - 46, 11);
  paint(ctx, PINK, { line: 2.5 });
}

// ---------- živé věci (LaundryLife) ----------

/** Lahvička aviváže se srdíčkem (spodek na spodku textury). */
function bottle(ctx: Ctx): void {
  const { w, h } = LAUNDRY.bottle;
  rrect(ctx, 4, 22, w - 8, h - 25, 10);
  paint(ctx, hshade(ctx, PINK, 4, w - 4, 0.3), { line: 4 });
  rrect(ctx, w / 2 - 8, 6, 16, 18, 4);
  paint(ctx, vshade(ctx, '#ffffff', 6, 24), { line: 3 });
  heart(ctx, w / 2, h - 34, 9);
  paint(ctx, '#ffffff', { line: 2 });
  shine(ctx, 8, 30, 6, 34, 0.45);
}

/** Loužička aviváže na poličce. */
function spill(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(6, 10);
  ctx.quadraticCurveTo(10, 2, 30, 3);
  ctx.quadraticCurveTo(44, 0, 56, 4);
  ctx.quadraticCurveTo(76, 4, 74, 11);
  ctx.quadraticCurveTo(70, 16, 48, 15);
  ctx.quadraticCurveTo(30, 17, 16, 15);
  ctx.quadraticCurveTo(4, 15, 6, 10);
  ctx.closePath();
  paint(ctx, 'rgba(255,143,177,0.9)', { line: 2.5 });
  ellipse(ctx, 30, 7, 9, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fill();
}

/** Růžová kapka aviváže. */
function pinkDrop(ctx: Ctx): void {
  ctx.translate(1, 1);
  ctx.beginPath();
  ctx.moveTo(7, 1);
  ctx.quadraticCurveTo(13, 14, 7, 20);
  ctx.quadraticCurveTo(1, 14, 7, 1);
  ctx.closePath();
  paint(ctx, PINK, { line: 2 });
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  circle(ctx, 5.5, 13, 1.8);
  ctx.fill();
}

/** Sušicí kulička. */
function ball(ctx: Ctx, color: string): void {
  circle(ctx, 11, 11, 9);
  paint(ctx, rshade(ctx, color, 11, 11, 9), { line: 3 });
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  for (const a of [0.4, 1.6, 2.8]) {
    ctx.beginPath();
    ctx.arc(11 + Math.cos(a) * 3, 11 + Math.sin(a) * 3, 3, a, a + 1.6);
    ctx.stroke();
  }
}

/** Sluníčko za okýnkem (s paprsky a úsměvem). */
function windowSun(ctx: Ctx): void {
  const c = 50;
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 10; i++) {
    ctx.rotate((Math.PI * 2) / 10);
    poly(ctx, [[-6, -30], [6, -30], [0, -46]], 2);
    paint(ctx, ORANGE, { line: 2.5 });
  }
  ctx.restore();
  circle(ctx, c, c, 28);
  paint(ctx, rshade(ctx, YELLOW, c, c, 28, 0.3), { line: 4 });
  face(ctx, c, c, 30, 'happy');
}

/** Blesk. */
function bolt(ctx: Ctx): void {
  poly(ctx, [[22, 2], [6, 34], [18, 34], [10, 62], [34, 24], [21, 24], [30, 2]], 1);
  paint(ctx, YELLOW, { line: 3.5 });
}

/** Světlo na stropě: šňůra, stínítko a žárovka (`on` = svítí). */
function ceilingLamp(ctx: Ctx, on: boolean): void {
  const { w, h } = LAUNDRY.lamp;
  const cx = w / 2;
  const shadeTop = h - 76;
  // šňůra začíná kousek pod hranou textury (nahoře je beztak strop)
  ctx.beginPath();
  ctx.moveTo(cx, 3);
  ctx.lineTo(cx, shadeTop);
  outline(ctx, 4);
  rrect(ctx, cx - 9, shadeTop - 8, 18, 14, 4);
  paint(ctx, '#8a8f9a', { line: 3 });
  // žárovka (pod stínítkem)
  circle(ctx, cx, h - 26, 16);
  if (on) {
    const g = ctx.createRadialGradient(cx, h - 26, 2, cx, h - 26, 16);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#ffe27a');
    paint(ctx, g, { line: 3 });
  } else {
    paint(ctx, rshade(ctx, '#f4f1e8', cx, h - 26, 16, 0.2), { line: 3 });
  }
  // stínítko: kopulka
  ctx.beginPath();
  ctx.moveTo(cx - 50, h - 30);
  ctx.quadraticCurveTo(cx - 46, shadeTop, cx, shadeTop);
  ctx.quadraticCurveTo(cx + 46, shadeTop, cx + 50, h - 30);
  ctx.closePath();
  paint(ctx, vshade(ctx, MINT, shadeTop, h - 30, 0.25), { line: 4.5 });
  rrect(ctx, cx - 52, h - 36, 104, 10, 5);
  paint(ctx, darken(MINT, 0.12), { line: 3.5 });
  gloss(ctx, cx - 22, shadeTop + 18, 10, 5, 0.6, -0.5);
}

/** Kužel světla pod lampou (měkký, průsvitný). */
function lampLight(ctx: Ctx): void {
  const w = 420;
  const h = 520;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 44, 0);
  ctx.lineTo(w / 2 + 44, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,236,150,0.55)');
  g.addColorStop(1, 'rgba(255,236,150,0)');
  ctx.fillStyle = g;
  ctx.fill();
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
    // dvě ouška (to vzadu trochu menší)
    for (const ear of [
      [[cx - 52, 58], [cx - 56, 34], [cx - 38, 46]],
      [[cx - 32, 45], [cx - 18, 30], [cx - 17, 52]],
    ] as [number, number][][]) {
      poly(ctx, ear, 2);
      paint(ctx, C, { line: 3.5 });
    }
    poly(ctx, [[cx - 50, 52], [cx - 52, 40], [cx - 42, 47]], 1);
    paint(ctx, '#ffc2d4', { line: false });
    poly(ctx, [[cx - 29, 46], [cx - 21, 37], [cx - 21, 50]], 1);
    paint(ctx, '#ffc2d4', { line: false });
    // hlavička přes kořínky oušek
    circle(ctx, cx - 34, 64, 19);
    paint(ctx, rshade(ctx, C, cx - 34, 64, 19, 0.2), { line: false });
    circle(ctx, cx - 34, 64, 20);
    outline(ctx, 4);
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
  ctx.translate(4, 18);
  ctx.scale(0.86, 0.86);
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

  // kulaté okénko (počasí za ním je živé, LaundryLife)
  const wx = L.window.x;
  const wy = L.window.y;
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
  // lahvička aviváže a sušicí kuličky jsou živé (LaundryLife), tady jen jejich stíny
  softShadow(ctx, L.bottle.x + 22, S.y + 1, 24, 3, 0.25);
  for (const [x] of L.balls) softShadow(ctx, x, S.y + 1, 9, 2.5, 0.25);

  // polička pod oknem: patří na ni složená košile a žehlička
  const P = L.wallShelf;
  for (const x of [P.x - P.w / 2 + 26, P.x + P.w / 2 - 26]) {
    poly(ctx, [[x - 7, P.y + 10], [x + 7, P.y + 10], [x + 2, P.y + 34], [x - 2, P.y + 34]], 2);
    paint(ctx, darken(WOOD, 0.1), { line: 3.5 });
  }
  rrect(ctx, P.x - P.w / 2, P.y, P.w, 14, 5);
  paint(ctx, vshade(ctx, WOOD, P.y, P.y + 14, 0.25), { line: 4.5 });

  // lišta a podlaha
  rrect(ctx, -10, L.floorSeam - 10, W + 20, 14, 4);
  paint(ctx, vshade(ctx, '#ffffff', L.floorSeam - 10, L.floorSeam + 4, 0.15), { line: 4 });
  tileFloor(ctx, L.floorSeam, '#e6f7f2', '#c9ece2');
  boardOutline(ctx);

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

const GARMENTS: Garment[] = ['tshirt', 'shorts', 'dress', 'scarf'];

export const LAUNDRY_ART: Record<string, ArtDef> = {
  room_laundry: { w: W, h: H, draw: laundry },
  washer: { w: LAUNDRY.washer.w, h: LAUNDRY.washer.h, draw: washer },
  washer_door: { w: WASHER_DRUM.door, h: WASHER_DRUM.door, draw: washerDoor },
  washer_door_edge: { w: WASHER_DRUM.door, h: WASHER_DRUM.door, draw: washerDoorEdge },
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
      [`sock_${k}`, { w: SOCK.w, h: SOCK.h, draw: (ctx: Ctx) => sock(ctx, c, i) }],
      [`sock_${k}_pair`, { w: SOCK.pairW, h: SOCK.pairH, draw: (ctx: Ctx) => sockPair(ctx, c, i) }],
    ]),
  ),
  sock_icon: { w: 110, h: 110, draw: sockIcon },
  shirt_iron: { w: LAUNDRY.shirt.w, h: LAUNDRY.shirt.h, draw: (ctx) => shirt(ctx, false) },
  shirt_iron_clean: { w: LAUNDRY.shirt.w, h: LAUNDRY.shirt.h, draw: (ctx) => shirt(ctx, true) },
  shirt_iron_dirt: { w: LAUNDRY.shirt.w, h: LAUNDRY.shirt.h, draw: shirtDirt },
  iron: { w: 112, h: 84, draw: iron },
  shirt_folded: { w: LAUNDRY.shirtFolded.w, h: LAUNDRY.shirtFolded.h, draw: shirtFolded },
  iron_board: { w: LAUNDRY.boardArt.w, h: LAUNDRY.boardArt.h, draw: ironBoard },
  iron_board_folded: { w: LAUNDRY.boardFolded.w, h: LAUNDRY.boardFolded.h, draw: ironBoardFolded },
  hamper: { w: LAUNDRY.hamper.w, h: LAUNDRY.hamper.h, draw: hamper },
  hamper_front: { w: LAUNDRY.hamper.w, h: LAUNDRY.hamper.h, draw: hamperFront },
  l_bottle: { w: LAUNDRY.bottle.w, h: LAUNDRY.bottle.h, draw: bottle },
  l_spill: { w: 80, h: 18, draw: spill },
  l_drop: { w: 16, h: 24, draw: pinkDrop },
  ...Object.fromEntries(
    (['mint', 'yellow', 'sky'] as const).map((k, i) => [`l_ball_${k}`, { w: 22, h: 22, draw: (ctx: Ctx) => ball(ctx, [MINT, YELLOW, SKY][i]) }]),
  ),
  lw_sun: { w: 100, h: 100, draw: windowSun },
  lw_bolt: { w: 40, h: 64, draw: bolt },
  lw_lamp: { w: LAUNDRY.lamp.w, h: LAUNDRY.lamp.h, draw: (ctx) => ceilingLamp(ctx, false) },
  lw_lamp_on: { w: LAUNDRY.lamp.w, h: LAUNDRY.lamp.h, draw: (ctx) => ceilingLamp(ctx, true) },
  lw_light: { w: 420, h: 520, draw: lampLight },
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
