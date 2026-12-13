/**
 * Koupelna: vlevo vana na nožičkách s kohoutkem na zdi, uprostřed umyvadlo pod kulatým
 * zrcadlem, vpravo polička s kelímkem na kartáčky, věšák na ručníky a záchod.
 * Rozměry a pozice tady musí sedět s rozmístěním v `src/data/rooms/bathroom.json`
 * (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, gloss, hshade, lighten, outline, paint, poly, rand,
  rrect, rshade, shine, softShadow, vshade,
} from './paint';
import { heart, sparkleStar } from './objects';
import { tileFloor, wallTiles } from './room';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

const ENAMEL = '#fbfdff';
const CHROME = '#c9d6e0';
const PINK = '#ff8fb1';
const MINT = '#7fd8c3';
const SKY = '#6fb8f0';
const GOLD = '#f2c14e';

/** Rozvržení koupelny v návrhových souřadnicích 1280×800 (středy objektů). */
export const BATHROOM = {
  floorSeam: 560,
  /** horní hrana obkladu */
  tileTop: 300,
  /** vana (přední stěna je cíl pro kachničky, voda leží za ní) */
  tub: { x: 300, y: 590, w: 520, h: 230 },
  /** otvor vany v textuře `bathtub`: tady je vidět vnitřek a stoupá voda */
  tubHole: { x: 36, y: 30, w: 448, h: 56 },
  /** kohoutek nad vanou (střed kolečka) a kde z něj teče voda (posun od středu) */
  tap: { x: 118, y: 432, w: 130, h: 110 },
  spout: { dx: 51, dy: 47 },
  sink: { x: 700, y: 522, w: 250, h: 250 },
  /** kde je na umyvadle zubní pasta (elipsa jako zlomky textury) */
  sinkArea: { cx: 0.5, cy: 0.25, rx: 0.4, ry: 0.15 },
  mirror: { x: 700, y: 256, r: 92 },
  /** skleněná polička vpravo od zrcadla (levý horní roh, šířka) */
  shelf: { x: 836, y: 404, w: 150 },
  mug: { x: 884, y: 356, w: 90, h: 100 },
  /** věšák na ručníky: střed cíle, kolíčky a kde končí jejich špička */
  rail: { x: 1110, y: 392, w: 240, h: 200, pegs: [1040, 1110, 1180], tip: 322 },
  toilet: { x: 1160, y: 628, w: 180, h: 240 },
} as const;

/** Ručník na kolíčku: rozměr textury a kde je poutko (to visí na špičce kolíčku). */
export const TOWEL_HANG = { w: 84, h: 168, loop: { x: 42, y: 10 } } as const;

/** Kelímek na kartáčky: horní hrana přední stěny jako zlomek výšky (BoxTarget). */
export const MUG_RIM = 0.3;

// ---------- vana ----------

/** Obrys vnějšího okraje vany a otvoru (otvor je průhledný, je v něm vidět voda). */
function tubRim(ctx: Ctx): void {
  const o = BATHROOM.tubHole;
  rrect(ctx, 6, 14, 508, 82, 40);
  rrect(ctx, o.x, o.y, o.w, o.h, 28);
}

function bathtub(ctx: Ctx): void {
  const { w } = BATHROOM.tub;
  softShadow(ctx, w / 2, 214, 220, 12, 0.3);
  // nožičky
  for (const x of [78, 442]) {
    ctx.beginPath();
    ctx.moveTo(x - 16, 190);
    ctx.quadraticCurveTo(x - 22, 214, x - 12, 222);
    ctx.lineTo(x + 12, 222);
    ctx.quadraticCurveTo(x + 22, 214, x + 16, 190);
    ctx.closePath();
    paint(ctx, vshade(ctx, GOLD, 190, 222, 0.3), { line: 4 });
    ellipse(ctx, x, 222, 16, 5);
    paint(ctx, darken(GOLD, 0.15), { line: 3 });
  }
  // přední stěna: bříško vany
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(14, 58);
    ctx.lineTo(506, 58);
    ctx.bezierCurveTo(504, 140, 486, 202, 430, 206);
    ctx.lineTo(90, 206);
    ctx.bezierCurveTo(34, 202, 16, 140, 14, 58);
    ctx.closePath();
  };
  body();
  paint(ctx, vshade(ctx, ENAMEL, 58, 206, 0.12), { line: 5 });
  clipped(ctx, body, () => {
    // růžový pruh s puntíky a srdíčkem
    ctx.fillStyle = vshade(ctx, PINK, 112, 140, 0.2);
    ctx.fillRect(0, 112, w, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let x = 30; x < w; x += 34) {
      circle(ctx, x, 126, 4);
      ctx.fill();
    }
    // stín na spodku
    const g = ctx.createLinearGradient(0, 150, 0, 206);
    g.addColorStop(0, 'rgba(120,140,170,0)');
    g.addColorStop(1, 'rgba(120,140,170,0.3)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 150, w, 60);
    // odlesk
    shine(ctx, 40, 72, 14, 96, 0.6);
  });
  heart(ctx, w / 2, 168, 14);
  paint(ctx, PINK, { line: 3 });
  // okraj vany (prstenec kolem otvoru)
  ctx.save();
  tubRim(ctx);
  ctx.fillStyle = vshade(ctx, ENAMEL, 14, 96, 0.18);
  ctx.fill('evenodd');
  ctx.restore();
  const o = BATHROOM.tubHole;
  // otvor je průhledný: za ním je vnitřek vany (pozadí) a voda s kachničkami
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  rrect(ctx, o.x, o.y, o.w, o.h, 28);
  ctx.fillStyle = '#000';
  ctx.fill();
  ctx.restore();
  rrect(ctx, 6, 14, 508, 82, 40);
  outline(ctx, 5);
  rrect(ctx, o.x, o.y, o.w, o.h, 28);
  outline(ctx, 4, '#8aa0b4');
  shine(ctx, 60, 19, 200, 5, 0.9);
}

/** Vnitřek vany (kreslí se do pozadí za přední stěnu, vidět je otvorem). */
function tubInside(ctx: Ctx): void {
  const T = BATHROOM.tub;
  const o = BATHROOM.tubHole;
  const x = T.x - T.w / 2 + o.x;
  const y = T.y - T.h / 2 + o.y;
  rrect(ctx, x - 4, y - 4, o.w + 8, o.h + 12, 30);
  const g = ctx.createLinearGradient(0, y, 0, y + o.h);
  g.addColorStop(0, '#9fb4c7');
  g.addColorStop(0.55, '#d3e0ec');
  g.addColorStop(1, '#eef4f9');
  ctx.fillStyle = g;
  ctx.fill();
  // výpusť
  ellipse(ctx, x + 70, y + o.h - 14, 12, 4);
  paint(ctx, CHROME, { line: 2, stroke: '#6f8394' });
}

/** Voda ve vaně (rozměr otvoru). `full` = s pěnou navrchu. */
function bathWater(ctx: Ctx, full: boolean): void {
  const { w, h } = BATHROOM.tubHole;
  const shape = () => rrect(ctx, 2, 2, w - 4, h - 4, 26);
  shape();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(140,215,250,0.95)');
  g.addColorStop(1, 'rgba(70,160,225,0.95)');
  ctx.fillStyle = g;
  ctx.fill();
  clipped(ctx, shape, () => {
    // vlnky
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [x, y, l] of [[60, 20, 60], [200, 34, 80], [330, 18, 50], [120, 44, 40]] as const) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + l / 4, y - 5, x + l / 2, y);
      ctx.quadraticCurveTo(x + (3 * l) / 4, y + 5, x + l, y);
      ctx.stroke();
    }
    if (!full) return;
    // pěna: shluky bublinek po celé hladině
    const r = rand(31);
    for (let i = 0; i < 46; i++) {
      const x = 14 + r() * (w - 28);
      const y = 8 + r() * 26;
      const rr = 6 + r() * 9;
      circle(ctx, x, y, rr);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,190,230,0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      circle(ctx, x - rr * 0.35, y - rr * 0.35, rr * 0.25);
      ctx.fillStyle = 'rgba(200,230,255,0.9)';
      ctx.fill();
    }
  });
}

/** Kohoutek na zdi: růžice a zahnutá hubice (kolečko je samostatný díl `bath_knob`). */
function bathTap(ctx: Ctx): void {
  const cx = 65;
  const cy = 55;
  // hubice: trubka doprava a dolů
  ctx.beginPath();
  ctx.moveTo(cx, cy + 6);
  ctx.lineTo(100, cy + 6);
  ctx.quadraticCurveTo(116, cy + 6, 116, cy + 24);
  ctx.lineTo(116, 98);
  outline(ctx, 22);
  ctx.beginPath();
  ctx.moveTo(cx, cy + 6);
  ctx.lineTo(100, cy + 6);
  ctx.quadraticCurveTo(116, cy + 6, 116, cy + 24);
  ctx.lineTo(116, 98);
  ctx.strokeStyle = CHROME;
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 8, cy + 2);
  ctx.lineTo(98, cy + 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.stroke();
  rrect(ctx, 104, 92, 24, 12, 4);
  paint(ctx, vshade(ctx, CHROME, 92, 104, 0.3), { line: 3.5 });
  // růžice na zdi
  circle(ctx, cx, cy, 38);
  paint(ctx, rshade(ctx, CHROME, cx, cy, 38, 0.35), { line: 4.5 });
  circle(ctx, cx, cy, 30);
  outline(ctx, 2, 'rgba(91,58,41,0.4)');
}

/** Proud vody z kohoutku do vany (nahoře ústí, dole šplouchnutí). */
function bathStream(ctx: Ctx): void {
  const g = ctx.createLinearGradient(6, 0, 22, 0);
  g.addColorStop(0, 'rgba(90,169,230,0.8)');
  g.addColorStop(0.45, 'rgba(200,235,255,0.95)');
  g.addColorStop(1, 'rgba(90,169,230,0.8)');
  ctx.beginPath();
  ctx.moveTo(9, 2);
  ctx.lineTo(19, 2);
  ctx.quadraticCurveTo(21, 30, 22, 56);
  ctx.lineTo(6, 56);
  ctx.quadraticCurveTo(7, 30, 9, 2);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(61,125,216,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  shine(ctx, 11, 6, 2.5, 44, 0.8);
  // šplouchnutí
  for (const [x, y, r] of [[4, 58, 3.5], [24, 58, 3.5], [14, 62, 4], [8, 52, 2.5], [21, 51, 2.5]] as const) {
    circle(ctx, x, y, r);
    ctx.fillStyle = 'rgba(200,235,255,0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(61,125,216,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

/** Kolečko kohoutku (otočí se, když se drží): kříž s modrou tečkou. */
function bathKnob(ctx: Ctx): void {
  const c = 32;
  for (const a of [0, Math.PI / 2]) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(a);
    rrect(ctx, -28, -8, 56, 16, 8);
    paint(ctx, hshade(ctx, CHROME, -28, 28, 0.35), { line: 4 });
    ctx.restore();
  }
  circle(ctx, c, c, 13);
  paint(ctx, rshade(ctx, '#ffffff', c, c, 13, 0.2), { line: 4 });
  circle(ctx, c, c, 6);
  paint(ctx, SKY, { line: false });
}

/** Gumová kachnička zboku (zobáček doprava). */
function duck(ctx: Ctx, color: string): void {
  softShadow(ctx, 38, 64, 28, 5, 0.25);
  // tělo
  ctx.beginPath();
  ctx.moveTo(8, 38);
  ctx.quadraticCurveTo(4, 62, 30, 62);
  ctx.lineTo(54, 62);
  ctx.quadraticCurveTo(72, 60, 70, 42);
  ctx.quadraticCurveTo(60, 46, 50, 40);
  ctx.quadraticCurveTo(26, 30, 8, 38);
  ctx.closePath();
  paint(ctx, rshade(ctx, color, 34, 46, 34, 0.3), { line: 4.5 });
  // křidélko
  ctx.beginPath();
  ctx.moveTo(22, 44);
  ctx.quadraticCurveTo(34, 38, 44, 46);
  ctx.quadraticCurveTo(34, 56, 22, 44);
  ctx.closePath();
  paint(ctx, darken(color, 0.12), { line: 3 });
  // ocásek
  poly(ctx, [[8, 38], [2, 26], [16, 34]], 2);
  paint(ctx, color, { line: 3.5 });
  // hlava
  circle(ctx, 50, 24, 17);
  paint(ctx, rshade(ctx, color, 50, 24, 17, 0.3), { line: 4.5 });
  // zobáček
  ctx.beginPath();
  ctx.moveTo(62, 24);
  ctx.quadraticCurveTo(76, 20, 76, 28);
  ctx.quadraticCurveTo(72, 34, 62, 31);
  ctx.closePath();
  paint(ctx, '#ff9f43', { line: 3.5 });
  circle(ctx, 54, 20, 3.6);
  ctx.fillStyle = '#5b3a29';
  ctx.fill();
  circle(ctx, 55, 19, 1.3);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ellipse(ctx, 49, 29, 4, 2.5);
  ctx.fillStyle = 'rgba(255,120,130,0.6)';
  ctx.fill();
  gloss(ctx, 44, 15, 6, 3, 0.6, -0.4);
}

// ---------- kartáčky a kelímek ----------

/** Kartáček na zuby nastojato (štětiny nahoře). */
function toothbrush(ctx: Ctx, color: string): void {
  const cx = 17;
  // rukojeť
  ctx.beginPath();
  ctx.moveTo(cx - 6, 40);
  ctx.quadraticCurveTo(cx - 9, 90, cx - 7, 132);
  ctx.quadraticCurveTo(cx, 138, cx + 7, 132);
  ctx.quadraticCurveTo(cx + 9, 90, cx + 6, 40);
  ctx.closePath();
  paint(ctx, hshade(ctx, color, cx - 9, cx + 9, 0.35), { line: 4 });
  rrect(ctx, cx - 4, 70, 8, 34, 4);
  paint(ctx, lighten(color, 0.5), { line: false });
  // hlavička
  rrect(ctx, cx - 7, 6, 14, 40, 6);
  paint(ctx, vshade(ctx, color, 6, 46, 0.3), { line: 4 });
  // štětiny
  for (let i = 0; i < 4; i++) {
    rrect(ctx, cx - 14, 9 + i * 8, 11, 6, 3);
    paint(ctx, i % 2 ? '#ffffff' : '#a6dcff', { line: 2 });
  }
  shine(ctx, cx + 1, 54, 2.5, 60, 0.6);
}

/** Pasta na zuby: tuba nastojato, víčkem dolů. */
function toothpaste(ctx: Ctx): void {
  const cx = 22;
  // tuba se zmáčknutým koncem nahoře
  ctx.beginPath();
  ctx.moveTo(cx - 17, 10);
  ctx.lineTo(cx + 17, 10);
  ctx.lineTo(cx + 15, 100);
  ctx.quadraticCurveTo(cx + 12, 108, cx + 6, 110);
  ctx.lineTo(cx - 6, 110);
  ctx.quadraticCurveTo(cx - 12, 108, cx - 15, 100);
  ctx.closePath();
  paint(ctx, hshade(ctx, '#ffffff', cx - 17, cx + 17, 0.15), { line: 4 });
  rrect(ctx, cx - 19, 4, 38, 10, 3);
  paint(ctx, vshade(ctx, '#e8eef4', 4, 14), { line: 3.5 });
  clipped(ctx, () => rrect(ctx, cx - 17, 14, 34, 96, 4), () => {
    ctx.fillStyle = SKY;
    ctx.fillRect(0, 40, 44, 26);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(0, 70, 44, 6);
  });
  sparkleStar(ctx, cx, 53, 8);
  // víčko
  rrect(ctx, cx - 9, 108, 18, 18, 5);
  paint(ctx, vshade(ctx, MINT, 108, 126, 0.3), { line: 4 });
}

/** Kelímek na kartáčky. `front` = přední stěna (kartáčky jsou za ní), `inside` = zadní stěna a dno. */
function toothmug(ctx: Ctx, part: 'front' | 'inside'): void {
  const { w, h } = BATHROOM.mug;
  const rim = h * MUG_RIM;
  const cx = w / 2;
  if (part === 'inside') {
    ellipse(ctx, cx, rim, 34, 10);
    paint(ctx, vshade(ctx, darken(MINT, 0.35), rim - 10, rim + 10, 0.2), { line: 4 });
    return;
  }
  softShadow(ctx, cx, h - 6, 36, 5, 0.25);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 36, rim);
    ctx.quadraticCurveTo(cx, rim + 12, cx + 36, rim);
    ctx.lineTo(cx + 30, h - 10);
    ctx.quadraticCurveTo(cx, h - 2, cx - 30, h - 10);
    ctx.closePath();
  };
  body();
  paint(ctx, hshade(ctx, MINT, cx - 36, cx + 36, 0.3), { line: 4.5 });
  clipped(ctx, body, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [x, y] of [[cx - 16, rim + 26], [cx + 10, rim + 40], [cx - 4, rim + 56], [cx + 20, rim + 20]] as const) {
      circle(ctx, x, y, 5);
      ctx.fill();
    }
  });
  // přední hrana okraje
  ctx.beginPath();
  ctx.moveTo(cx - 36, rim);
  ctx.quadraticCurveTo(cx, rim + 12, cx + 36, rim);
  outline(ctx, 6, lighten(MINT, 0.4));
  ctx.beginPath();
  ctx.moveTo(cx - 36, rim);
  ctx.quadraticCurveTo(cx, rim + 12, cx + 36, rim);
  outline(ctx, 2.5);
  shine(ctx, cx - 26, rim + 14, 6, 34, 0.55);
}

/** Ikona: kelímek se třemi kartáčky. */
function mugIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(55, 64);
  ctx.scale(0.85, 0.85);
  ctx.translate(-55, -60);
  ctx.translate(10, 4);
  for (const [dx, a, c] of [[-14, -0.25, PINK], [0, 0, SKY], [14, 0.25, '#7cc96b']] as const) {
    ctx.save();
    ctx.translate(45 + dx, 70);
    ctx.rotate(a);
    ctx.translate(-17, -78);
    ctx.scale(1, 0.75);
    toothbrush(ctx, c);
    ctx.restore();
  }
  ctx.translate(0, 10);
  toothmug(ctx, 'front');
  ctx.restore();
}

// ---------- ručníky ----------

function towelPattern(ctx: Ctx, color: string, w: number, top: number, bottom: number): void {
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(0, bottom - 30, w, 6);
  ctx.fillRect(0, bottom - 20, w, 3);
  ctx.fillStyle = darken(color, 0.1);
  ctx.fillRect(0, top, w, 5);
}

/** Ručník visící za poutko na kolíčku. */
function towelHang(ctx: Ctx, color: string): void {
  const { w, h, loop } = TOWEL_HANG;
  softShadow(ctx, w / 2, h - 8, 30, 5, 0.15);
  // poutko
  ctx.beginPath();
  ctx.ellipse(loop.x, loop.y + 4, 7, 9, 0, 0, Math.PI * 2);
  outline(ctx, 7);
  ctx.beginPath();
  ctx.ellipse(loop.x, loop.y + 4, 7, 9, 0, 0, Math.PI * 2);
  outline(ctx, 3.5, darken(color, 0.15));
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(14, 18);
    ctx.quadraticCurveTo(w / 2, 12, w - 14, 18);
    ctx.quadraticCurveTo(w - 6, 90, w - 10, h - 14);
    ctx.quadraticCurveTo(w / 2, h - 6, 10, h - 14);
    ctx.quadraticCurveTo(6, 90, 14, 18);
    ctx.closePath();
  };
  shape();
  paint(ctx, hshade(ctx, color, 6, w - 6, 0.2), { line: 4.5 });
  clipped(ctx, shape, () => {
    towelPattern(ctx, color, w, 18, h - 10);
    // záhyby
    ctx.strokeStyle = darken(color, 0.12);
    ctx.lineWidth = 2.5;
    for (const x of [30, 52]) {
      ctx.beginPath();
      ctx.moveTo(x, 30);
      ctx.quadraticCurveTo(x + 4, 90, x - 2, h - 40);
      ctx.stroke();
    }
  });
}

/** Zmačkaný ručník na zemi. */
function towelHeap(ctx: Ctx, color: string): void {
  softShadow(ctx, 56, 62, 50, 7, 0.25);
  const r = rand(color.length * 7 + 3);
  blob(ctx, 56, 40, 44, r, 9, 0.25);
  ctx.save();
  ctx.translate(56, 40);
  ctx.scale(1, 0.55);
  ctx.translate(-56, -40);
  blob(ctx, 56, 40, 50, r, 9, 0.22);
  ctx.restore();
  paint(ctx, rshade(ctx, color, 56, 36, 50, 0.25), { line: 4.5 });
  // záhyby a proužek
  ctx.strokeStyle = darken(color, 0.15);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[22, 34, 48, 44], [60, 26, 84, 40], [40, 52, 72, 50]] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 8, x1, y1);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(18, 46);
  ctx.quadraticCurveTo(56, 60, 94, 44);
  ctx.stroke();
}

/** Věšák: lišta se třemi kolíčky (ručníky na nich visí, rozměr = cíl). */
function towelRail(ctx: Ctx): void {
  const R = BATHROOM.rail;
  const left = R.x - R.w / 2;
  const top = R.y - R.h / 2;
  softShadow(ctx, R.w / 2, 32, R.w / 2 - 10, 6, 0.2);
  rrect(ctx, 8, 6, R.w - 16, 22, 9);
  paint(ctx, vshade(ctx, '#f3a6c0', 6, 28, 0.25), { line: 4 });
  shine(ctx, 18, 10, R.w - 60, 3, 0.5);
  for (const px of R.pegs) {
    const x = px - left;
    const tip = R.tip - top;
    rrect(ctx, x - 6, 20, 12, tip - 18, 6);
    paint(ctx, hshade(ctx, '#ffffff', x - 6, x + 6, 0.2), { line: 3.5 });
    circle(ctx, x, tip, 8);
    paint(ctx, rshade(ctx, GOLD, x, tip, 8, 0.3), { line: 3.5 });
  }
}

// ---------- umyvadlo ----------

function sink(ctx: Ctx, clean: boolean): void {
  const S = BATHROOM.sink;
  const cx = S.w / 2;
  softShadow(ctx, cx, S.h - 8, 60, 8, 0.3);
  // noha
  ctx.beginPath();
  ctx.moveTo(cx - 30, 120);
  ctx.quadraticCurveTo(cx - 20, 190, cx - 40, S.h - 10);
  ctx.lineTo(cx + 40, S.h - 10);
  ctx.quadraticCurveTo(cx + 20, 190, cx + 30, 120);
  ctx.closePath();
  paint(ctx, hshade(ctx, ENAMEL, cx - 40, cx + 40, 0.18), { line: 4.5 });
  // mísa zepředu
  ctx.beginPath();
  ctx.moveTo(12, 62);
  ctx.quadraticCurveTo(18, 136, cx, 140);
  ctx.quadraticCurveTo(S.w - 18, 136, S.w - 12, 62);
  ctx.closePath();
  paint(ctx, vshade(ctx, ENAMEL, 62, 140, 0.16), { line: 5 });
  clipped(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(12, 62);
    ctx.quadraticCurveTo(18, 136, cx, 140);
    ctx.quadraticCurveTo(S.w - 18, 136, S.w - 12, 62);
    ctx.closePath();
  }, () => {
    ctx.fillStyle = vshade(ctx, MINT, 96, 108, 0.2);
    ctx.fillRect(0, 96, S.w, 10);
  });
  // okraj a vnitřek mísy
  ellipse(ctx, cx, 62, cx - 10, 36);
  paint(ctx, vshade(ctx, ENAMEL, 26, 98, 0.12), { line: 5 });
  ellipse(ctx, cx, 66, cx - 32, 24);
  const g = ctx.createLinearGradient(0, 42, 0, 90);
  g.addColorStop(0, '#b6c8d8');
  g.addColorStop(1, '#eef4f9');
  paint(ctx, g, { line: 3, stroke: '#8aa0b4' });
  ellipse(ctx, cx, 74, 9, 4);
  paint(ctx, CHROME, { line: 2, stroke: '#6f8394' });
  // baterie vzadu
  rrect(ctx, cx - 9, 16, 18, 30, 6);
  paint(ctx, hshade(ctx, CHROME, cx - 9, cx + 9, 0.35), { line: 4 });
  rrect(ctx, cx - 8, 14, 40, 12, 6);
  paint(ctx, vshade(ctx, CHROME, 14, 26, 0.3), { line: 4 });
  for (const [x, c] of [[cx - 32, '#ff6b6b'], [cx + 32, SKY]] as const) {
    circle(ctx, x, 34, 10);
    paint(ctx, rshade(ctx, c, x, 34, 10, 0.35), { line: 3.5 });
  }
  shine(ctx, 34, 40, 50, 4, 0.7);
  if (clean) {
    sparkleStar(ctx, 64, 56, 10);
    sparkleStar(ctx, 186, 68, 8);
    sparkleStar(ctx, cx + 20, 120, 7);
  }
}

/** Zubní pasta a mýdlo na umyvadle: tři výřezy (poloměr ~28 px) jako `grime`. */
function paste(ctx: Ctx): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 1) proužkovaná "housenka" pasty
  const worm = (cx: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - 20, 38);
    ctx.bezierCurveTo(cx - 14, 16, cx - 2, 46, cx + 6, 26);
    ctx.quadraticCurveTo(cx + 12, 14, cx + 20, 30);
  };
  worm(32);
  outline(ctx, 18, '#6fa8c8');
  worm(32);
  outline(ctx, 13, '#ffffff');
  worm(32);
  outline(ctx, 3, '#ff6b6b');
  // 2) kapka mátového gelu s bublinkou
  blob(ctx, 96, 34, 22, rand(302), 9, 0.3);
  paint(ctx, rshade(ctx, '#8be0c9', 96, 34, 22, 0.35), { line: 3, stroke: '#3f9c86' });
  circle(ctx, 90, 28, 5);
  paint(ctx, 'rgba(255,255,255,0.85)', { line: false });
  // 3) mýdlová pěna: shluk bublinek
  const r = rand(303);
  for (let i = 0; i < 9; i++) {
    const x = 160 - 16 + r() * 32;
    const y = 32 - 14 + r() * 28;
    const rr = 6 + r() * 6;
    circle(ctx, x, y, rr);
    paint(ctx, 'rgba(255,255,255,0.95)', { line: 2, stroke: '#7ab3d6' });
    circle(ctx, x - rr * 0.35, y - rr * 0.35, rr * 0.25);
    paint(ctx, '#cdeaff', { line: false });
  }
}

// ---------- záchod ----------

/** Záchod s nádržkou a tlačítkem na spláchnutí. `pressed` = tlačítko zmáčknuté. */
function toilet(ctx: Ctx): void {
  const T = BATHROOM.toilet;
  const cx = T.w / 2;
  softShadow(ctx, cx, T.h - 8, 70, 9, 0.3);
  // nádržka
  rrect(ctx, cx - 62, 8, 124, 92, 18);
  paint(ctx, vshade(ctx, ENAMEL, 8, 100, 0.12), { line: 5 });
  rrect(ctx, cx - 68, 4, 136, 18, 9);
  paint(ctx, vshade(ctx, ENAMEL, 4, 22, 0.15), { line: 4.5 });
  // tlačítko
  ellipse(ctx, cx, 13, 18, 5);
  paint(ctx, vshade(ctx, CHROME, 8, 18, 0.3), { line: 3 });
  heart(ctx, cx, 62, 12);
  paint(ctx, PINK, { line: 3 });
  // noha
  ctx.beginPath();
  ctx.moveTo(cx - 40, 150);
  ctx.quadraticCurveTo(cx - 30, 200, cx - 46, T.h - 12);
  ctx.lineTo(cx + 46, T.h - 12);
  ctx.quadraticCurveTo(cx + 30, 200, cx + 40, 150);
  ctx.closePath();
  paint(ctx, hshade(ctx, ENAMEL, cx - 46, cx + 46, 0.16), { line: 4.5 });
  // mísa se zavřeným prkýnkem
  ctx.beginPath();
  ctx.moveTo(cx - 80, 116);
  ctx.quadraticCurveTo(cx - 74, 176, cx, 178);
  ctx.quadraticCurveTo(cx + 74, 176, cx + 80, 116);
  ctx.closePath();
  paint(ctx, vshade(ctx, ENAMEL, 116, 178, 0.15), { line: 5 });
  ellipse(ctx, cx, 112, 84, 22);
  paint(ctx, vshade(ctx, '#bfe9ff', 90, 134, 0.2), { line: 5 });
  ellipse(ctx, cx, 108, 66, 13);
  paint(ctx, lighten('#bfe9ff', 0.3), { line: 3, stroke: '#7ab3d6' });
  shine(ctx, cx - 50, 100, 30, 4, 0.7);
  shine(ctx, cx - 60, 32, 10, 46, 0.5);
}

/** Tlačítko splachování (samostatně, ať se dá zmáčknout). */
function flushButton(ctx: Ctx): void {
  ellipse(ctx, 22, 9, 18, 6);
  paint(ctx, vshade(ctx, '#e3edf5', 3, 15, 0.35), { line: 3 });
  shine(ctx, 12, 5, 14, 2.5, 0.8);
}

// ---------- ikony ----------

function bathIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(0, 26);
  ctx.scale(110 / 520, 110 / 520);
  const o = BATHROOM.tubHole;
  bathtub(ctx);
  ctx.save();
  ctx.translate(o.x, o.y);
  bathWater(ctx, true);
  ctx.restore();
  ctx.restore();
  // kapky z kohoutku
  for (const [x, y, r] of [[30, 14, 6], [44, 6, 4.5], [58, 16, 5]] as const) {
    circle(ctx, x, y, r);
    paint(ctx, rshade(ctx, SKY, x, y, r, 0.35), { line: 2.5 });
  }
}

// ---------- pozadí ----------

/** Kulaté okno s mléčným sklem a bublinkami. */
function frostedWindow(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  };
  shape();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#e9f6ff');
  g.addColorStop(1, '#bfe2f7');
  paint(ctx, g, { line: false });
  clipped(ctx, shape, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (const [bx, by, r] of [[0.3, 0.4, 10], [0.6, 0.3, 14], [0.75, 0.65, 8], [0.4, 0.75, 12]] as const) {
      circle(ctx, x + w * bx, y + h * by, r);
      ctx.fill();
    }
  });
  shape();
  outline(ctx, 14);
  shape();
  outline(ctx, 8, '#ffffff');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 4);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h * 0.55);
  ctx.lineTo(x + w, y + h * 0.55);
  ctx.stroke();
  rrect(ctx, x - 14, y + h, w + 28, 14, 5);
  paint(ctx, vshade(ctx, '#ffffff', y + h, y + h + 14, 0.15), { line: 4 });
  // kytička na parapetu
  rrect(ctx, x + w - 50, y + h - 26, 32, 26, 5);
  paint(ctx, vshade(ctx, PINK, y + h - 26, y + h), { line: 3.5 });
  for (const [dx, dy] of [[-10, -40], [2, -50], [12, -38]] as const) {
    ellipse(ctx, x + w - 34 + dx, y + h - 26 + dy + 12, 6, 14);
    paint(ctx, '#7cc96b', { line: 3 });
  }
}

function mirror(ctx: Ctx): void {
  const M = BATHROOM.mirror;
  softShadow(ctx, M.x + 6, M.y + 10, M.r, M.r, 0.15);
  circle(ctx, M.x, M.y, M.r + 12);
  paint(ctx, rshade(ctx, '#ffc2d4', M.x, M.y, M.r + 12, 0.25), { line: 5 });
  circle(ctx, M.x, M.y, M.r);
  const g = ctx.createLinearGradient(M.x - M.r, M.y - M.r, M.x + M.r, M.y + M.r);
  g.addColorStop(0, '#e6f6ff');
  g.addColorStop(1, '#a9d3ec');
  paint(ctx, g, { line: 4 });
  clipped(ctx, () => circle(ctx, M.x, M.y, M.r), () => {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    poly(ctx, [[M.x - 70, M.y + 90], [M.x - 30, M.y + 90], [M.x + 60, M.y - 90], [M.x + 20, M.y - 90]]);
    ctx.fill();
    poly(ctx, [[M.x - 10, M.y + 90], [M.x + 4, M.y + 90], [M.x + 94, M.y - 90], [M.x + 80, M.y - 90]]);
    ctx.fill();
  });
  // puntíky na rámu
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    circle(ctx, M.x + Math.cos(a) * (M.r + 6), M.y + Math.sin(a) * (M.r + 6), 2.6);
    ctx.fill();
  }
}

function glassShelf(ctx: Ctx): void {
  const S = BATHROOM.shelf;
  for (const x of [S.x + 20, S.x + S.w - 20]) {
    poly(ctx, [[x - 6, S.y + 10], [x + 6, S.y + 10], [x + 2, S.y + 30], [x - 2, S.y + 30]], 2);
    paint(ctx, CHROME, { line: 3 });
  }
  rrect(ctx, S.x, S.y, S.w, 12, 5);
  paint(ctx, 'rgba(190,235,250,0.9)', { line: 3.5 });
  shine(ctx, S.x + 8, S.y + 2, S.w - 30, 3, 0.8);
}

/** Lahvičky šamponu stojí vzadu na okraji vany (spodek zakryje přední stěna). */
function shampoo(ctx: Ctx): void {
  const T = BATHROOM.tub;
  const base = T.y - T.h / 2 + 30;
  for (const [x, w, h, c] of [[452, 30, 64, PINK], [488, 26, 50, '#b68cf0']] as const) {
    rrect(ctx, x - w / 2, base - h, w, h + 10, 8);
    paint(ctx, hshade(ctx, c, x - w / 2, x + w / 2, 0.3), { line: 4 });
    rrect(ctx, x - 6, base - h - 14, 12, 16, 3);
    paint(ctx, vshade(ctx, '#ffffff', base - h - 14, base - h + 2), { line: 3 });
    circle(ctx, x, base - h / 2, 6);
    paint(ctx, 'rgba(255,255,255,0.85)', { line: false });
  }
}

function bathroom(ctx: Ctx): void {
  const B = BATHROOM;
  const wall = '#d8f3ec';
  ctx.fillStyle = vshade(ctx, wall, 0, B.tileTop, 0.1);
  ctx.fillRect(0, 0, W, B.tileTop);
  // tapeta: bublinky
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.5;
  const r = rand(55);
  for (let i = 0; i < 70; i++) {
    circle(ctx, r() * W, 10 + r() * (B.tileTop - 30), 4 + r() * 9);
    ctx.stroke();
  }
  const top = ctx.createLinearGradient(0, 0, 0, 60);
  top.addColorStop(0, 'rgba(60,100,110,0.16)');
  top.addColorStop(1, 'rgba(60,100,110,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 60);

  wallTiles(ctx, B.tileTop, B.floorSeam, '#f2fbff', '#8fd9c8');
  frostedWindow(ctx, 250, 160, 140, 116);
  mirror(ctx);
  glassShelf(ctx);

  // podlaha
  rrect(ctx, -10, B.floorSeam - 8, W + 20, 12, 4);
  paint(ctx, vshade(ctx, '#c9ecf2', B.floorSeam - 8, B.floorSeam + 4, 0.15), { line: 3.5 });
  tileFloor(ctx, B.floorSeam, '#f6eefc', '#dcd3f0');

  // předložka před vanou
  const mx = 640;
  const my = 728;
  softShadow(ctx, mx, my + 10, 120, 16, 0.2);
  rrect(ctx, mx - 112, my - 34, 224, 68, 32);
  paint(ctx, vshade(ctx, '#ffc2d4', my - 34, my + 34, 0.15), { line: 4.5 });
  rrect(ctx, mx - 96, my - 22, 192, 44, 22);
  outline(ctx, 3, 'rgba(255,255,255,0.8)');
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let x = mx - 100; x <= mx + 100; x += 14) {
    circle(ctx, x, my + 36, 3);
    ctx.fill();
  }

  // vnitřek vany a šampony (přední stěna vany je samostatný obrázek)
  tubInside(ctx);
  shampoo(ctx);

  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.75);
  v.addColorStop(0, 'rgba(40,70,90,0)');
  v.addColorStop(1, 'rgba(40,70,90,0.15)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

export const BATHROOM_ART: Record<string, ArtDef> = {
  room_bathroom: { w: W, h: H, draw: bathroom },
  bathtub: { w: BATHROOM.tub.w, h: BATHROOM.tub.h, draw: bathtub },
  bath_water: { w: BATHROOM.tubHole.w, h: BATHROOM.tubHole.h, draw: (ctx) => bathWater(ctx, false) },
  bath_water_full: { w: BATHROOM.tubHole.w, h: BATHROOM.tubHole.h, draw: (ctx) => bathWater(ctx, true) },
  bath_tap: { w: BATHROOM.tap.w, h: BATHROOM.tap.h, draw: bathTap },
  bath_knob: { w: 64, h: 64, draw: bathKnob },
  bath_stream: { w: 28, h: 68, draw: bathStream },
  bath_icon: { w: 110, h: 110, draw: bathIcon },
  duck_yellow: { w: 80, h: 72, draw: (ctx) => duck(ctx, '#ffd23f') },
  duck_pink: { w: 80, h: 72, draw: (ctx) => duck(ctx, PINK) },
  duck_blue: { w: 80, h: 72, draw: (ctx) => duck(ctx, '#8fd3ff') },
  toothbrush_pink: { w: 34, h: 140, draw: (ctx) => toothbrush(ctx, PINK) },
  toothbrush_blue: { w: 34, h: 140, draw: (ctx) => toothbrush(ctx, SKY) },
  toothbrush_green: { w: 34, h: 140, draw: (ctx) => toothbrush(ctx, '#7cc96b') },
  toothpaste: { w: 44, h: 130, draw: toothpaste },
  toothmug: { w: BATHROOM.mug.w, h: BATHROOM.mug.h, draw: (ctx) => toothmug(ctx, 'front') },
  toothmug_inside: { w: BATHROOM.mug.w, h: BATHROOM.mug.h, draw: (ctx) => toothmug(ctx, 'inside') },
  toothmug_icon: { w: 110, h: 120, draw: mugIcon },
  towel_rail: { w: BATHROOM.rail.w, h: BATHROOM.rail.h, draw: towelRail },
  towel_pink: { w: 112, h: 76, draw: (ctx) => towelHeap(ctx, PINK) },
  towel_pink_hang: { w: TOWEL_HANG.w, h: TOWEL_HANG.h, draw: (ctx) => towelHang(ctx, PINK) },
  towel_blue: { w: 112, h: 76, draw: (ctx) => towelHeap(ctx, SKY) },
  towel_blue_hang: { w: TOWEL_HANG.w, h: TOWEL_HANG.h, draw: (ctx) => towelHang(ctx, SKY) },
  towel_mint: { w: 112, h: 76, draw: (ctx) => towelHeap(ctx, MINT) },
  towel_mint_hang: { w: TOWEL_HANG.w, h: TOWEL_HANG.h, draw: (ctx) => towelHang(ctx, MINT) },
  sink_bath: { w: BATHROOM.sink.w, h: BATHROOM.sink.h, draw: (ctx) => sink(ctx, false) },
  sink_bath_clean: { w: BATHROOM.sink.w, h: BATHROOM.sink.h, draw: (ctx) => sink(ctx, true) },
  paste: {
    w: 192, h: 64,
    frames: { p0: [0, 0, 64, 64], p1: [64, 0, 64, 64], p2: [128, 0, 64, 64] },
    draw: paste,
  },
  toilet: { w: BATHROOM.toilet.w, h: BATHROOM.toilet.h, draw: toilet },
  toilet_button: { w: 44, h: 18, draw: flushButton },
};
