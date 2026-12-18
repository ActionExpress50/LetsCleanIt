/**
 * Zahrada (poslední místnost): vlevo jabloň s košíkem, jahodový záhon s miskou, uprostřed
 * ptačí budka na tyči, záhon s kytičkami a konev, vpravo králíkárna s králíčkem a bedýnka
 * s mrkví. Vpředu trávník plný spadaného listí. Plus kresby pro velkou závěrečnou oslavu
 * (pohár a duha). Rozměry a pozice tady musí sedět s rozmístěním v `src/data/rooms/garden.json`
 * (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, mix, clipped, darken, ellipse, face, gloss, hshade, lighten, outline, paint, poly, rand,
  rrect, rshade, shine, softShadow, star, vshade,
} from './paint';
import { heart, sparkleStar } from './objects';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

const RED = '#ff5a5a';
const PINK = '#ff8fb1';
const YELLOW = '#ffd23f';
const ORANGE = '#ff9a3c';
const PURPLE = '#b68cf0';
const GREEN = '#5fbf5a';
const LEAF = '#4caf50';
const GRASS = '#8fd17a';
const WOOD = '#d9a066';
const SOIL = '#8a5a32';
const SKY = '#8fd3ff';
const GOLD = '#ffc93c';

/** Rozvržení zahrady v návrhových souřadnicích 1280×800 (středy objektů). */
export const GARDEN = {
  grassTop: 400,
  tree: { x: 190, y: 205, r: 165, trunkBottom: 560 },
  basket: { x: 190, y: 640, w: 170, h: 120 },
  berryBed: { x: 470, y: 548, w: 270, h: 84 },
  /** miska stojí v trávě pod jahodovým záhonem (ne na listí, to se hrabe) */
  bowl: { x: 470, y: 640, w: 150, h: 90 },
  pole: { x: 640, y: 250 },
  sun: { x: 1035, y: 130 },
  flowerBed: { x: 860, y: 534, w: 360, h: 64 },
  flowers: [760, 860, 960],
  flowerY: 452,
  can: { x: 650, y: 612 },
  hutch: { x: 1160, y: 520, w: 210, h: 200 },
  rabbit: { x: 1150, y: 646, w: 170, h: 170 },
  crate: { x: 960, y: 700, w: 170, h: 80 },
  lawn: { x: 520, y: 748, w: 760, h: 90 },
  /** hrábě stojí opřené o kmen jabloně (bod = konce zubů, `angle` = náklon) */
  rake: { x: 262, y: 566, angle: -12 },
  /** hromádka shrabaného listí vlevo u stromu (`y` = spodek hromádky) */
  pile: { x: 76, y: 786, w: 150, h: 84 },
} as const;

/** Rozměr mokré hlíny pod zalitou kytkou (posun `dy` od středu kytky k patě stonku). */
export const WET_SOIL = { w: 92, h: 26, dy: 80 } as const;

/** Kytka: rozměr textury, pata stonku je dole uprostřed. */
export const FLOWER = { w: 140, h: 172 } as const;
/** Kytka se kreslí v ploše 110×160, v textuře je posunutá o okraj (ať nic nepřečuhuje). */
const FLOWER_PAD = { x: 15, y: 8 } as const;
/** Kde má králíček pusu (posun od středu obrázku). */
export const RABBIT_MOUTH = { dx: 0, dy: 22 } as const;
/** Uši přečuhují nad hlavu: textura králíčka je o tolik vyšší než jeho cíl (kreslí se posunutý dolů). */
export const RABBIT_PAD = 22;
export const BASKET_RIM = 0.3;

// ---------- jabloň, jablíčka, košík ----------

function apple(ctx: Ctx): void {
  const c = 30;
  ellipse(ctx, c, 34, 24, 22);
  paint(ctx, rshade(ctx, RED, c - 6, 28, 26, 0.3), { line: 4 });
  rrect(ctx, c - 2, 4, 5, 14, 2);
  paint(ctx, '#7a4a2a', { line: 2.5 });
  ctx.beginPath();
  ctx.ellipse(c + 11, 10, 10, 5, -0.4, 0, Math.PI * 2);
  paint(ctx, LEAF, { line: 2.5 });
  gloss(ctx, c - 9, 26, 6, 4, 0.7);
}

function basket(ctx: Ctx, part: 'front' | 'inside'): void {
  const { w, h } = GARDEN.basket;
  const rim = h * BASKET_RIM;
  if (part === 'inside') {
    // ucho a zadní stěna
    ctx.beginPath();
    ctx.ellipse(w / 2, rim + 4, w / 2 - 22, rim - 6, 0, Math.PI, 0);
    outline(ctx, 12);
    ctx.beginPath();
    ctx.ellipse(w / 2, rim + 4, w / 2 - 22, rim - 6, 0, Math.PI, 0);
    outline(ctx, 6, WOOD);
    ellipse(ctx, w / 2, rim + 4, w / 2 - 10, 14);
    paint(ctx, darken(WOOD, 0.35), { line: 4 });
    return;
  }
  softShadow(ctx, w / 2, h - 6, w / 2 - 6, 6, 0.25);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(8, rim + 4);
    ctx.lineTo(w - 8, rim + 4);
    ctx.quadraticCurveTo(w - 16, h - 10, w - 34, h - 8);
    ctx.lineTo(34, h - 8);
    ctx.quadraticCurveTo(16, h - 10, 8, rim + 4);
    ctx.closePath();
  };
  body();
  paint(ctx, vshade(ctx, WOOD, rim, h - 8, 0.2), { line: 4.5 });
  clipped(ctx, body, () => {
    ctx.strokeStyle = 'rgba(120,70,30,0.45)';
    ctx.lineWidth = 3;
    for (let y = rim + 16; y < h; y += 13) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 18; x < w; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, rim);
      ctx.lineTo(x + (x - w / 2) * -0.1, h);
      ctx.stroke();
    }
  });
  rrect(ctx, 4, rim - 2, w - 8, 14, 7);
  paint(ctx, vshade(ctx, lighten(WOOD, 0.1), rim - 2, rim + 12, 0.2), { line: 4 });
  // mašle
  heart(ctx, w / 2, rim + 34, 12);
  paint(ctx, PINK, { line: 3 });
}

// ---------- jahody a miska ----------

function strawberry(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(25, 52);
  ctx.quadraticCurveTo(2, 30, 8, 18);
  ctx.quadraticCurveTo(25, 8, 42, 18);
  ctx.quadraticCurveTo(48, 30, 25, 52);
  ctx.closePath();
  paint(ctx, rshade(ctx, RED, 20, 24, 30, 0.3), { line: 3.5 });
  ctx.fillStyle = '#fff3a8';
  for (const [x, y] of [[16, 24], [26, 22], [35, 26], [20, 34], [30, 35], [25, 44]] as const) {
    ellipse(ctx, x, y, 1.6, 2.4);
    ctx.fill();
  }
  star(ctx, 25, 14, 13, 5, 5);
  paint(ctx, LEAF, { line: 2.5 });
  gloss(ctx, 15, 22, 4, 3, 0.6);
}

function bowl(ctx: Ctx, part: 'front' | 'inside'): void {
  const { w, h } = GARDEN.bowl;
  const rim = h * BASKET_RIM;
  if (part === 'inside') {
    ellipse(ctx, w / 2, rim + 4, w / 2 - 10, 12);
    paint(ctx, '#e7f6ff', { line: 4 });
    return;
  }
  softShadow(ctx, w / 2, h - 6, w / 2 - 14, 5, 0.25);
  ctx.beginPath();
  ctx.moveTo(6, rim + 4);
  ctx.lineTo(w - 6, rim + 4);
  ctx.quadraticCurveTo(w - 14, h - 8, w / 2, h - 8);
  ctx.quadraticCurveTo(14, h - 8, 6, rim + 4);
  ctx.closePath();
  paint(ctx, vshade(ctx, SKY, rim, h - 8, 0.25), { line: 4.5 });
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let x = 28; x < w - 20; x += 24) {
    circle(ctx, x, rim + 22, 4.5);
    ctx.fill();
  }
  rrect(ctx, 2, rim - 2, w - 4, 12, 6);
  paint(ctx, vshade(ctx, '#ffffff', rim - 2, rim + 10, 0.15), { line: 3.5 });
}

// ---------- kytky a konev ----------

const FLOWER_COL: Record<string, string> = { pink: PINK, yellow: YELLOW, purple: PURPLE };

/** Kolik mezikroků má kytka, když při zalévání roste (svadlá = 0, rozkvetlá = FLOWER_STEPS + 1). */
export const FLOWER_STEPS = 8;

/**
 * Kytka: `t` = jak moc je zalitá (0 = svěšená a svadlá, 1 = rovná a rozkvetlá s úsměvem).
 * Mezi tím se stonek narovnává, hlavička zvedá a lístky zvedají, květ roste a dostává barvu.
 */
function flower(ctx: Ctx, color: string, t: number): void {
  ctx.translate(FLOWER_PAD.x, FLOWER_PAD.y);
  const w = 110;
  const h = 160;
  const L = (a: number, b: number) => a + (b - a) * t;
  const base = { x: w / 2, y: h - 4 };
  const head = { x: L(w / 2 + 26, w / 2), y: L(70, 44) };
  // stonek: svěšený oblouk (bezier) se plynule narovná (kvadratická křivka převedená na bezier)
  const q = { x: base.x - 6, y: 100 };
  const c1 = { x: L(base.x - 4, base.x + (2 / 3) * (q.x - base.x)), y: L(70, base.y + (2 / 3) * (q.y - base.y)) };
  const c2 = { x: L(base.x + 4, head.x + (2 / 3) * (q.x - head.x)), y: L(30, head.y + (2 / 3) * (q.y - head.y)) };
  const tipY = head.y - 4 * (1 - t);
  const stem = () => {
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, head.x, tipY);
  };
  stem();
  outline(ctx, 10);
  stem();
  outline(ctx, 5, mix('#9cae5a', LEAF, t));
  // lístky
  for (const s of [-1, 1]) {
    ctx.beginPath();
    const ly = L(130, 112);
    ctx.ellipse(base.x + s * 16, ly, 16, 7, s * L(0.9, -0.5), 0, Math.PI * 2);
    paint(ctx, mix('#a8b860', GREEN, t), { line: 3 });
  }
  // květ
  const petal = mix(mixDull(color), color, t);
  const n = 6;
  const pr = L(15, 19);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + L(0.9, 0);
    const py = Math.max(0, Math.sin(a)) * 8 * (1 - t);
    ellipse(ctx, head.x + Math.cos(a) * pr, head.y + Math.sin(a) * pr * L(0.7, 1) + py, L(11, 15), L(9, 13));
    paint(ctx, petal, { line: 3 });
  }
  circle(ctx, head.x, head.y, L(11, 15));
  paint(ctx, rshade(ctx, mix('#d9b45a', ORANGE, t), head.x, head.y, 15, 0.2), { line: 3 });
  face(ctx, head.x, head.y + 1, L(14, 22), t < 0.45 ? 'sad' : 'happy');
  if (t >= 1) {
    sparkleStar(ctx, head.x + 34, head.y - 28, 8);
    sparkleStar(ctx, head.x - 34, head.y + 10, 6);
  }
}

function mixDull(color: string): string {
  return lighten(darken(color, 0.25), 0.25);
}

/** Konev: hubice vlevo nahoře (origin), ucho vpravo. */
function wateringCan(ctx: Ctx): void {
  softShadow(ctx, 84, 104, 46, 5, 0.25);
  // hubice
  poly(ctx, [[10, 14], [24, 8], [66, 62], [54, 74]], 3);
  paint(ctx, hshade(ctx, '#5aa9e6', 10, 66, 0.3), { line: 4 });
  rrect(ctx, 2, 4, 26, 18, 6);
  paint(ctx, vshade(ctx, GOLD, 4, 22, 0.25), { line: 3.5 });
  // ucho
  ctx.beginPath();
  ctx.moveTo(110, 40);
  ctx.quadraticCurveTo(146, 40, 128, 88);
  outline(ctx, 14);
  ctx.beginPath();
  ctx.moveTo(110, 40);
  ctx.quadraticCurveTo(146, 40, 128, 88);
  outline(ctx, 7, '#5aa9e6');
  // tělo
  rrect(ctx, 50, 36, 76, 66, 16);
  paint(ctx, hshade(ctx, '#5aa9e6', 50, 126, 0.3), { line: 4.5 });
  rrect(ctx, 46, 30, 84, 14, 7);
  paint(ctx, vshade(ctx, '#8ccaf5', 30, 44, 0.2), { line: 3.5 });
  heart(ctx, 88, 72, 11);
  paint(ctx, PINK, { line: 2.5 });
  gloss(ctx, 64, 56, 6, 12, 0.5, 0);
}

// ---------- listí a hrábě ----------

/** Spadané listí: 4 lístky (výřezy 48×48), dají se shrabat. */
function leaves(ctx: Ctx): void {
  const cols = [ORANGE, '#e5533d', YELLOW, '#c47a2c'];
  cols.forEach((c, i) => {
    const cx = 24 + i * 48;
    ctx.save();
    ctx.translate(cx, 24);
    ctx.rotate(i * 0.9);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(16, -6, 0, 18);
    ctx.quadraticCurveTo(-16, -6, 0, -18);
    paint(ctx, c, { line: 2.5 });
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 20);
    outline(ctx, 1.6, darken(c, 0.35));
    ctx.restore();
  });
}

/** Vrstva listí přes trávník (hráběmi se stírá). */
function lawnDirt(ctx: Ctx): void {
  const { w, h } = GARDEN.lawn;
  clipped(ctx, () => ellipse(ctx, w / 2, h / 2, w / 2 - 2, h / 2 - 2), () => {
    ctx.fillStyle = 'rgba(196,122,44,0.28)';
    ctx.fillRect(0, 0, w, h);
    const r = rand(55);
    const cols = [ORANGE, '#e5533d', YELLOW, '#c47a2c'];
    for (let i = 0; i < 90; i++) {
      ctx.save();
      ctx.translate(r() * w, r() * h);
      ctx.rotate(r() * Math.PI * 2);
      ctx.scale(0.5 + r() * 0.3, 0.5 + r() * 0.3);
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.quadraticCurveTo(16, -6, 0, 18);
      ctx.quadraticCurveTo(-16, -6, 0, -18);
      ctx.fillStyle = cols[i % 4];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(91,58,41,0.6)';
      ctx.stroke();
      ctx.restore();
    }
  });
}

/** Hrábě: násada, zuby dole (origin = konce zubů). */
function rake(ctx: Ctx): void {
  rrect(ctx, 39, 4, 12, 220, 6);
  paint(ctx, hshade(ctx, WOOD, 39, 51, 0.3), { line: 3.5 });
  circle(ctx, 45, 10, 6);
  paint(ctx, GREEN, { line: 2.5 });
  rrect(ctx, 6, 220, 78, 14, 6);
  paint(ctx, vshade(ctx, RED, 220, 234, 0.2), { line: 3.5 });
  for (let x = 12; x <= 78; x += 11) {
    rrect(ctx, x - 3, 230, 6, 26, 3);
    paint(ctx, '#c9d6e0', { line: 2.5 });
  }
}

// ---------- králíček a mrkev ----------

function carrot(ctx: Ctx): void {
  for (const [dx, a] of [[-7, -0.35], [0, 0], [7, 0.35]] as const) {
    ctx.save();
    ctx.translate(22 + dx, 30);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -14, 6, 16, 0, 0, Math.PI * 2);
    paint(ctx, LEAF, { line: 2.5 });
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(10, 32);
  ctx.quadraticCurveTo(22, 26, 34, 32);
  ctx.quadraticCurveTo(30, 80, 22, 108);
  ctx.quadraticCurveTo(14, 80, 10, 32);
  ctx.closePath();
  paint(ctx, hshade(ctx, ORANGE, 10, 34, 0.25), { line: 3.5 });
  for (const y of [50, 66, 82]) {
    ctx.beginPath();
    ctx.moveTo(15, y);
    ctx.lineTo(21, y + 2);
    outline(ctx, 2, darken(ORANGE, 0.3));
  }
}

/** Králíček sedí čelem k nám. `munch` = žvýká (zavřená očička, nafouklé tvářičky). */
function rabbit(ctx: Ctx, munch: boolean): void {
  ctx.translate(0, RABBIT_PAD);
  const c = 85;
  const FUR = '#f4f1ee';
  softShadow(ctx, c, 162, 62, 7, 0.3);
  // uši
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(c + s * 22, 46);
    ctx.rotate(s * (munch ? 0.32 : 0.18));
    ctx.beginPath();
    ctx.ellipse(0, -26, 14, 34, 0, 0, Math.PI * 2);
    paint(ctx, FUR, { line: 4 });
    ctx.beginPath();
    ctx.ellipse(0, -24, 7, 25, 0, 0, Math.PI * 2);
    paint(ctx, '#ffc2d4', { line: false });
    ctx.restore();
  }
  // tělo a tlapky
  ellipse(ctx, c, 128, 52, 40);
  paint(ctx, rshade(ctx, FUR, c, 118, 52, 0.15), { line: 4.5 });
  for (const s of [-1, 1]) {
    ellipse(ctx, c + s * 22, 160, 17, 8);
    paint(ctx, FUR, { line: 3.5 });
  }
  // hlava
  ellipse(ctx, c, 84, 46, 40);
  paint(ctx, rshade(ctx, FUR, c, 76, 46, 0.15), { line: 4.5 });
  if (munch) {
    for (const s of [-1, 1]) {
      circle(ctx, c + s * 24, 100, 13);
      paint(ctx, '#ffe1ea', { line: 3 });
    }
  }
  face(ctx, c, 84, 46, munch ? 'joy' : 'happy');
  // čumáček a fousky
  ellipse(ctx, c, 96, 6, 4);
  paint(ctx, PINK, { line: 2 });
  for (const s of [-1, 1]) {
    for (const dy of [-3, 4]) {
      ctx.beginPath();
      ctx.moveTo(c + s * 12, 98 + dy);
      ctx.lineTo(c + s * 38, 94 + dy * 2);
      outline(ctx, 1.8);
    }
  }
  if (!munch) {
    // zoubky
    rrect(ctx, c - 5, 102, 10, 9, 2);
    paint(ctx, '#ffffff', { line: 2 });
  }
}

/** Puntík počítání (kolik mrkviček králíček ještě sní). */
function countDot(ctx: Ctx, full: boolean): void {
  circle(ctx, 20, 20, 15);
  if (full) {
    paint(ctx, rshade(ctx, ORANGE, 20, 20, 15, 0.2), { line: 3.5 });
    sparkleStar(ctx, 27, 12, 5);
  } else {
    ctx.fillStyle = 'rgba(255,169,77,0.18)';
    ctx.fill();
    ctx.setLineDash([5, 4]);
    outline(ctx, 3, ORANGE);
    ctx.setLineDash([]);
  }
}

// ---------- ptačí budka ----------

function birdhouse(ctx: Ctx): void {
  rrect(ctx, 54, 110, 12, 34, 3);
  paint(ctx, darken(WOOD, 0.1), { line: 3 });
  rrect(ctx, 22, 50, 76, 68, 8);
  paint(ctx, vshade(ctx, '#7fd8c3', 50, 118, 0.2), { line: 4.5 });
  poly(ctx, [[10, 56], [60, 10], [110, 56]], 6);
  paint(ctx, vshade(ctx, RED, 10, 56, 0.2), { line: 4.5 });
  circle(ctx, 60, 80, 15);
  paint(ctx, '#4a2e20', { line: 3.5 });
  rrect(ctx, 52, 100, 16, 6, 3);
  paint(ctx, WOOD, { line: 2.5 });
  heart(ctx, 60, 38, 7);
  paint(ctx, '#ffffff', { line: 2 });
}

function bird(ctx: Ctx): void {
  ellipse(ctx, 30, 28, 22, 18);
  paint(ctx, rshade(ctx, YELLOW, 26, 24, 22, 0.2), { line: 3.5 });
  ctx.beginPath();
  ctx.ellipse(36, 32, 11, 7, -0.4, 0, Math.PI * 2);
  paint(ctx, darken(YELLOW, 0.1), { line: 3 });
  poly(ctx, [[8, 24], [0, 28], [8, 32]], 1);
  paint(ctx, ORANGE, { line: 2.5 });
  circle(ctx, 18, 21, 3.5);
  paint(ctx, '#3a2a20', { line: false });
  circle(ctx, 17, 20, 1.3);
  paint(ctx, '#ffffff', { line: false });
}

// ---------- hromádka listí, ježek, motýlek, mokrá hlína ----------

/** Hromádka shrabaného listí (kopeček, pata dole uprostřed). */
function leafPile(ctx: Ctx): void {
  const { w, h } = GARDEN.pile;
  softShadow(ctx, w / 2, h - 6, w / 2 - 8, 6, 0.25);
  const mound = () => {
    ctx.beginPath();
    ctx.moveTo(8, h - 8);
    ctx.bezierCurveTo(14, 18, w - 14, 18, w - 8, h - 8);
    ctx.closePath();
  };
  mound();
  paint(ctx, vshade(ctx, '#d98a3a', 18, h, 0.25), { line: 4 });
  const cols = [ORANGE, '#e5533d', YELLOW, '#c47a2c'];
  const r = rand(77);
  clipped(ctx, mound, () => {
    for (let i = 0; i < 46; i++) {
      ctx.save();
      ctx.translate(10 + r() * (w - 20), 20 + r() * (h - 26));
      ctx.rotate(r() * Math.PI * 2);
      ctx.scale(0.45 + r() * 0.25, 0.45 + r() * 0.25);
      leafShape(ctx);
      ctx.fillStyle = cols[i % 4];
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(91,58,41,0.55)';
      ctx.stroke();
      ctx.restore();
    }
  });
  // pár lístků trčí ven z kopečku
  for (const [x, y, a, c] of [[30, 36, -0.8, 0], [74, 20, 0.2, 2], [116, 34, 0.9, 1], [54, 26, -0.3, 3]] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.scale(0.55, 0.55);
    leafShape(ctx);
    paint(ctx, cols[c], { line: 3.5 });
    ctx.restore();
  }
}

function leafShape(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(16, -6, 0, 18);
  ctx.quadraticCurveTo(-16, -6, 0, -18);
}

/** Hlavička ježka z profilu (vykukuje z boku hromádky), čumáček vpravo, `blink` = mrkne. */
function hedgehog(ctx: Ctx, blink: boolean): void {
  const SPINE = '#7a5236';
  const SKIN = '#f3d3ad';
  // bodlinky: zubatý oblouk za hlavou
  ctx.beginPath();
  ctx.moveTo(56, 62);
  const n = 11;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * 0.42 + (i / n) * Math.PI * 1.05;
    const r = i % 2 ? 30 : 40;
    ctx.lineTo(46 + Math.cos(a) * r, 40 + Math.sin(a) * r);
  }
  ctx.lineTo(62, 14);
  ctx.closePath();
  paint(ctx, rshade(ctx, SPINE, 36, 30, 40, 0.2), { line: 3.5 });
  // obličej do špičky s čumáčkem
  ctx.beginPath();
  ctx.moveTo(48, 20);
  ctx.quadraticCurveTo(70, 14, 94, 40);
  ctx.quadraticCurveTo(80, 56, 52, 62);
  ctx.quadraticCurveTo(38, 42, 48, 20);
  ctx.closePath();
  paint(ctx, rshade(ctx, SKIN, 60, 32, 34, 0.15), { line: 3.5 });
  // ouško
  circle(ctx, 54, 20, 7);
  paint(ctx, SKIN, { line: 3 });
  circle(ctx, 54, 20, 3.5);
  paint(ctx, '#e9a9a0', { line: false });
  // oko a tvářička
  if (blink) {
    ctx.beginPath();
    ctx.arc(68, 32, 4.5, Math.PI * 0.15, Math.PI * 0.85);
    outline(ctx, 2.5);
  } else {
    circle(ctx, 68, 32, 4.5);
    paint(ctx, '#3a2a20', { line: false });
    circle(ctx, 66.6, 30.4, 1.7);
    paint(ctx, '#ffffff', { line: false });
  }
  ellipse(ctx, 66, 44, 5, 3);
  ctx.fillStyle = 'rgba(255,120,130,0.5)';
  ctx.fill();
  // čumáček
  circle(ctx, 94, 40, 5.5);
  paint(ctx, '#3a2a20', { line: false });
  circle(ctx, 92.5, 38.5, 1.6);
  paint(ctx, '#ffffff', { line: false });
}

/** Myška z boku (běží doprava), `munch` = chroupe (nafouklá tvářička, zavřené očko). */
function mouseSide(ctx: Ctx, munch: boolean): void {
  const GREY = '#b9b3c4';
  softShadow(ctx, 46, 54, 30, 4, 0.25);
  // ocásek
  ctx.beginPath();
  ctx.moveTo(22, 40);
  ctx.bezierCurveTo(8, 44, 2, 30, 10, 18);
  outline(ctx, 3.5, '#e9a9b8');
  // tělo a tlapky
  for (const x of [32, 56]) {
    ellipse(ctx, x, 52, 6, 3.5);
    paint(ctx, '#f7c9d6', { line: 2.5 });
  }
  ellipse(ctx, 42, 38, 24, 15);
  paint(ctx, rshade(ctx, GREY, 40, 32, 24, 0.2), { line: 3.5 });
  // hlavička s čumáčkem
  ctx.beginPath();
  ctx.moveTo(56, 22);
  ctx.quadraticCurveTo(76, 22, 86, 36);
  ctx.quadraticCurveTo(74, 46, 56, 44);
  ctx.quadraticCurveTo(48, 32, 56, 22);
  ctx.closePath();
  paint(ctx, rshade(ctx, GREY, 64, 30, 20, 0.15), { line: 3.5 });
  if (munch) {
    circle(ctx, 70, 40, 7);
    paint(ctx, '#d6d0de', { line: 2.5 });
  }
  circle(ctx, 60, 18, 10);
  paint(ctx, GREY, { line: 3 });
  circle(ctx, 60, 18, 5.5);
  paint(ctx, '#f7b6c8', { line: false });
  if (munch) {
    ctx.beginPath();
    ctx.arc(70, 29, 3.5, Math.PI * 0.15, Math.PI * 0.85);
    outline(ctx, 2.2);
  } else {
    circle(ctx, 70, 29, 3.4);
    paint(ctx, '#3a2a20', { line: false });
    circle(ctx, 69, 28, 1.2);
    paint(ctx, '#ffffff', { line: false });
  }
  circle(ctx, 86, 36, 3.5);
  paint(ctx, '#ff8fab', { line: 2 });
  for (const dy of [-2, 3]) {
    ctx.beginPath();
    ctx.moveTo(80, 37);
    ctx.lineTo(92, 37 + dy * 2);
    outline(ctx, 1.3, 'rgba(91,58,41,0.7)');
  }
}

/** Koník z boku (běží doprava). `stride` = nohy roztažené v cvalu, jinak u sebe. */
function pony(ctx: Ctx, stride: boolean): void {
  const COAT = '#d8a47a';
  const MANE = '#8a5233';
  const leg = (x: number, a: number) => {
    ctx.save();
    ctx.translate(x, 92);
    ctx.rotate(a);
    rrect(ctx, -7, 0, 14, 52, 6);
    paint(ctx, darken(COAT, 0.06), { line: 3.5 });
    rrect(ctx, -8, 44, 16, 10, 4);
    paint(ctx, '#5b3a29', { line: 2.5 });
    ctx.restore();
  };
  const s = stride ? 0.45 : 0.12;
  // nohy vzadu (za tělem)
  leg(58, s);
  leg(118, -s);
  // ocas
  ctx.beginPath();
  ctx.moveTo(40, 70);
  ctx.bezierCurveTo(18, 66, 10, 90, stride ? 6 : 14, 112);
  ctx.quadraticCurveTo(26, 96, 38, 82);
  ctx.closePath();
  paint(ctx, MANE, { line: 3.5 });
  // tělo
  ellipse(ctx, 86, 82, 50, 28);
  paint(ctx, rshade(ctx, COAT, 80, 72, 50, 0.18), { line: 4 });
  // nohy vpředu
  leg(66, -s);
  leg(110, s);
  // krk a hlava
  ctx.beginPath();
  ctx.moveTo(110, 66);
  ctx.quadraticCurveTo(122, 34, 140, 26);
  ctx.lineTo(154, 46);
  ctx.quadraticCurveTo(140, 64, 132, 90);
  ctx.closePath();
  paint(ctx, COAT, { line: 4 });
  ctx.save();
  ctx.translate(152, 40);
  ctx.rotate(0.5);
  ellipse(ctx, 0, 0, 24, 15);
  paint(ctx, rshade(ctx, COAT, -4, -4, 24, 0.15), { line: 4 });
  ellipse(ctx, 14, 2, 10, 11);
  paint(ctx, lighten(COAT, 0.25), { line: 3 });
  ctx.restore();
  circle(ctx, 165, 51, 2);
  paint(ctx, '#5b3a29', { line: false });
  // ouško
  poly(ctx, [[134, 22], [138, 4], [146, 22]], 2);
  paint(ctx, COAT, { line: 3 });
  // hříva
  for (const [x, y, r] of [[132, 22, 10], [124, 34, 10], [117, 48, 9], [112, 62, 8]] as const) {
    circle(ctx, x, y, r);
    paint(ctx, MANE, { line: 3 });
  }
  // oko a tvářička
  circle(ctx, 150, 32, 4);
  paint(ctx, '#3a2a20', { line: false });
  circle(ctx, 148.6, 30.6, 1.5);
  paint(ctx, '#ffffff', { line: false });
  ellipse(ctx, 152, 44, 5, 3);
  ctx.fillStyle = 'rgba(255,120,130,0.45)';
  ctx.fill();
}

/** Čárkovaný obrys hrábí (kam patří): stejný tvar jako hrábě, jen průsvitný. */
function rakePlace(ctx: Ctx): void {
  const dashed = () => {
    ctx.fillStyle = 'rgba(70,90,60,0.18)';
    ctx.fill();
    ctx.setLineDash([7, 6]);
    outline(ctx, 3, 'rgba(255,255,255,0.95)');
    ctx.setLineDash([]);
  };
  rrect(ctx, 39, 4, 12, 220, 6);
  dashed();
  rrect(ctx, 6, 220, 78, 14, 6);
  dashed();
  for (let x = 12; x <= 78; x += 11) {
    rrect(ctx, x - 3, 230, 6, 26, 3);
    dashed();
  }
}

/** Motýlek shora: `shut` = křídla přiklopená (mává). */
function butterfly(ctx: Ctx, shut: boolean): void {
  const cx = 32;
  const cy = 28;
  const k = shut ? 0.35 : 1;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * 13 * k, cy - 7, 13 * k + 2, 12, s * 0.5, 0, Math.PI * 2);
    paint(ctx, rshade(ctx, PINK, cx + s * 10 * k, cy - 10, 14, 0.2), { line: 3 });
    ctx.beginPath();
    ctx.ellipse(cx + s * 10 * k, cy + 9, 9 * k + 2, 8, -s * 0.5, 0, Math.PI * 2);
    paint(ctx, PURPLE, { line: 3 });
    if (!shut) {
      circle(ctx, cx + s * 14, cy - 8, 3.5);
      paint(ctx, '#ffffff', { line: false });
    }
  }
  ellipse(ctx, cx, cy + 2, 4, 15);
  paint(ctx, '#5b3a29', { line: false });
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.quadraticCurveTo(cx + s * 4, cy - 22, cx + s * 9, cy - 24);
    outline(ctx, 2);
    circle(ctx, cx + s * 9, cy - 24, 2.2);
    paint(ctx, '#5b3a29', { line: false });
  }
}

/** Tmavá mokrá hlína pod zalitou kytkou. */
function wetSoil(ctx: Ctx): void {
  const { w, h } = WET_SOIL;
  ellipse(ctx, w / 2, h / 2, w / 2 - 2, h / 2 - 2);
  ctx.fillStyle = 'rgba(60,34,16,0.45)';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (const [x, y] of [[w * 0.3, h * 0.45], [w * 0.62, h * 0.35], [w * 0.5, h * 0.62]] as const) {
    ellipse(ctx, x, y, 4, 2);
    ctx.fill();
  }
}

// ---------- velká oslava ----------

function trophy(ctx: Ctx): void {
  const c = 120;
  softShadow(ctx, c, 290, 90, 10, 0.3);
  // ouška
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(c + s * 78, 84, 30, 40, 0, 0, Math.PI * 2);
    outline(ctx, 18);
    ctx.beginPath();
    ctx.ellipse(c + s * 78, 84, 30, 40, 0, 0, Math.PI * 2);
    outline(ctx, 10, GOLD);
  }
  // pohár
  ctx.beginPath();
  ctx.moveTo(c - 80, 24);
  ctx.lineTo(c + 80, 24);
  ctx.quadraticCurveTo(c + 78, 140, c + 14, 170);
  ctx.lineTo(c - 14, 170);
  ctx.quadraticCurveTo(c - 78, 140, c - 80, 24);
  ctx.closePath();
  paint(ctx, hshade(ctx, GOLD, c - 80, c + 80, 0.35), { line: 6 });
  rrect(ctx, c - 88, 14, 176, 20, 10);
  paint(ctx, vshade(ctx, lighten(GOLD, 0.2), 14, 34, 0.2), { line: 5 });
  // noha a podstavec
  rrect(ctx, c - 14, 166, 28, 52, 6);
  paint(ctx, hshade(ctx, GOLD, c - 14, c + 14, 0.35), { line: 5 });
  rrect(ctx, c - 62, 214, 124, 30, 10);
  paint(ctx, vshade(ctx, GOLD, 214, 244, 0.3), { line: 5 });
  rrect(ctx, c - 80, 240, 160, 44, 12);
  paint(ctx, vshade(ctx, '#8a5a32', 240, 284, 0.25), { line: 5 });
  rrect(ctx, c - 50, 252, 100, 20, 5);
  paint(ctx, vshade(ctx, lighten(GOLD, 0.25), 252, 272, 0.2), { line: 3 });
  // hvězda a domeček na poháru
  star(ctx, c, 88, 38, 17);
  paint(ctx, '#ffffff', { line: 4.5 });
  heart(ctx, c, 92, 12);
  paint(ctx, PINK, { line: 3 });
  shine(ctx, c - 62, 44, 14, 80, 0.55);
  sparkleStar(ctx, c + 60, 40, 14);
  sparkleStar(ctx, c - 40, 150, 10);
}

function rainbow(ctx: Ctx): void {
  const cols = [RED, ORANGE, YELLOW, GREEN, '#4a8fe0', PURPLE];
  const cx = 450;
  const cy = 440;
  cols.forEach((col, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 420 - i * 30, Math.PI, 0);
    ctx.lineWidth = 32;
    ctx.strokeStyle = col;
    ctx.stroke();
  });
  // obláčky na koncích
  for (const x of [cx - 340, cx + 340]) {
    for (const [dx, dy, r] of [[-40, 0, 34], [0, -16, 44], [44, 0, 34]] as const) {
      circle(ctx, x + dx, cy - 30 + dy, r);
      paint(ctx, '#ffffff', { line: 4 });
    }
    rrect(ctx, x - 74, cy - 30, 148, 30, 14);
    paint(ctx, '#ffffff', { line: false });
  }
}

// ---------- slunce ----------

/** Slunce s obličejem a paprsky (střed textury = střed slunce). `mood` = jak se tváří. */
function sun(ctx: Ctx, mood: 'happy' | 'blink'): void {
  const [sx, sy] = [100, 100];
  circle(ctx, sx, sy, 56);
  paint(ctx, rshade(ctx, YELLOW, sx - 10, sy - 10, 56, 0.15), { line: 4.5 });
  face(ctx, sx, sy + 2, 56, mood);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 68, sy + Math.sin(a) * 68);
    ctx.lineTo(sx + Math.cos(a) * 88, sy + Math.sin(a) * 88);
    outline(ctx, 6, YELLOW);
  }
}

// ---------- pozadí ----------

function garden(ctx: Ctx): void {
  const G = GARDEN;
  // obloha, slunce, kopce
  const sky = ctx.createLinearGradient(0, 0, 0, G.grassTop);
  sky.addColorStop(0, '#7ec8f5');
  sky.addColorStop(1, '#d6f0ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, G.grassTop + 10);
  // slunce je živá dekorace (`garden_sun`), kousek vlevo: vpravo nahoře je žárovka s nápovědou
  for (const [x, r, c] of [[300, 420, '#a8dd8f'], [900, 520, '#9ad681']] as const) {
    ellipse(ctx, x, G.grassTop + 40, r, 150);
    paint(ctx, c, { line: false });
  }
  fence(ctx);
  grass(ctx, H);
  const r = rand(4);
  ctx.strokeStyle = 'rgba(60,140,60,0.45)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 140; i++) {
    const x = r() * W;
    const y = G.grassTop + 30 + r() * (H - G.grassTop - 30);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3, y - 10);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 6, y - 12);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i++) {
    const x = r() * W;
    const y = G.grassTop + 40 + r() * (H - G.grassTop - 50);
    for (let k = 0; k < 5; k++) {
      circle(ctx, x + Math.cos((k / 5) * Math.PI * 2) * 5, y + Math.sin((k / 5) * Math.PI * 2) * 5, 3.5);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    circle(ctx, x, y, 2.5);
    ctx.fillStyle = YELLOW;
    ctx.fill();
  }

  tree(ctx, true);

  // jahodový záhon
  const B = G.berryBed;
  ellipse(ctx, B.x, B.y, B.w / 2, B.h / 2);
  paint(ctx, vshade(ctx, SOIL, B.y - B.h / 2, B.y + B.h / 2, 0.2), { line: 4.5 });
  for (let i = 0; i < 6; i++) {
    const x = B.x - B.w / 2 + 34 + i * ((B.w - 68) / 5);
    for (const a of [-0.8, 0, 0.8]) {
      ctx.save();
      ctx.translate(x, B.y - 2);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -16, 10, 16, 0, 0, Math.PI * 2);
      paint(ctx, GREEN, { line: 3 });
      ctx.restore();
    }
  }

  pole(ctx);

  // záhon s kytičkami
  const F = G.flowerBed;
  rrect(ctx, F.x - F.w / 2, F.y - F.h / 2, F.w, F.h, 30);
  paint(ctx, vshade(ctx, SOIL, F.y - F.h / 2, F.y + F.h / 2, 0.2), { line: 4.5 });
  for (let x = F.x - F.w / 2 + 16; x < F.x + F.w / 2 - 10; x += 34) {
    circle(ctx, x, F.y + F.h / 2 - 4, 9);
    paint(ctx, '#c9b8a6', { line: 3 });
  }

  // králíkárna
  const K = G.hutch;
  const kl = K.x - K.w / 2;
  const kt = K.y - K.h / 2;
  softShadow(ctx, K.x, K.y + K.h / 2, K.w / 2, 10, 0.25);
  rrect(ctx, kl, kt + 40, K.w, K.h - 40, 10);
  paint(ctx, vshade(ctx, WOOD, kt + 40, kt + K.h, 0.2), { line: 5 });
  rrect(ctx, kl + 22, kt + 62, K.w - 44, K.h - 80, 10);
  paint(ctx, '#6e4a2c', { line: 4 });
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let x = kl + 34; x < kl + K.w - 22; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, kt + 64);
    ctx.lineTo(x, kt + K.h - 20);
    ctx.stroke();
  }
  poly(ctx, [[kl - 16, kt + 48], [K.x, kt], [kl + K.w + 16, kt + 48]], 8);
  paint(ctx, vshade(ctx, RED, kt, kt + 48, 0.2), { line: 5 });
  heart(ctx, K.x, kt + 30, 9);
  paint(ctx, '#ffffff', { line: 2 });

  // bedýnka na mrkev
  const C = G.crate;
  rrect(ctx, C.x - C.w / 2, C.y - C.h / 2, C.w, C.h, 8);
  paint(ctx, vshade(ctx, WOOD, C.y - C.h / 2, C.y + C.h / 2, 0.2), { line: 4.5 });
  for (const y of [C.y - 12, C.y + 14]) {
    ctx.beginPath();
    ctx.moveTo(C.x - C.w / 2 + 6, y);
    ctx.lineTo(C.x + C.w / 2 - 6, y);
    outline(ctx, 3, darken(WOOD, 0.3));
  }

  vignette(ctx);
}

/** Plot (plaňky a dvě latě); spodek plotu zakryje tráva. */
function fence(ctx: Ctx): void {
  for (let x = 10; x < W; x += 52) {
    poly(ctx, [[x, 352], [x + 18, 334], [x + 36, 352], [x + 36, 424], [x, 424]], 3);
    paint(ctx, vshade(ctx, '#ffffff', 334, 424, 0.12), { line: 3.5 });
  }
  for (const y of [362, 402]) {
    rrect(ctx, -4, y, W + 8, 12, 4);
    paint(ctx, '#f2ece4', { line: 3.5 });
  }
}

/** Tráva od horního okraje (vlnka) po `bottom`. */
function grass(ctx: Ctx, bottom: number): void {
  const top = GARDEN.grassTop;
  ctx.fillStyle = vshade(ctx, GRASS, top, H, 0.18);
  ctx.fillRect(0, top, W, bottom - top);
  ctx.beginPath();
  ctx.moveTo(0, top);
  for (let x = 0; x <= W; x += 32) ctx.quadraticCurveTo(x + 16, top - 10, x + 32, top);
  ctx.lineTo(W, top + 20);
  ctx.lineTo(0, top + 20);
  ctx.closePath();
  paint(ctx, GRASS, { line: 4 });
}

/** Jabloň (kmen a koruna); `shadow` = i se stínem na trávě. */
function tree(ctx: Ctx, shadow: boolean): void {
  const T = GARDEN.tree;
  if (shadow) softShadow(ctx, T.x, T.trunkBottom, 110, 16, 0.25);
  ctx.beginPath();
  ctx.moveTo(T.x - 26, T.trunkBottom);
  ctx.quadraticCurveTo(T.x - 16, T.y + 120, T.x - 20, T.y + 40);
  ctx.lineTo(T.x + 22, T.y + 40);
  ctx.quadraticCurveTo(T.x + 16, T.y + 120, T.x + 30, T.trunkBottom);
  ctx.closePath();
  paint(ctx, hshade(ctx, '#a0683a', T.x - 26, T.x + 30, 0.3), { line: 5 });
  const tr = rand(12);
  blob(ctx, T.x, T.y, T.r, tr, 11, 0.14);
  paint(ctx, rshade(ctx, '#6cc25f', T.x - 30, T.y - 40, T.r, 0.25), { line: 5 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    blob(ctx, T.x + Math.cos(a) * T.r * 0.5, T.y + Math.sin(a) * T.r * 0.45, 30, tr, 8, 0.2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
  }
}

/** Tyč s ptačí budkou (budka je živá dekorace). */
function pole(ctx: Ctx): void {
  const P = GARDEN.pole;
  rrect(ctx, P.x - 7, P.y + 60, 14, GARDEN.grassTop + 40 - P.y - 60, 4);
  paint(ctx, hshade(ctx, WOOD, P.x - 7, P.x + 7, 0.3), { line: 3.5 });
}

/** Ztmavené okraje obrazovky (přes celé pozadí). */
function vignette(ctx: Ctx): void {
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.75);
  v.addColorStop(0, 'rgba(40,80,40,0)');
  v.addColorStop(1, 'rgba(40,80,40,0.14)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/** Pás trávy na kraji, který zakryje kopyta koníka za plotem (tráva níž má stébla). */
export const FRONT_GRASS = 416;
/** Výška vrstvy `garden_front`: sahá po patu jabloně. */
const FRONT_H = GARDEN.tree.trunkBottom + 6;

/**
 * Co je na zahradě před koníkem, který běží za plotem: plot, okraj trávy, jabloň a tyč s budkou.
 * Kreslí se stejně jako v pozadí (stejné pixely, i se ztmavením okrajů), jen bez stínů na trávě.
 */
function front(ctx: Ctx): void {
  fence(ctx);
  grass(ctx, FRONT_GRASS);
  tree(ctx, false);
  pole(ctx);
  ctx.globalCompositeOperation = 'source-atop';
  vignette(ctx);
  ctx.globalCompositeOperation = 'source-over';
}

export const GARDEN_ART: Record<string, ArtDef> = {
  room_garden: { w: W, h: H, draw: garden },
  apple: { w: 60, h: 60, draw: apple },
  apple_basket: { w: GARDEN.basket.w, h: GARDEN.basket.h, draw: (ctx) => basket(ctx, 'front') },
  apple_basket_inside: { w: GARDEN.basket.w, h: GARDEN.basket.h, draw: (ctx) => basket(ctx, 'inside') },
  strawberry: { w: 56, h: 62, draw: (ctx) => {
    ctx.translate(3, 4);
    strawberry(ctx);
  } },
  berry_bowl: { w: GARDEN.bowl.w, h: GARDEN.bowl.h, draw: (ctx) => bowl(ctx, 'front') },
  berry_bowl_inside: { w: GARDEN.bowl.w, h: GARDEN.bowl.h, draw: (ctx) => bowl(ctx, 'inside') },
  ...Object.fromEntries(
    Object.entries(FLOWER_COL).flatMap(([k, c]) => [
      [`flower_${k}_wilt`, { w: FLOWER.w, h: FLOWER.h, draw: (ctx: Ctx) => flower(ctx, c, 0) }],
      [`flower_${k}`, { w: FLOWER.w, h: FLOWER.h, draw: (ctx: Ctx) => flower(ctx, c, 1) }],
      // mezikroky růstu při zalévání (stonek se narovnává)
      ...Array.from({ length: FLOWER_STEPS }, (_, i) => [
        `flower_${k}_grow${i + 1}`,
        { w: FLOWER.w, h: FLOWER.h, draw: (ctx: Ctx) => flower(ctx, c, (i + 1) / (FLOWER_STEPS + 1)) },
      ]),
    ]),
  ),
  watering_can: { w: 150, h: 112, draw: wateringCan },
  leaves: {
    w: 192, h: 48,
    frames: { l0: [0, 0, 48, 48], l1: [48, 0, 48, 48], l2: [96, 0, 48, 48], l3: [144, 0, 48, 48] },
    draw: leaves,
  },
  lawn: { w: GARDEN.lawn.w, h: GARDEN.lawn.h, draw: () => {} },
  lawn_dirt: { w: GARDEN.lawn.w, h: GARDEN.lawn.h, draw: lawnDirt },
  rake: { w: 90, h: 262, draw: rake },
  rake_icon: { w: 110, h: 110, draw: (ctx) => {
    ctx.translate(84, 2);
    ctx.rotate(0.65);
    ctx.scale(0.4, 0.4);
    rake(ctx);
  } },
  carrot: { w: 48, h: 120, draw: (ctx) => {
    ctx.translate(2, 6);
    carrot(ctx);
  } },
  rabbit: { w: GARDEN.rabbit.w, h: GARDEN.rabbit.h + RABBIT_PAD + 8, draw: (ctx) => rabbit(ctx, false) },
  rabbit_munch: { w: GARDEN.rabbit.w, h: GARDEN.rabbit.h + RABBIT_PAD + 8, draw: (ctx) => rabbit(ctx, true) },
  count_dot: { w: 40, h: 40, draw: (ctx) => countDot(ctx, false) },
  count_dot_full: { w: 40, h: 40, draw: (ctx) => countDot(ctx, true) },
  birdhouse: { w: 120, h: 150, draw: birdhouse },
  bird: { w: 66, h: 54, draw: (ctx) => {
    ctx.translate(4, 2);
    bird(ctx);
  } },
  garden_sun: { w: 200, h: 200, draw: (ctx) => sun(ctx, 'happy') },
  garden_sun_blink: { w: 200, h: 200, draw: (ctx) => sun(ctx, 'blink') },
  leaf_pile: { w: GARDEN.pile.w, h: GARDEN.pile.h, draw: leafPile },
  hedgehog: { w: 100, h: 86, draw: (ctx) => hedgehog(ctx, false) },
  hedgehog_blink: { w: 100, h: 86, draw: (ctx) => hedgehog(ctx, true) },
  garden_mouse: { w: 96, h: 60, draw: (ctx) => mouseSide(ctx, false) },
  garden_mouse_munch: { w: 96, h: 60, draw: (ctx) => mouseSide(ctx, true) },
  pony: { w: 184, h: 152, draw: (ctx) => pony(ctx, false) },
  pony_run: { w: 184, h: 152, draw: (ctx) => pony(ctx, true) },
  garden_front: { w: W, h: FRONT_H, draw: front },
  rake_place: { w: 90, h: 262, draw: rakePlace },
  butterfly: { w: 64, h: 58, draw: (ctx) => butterfly(ctx, false) },
  butterfly_shut: { w: 64, h: 58, draw: (ctx) => butterfly(ctx, true) },
  wet_soil: { w: WET_SOIL.w, h: WET_SOIL.h, draw: wetSoil },
  trophy: { w: 240, h: 300, draw: trophy },
  rainbow: { w: 900, h: 470, draw: rainbow },
};
