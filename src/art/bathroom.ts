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
  tap: { x: 150, y: 432, w: 190, h: 110 },
  spout: { dx: 0, dy: 45 },
  /** kohouty baterie (posun od středu): vlevo teplá, vpravo studená */
  knobs: [
    { dx: -63, dy: -5, sprite: 'bath_knob_hot' },
    { dx: 63, dy: -5, sprite: 'bath_knob_cold' },
  ],
  sink: { x: 700, y: 522, w: 250, h: 250 },
  /** kde je na umyvadle zubní pasta (elipsa jako zlomky textury) */
  sinkArea: { cx: 0.5, cy: 0.25, rx: 0.4, ry: 0.15 },
  /** mísa umyvadla (střed vody) a ústí jeho kohoutku */
  sinkBasin: { x: 700, y: 463 },
  sinkSpout: { x: 726, y: 423 },
  mirror: { x: 700, y: 256, r: 92 },
  /** skleněná polička vpravo od zrcadla (levý horní roh, šířka) */
  shelf: { x: 836, y: 404, w: 150 },
  mug: { x: 884, y: 356, w: 90, h: 100 },
  /** věšák na ručníky: střed cíle, kolíčky a kde končí jejich špička */
  rail: { x: 1110, y: 392, w: 240, h: 200, pegs: [1040, 1110, 1180], tip: 322 },
  toilet: { x: 1160, y: 628, w: 180, h: 240 },
  /** předložka před umyvadlem (střed, rozměr) */
  mat: { x: 700, y: 714, w: 320, h: 92 },
} as const;

/** Ručník na kolíčku: rozměr textury a kde je poutko (to visí na špičce kolíčku). */
export const TOWEL_HANG = { w: 84, h: 168, loop: { x: 42, y: 10 } } as const;

/** Kelímek na kartáčky: horní hrana přední stěny jako zlomek výšky (BoxTarget). */
export const MUG_RIM = 0.3;

// ---------- vana ----------

/** Vnější okraj vany (otvor uprostřed je průhledný, je v něm vidět voda). */
function tubRimOuter(ctx: Ctx): void {
  rrect(ctx, 6, 14, 508, 82, 40);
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
  // Okraj a bříško vany jsou jeden tvar: nejdřív se obtáhnou oba dvojitou čarou, pak se oba
  // vyplní. Vnitřní půlky čar zakryje výplň, takže kde se okraj a bříško potkají, nezůstane
  // žádná přečnívající linka (vidět je jen společný obrys).
  ctx.save();
  body();
  outline(ctx, 10);
  tubRimOuter(ctx);
  outline(ctx, 10);
  ctx.restore();
  body();
  ctx.fillStyle = vshade(ctx, ENAMEL, 58, 206, 0.12);
  ctx.fill();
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
  // okraj vany: celá deska (otvor se z ní vyřízne níž), zakryje vnitřní půlky obrysů,
  // takže kolem dokola zůstane jen tenký společný obrys
  tubRimOuter(ctx);
  ctx.fillStyle = vshade(ctx, ENAMEL, 14, 96, 0.18);
  ctx.fill();
  // jemný stín pod okrajem (jen uprostřed, ke krajům se ztratí)
  const lip = ctx.createLinearGradient(40, 0, 480, 0);
  lip.addColorStop(0, 'rgba(138,160,180,0)');
  lip.addColorStop(0.15, 'rgba(138,160,180,0.55)');
  lip.addColorStop(0.85, 'rgba(138,160,180,0.55)');
  lip.addColorStop(1, 'rgba(138,160,180,0)');
  ctx.beginPath();
  ctx.moveTo(52, 97);
  ctx.lineTo(468, 97);
  ctx.strokeStyle = lip;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  const o = BATHROOM.tubHole;
  // otvor je průhledný: za ním je vnitřek vany (pozadí) a voda s kachničkami
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  rrect(ctx, o.x, o.y, o.w, o.h, 28);
  ctx.fillStyle = '#000';
  ctx.fill();
  ctx.restore();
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

/**
 * Vanová baterie na zdi: vlevo kohout s teplou vodou (červený), vpravo se studenou (modrý),
 * uprostřed hubice dolů do vany. Kohouty jsou samostatné díly (`bath_knob_hot`, `bath_knob_cold`),
 * tady jsou jen jejich růžice.
 */
function bathTap(ctx: Ctx): void {
  const { w } = BATHROOM.tap;
  const cx = w / 2;
  const y = 50;
  const [hot, cold] = BATHROOM.knobs.map((k) => cx + k.dx);
  // tyč mezi kohouty
  rrect(ctx, hot, y - 8, cold - hot, 16, 8);
  paint(ctx, vshade(ctx, CHROME, y - 8, y + 8, 0.3), { line: 4 });
  shine(ctx, hot + 10, y - 5, cold - hot - 20, 2.5, 0.8);
  // hubice uprostřed: tělo a trubka dolů
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, 92);
  outline(ctx, 22);
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, 92);
  ctx.strokeStyle = CHROME;
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 3, y + 10);
  ctx.lineTo(cx - 3, 86);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.stroke();
  rrect(ctx, cx - 12, 88, 24, 12, 4);
  paint(ctx, vshade(ctx, CHROME, 88, 100, 0.3), { line: 3.5 });
  rrect(ctx, cx - 20, y - 14, 40, 28, 10);
  paint(ctx, vshade(ctx, CHROME, y - 14, y + 14, 0.3), { line: 4 });
  shine(ctx, cx - 14, y - 10, 22, 3, 0.8);
  // růžice kohoutů na zdi
  for (const x of [hot, cold]) {
    circle(ctx, x, y, 24);
    paint(ctx, rshade(ctx, CHROME, x, y, 24, 0.35), { line: 4.5 });
  }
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

/** Kohout baterie (otočí se, když se drží): kříž s barevnou čepičkou (teplá / studená). */
function bathKnob(ctx: Ctx, color: string): void {
  const c = 28;
  for (const a of [0, Math.PI / 2]) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(a);
    rrect(ctx, -24, -7, 48, 14, 7);
    paint(ctx, hshade(ctx, CHROME, -24, 24, 0.35), { line: 4 });
    ctx.restore();
  }
  circle(ctx, c, c, 12);
  paint(ctx, rshade(ctx, '#ffffff', c, c, 12, 0.2), { line: 4 });
  circle(ctx, c, c, 6.5);
  paint(ctx, rshade(ctx, color, c, c, 6.5, 0.3), { line: false });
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

/**
 * Ručník pohozený na zemi, každý jinak: `heap` = zmačkaná hromádka, `folded` = leží napůl
 * přeložený s ohnutým rohem, `spread` = rozhozený s převaleným záhybem uprostřed.
 */
function towelHeap(ctx: Ctx, color: string, kind: 'heap' | 'folded' | 'spread'): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'heap') {
    softShadow(ctx, 56, 62, 50, 7, 0.25);
    const r = rand(17);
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
    return;
  }
  if (kind === 'folded') {
    softShadow(ctx, 56, 64, 52, 6, 0.22);
    // napůl přeložený ručník leží na zemi (viděný šikmo shora), pravý horní roh je ohnutý
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(10, 24);
      ctx.quadraticCurveTo(46, 18, 78, 16);
      ctx.lineTo(96, 34);
      ctx.quadraticCurveTo(104, 48, 104, 60);
      ctx.quadraticCurveTo(58, 66, 8, 64);
      ctx.quadraticCurveTo(4, 44, 10, 24);
      ctx.closePath();
    };
    shape();
    paint(ctx, vshade(ctx, color, 16, 66, 0.2), { line: 4.5 });
    clipped(ctx, shape, () => {
      // proužky na kraji ručníku
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(20, 0, 6, 80);
      ctx.fillRect(31, 0, 3, 80);
      // přeložená hrana dole
      ctx.strokeStyle = darken(color, 0.15);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, 56);
      ctx.quadraticCurveTo(58, 60, 102, 54);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(50, 30);
      ctx.quadraticCurveTo(62, 38, 58, 50);
      ctx.stroke();
    });
    // ohnutý roh: vidět je rub (světlejší)
    ctx.beginPath();
    ctx.moveTo(78, 16);
    ctx.quadraticCurveTo(80, 34, 96, 34);
    ctx.quadraticCurveTo(88, 26, 78, 16);
    ctx.closePath();
    paint(ctx, lighten(color, 0.35), { line: 3.5 });
    return;
  }
  // spread: rozhozený ručník s vlnitými kraji, přes střed převalený záhyb
  softShadow(ctx, 56, 64, 52, 7, 0.22);
  const flat = () => {
    ctx.beginPath();
    ctx.moveTo(6, 40);
    ctx.quadraticCurveTo(14, 26, 30, 30);
    ctx.quadraticCurveTo(44, 18, 60, 26);
    ctx.quadraticCurveTo(80, 14, 98, 26);
    ctx.quadraticCurveTo(110, 40, 102, 58);
    ctx.quadraticCurveTo(84, 70, 66, 62);
    ctx.quadraticCurveTo(46, 72, 28, 64);
    ctx.quadraticCurveTo(4, 60, 6, 40);
    ctx.closePath();
  };
  flat();
  paint(ctx, vshade(ctx, color, 18, 70, 0.15), { line: 4.5 });
  clipped(ctx, flat, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.save();
    ctx.translate(86, 40);
    ctx.rotate(0.35);
    ctx.fillRect(-4, -40, 6, 80);
    ctx.fillRect(7, -40, 3, 80);
    ctx.restore();
  });
  // převalený záhyb přes střed
  ctx.beginPath();
  ctx.moveTo(20, 34);
  ctx.quadraticCurveTo(40, 26, 62, 34);
  ctx.quadraticCurveTo(70, 44, 60, 54);
  ctx.quadraticCurveTo(38, 60, 20, 52);
  ctx.quadraticCurveTo(12, 43, 20, 34);
  ctx.closePath();
  paint(ctx, rshade(ctx, lighten(color, 0.1), 40, 40, 30, 0.25), { line: 4 });
  ctx.strokeStyle = darken(color, 0.18);
  ctx.lineWidth = 3;
  for (const [x0, y0, x1, y1] of [[26, 40, 44, 38], [32, 48, 54, 46]] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 5, x1, y1);
    ctx.stroke();
  }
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
  // mísa zepředu a okraj jsou jeden tvar (dvojitý obrys, pak výplň), ať se jejich čáry
  // na krajích nekříží
  const bowl = () => {
    ctx.beginPath();
    ctx.moveTo(14, 62);
    ctx.quadraticCurveTo(18, 136, cx, 140);
    ctx.quadraticCurveTo(S.w - 18, 136, S.w - 14, 62);
    ctx.closePath();
  };
  const rim = () => ellipse(ctx, cx, 62, cx - 10, 36);
  bowl();
  outline(ctx, 10);
  rim();
  outline(ctx, 10);
  bowl();
  ctx.fillStyle = vshade(ctx, ENAMEL, 62, 140, 0.16);
  ctx.fill();
  // ozdobný proužek je zahnutý stejně jako přední okraj mísy (umyvadlo je kulaté)
  clipped(ctx, bowl, () => {
    ctx.beginPath();
    ctx.moveTo(0, 80);
    ctx.quadraticCurveTo(cx, 136, S.w, 80);
    ctx.lineTo(S.w, 92);
    ctx.quadraticCurveTo(cx, 148, 0, 92);
    ctx.closePath();
    ctx.fillStyle = vshade(ctx, MINT, 100, 120, 0.2);
    ctx.fill();
  });
  rim();
  ctx.fillStyle = vshade(ctx, ENAMEL, 26, 98, 0.12);
  ctx.fill();
  // jemný stín pod předním okrajem (ke krajům se ztratí)
  const lip = ctx.createLinearGradient(30, 0, S.w - 30, 0);
  lip.addColorStop(0, 'rgba(138,160,180,0)');
  lip.addColorStop(0.25, 'rgba(138,160,180,0.5)');
  lip.addColorStop(0.75, 'rgba(138,160,180,0.5)');
  lip.addColorStop(1, 'rgba(138,160,180,0)');
  ctx.beginPath();
  ctx.ellipse(cx, 62, cx - 10, 36, 0, Math.PI * 0.2, Math.PI * 0.8);
  ctx.strokeStyle = lip;
  ctx.lineWidth = 3;
  ctx.stroke();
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

/** Voda napuštěná v umyvadle (ovál mísy). */
function sinkWater(ctx: Ctx): void {
  ellipse(ctx, 95, 25, 90, 21);
  const g = ctx.createLinearGradient(0, 4, 0, 46);
  g.addColorStop(0, 'rgba(150,215,250,0.85)');
  g.addColorStop(1, 'rgba(80,165,225,0.85)');
  paint(ctx, g, { line: 2, stroke: 'rgba(61,125,216,0.6)' });
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [x, y, l] of [[30, 20, 40], [100, 30, 50], [70, 14, 30]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + l / 4, y - 4, x + l / 2, y);
    ctx.quadraticCurveTo(x + (3 * l) / 4, y + 4, x + l, y);
    ctx.stroke();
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

/**
 * Záchod v koupelně viděný trochu shora (je vidět do mísy). Prkénko s mísou
 * (`toiletSeat`) je i samostatně jako `toilet_bowl`: přes něj se drhne štětkou.
 */
export const TOILET_BOWL = {
  /** kde v obrázku záchodu leží výřez `toilet_bowl` (horní hrana, výška) */
  top: 80,
  h: 80,
  /** prkénko a otvor mísy (v souřadnicích obrázku záchodu) */
  seat: { cy: 118, rx: 84, ry: 30 },
  hole: { cy: 120, rx: 60, ry: 19 },
  /** loužička vody na dně mísy */
  pool: { cy: 127, rx: 34, ry: 8 },
} as const;

/** Prkénko a pohled do mísy (souřadnice obrázku záchodu). */
function toiletSeat(ctx: Ctx, clean: boolean): void {
  const cx = BATHROOM.toilet.w / 2;
  const { seat, hole, pool } = TOILET_BOWL;
  ellipse(ctx, cx, seat.cy, seat.rx, seat.ry);
  paint(ctx, vshade(ctx, '#bfe9ff', seat.cy - seat.ry, seat.cy + seat.ry, 0.2), { line: 5 });
  ellipse(ctx, cx, hole.cy, hole.rx, hole.ry);
  const g = ctx.createLinearGradient(0, hole.cy - hole.ry, 0, hole.cy + hole.ry);
  g.addColorStop(0, '#a9bccd');
  g.addColorStop(0.6, '#dfe9f2');
  g.addColorStop(1, '#f4f8fb');
  paint(ctx, g, { line: 3, stroke: '#7ab3d6' });
  ellipse(ctx, cx, pool.cy, pool.rx, pool.ry);
  paint(ctx, vshade(ctx, '#8fd3ff', pool.cy - pool.ry, pool.cy + pool.ry, 0.2), { line: 2, stroke: '#5aa0d0' });
  shine(ctx, cx - 14, pool.cy - 4, 16, 2.5, 0.7);
  shine(ctx, cx - 60, seat.cy - 20, 30, 4, 0.7);
  if (clean) {
    sparkleStar(ctx, cx - 38, hole.cy - 4, 8);
    sparkleStar(ctx, cx + 42, hole.cy + 2, 7);
    sparkleStar(ctx, cx + 6, seat.cy + 22, 6);
  }
}

/** Záchod s nádržkou (tlačítko na spláchnutí je samostatný obrázek). */
function toilet(ctx: Ctx): void {
  const T = BATHROOM.toilet;
  const cx = T.w / 2;
  softShadow(ctx, cx, T.h - 8, 70, 9, 0.3);
  // nádržka
  rrect(ctx, cx - 62, 8, 124, 92, 18);
  paint(ctx, vshade(ctx, ENAMEL, 8, 100, 0.12), { line: 5 });
  rrect(ctx, cx - 68, 4, 136, 18, 9);
  paint(ctx, vshade(ctx, ENAMEL, 4, 22, 0.15), { line: 4.5 });
  ellipse(ctx, cx, 13, 18, 5);
  paint(ctx, vshade(ctx, CHROME, 8, 18, 0.3), { line: 3 });
  heart(ctx, cx, 56, 12);
  paint(ctx, PINK, { line: 3 });
  shine(ctx, cx - 54, 30, 8, 40, 0.5);
  // noha
  ctx.beginPath();
  ctx.moveTo(cx - 40, 150);
  ctx.quadraticCurveTo(cx - 30, 200, cx - 46, T.h - 12);
  ctx.lineTo(cx + 46, T.h - 12);
  ctx.quadraticCurveTo(cx + 30, 200, cx + 40, 150);
  ctx.closePath();
  paint(ctx, hshade(ctx, ENAMEL, cx - 46, cx + 46, 0.16), { line: 4.5 });
  // mísa zepředu: začíná pod prkénkem (užší než prkénko), čáry se nekříží
  ctx.beginPath();
  ctx.moveTo(cx - 76, 122);
  ctx.quadraticCurveTo(cx - 72, 184, cx, 186);
  ctx.quadraticCurveTo(cx + 72, 184, cx + 76, 122);
  ctx.closePath();
  paint(ctx, vshade(ctx, ENAMEL, 122, 186, 0.15), { line: 5 });
  toiletSeat(ctx, false);
}

/** Výřez prkénka a mísy (`toilet_bowl`): leží přesně přes záchod, drhne se na něm. */
function toiletBowl(ctx: Ctx, clean: boolean): void {
  ctx.translate(0, -TOILET_BOWL.top);
  toiletSeat(ctx, clean);
}

/** Šmouhy v záchodě (vodní kámen, nažloutlé a nazelenalé šmouhy): tři výřezy (poloměr ~28 px) jako `grime`. */
function toiletDirt(ctx: Ctx): void {
  // 1) nažloutlá šmouha
  blob(ctx, 32, 32, 22, rand(411), 8, 0.35);
  paint(ctx, 'rgba(232,206,120,0.85)', { line: 2, stroke: 'rgba(190,160,70,0.7)' });
  // 2) vodní kámen: šedé tečky
  const r = rand(413);
  for (let i = 0; i < 9; i++) {
    circle(ctx, 96 - 18 + r() * 36, 32 - 18 + r() * 36, 3 + r() * 5);
    paint(ctx, 'rgba(178,178,165,0.9)', { line: 1.5, stroke: 'rgba(130,130,115,0.7)' });
  }
  // 3) nazelenalá šmouha
  blob(ctx, 160, 32, 21, rand(415), 7, 0.4);
  paint(ctx, 'rgba(170,200,120,0.8)', { line: 2, stroke: 'rgba(120,150,80,0.7)' });
}

/** Modrý čisticí gel v míse (stéká zpod prkénka do vody), souřadnice jako `toilet_bowl`. */
function toiletGel(ctx: Ctx): void {
  const cx = BATHROOM.toilet.w / 2;
  const top = TOILET_BOWL.top;
  const { hole, pool } = TOILET_BOWL;
  ctx.translate(0, -top);
  ctx.save();
  ellipse(ctx, cx, hole.cy, hole.rx - 2, hole.ry - 2);
  ctx.clip();
  // pruhy gelu stékají po stěně mísy
  for (const [dx, len] of [[-44, 16], [-28, 24], [-10, 20], [8, 26], [26, 18], [42, 14]] as const) {
    const x = cx + dx;
    const y0 = hole.cy - hole.ry + 2 + Math.abs(dx) * 0.08;
    ctx.beginPath();
    ctx.moveTo(x - 4, y0);
    ctx.lineTo(x - 3, y0 + len - 5);
    ctx.quadraticCurveTo(x, y0 + len + 3, x + 3, y0 + len - 5);
    ctx.lineTo(x + 4, y0);
    ctx.closePath();
    paint(ctx, 'rgba(61,143,230,0.9)', { line: 1.5, stroke: '#1f5fa8' });
  }
  // gel ve vodě
  ellipse(ctx, cx, pool.cy, pool.rx - 2, pool.ry - 1);
  paint(ctx, 'rgba(61,143,230,0.75)', { line: false });
  ctx.restore();
  shine(ctx, cx - 30, hole.cy - hole.ry + 6, 3, 8, 0.7);
}

/** Lahev čističe na záchod se zahnutým hrdlem (špička vlevo nahoře, odtud teče gel). */
function toiletCleaner(ctx: Ctx): void {
  softShadow(ctx, 36, 106, 24, 4, 0.25);
  // hrdlo: zahnutá trubička ke špičce
  ctx.beginPath();
  ctx.moveTo(30, 40);
  ctx.lineTo(26, 24);
  ctx.quadraticCurveTo(22, 12, 8, 8);
  outline(ctx, 14);
  ctx.beginPath();
  ctx.moveTo(30, 40);
  ctx.lineTo(26, 24);
  ctx.quadraticCurveTo(22, 12, 8, 8);
  ctx.strokeStyle = '#7cc96b';
  ctx.lineWidth = 8;
  ctx.stroke();
  // tělo
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(18, 42);
    ctx.quadraticCurveTo(30, 34, 44, 40);
    ctx.quadraticCurveTo(58, 50, 58, 70);
    ctx.lineTo(58, 100);
    ctx.quadraticCurveTo(58, 108, 50, 108);
    ctx.lineTo(16, 108);
    ctx.quadraticCurveTo(8, 108, 8, 100);
    ctx.lineTo(8, 64);
    ctx.quadraticCurveTo(8, 48, 18, 42);
    ctx.closePath();
  };
  body();
  paint(ctx, hshade(ctx, SKY, 8, 58, 0.3), { line: 4.5 });
  clipped(ctx, body, () => {
    rrect(ctx, 12, 62, 42, 30, 8);
    paint(ctx, '#ffffff', { line: 2.5 });
  });
  sparkleStar(ctx, 33, 77, 9);
  shine(ctx, 14, 52, 3, 40, 0.6);
  // víčko pod hrdlem
  rrect(ctx, 22, 34, 16, 10, 3);
  paint(ctx, '#7cc96b', { line: 3 });
}

/** Štětka na záchod: držátko s kuličkou nahoře, dole kulatý kartáč. */
function toiletBrush(ctx: Ctx): void {
  const cx = 22;
  rrect(ctx, cx - 4, 12, 8, 98, 4);
  paint(ctx, hshade(ctx, PINK, cx - 4, cx + 4, 0.3), { line: 3.5 });
  circle(ctx, cx, 10, 8);
  paint(ctx, rshade(ctx, PINK, cx, 10, 8, 0.3), { line: 3.5 });
  // kartáč: štětiny do stran
  ctx.strokeStyle = '#5b3a29';
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, 124);
    ctx.lineTo(cx + Math.cos(a) * 19, 124 + Math.sin(a) * 15);
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ellipse(ctx, cx, 124, 18, 14);
  paint(ctx, rshade(ctx, '#ffffff', cx, 120, 18, 0.2), { line: 3.5 });
  ctx.strokeStyle = '#c9d6e0';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 5, 124 + Math.sin(a) * 4);
    ctx.lineTo(cx + Math.cos(a) * 15, 124 + Math.sin(a) * 11);
    ctx.stroke();
  }
}

/**
 * Stojánek na štětku: kulatý kalíšek viděný trochu shora. `inside` = zadní stěna a tmavý
 * vnitřek (za štětkou), jinak přední stěna s předním okrajem (před štětkou).
 */
export const HOLDER = { w: 64, h: 70, top: 14, rx: 26, ry: 8, bottom: 60 } as const;

function brushHolder(ctx: Ctx, part: 'front' | 'inside'): void {
  const { w, top, rx, ry, bottom } = HOLDER;
  const cx = w / 2;
  const brx = rx - 4;
  if (part === 'inside') {
    // otvor: tmavý vnitřek, zadní stěna je vidět nad předním okrajem
    ellipse(ctx, cx, top, rx, ry);
    const g = ctx.createLinearGradient(0, top - ry, 0, top + ry);
    g.addColorStop(0, '#d8cfe6');
    g.addColorStop(1, '#8f84a6');
    paint(ctx, g, { line: 3.5 });
    return;
  }
  softShadow(ctx, cx, bottom + 2, rx + 2, 5, 0.25);
  // přední stěna: od přední půlky okraje dolů, dole oblé dno
  const body = () => {
    ctx.beginPath();
    ctx.ellipse(cx, top, rx, ry, 0, Math.PI, 0, true);
    ctx.lineTo(cx + brx, bottom);
    ctx.ellipse(cx, bottom, brx, ry - 2, 0, 0, Math.PI);
    ctx.closePath();
  };
  body();
  paint(ctx, hshade(ctx, '#ffffff', cx - rx, cx + rx, 0.28), { line: 4 });
  clipped(ctx, body, () => {
    // puntíky se po kulaté stěně ke krajům zužují
    ctx.fillStyle = 'rgba(255,143,177,0.85)';
    for (const [x, y] of [[cx - 12, 30], [cx + 6, 38], [cx - 2, 50], [cx + 16, 26], [cx - 18, 46]] as const) {
      const k = 1 - Math.abs(x - cx) / (rx + 6);
      ellipse(ctx, x, y, 3.8 * k, 3.8);
      ctx.fill();
    }
    // stín na pravé straně a odlesk vlevo
    const g = ctx.createLinearGradient(cx + 6, 0, cx + rx, 0);
    g.addColorStop(0, 'rgba(120,110,150,0)');
    g.addColorStop(1, 'rgba(120,110,150,0.25)');
    ctx.fillStyle = g;
    ctx.fillRect(cx, 0, rx + 4, bottom + 10);
  });
  shine(ctx, cx - rx + 6, top + 8, 3.5, 34, 0.7);
  // přední hrana okraje (tlustší, ať je vidět tloušťka stěny)
  ctx.beginPath();
  ctx.ellipse(cx, top, rx, ry, 0, 0, Math.PI);
  outline(ctx, 4);
  ctx.beginPath();
  ctx.ellipse(cx, top + 1.5, rx - 3, ry - 2, 0, 0.15, Math.PI - 0.15);
  outline(ctx, 2, 'rgba(255,255,255,0.9)');
}

/** Vír vody při spláchnutí (kruh, ve hře se zploští do mísy a točí se). */
function toiletSwirl(ctx: Ctx): void {
  const c = 40;
  ctx.lineCap = 'round';
  for (const [r0, w, col] of [[34, 6, 'rgba(61,143,230,0.75)'], [24, 5, 'rgba(120,190,245,0.85)'], [14, 4, 'rgba(255,255,255,0.9)']] as const) {
    ctx.beginPath();
    for (let t = 0; t <= 1.01; t += 0.04) {
      const a = t * Math.PI * 3.2 + r0;
      const r = r0 * (1 - t * 0.55);
      const x = c + Math.cos(a) * r;
      const y = c + Math.sin(a) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.stroke();
  }
}

/** Ikona: záchod se štětkou a hvězdičkami. */
function toiletIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(6, 4);
  ctx.scale(0.42, 0.42);
  toilet(ctx);
  ctx.restore();
  ctx.save();
  ctx.translate(74, 30);
  ctx.rotate(0.35);
  ctx.scale(0.55, 0.55);
  toiletBrush(ctx);
  ctx.restore();
  sparkleStar(ctx, 20, 24, 8);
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

/** Okno nad vanou (levý horní roh, rozměr; nahoře půlkruh). */
export const BATH_WINDOW = { x: 250, y: 160, w: 140, h: 116 } as const;
/** O kolik je křídlo okna menší než rám (vnitřní hrana rámu). */
const SASH_INSET = 7;

/** Tvar okna (dole obdélník, nahoře půlkruh), `inset` = o kolik menší. */
function windowShape(ctx: Ctx, x: number, y: number, w: number, h: number, inset = 0): void {
  const r = w / 2 - inset;
  ctx.beginPath();
  ctx.moveTo(x + inset, y + h - inset);
  ctx.lineTo(x + inset, y + w / 2);
  ctx.arc(x + w / 2, y + w / 2, r, Math.PI, 0);
  ctx.lineTo(x + w - inset, y + h - inset);
  ctx.closePath();
}

/**
 * Okno v pozadí: rám, parapet a za ním venku (nebe, sluníčko, strom). Mléčná skla jsou dvě
 * křídla (`sash_left`, `sash_right`), která se na ťuknutí otevřou.
 */
function bathWindow(ctx: Ctx): void {
  const { x, y, w, h } = BATH_WINDOW;
  const shape = () => windowShape(ctx, x, y, w, h);
  shape();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#8fd0ff');
  g.addColorStop(1, '#d6f0ff');
  paint(ctx, g, { line: false });
  clipped(ctx, shape, () => {
    // sluníčko a mráček
    circle(ctx, x + 36, y + 40, 16);
    paint(ctx, rshade(ctx, GOLD, x + 36, y + 40, 16, 0.2), { line: 3 });
    for (const [cx, cy, r] of [[x + 88, y + 50, 12], [x + 102, y + 44, 15], [x + 116, y + 52, 11]] as const) {
      circle(ctx, cx, cy, r);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    // kopeček a strom
    ellipse(ctx, x + 40, y + h + 20, 90, 40);
    paint(ctx, vshade(ctx, '#8fd97a', y + h - 20, y + h + 20, 0.2), { line: 3 });
    rrect(ctx, x + 104, y + 70, 10, 50, 4);
    paint(ctx, '#a0714f', { line: 3 });
    circle(ctx, x + 109, y + 70, 22);
    paint(ctx, rshade(ctx, '#7cc96b', x + 109, y + 70, 22, 0.25), { line: 3 });
  });
  // rám (vnitřní hrana zůstane vidět i při otevřeném okně)
  shape();
  outline(ctx, 14);
  shape();
  outline(ctx, 8, '#ffffff');
  rrect(ctx, x - 14, y + h, w + 28, 14, 5);
  paint(ctx, vshade(ctx, '#ffffff', y + h, y + h + 14, 0.15), { line: 4 });
}

/**
 * Křídlo okna: půlka mléčného skla s bílým rámečkem. Textura má rozměr půlky okna,
 * `side` = levé nebo pravé. Pant je na vnějším kraji (u rámu).
 */
function sash(ctx: Ctx, side: 'left' | 'right'): void {
  const { w, h } = BATH_WINDOW;
  const ox = side === 'left' ? 0 : -w / 2;
  ctx.translate(ox, 0);
  const half = () => {
    ctx.beginPath();
    ctx.rect(side === 'left' ? 0 : w / 2, 0, w / 2, h);
  };
  const glass = () => windowShape(ctx, 0, 0, w, h, SASH_INSET);
  ctx.save();
  half();
  ctx.clip();
  glass();
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#eef8ff');
  g.addColorStop(1, '#c6e5f8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (const [bx, by, r] of [[0.3, 0.4, 10], [0.62, 0.3, 14], [0.75, 0.68, 8], [0.38, 0.75, 12], [0.2, 0.62, 6]] as const) {
    circle(ctx, w * bx, h * by, r);
    ctx.fill();
  }
  // rámeček křídla: obvod skla a příčka, vnitřní půlka čáry (zbytek ořízne tvar skla)
  glass();
  outline(ctx, 12, '#ffffff');
  ctx.beginPath();
  ctx.rect(w / 2 - 3, 0, 6, h);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillRect(0, h * 0.55 - 3.5, w, 7);
  glass();
  outline(ctx, 4, 'rgba(91,58,41,0.55)');
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  outline(ctx, 2, 'rgba(91,58,41,0.35)');
  ctx.restore();
}

/** Kaktus v květináči na parapetu okna (pata květináče dole uprostřed). `happy` = zalitý, směje se. */
export const BATH_CACTUS = { x: 356, y: 276, w: 76, h: 104 } as const;

function bathCactus(ctx: Ctx, happy: boolean): void {
  const { w, h } = BATH_CACTUS;
  const cx = w / 2;
  const base = h - 4;
  const green = '#6cc46a';
  // ručičky
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 8, base - 46);
    ctx.lineTo(cx + s * 20, base - 46);
    ctx.quadraticCurveTo(cx + s * 26, base - 46, cx + s * 26, base - (s < 0 ? 58 : 54));
    ctx.lineTo(cx + s * 26, base - (s < 0 ? 66 : 60));
    outline(ctx, 16);
    ctx.strokeStyle = green;
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  // tělo
  rrect(ctx, cx - 13, base - 86, 26, 70, 13);
  paint(ctx, hshade(ctx, green, cx - 13, cx + 13, 0.3), { line: 4 });
  ctx.strokeStyle = darken(green, 0.2);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, base - 80);
  ctx.lineTo(cx, base - 24);
  ctx.stroke();
  // trnyčky
  ctx.strokeStyle = '#fff6d6';
  ctx.lineWidth = 1.8;
  for (const [dx, dy] of [[-9, 74], [9, 66], [-10, 54], [10, 40], [-9, 32], [26, 58], [-26, 62]] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, base - dy);
    ctx.lineTo(cx + dx + Math.sign(dx) * 4, base - dy - 3);
    ctx.stroke();
  }
  // obličej
  const ey = base - 62;
  if (happy) {
    ctx.strokeStyle = '#5b3a29';
    ctx.lineWidth = 2.2;
    for (const ex of [cx - 5, cx + 5]) {
      ctx.beginPath();
      ctx.arc(ex, ey + 1, 3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, ey + 6, 4, 0.1, Math.PI - 0.1);
    ctx.fillStyle = '#c0392b';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,120,140,0.6)';
    for (const ex of [cx - 9, cx + 9]) {
      ellipse(ctx, ex, ey + 6, 3, 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#5b3a29';
    for (const ex of [cx - 5, cx + 5]) {
      circle(ctx, ex, ey, 2.2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5b3a29';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, ey + 4, 3, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
  // květináč
  ctx.beginPath();
  ctx.moveTo(cx - 17, base - 26);
  ctx.lineTo(cx + 17, base - 26);
  ctx.lineTo(cx + 13, base);
  ctx.lineTo(cx - 13, base);
  ctx.closePath();
  paint(ctx, vshade(ctx, PINK, base - 26, base, 0.2), { line: 3.5 });
  rrect(ctx, cx - 19, base - 30, 38, 9, 3);
  paint(ctx, vshade(ctx, lighten(PINK, 0.2), base - 30, base - 21, 0.2), { line: 3.5 });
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

/** Lahvičky šamponu na zadním okraji vany: střed paty, rozměr lahvičky a barva. */
export const SHAMPOOS = [
  { id: 'shampoo_pink', x: 448, w: 30, h: 64, color: PINK },
  { id: 'shampoo_purple', x: 486, w: 26, h: 50, color: '#b68cf0' },
] as const;
/** Kde lahvičky stojí (pata na zadním okraji vany, před ním: okraj je nepřekryje). */
export const SHAMPOO_BASE = BATHROOM.tub.y - BATHROOM.tub.h / 2 + 24;
/** Rozměr textury lahvičky: pata je dole uprostřed. */
export const SHAMPOO_TEX = { w: 44, h: 96 } as const;

/** Lahvička šamponu nastojato, pata dole uprostřed textury. */
function shampooBottle(ctx: Ctx, w: number, h: number, c: string): void {
  const x = SHAMPOO_TEX.w / 2;
  const base = SHAMPOO_TEX.h - 4;
  softShadow(ctx, x, base, w / 2 + 2, 3, 0.2);
  rrect(ctx, x - w / 2, base - h, w, h, 8);
  paint(ctx, hshade(ctx, c, x - w / 2, x + w / 2, 0.3), { line: 4 });
  rrect(ctx, x - 6, base - h - 14, 12, 16, 3);
  paint(ctx, vshade(ctx, '#ffffff', base - h - 14, base - h + 2), { line: 3 });
  circle(ctx, x, base - h / 2, 6);
  paint(ctx, 'rgba(255,255,255,0.85)', { line: false });
  shine(ctx, x - w / 2 + 5, base - h + 8, 3, h - 20, 0.5);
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
  bathWindow(ctx);
  mirror(ctx);
  glassShelf(ctx);

  // podlaha
  rrect(ctx, -10, B.floorSeam - 8, W + 20, 12, 4);
  paint(ctx, vshade(ctx, '#c9ecf2', B.floorSeam - 8, B.floorSeam + 4, 0.15), { line: 3.5 });
  tileFloor(ctx, B.floorSeam, '#f6eefc', '#dcd3f0');

  // předložka před umyvadlem (velká, ať se na ní dá stát)
  const M = B.mat;
  softShadow(ctx, M.x, M.y + 12, M.w / 2 + 8, 18, 0.2);
  rrect(ctx, M.x - M.w / 2, M.y - M.h / 2, M.w, M.h, 44);
  paint(ctx, vshade(ctx, '#ffc2d4', M.y - M.h / 2, M.y + M.h / 2, 0.15), { line: 4.5 });
  rrect(ctx, M.x - M.w / 2 + 16, M.y - M.h / 2 + 12, M.w - 32, M.h - 24, 32);
  outline(ctx, 3, 'rgba(255,255,255,0.8)');
  // srdíčka uprostřed
  for (const dx of [-60, 0, 60]) {
    heart(ctx, M.x + dx, M.y + 2, 11);
    paint(ctx, 'rgba(255,255,255,0.75)', { line: false });
  }
  // třásně
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let x = M.x - M.w / 2 + 20; x <= M.x + M.w / 2 - 20; x += 15) {
    circle(ctx, x, M.y + M.h / 2 + 2, 3);
    ctx.fill();
  }

  // vnitřek vany (přední stěna vany je samostatný obrázek, šampony taky)
  tubInside(ctx);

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
  bath_knob_hot: { w: 56, h: 56, draw: (ctx) => bathKnob(ctx, '#ff6b6b') },
  bath_knob_cold: { w: 56, h: 56, draw: (ctx) => bathKnob(ctx, SKY) },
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
  towel_pink: { w: 112, h: 76, draw: (ctx) => towelHeap(ctx, PINK, 'heap') },
  towel_pink_hang: { w: TOWEL_HANG.w, h: TOWEL_HANG.h, draw: (ctx) => towelHang(ctx, PINK) },
  towel_blue: { w: 112, h: 76, draw: (ctx) => towelHeap(ctx, SKY, 'folded') },
  towel_blue_hang: { w: TOWEL_HANG.w, h: TOWEL_HANG.h, draw: (ctx) => towelHang(ctx, SKY) },
  towel_mint: { w: 112, h: 76, draw: (ctx) => towelHeap(ctx, MINT, 'spread') },
  towel_mint_hang: { w: TOWEL_HANG.w, h: TOWEL_HANG.h, draw: (ctx) => towelHang(ctx, MINT) },
  sink_bath: { w: BATHROOM.sink.w, h: BATHROOM.sink.h, draw: (ctx) => sink(ctx, false) },
  sink_bath_clean: { w: BATHROOM.sink.w, h: BATHROOM.sink.h, draw: (ctx) => sink(ctx, true) },
  paste: {
    w: 192, h: 64,
    frames: { p0: [0, 0, 64, 64], p1: [64, 0, 64, 64], p2: [128, 0, 64, 64] },
    draw: paste,
  },
  toilet: { w: BATHROOM.toilet.w, h: BATHROOM.toilet.h, draw: toilet },
  toilet_bowl: { w: BATHROOM.toilet.w, h: TOILET_BOWL.h, draw: (ctx) => toiletBowl(ctx, false) },
  toilet_bowl_clean: { w: BATHROOM.toilet.w, h: TOILET_BOWL.h, draw: (ctx) => toiletBowl(ctx, true) },
  toilet_dirt: {
    w: 192, h: 64,
    frames: { p0: [0, 0, 64, 64], p1: [64, 0, 64, 64], p2: [128, 0, 64, 64] },
    draw: toiletDirt,
  },
  toilet_gel: { w: BATHROOM.toilet.w, h: TOILET_BOWL.h, draw: toiletGel },
  toilet_gel_none: { w: BATHROOM.toilet.w, h: TOILET_BOWL.h, draw: () => {} },
  toilet_cleaner: { w: 64, h: 112, draw: toiletCleaner },
  toilet_brush: { w: 44, h: 142, draw: toiletBrush },
  brush_holder: { w: HOLDER.w, h: HOLDER.h, draw: (ctx) => brushHolder(ctx, 'front') },
  brush_holder_inside: { w: HOLDER.w, h: HOLDER.h, draw: (ctx) => brushHolder(ctx, 'inside') },
  toilet_swirl: { w: 80, h: 80, draw: toiletSwirl },
  toilet_icon: { w: 110, h: 110, draw: toiletIcon },
  sash_left: { w: BATH_WINDOW.w / 2, h: BATH_WINDOW.h, draw: (ctx) => sash(ctx, 'left') },
  sash_right: { w: BATH_WINDOW.w / 2, h: BATH_WINDOW.h, draw: (ctx) => sash(ctx, 'right') },
  bath_cactus: { w: BATH_CACTUS.w, h: BATH_CACTUS.h, draw: (ctx) => bathCactus(ctx, false) },
  bath_cactus_happy: { w: BATH_CACTUS.w, h: BATH_CACTUS.h, draw: (ctx) => bathCactus(ctx, true) },
  sink_water: { w: 190, h: 50, draw: sinkWater },
  toilet_button: { w: 44, h: 18, draw: flushButton },
  ...Object.fromEntries(SHAMPOOS.map((b) => [b.id, { ...SHAMPOO_TEX, draw: (ctx: Ctx) => shampooBottle(ctx, b.w, b.h, b.color) }])),
};
