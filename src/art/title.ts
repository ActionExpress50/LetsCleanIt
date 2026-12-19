/**
 * Drobnosti, které oživují úvodní obrazovku: ptáček, veverka, kočička, kytičky, déšť,
 * světlo v okně a dveře chaloupky, obličej sluníčka.
 * Rozměry chaloupky jsou v souřadnicích její textury (`cottage` v backdrops.ts).
 */
import { type Ctx, circle, clipped, darken, ellipse, face, gloss, outline, paint, poly, rrect, rshade, vshade } from './paint';
import { heart } from './objects';
import type { ArtDef } from './types';

/** Dveře, okna a komín chaloupky (v její textuře 340×300). */
export const COTTAGE_DOOR = { x: 146, y: 194, w: 52, h: 102 } as const;
export const COTTAGE_WINDOWS = [60, 222] as const;
export const COTTAGE_WINDOW = { y: 166, w: 62, h: 58 } as const;
export const COTTAGE_CHIMNEY = { x: 245, y: 16 } as const;
/** Okraj kolem dveří a oken v texturách (obrys přesahuje). */
export const PAD = 4;
/** Okno se kreslí jen nad truhlíkem (ten je přes spodek okna). */
const BOX_TOP = 228;

/** Sluníčko na pozadí (bg_outdoor). */
export const SUN = { x: 1170, y: 100, r: 60 } as const;

const SQUIRREL = '#c8743a';
const BIRD = '#5aa9e6';

function door(ctx: Ctx): void {
  const { w, h } = COTTAGE_DOOR;
  ctx.translate(PAD, PAD);
  rrect(ctx, 0, 0, w, h, 24);
  paint(ctx, vshade(ctx, '#9c6435', 0, h, 0.2), { line: 5 });
  circle(ctx, 40, 54, 5);
  paint(ctx, '#ffd23f', { line: 2.5 });
  heart(ctx, 26, 28, 8);
  paint(ctx, '#ff8fb1', { line: false });
}

/** Za dveřmi: teplé světlo z předsíně. */
function doorway(ctx: Ctx): void {
  const { w, h } = COTTAGE_DOOR;
  ctx.translate(PAD, PAD);
  rrect(ctx, 0, 0, w, h, 24);
  const g = ctx.createRadialGradient(w * 0.6, h * 0.55, 6, w * 0.6, h * 0.55, h * 0.7);
  g.addColorStop(0, '#ffe7a3');
  g.addColorStop(0.5, '#e0a35c');
  g.addColorStop(1, '#6b4128');
  paint(ctx, g, { line: 5 });
}

/** Rozsvícené okno (bez spodku, ten zakrývá truhlík s kytičkami). */
function windowLight(ctx: Ctx): void {
  const { y, w, h } = COTTAGE_WINDOW;
  ctx.translate(PAD, PAD - y);
  clipped(ctx, () => {
    ctx.beginPath();
    ctx.rect(-PAD, y - PAD, w + 2 * PAD, BOX_TOP - y + PAD);
  }, () => {
    rrect(ctx, 0, y, w, h, 8);
    const g = ctx.createRadialGradient(w / 2, y + h / 2, 4, w / 2, y + h / 2, w * 0.7);
    g.addColorStop(0, '#fff6c4');
    g.addColorStop(1, '#ffc94d');
    paint(ctx, g, { line: 5 });
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w / 2, y + 2);
    ctx.lineTo(w / 2, y + h - 2);
    ctx.moveTo(2, y + h / 2);
    ctx.lineTo(w - 2, y + h / 2);
    ctx.stroke();
    gloss(ctx, 16, y + 12, 8, 4, 0.7);
    // kytičky v truhlíku jsou přes spodek okna – nakreslit znovu
    for (let k = 0; k < 4; k++) {
      circle(ctx, 8 + k * 15, 226, 7);
      paint(ctx, k % 2 ? '#ffd23f' : '#ff8fb1', { line: 2.5 });
    }
  });
}

/**
 * Černá kočička sedí vedle dveří, kouká zelenýma očima a občas mrkne; ocásek kolem tlapek.
 * Malinko větší, než by byla vedle dveří doopravdy.
 */
export const CAT_K = 0.36;
export const CAT_W = 116;
export const CAT_H = 136;
const BLACK_CAT = '#3a3540';
const CAT_SHADE = '#5a5363';
const CAT_LINE = '#1f1b24';

export function sittingCat(ctx: Ctx, blink: boolean, K = CAT_K): void {
  ctx.scale(K, K);
  /** Tloušťka čáry v pixelech na obrazovce → v jednotkách kresby. */
  const L = (px: number) => px / K;
  const cx = 50;
  // stín
  ellipse(ctx, cx + 6, 118, 44, 7);
  ctx.fillStyle = 'rgba(60,90,40,0.3)';
  ctx.fill();
  // tělíčko (hruška)
  ctx.beginPath();
  ctx.moveTo(cx - 16, 52);
  ctx.quadraticCurveTo(cx - 40, 96, cx - 28, 116);
  ctx.lineTo(cx + 28, 116);
  ctx.quadraticCurveTo(cx + 40, 96, cx + 16, 52);
  ctx.closePath();
  paint(ctx, rshade(ctx, CAT_SHADE, cx - 8, 78, 46, 0.45), { line: L(2.5), stroke: CAT_LINE });
  // ocásek kolem tlapek
  const tail = () => {
    ctx.beginPath();
    ctx.moveTo(cx + 26, 108);
    ctx.quadraticCurveTo(cx + 54, 104, cx + 46, 116);
    ctx.quadraticCurveTo(cx + 30, 124, cx - 14, 118);
  };
  tail();
  outline(ctx, 10 + L(5), CAT_LINE);
  tail();
  outline(ctx, 10, BLACK_CAT);
  // přední tlapky
  for (const x of [cx - 11, cx + 11]) {
    ellipse(ctx, x, 114, 9, 7);
    paint(ctx, BLACK_CAT, { line: L(2), stroke: CAT_LINE });
  }
  // uši
  for (const s of [-1, 1]) {
    poly(ctx, [[cx + s * 24, 32], [cx + s * 26, 4], [cx + s * 6, 20]], 3);
    paint(ctx, BLACK_CAT, { line: L(2.2), stroke: CAT_LINE });
    poly(ctx, [[cx + s * 20, 26], [cx + s * 23, 12], [cx + s * 11, 21]], 1);
    paint(ctx, '#ff9fb8', { line: false });
  }
  // hlavička
  ellipse(ctx, cx, 40, 28, 25);
  paint(ctx, rshade(ctx, CAT_SHADE, cx - 6, 32, 30, 0.45), { line: L(2.5), stroke: CAT_LINE });
  // zelená očka (při mrknutí světlé obloučky, ať jsou na černé vidět), čumáček a pusinka
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const ex = cx + s * 11;
    if (blink) {
      ctx.beginPath();
      ctx.arc(ex, 38, 6, Math.PI * 0.15, Math.PI * 0.85);
      outline(ctx, L(1.6), '#e8e0f0');
      continue;
    }
    ellipse(ctx, ex, 38, 7.5, 8.5);
    paint(ctx, rshade(ctx, '#b8e04a', ex, 38, 8.5, 0.25), { line: L(1.2), stroke: CAT_LINE });
    ellipse(ctx, ex, 38.5, 2.6, 6.5);
    paint(ctx, '#1a1620', { line: false });
    circle(ctx, ex - 2.5, 35, 2.2);
    paint(ctx, '#ffffff', { line: false });
  }
  circle(ctx, cx, 48, 3.5);
  paint(ctx, '#ff9fb8', { line: false });
  ctx.beginPath();
  ctx.moveTo(cx, 51);
  ctx.quadraticCurveTo(cx - 3, 57, cx - 7, 55);
  ctx.moveTo(cx, 51);
  ctx.quadraticCurveTo(cx + 3, 57, cx + 7, 55);
  outline(ctx, L(1.2), '#e8e0f0');
  // vousky
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 12, 50);
    ctx.lineTo(cx + s * 30, 47);
    ctx.moveTo(cx + s * 12, 54);
    ctx.lineTo(cx + s * 30, 56);
    outline(ctx, L(0.9), 'rgba(232,224,240,0.8)');
  }
}

/** Veverka vykukuje: hlavička s ušima a tlapky (vejde se za kmen, ~32 px). */
function squirrel(ctx: Ctx): void {
  const cx = 22;
  for (const s of [-1, 1]) {
    poly(ctx, [[cx + s * 6, 14], [cx + s * 12, 0], [cx + s * 14, 16]], 2);
    paint(ctx, SQUIRREL, { line: 3 });
  }
  circle(ctx, cx, 24, 14);
  paint(ctx, rshade(ctx, SQUIRREL, cx, 24, 14, 0.2), { line: 3.5 });
  ellipse(ctx, cx, 31, 8, 6);
  paint(ctx, '#fff1e0', { line: false });
  for (const s of [-1, 1]) {
    circle(ctx, cx + s * 5.5, 21, 2.8);
    ctx.fillStyle = '#3a2a20';
    ctx.fill();
    circle(ctx, cx + s * 5.5 - 1, 20, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  circle(ctx, cx, 28, 2.2);
  ctx.fillStyle = '#5b3a29';
  ctx.fill();
  for (const s of [-1, 1]) {
    ellipse(ctx, cx + s * 7, 41, 5, 4);
    paint(ctx, darken(SQUIRREL, 0.1), { line: 2.5 });
  }
}

/** Letící ptáček (zobák vlevo). `up` = křídlo nahoře. */
function flyingBird(ctx: Ctx, up: boolean): void {
  // ocásek
  poly(ctx, [[48, 30], [62, 22], [62, 36]], 2);
  paint(ctx, darken(BIRD, 0.15), { line: 3 });
  ellipse(ctx, 34, 32, 20, 15);
  paint(ctx, rshade(ctx, BIRD, 30, 28, 20, 0.2), { line: 3.5 });
  ellipse(ctx, 30, 38, 11, 7);
  paint(ctx, '#e6f4ff', { line: false });
  poly(ctx, [[16, 27], [6, 31], [16, 34]], 1);
  paint(ctx, '#ff9a3c', { line: 2.5 });
  circle(ctx, 23, 26, 3.2);
  ctx.fillStyle = '#3a2a20';
  ctx.fill();
  circle(ctx, 22, 25, 1.1);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // křídlo
  ctx.beginPath();
  if (up) {
    ctx.moveTo(30, 28);
    ctx.quadraticCurveTo(34, 2, 52, 4);
    ctx.quadraticCurveTo(48, 22, 44, 30);
  } else {
    ctx.moveTo(30, 34);
    ctx.quadraticCurveTo(36, 58, 52, 54);
    ctx.quadraticCurveTo(48, 40, 44, 32);
  }
  ctx.closePath();
  paint(ctx, darken(BIRD, 0.12), { line: 3 });
}

/** Sluníčko s obličejem: v klidu, nebo se usmívá. Kreslí celé kolečko (zakryje sluníčko v pozadí). */
function sunFace(ctx: Ctx, smile: boolean): void {
  const c = SUN.r + 6;
  circle(ctx, c, c, SUN.r);
  paint(ctx, rshade(ctx, '#ffd23f', c, c, SUN.r, 0.35), { line: 6, stroke: '#e0a800' });
  if (smile) {
    face(ctx, c, c - 4, 66, 'joy');
    return;
  }
  // v klidu: očička a malá pusinka
  for (const s of [-1, 1]) {
    circle(ctx, c + s * 20, c - 4, 6);
    ctx.fillStyle = '#5b3a29';
    ctx.fill();
    circle(ctx, c + s * 20 - 2, c - 6, 2.2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ellipse(ctx, c + s * 30, c + 10, 8, 5);
    ctx.fillStyle = 'rgba(255,120,130,0.45)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(c, c + 6, 7, Math.PI * 0.25, Math.PI * 0.75);
  outline(ctx, 4);
}

/** Kytička na stonku (kořen dole uprostřed), pět lístků kolem žlutého středu. */
const FLOWER_COLORS = { p: '#ff8fb1', v: '#c77dff', w: '#ffffff' } as const;
export const FLOWER_HEAD = { x: 24, y: 22, r: 15 } as const;
/** Výška textury kytičky; stonek končí na y = 88 (kytička je posunutá o 2 px). */
export const FLOWER_H = 96;
export const FLOWER_ROOT = 88;

function titleFlower(ctx: Ctx, color: string): void {
  const { x, y, r } = FLOWER_HEAD;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 4, y + 40, x, 86);
  outline(ctx, 8, '#3f7f35');
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 4, y + 40, x, 86);
  outline(ctx, 4, '#5fae52');
  ctx.beginPath();
  ctx.ellipse(x + 11, 62, 10, 5, -0.5, 0, Math.PI * 2);
  paint(ctx, '#5fae52', { line: 2.5 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    circle(ctx, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, r * 0.55);
    paint(ctx, color, { line: 2.5 });
  }
  circle(ctx, x, y, r * 0.42);
  paint(ctx, '#ffd23f', { line: 2.5 });
}

function petal(ctx: Ctx, color: string, x: number): void {
  ctx.beginPath();
  ctx.ellipse(x, 8, 8, 5.5, 0, 0, Math.PI * 2);
  paint(ctx, color, { line: 2 });
}

/** Mráček, ze kterého prší (šedomodrý). */
function rainCloud(ctx: Ctx): void {
  const parts: [number, number, number][] = [[60, 76, 34], [104, 56, 44], [154, 64, 38], [190, 82, 28], [120, 86, 34], [40, 92, 22]];
  const g = vshade(ctx, '#aebfd3', 20, 110, 0.15);
  for (const [x, y, r] of parts) {
    circle(ctx, x, y + 3, r + 2);
    ctx.fillStyle = 'rgba(80,100,130,0.3)';
    ctx.fill();
  }
  for (const [x, y, r] of parts) {
    circle(ctx, x, y, r);
    ctx.fillStyle = g;
    ctx.fill();
  }
}

function raindrop(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(7, 1);
  ctx.quadraticCurveTo(13, 14, 7, 20);
  ctx.quadraticCurveTo(1, 14, 7, 1);
  ctx.closePath();
  paint(ctx, '#4f9fe0', { line: false });
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  circle(ctx, 5.5, 13, 1.8);
  ctx.fill();
}

const flowerFrames = Object.fromEntries(
  Object.keys(FLOWER_COLORS).map((k, i) => [k, [i * 52, 0, 52, FLOWER_H]]),
) as Record<string, [number, number, number, number]>;
const petalFrames = Object.fromEntries(
  Object.keys(FLOWER_COLORS).map((k, i) => [k, [i * 20, 0, 20, 16]]),
) as Record<string, [number, number, number, number]>;

export const TITLE_ART: Record<string, ArtDef> = {
  cottage_door: { w: COTTAGE_DOOR.w + 2 * PAD, h: COTTAGE_DOOR.h + 2 * PAD, draw: door },
  cottage_doorway: { w: COTTAGE_DOOR.w + 2 * PAD, h: COTTAGE_DOOR.h + 2 * PAD, draw: doorway },
  window_light: { w: COTTAGE_WINDOW.w + 2 * PAD, h: BOX_TOP - COTTAGE_WINDOW.y + PAD, draw: windowLight },
  cat_sit: { w: Math.ceil(CAT_W * CAT_K), h: Math.ceil(CAT_H * CAT_K), draw: (ctx) => sittingCat(ctx, false) },
  cat_sit_blink: { w: Math.ceil(CAT_W * CAT_K), h: Math.ceil(CAT_H * CAT_K), draw: (ctx) => sittingCat(ctx, true) },
  squirrel_peek: { w: 44, h: 48, draw: squirrel },
  bird_fly_up: { w: 66, h: 60, draw: (ctx) => flyingBird(ctx, true) },
  bird_fly_down: { w: 66, h: 60, draw: (ctx) => flyingBird(ctx, false) },
  sun_face: { w: 2 * SUN.r + 12, h: 2 * SUN.r + 12, draw: (ctx) => sunFace(ctx, false) },
  sun_smile: { w: 2 * SUN.r + 12, h: 2 * SUN.r + 12, draw: (ctx) => sunFace(ctx, true) },
  title_flower: {
    w: 52 * 3, h: FLOWER_H, frames: flowerFrames,
    draw: (ctx) => Object.values(FLOWER_COLORS).forEach((c, i) => {
      ctx.save();
      ctx.translate(i * 52 + 2, 2);
      titleFlower(ctx, c);
      ctx.restore();
    }),
  },
  petal: {
    w: 20 * 3, h: 16, frames: petalFrames,
    draw: (ctx) => Object.values(FLOWER_COLORS).forEach((c, i) => petal(ctx, c, i * 20 + 10)),
  },
  cloud_rain: { w: 240, h: 128, draw: rainCloud },
  raindrop: { w: 14, h: 22, draw: raindrop },
};
