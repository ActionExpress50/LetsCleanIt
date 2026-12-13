/**
 * Obývák z pohledu člověka, který stojí u dveří: vlevo gauč, uprostřed na podlaze koberec,
 * vpravo televize na skříňce a krabice na hračky. Rozměry a pozice tady musí sedět
 * s rozmístěním v `src/data/rooms/livingroom.json` (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, face, gloss, hshade, lighten, outline, paint, poly, rand,
  rrect, rshade, shine, softShadow, star, vshade,
} from './paint';
import { heart, sparkleStar } from './objects';
import { woodFloor } from './room';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

const RED = '#e8574f';
const BLUE = '#4a8fe0';
const YELLOW = '#ffd23f';
const SOFA = '#5fb3a1';
const WOOD = '#c98b4f';
const FLOOR = '#d49b62';

/** Rozvržení obýváku v návrhových souřadnicích 1280×800 (středy objektů). */
export const LIVINGROOM = {
  /** kde se zeď potkává s podlahou */
  floorSeam: 540,
  sofa: { x: 360, y: 450, w: 460, h: 230 },
  rug: { x: 520, y: 690, w: 560, h: 170 },
  /** skříňka pod televizí (levý horní roh, šířka, výška) */
  cabinet: { x: 770, y: 446, w: 320, h: 104 },
  /** skříňka jako samostatný obrázek (cíl pro ovladač): střed a rozměr textury i se stínem */
  cabinetSprite: { x: 930, y: 506, w: 372, h: 136 },
  /**
   * Shrnutý kraj koberce: přehyb ve svislé čáře `hinge`. Pravý konec koberce je přeložený
   * rubem nahoru doleva (`flap`, široký `flapW`), kde byl, je vidět podlaha (`under`, `underW`).
   */
  rugFold: { hinge: 700, flapW: 124, underW: 112 },
  tv: { x: 930, y: 357, w: 260, h: 180 },
  /** kde je na obrazovce prach (elipsa jako zlomky textury televize) */
  tvDust: { cx: 0.5, cy: 0.42, rx: 0.37, ry: 0.3 },
} as const;

/** Krabice na hračky (přední stěna i vnitřek mají stejný rozměr). */
const BOX_W = 130;
const BOX_H = 120;
/** Horní hrana přední stěny krabice (zlomek výšky). Podle ní hračka v krabici "zapadne". */
export const BOX_RIM = 0.3;

// ---------- vybavení ----------

function sofa(ctx: Ctx): void {
  // kreslí se o kousek menší, ať obrys područek nepřesahuje texturu
  ctx.translate(230, 115);
  ctx.scale(0.97, 0.97);
  ctx.translate(-230, -115);
  softShadow(ctx, 230, 220, 225, 12, 0.3);
  // nožičky
  for (const x of [46, 398]) {
    rrect(ctx, x, 200, 16, 26, 5);
    paint(ctx, vshade(ctx, '#7a4d26', 200, 226), { line: 4 });
  }
  // opěradlo
  rrect(ctx, 34, 8, 392, 150, 42);
  paint(ctx, vshade(ctx, SOFA, 8, 158, 0.2), { line: 5 });
  ctx.beginPath();
  ctx.moveTo(230, 26);
  ctx.lineTo(230, 120);
  outline(ctx, 3.5, darken(SOFA, 0.3));
  for (const x of [130, 330]) {
    circle(ctx, x, 70, 5);
    paint(ctx, darken(SOFA, 0.25), { line: false });
  }
  gloss(ctx, 110, 30, 50, 9, 0.35, -0.05);
  // sedák: dva polštáře
  for (const x of [62, 232]) {
    rrect(ctx, x, 118, 168, 62, 22);
    paint(ctx, vshade(ctx, lighten(SOFA, 0.12), 118, 180, 0.2), { line: 5 });
    shine(ctx, x + 18, 126, 110, 7, 0.35);
  }
  // spodek
  rrect(ctx, 24, 168, 412, 42, 16);
  paint(ctx, vshade(ctx, darken(SOFA, 0.08), 168, 210, 0.2), { line: 5 });
  // područky
  for (const x of [2, 388]) {
    rrect(ctx, x, 72, 70, 140, 32);
    paint(ctx, hshade(ctx, SOFA, x, x + 70, 0.22), { line: 5 });
    ellipse(ctx, x + 35, 86, 26, 11);
    paint(ctx, lighten(SOFA, 0.2), { line: false });
  }
}

/** Nafouklý polštář s knoflíkem a vzorem. */
function pillow(ctx: Ctx, color: string, pattern: 'dots' | 'heart' | 'stripes'): void {
  softShadow(ctx, 55, 93, 44, 6, 0.25);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(12, 10);
    ctx.quadraticCurveTo(55, 22, 98, 10);
    ctx.quadraticCurveTo(88, 50, 98, 88);
    ctx.quadraticCurveTo(55, 76, 12, 88);
    ctx.quadraticCurveTo(22, 50, 12, 10);
    ctx.closePath();
  };
  shape();
  paint(ctx, rshade(ctx, color, 55, 49, 52, 0.25), { line: 5 });
  clipped(ctx, shape, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    if (pattern === 'dots') {
      for (let y = 20; y < 90; y += 16) {
        for (let x = 18 + ((y / 16) % 2) * 8; x < 100; x += 16) {
          circle(ctx, x, y, 3.2);
          ctx.fill();
        }
      }
    } else if (pattern === 'stripes') {
      for (let y = 22; y < 90; y += 18) ctx.fillRect(0, y, 110, 7);
    } else {
      heart(ctx, 55, 50, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
    }
  });
  if (pattern !== 'heart') {
    circle(ctx, 55, 49, 6);
    paint(ctx, darken(color, 0.25), { line: 2.5 });
  }
  // cípy
  for (const [x, y] of [[12, 10], [98, 10], [12, 88], [98, 88]] as const) {
    circle(ctx, x, y, 4.5);
    paint(ctx, darken(color, 0.15), { line: 3 });
  }
  gloss(ctx, 34, 26, 14, 5, 0.45, -0.2);
}

/** Oválný koberec. `dirt` = zašedlá vrstva s drobky, kterou vysavač stírá. */
function rug(ctx: Ctx, clean: boolean): void {
  const { w, h } = LIVINGROOM.rug;
  const cx = w / 2;
  const cy = h / 2;
  // třásně na krajích
  ctx.strokeStyle = '#fff4dc';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = -4; i <= 4; i++) {
    const y = cy + i * 9;
    for (const s of [-1, 1]) {
      const x0 = cx + s * (cx - 14) * Math.sqrt(1 - ((i * 9) / (cy - 6)) ** 2);
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + s * 9, y + 2);
      ctx.stroke();
    }
  }
  const rings: [number, string][] = [[1, '#e9897e'], [0.86, '#fff4dc'], [0.78, '#8ccfc0'], [0.6, '#fff4dc'], [0.5, '#f7b955'], [0.3, '#fff4dc']];
  rings.forEach(([k, c], i) => {
    ellipse(ctx, cx, cy, (cx - 16) * k, (cy - 6) * k);
    paint(ctx, c, { line: i === 0 ? 5 : false });
  });
  // vzor: kosočtverečky v zeleném pruhu a srdíčko uprostřed
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = cx + Math.cos(a) * (cx - 16) * 0.69;
    const y = cy + Math.sin(a) * (cy - 6) * 0.69;
    poly(ctx, [[x, y - 6], [x + 6, y], [x, y + 6], [x - 6, y]]);
    ctx.fill();
  }
  heart(ctx, cx, cy, 16);
  paint(ctx, '#ff8fb1', { line: 3 });
  if (clean) {
    for (const [x, y, r] of [[120, 60, 10], [430, 70, 12], [300, 140, 8], [200, 120, 7]] as const) sparkleStar(ctx, x, y, r);
  }
}

function rugDirt(ctx: Ctx): void {
  const { w, h } = LIVINGROOM.rug;
  const cx = w / 2;
  const cy = h / 2;
  clipped(ctx, () => ellipse(ctx, cx, cy, cx - 14, cy - 4), () => {
    ctx.fillStyle = 'rgba(120,105,90,0.5)';
    ctx.fillRect(0, 0, w, h);
    const r = rand(77);
    // prach (světlé chomáčky) a drobky (hnědé tečky)
    for (let i = 0; i < 60; i++) {
      blob(ctx, r() * w, r() * h, 6 + r() * 10, r, 7, 0.4);
      ctx.fillStyle = 'rgba(200,190,175,0.55)';
      ctx.fill();
    }
    for (let i = 0; i < 120; i++) {
      circle(ctx, r() * w, r() * h, 1.5 + r() * 2.5);
      ctx.fillStyle = r() < 0.5 ? '#8a5a2b' : '#c89a5a';
      ctx.fill();
    }
  });
}

/** Výřezy s drobky a chuchvalci prachu, rozhazují se náhodně přes koberec. */
function crumbs(ctx: Ctx): void {
  for (let i = 0; i < 4; i++) {
    const cx = 24 + i * 48;
    const r = rand(300 + i);
    if (i % 2 === 0) {
      // chuchvalec prachu: chlupatá kulička
      blob(ctx, cx, 24, 16, r, 12, 0.45);
      paint(ctx, rshade(ctx, '#b8b0a6', cx, 24, 16, 0.25), { line: 2.5, stroke: '#8a8279' });
      ctx.strokeStyle = '#8a8279';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        const a = r() * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 14, 24 + Math.sin(a) * 14);
        ctx.lineTo(cx + Math.cos(a) * 21, 24 + Math.sin(a) * 21);
        ctx.stroke();
      }
    } else {
      for (let k = 0; k < 6; k++) {
        const x = cx - 14 + r() * 28;
        const y = 10 + r() * 28;
        poly(ctx, [[x - 4, y - 3], [x + 4, y - 4], [x + 5, y + 3], [x - 3, y + 4]], 1.5);
        paint(ctx, k % 2 ? '#e8b04a' : '#a8743a', { line: 1.5 });
      }
    }
  }
}

/** Vysavač: nahoře rukojeť, uprostřed veselé tělo, dole hubice. Čistí hubicí (origin dole). */
function vacuum(ctx: Ctx): void {
  softShadow(ctx, 75, 240, 66, 8, 0.3);
  // tyč s rukojetí
  rrect(ctx, 68, 26, 14, 110, 7);
  paint(ctx, hshade(ctx, '#c3ced8', 68, 82, 0.4), { line: 4 });
  rrect(ctx, 50, 6, 50, 30, 14);
  paint(ctx, vshade(ctx, '#5b4a8a', 6, 36, 0.25), { line: 4.5 });
  rrect(ctx, 60, 14, 30, 13, 6);
  paint(ctx, '#fff4dc', { line: 3 });
  // hadice
  ctx.beginPath();
  ctx.moveTo(102, 110);
  ctx.bezierCurveTo(136, 120, 134, 190, 104, 206);
  outline(ctx, 13);
  ctx.beginPath();
  ctx.moveTo(102, 110);
  ctx.bezierCurveTo(136, 120, 134, 190, 104, 206);
  outline(ctx, 6, '#8a8f9a');
  // tělo
  const body = () => rrect(ctx, 30, 96, 90, 112, 34);
  body();
  paint(ctx, vshade(ctx, '#9b7bea', 96, 208, 0.25), { line: 5 });
  clipped(ctx, body, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(30, 182, 90, 8);
  });
  face(ctx, 75, 138, 44, 'happy');
  gloss(ctx, 50, 112, 10, 5, 0.6, -0.4);
  // hubice
  rrect(ctx, 8, 204, 134, 30, 13);
  paint(ctx, vshade(ctx, '#6c6f7a', 204, 234, 0.25), { line: 5 });
  rrect(ctx, 16, 226, 118, 10, 4);
  paint(ctx, '#ffd23f', { line: 3 });
  shine(ctx, 18, 209, 80, 5, 0.4);
  for (const x of [20, 130]) {
    circle(ctx, x, 236, 7);
    paint(ctx, '#3a3a44', { line: 3 });
  }
}

/** Televize na nožičkách. Zaprášená obrazovka je tmavá, čistá se leskne. */
function tv(ctx: Ctx, clean: boolean): void {
  // nožičky
  for (const x of [60, 184]) {
    poly(ctx, [[x, 154], [x + 16, 154], [x + 22, 176], [x - 6, 176]], 3);
    paint(ctx, vshade(ctx, '#4a4f5c', 154, 176), { line: 4 });
  }
  rrect(ctx, 4, 4, 252, 156, 18);
  paint(ctx, vshade(ctx, '#5a6070', 4, 160, 0.2), { line: 5 });
  rrect(ctx, 20, 16, 220, 124, 12);
  const scr = ctx.createLinearGradient(20, 16, 240, 140);
  scr.addColorStop(0, clean ? '#3e6f8f' : '#2c3e4c');
  scr.addColorStop(1, clean ? '#1d3b52' : '#18242e');
  paint(ctx, scr, { line: 3.5, stroke: '#2a2d36' });
  // odlesk přes obrazovku
  clipped(ctx, () => rrect(ctx, 20, 16, 220, 124, 12), () => {
    ctx.fillStyle = `rgba(255,255,255,${clean ? 0.28 : 0.1})`;
    poly(ctx, [[60, 16], [120, 16], [60, 140], [0, 140]]);
    ctx.fill();
    poly(ctx, [[140, 16], [160, 16], [100, 140], [80, 140]]);
    ctx.fill();
  });
  // kontrolka a tlačítka
  circle(ctx, 230, 150, 3.5);
  paint(ctx, clean ? '#7cff6b' : '#e8574f', { line: false });
  if (clean) {
    sparkleStar(ctx, 206, 38, 11);
    sparkleStar(ctx, 52, 112, 8);
  }
}

/** Výřezy prachu (tři chomáče, poloměr ~28 px) – razítka na obrazovce televize. */
function dust(ctx: Ctx): void {
  for (let i = 0; i < 3; i++) {
    const r = rand(200 + i);
    const cx = 32 + i * 64;
    blob(ctx, cx, 32, 28, r, 12, 0.35);
    const g = ctx.createRadialGradient(cx - 6, 26, 3, cx, 32, 30);
    g.addColorStop(0, 'rgba(236,230,220,0.95)');
    g.addColorStop(1, 'rgba(190,182,170,0.85)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let k = 0; k < 5; k++) {
      circle(ctx, cx - 16 + r() * 32, 16 + r() * 32, 2 + r() * 3);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(140,130,120,0.6)';
    for (let k = 0; k < 6; k++) {
      circle(ctx, cx - 18 + r() * 36, 14 + r() * 36, 1.2 + r() * 1.5);
      ctx.fill();
    }
  }
}

/** Prachovka: barevná peříčka nahoře (tím se utírá, origin), dřevěná rukojeť dole. */
function duster(ctx: Ctx): void {
  rrect(ctx, 39, 66, 12, 96, 6);
  paint(ctx, hshade(ctx, WOOD, 39, 51, 0.3), { line: 4 });
  circle(ctx, 45, 166, 9);
  paint(ctx, rshade(ctx, RED, 45, 166, 9), { line: 4 });
  rrect(ctx, 33, 60, 24, 14, 5);
  paint(ctx, vshade(ctx, YELLOW, 60, 74), { line: 4 });
  const colors = ['#ff8fb1', '#ffd23f', '#8fd3ff', '#c77dff', '#7cc96b', '#ff9f68', '#ff8fb1'];
  colors.forEach((c, i) => {
    const a = Math.PI * (0.95 + (i / (colors.length - 1)) * 1.1);
    const x = 45 + Math.cos(a) * 19;
    const y = 50 + Math.sin(a) * 24;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ellipse(ctx, 0, 0, 11, 22);
    paint(ctx, vshade(ctx, c, -24, 24, 0.25), { line: 3.5 });
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 18);
    outline(ctx, 2, 'rgba(255,255,255,0.7)');
    ctx.restore();
  });
  circle(ctx, 45, 46, 16);
  paint(ctx, rshade(ctx, '#ffffff', 45, 46, 16, 0.15), { line: 3.5 });
  face(ctx, 45, 44, 22, 'happy');
}

/**
 * Krabice na hračky ze dvou vrstev stejného rozměru:
 *  - `inside` = zadní stěna a dno (za hračkou),
 *  - `front` = přední stěna s okrajem a znakem (před hračkou).
 */
function toybox(ctx: Ctx, color: string, part: 'front' | 'inside'): void {
  const rim = BOX_H * BOX_RIM;
  if (part === 'inside') {
    // zadní hrana je výš než přední (krabice je vidět trochu shora)
    poly(ctx, [[14, 10], [BOX_W - 14, 10], [BOX_W - 6, rim + 4], [6, rim + 4]], 6);
    paint(ctx, vshade(ctx, darken(color, 0.35), 10, rim, 0.2), { line: 4.5 });
    rrect(ctx, 12, 6, BOX_W - 24, 10, 5);
    paint(ctx, vshade(ctx, lighten(color, 0.1), 6, 16), { line: 4 });
    return;
  }
  softShadow(ctx, BOX_W / 2, BOX_H - 6, BOX_W / 2 - 4, 7, 0.3);
  const body = () => poly(ctx, [[4, rim], [BOX_W - 4, rim], [BOX_W - 12, BOX_H - 8], [12, BOX_H - 8]], 8);
  body();
  paint(ctx, vshade(ctx, color, rim, BOX_H - 8, 0.22), { line: 5 });
  clipped(ctx, body, () => {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, rim, BOX_W, 10);
  });
  // znak: hvězdička v kolečku (stejná barva jako krabice, ať dítě páruje barvy)
  circle(ctx, BOX_W / 2, rim + 44, 24);
  paint(ctx, 'rgba(255,255,255,0.92)', { line: 3.5, stroke: darken(color, 0.3) });
  star(ctx, BOX_W / 2, rim + 46, 17, 8);
  paint(ctx, color, { line: 3, stroke: darken(color, 0.3) });
  rrect(ctx, 3, rim - 6, BOX_W - 6, 14, 7);
  paint(ctx, vshade(ctx, lighten(color, 0.18), rim - 6, rim + 8, 0.2), { line: 4.5 });
  shine(ctx, 12, rim - 3, 70, 4, 0.5);
}

// ---------- hračky ----------

function ball(ctx: Ctx): void {
  softShadow(ctx, 45, 84, 34, 5, 0.25);
  circle(ctx, 45, 44, 38);
  paint(ctx, rshade(ctx, RED, 45, 44, 38, 0.3), { line: 5 });
  clipped(ctx, () => circle(ctx, 45, 44, 38), () => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(45, 44, 44, 11, -0.35, 0, Math.PI * 2);
    ctx.fill();
  });
  star(ctx, 30, 26, 9, 4);
  paint(ctx, YELLOW, { line: 2.5 });
  circle(ctx, 45, 44, 38);
  outline(ctx, 5);
  gloss(ctx, 28, 24, 10, 5, 0.6, -0.7);
}

function car(ctx: Ctx): void {
  softShadow(ctx, 55, 76, 48, 5, 0.25);
  // střecha s okny
  poly(ctx, [[30, 34], [42, 12], [74, 12], [88, 34]], 8);
  paint(ctx, vshade(ctx, RED, 12, 34, 0.2), { line: 4.5 });
  poly(ctx, [[40, 32], [47, 18], [57, 18], [57, 32]], 3);
  paint(ctx, '#bfe6ff', { line: 3 });
  poly(ctx, [[62, 32], [62, 18], [71, 18], [79, 32]], 3);
  paint(ctx, '#bfe6ff', { line: 3 });
  // karoserie
  rrect(ctx, 6, 30, 98, 32, 14);
  paint(ctx, vshade(ctx, RED, 30, 62, 0.25), { line: 5 });
  circle(ctx, 98, 42, 4.5);
  paint(ctx, YELLOW, { line: 2.5 });
  shine(ctx, 16, 35, 50, 5, 0.45);
  for (const x of [30, 80]) {
    circle(ctx, x, 62, 12);
    paint(ctx, '#3a3a44', { line: 4 });
    circle(ctx, x, 62, 5);
    paint(ctx, '#c3ced8', { line: 2 });
  }
}

function block(ctx: Ctx): void {
  softShadow(ctx, 46, 86, 38, 5, 0.25);
  // kostka trochu shora: horní plocha, přední stěna, bok
  poly(ctx, [[14, 24], [30, 8], [84, 8], [68, 24]]);
  paint(ctx, lighten(BLUE, 0.3), { line: 4.5 });
  poly(ctx, [[68, 24], [84, 8], [84, 64], [68, 82]]);
  paint(ctx, darken(BLUE, 0.2), { line: 4.5 });
  rrect(ctx, 14, 24, 54, 58, 4);
  paint(ctx, vshade(ctx, BLUE, 24, 82, 0.2), { line: 4.5 });
  star(ctx, 41, 54, 18, 8);
  paint(ctx, '#ffffff', { line: 3, stroke: darken(BLUE, 0.3) });
}

function bear(ctx: Ctx): void {
  const C = BLUE;
  softShadow(ctx, 48, 96, 36, 5, 0.25);
  // tělo, ruce, nohy
  ellipse(ctx, 48, 72, 28, 24);
  paint(ctx, rshade(ctx, C, 48, 72, 28, 0.25), { line: 4.5 });
  ellipse(ctx, 48, 76, 15, 13);
  paint(ctx, lighten(C, 0.45), { line: false });
  for (const s of [-1, 1]) {
    ellipse(ctx, 48 + s * 26, 66, 9, 13);
    paint(ctx, C, { line: 4 });
    ellipse(ctx, 48 + s * 17, 92, 12, 8);
    paint(ctx, C, { line: 4 });
  }
  // hlava s oušky
  for (const s of [-1, 1]) {
    circle(ctx, 48 + s * 20, 14, 10);
    paint(ctx, C, { line: 4 });
    circle(ctx, 48 + s * 20, 14, 5);
    paint(ctx, lighten(C, 0.45), { line: false });
  }
  circle(ctx, 48, 34, 25);
  paint(ctx, rshade(ctx, C, 48, 34, 25, 0.3), { line: 4.5 });
  ellipse(ctx, 48, 44, 10, 7);
  paint(ctx, lighten(C, 0.5), { line: 2.5 });
  face(ctx, 48, 32, 30, 'happy');
}

function duck(ctx: Ctx): void {
  softShadow(ctx, 50, 84, 40, 5, 0.25);
  // tělo s ocáskem
  ctx.beginPath();
  ctx.moveTo(14, 46);
  ctx.quadraticCurveTo(6, 30, 18, 34);
  ctx.quadraticCurveTo(30, 46, 48, 46);
  ctx.lineTo(80, 46);
  ctx.quadraticCurveTo(96, 60, 82, 76);
  ctx.quadraticCurveTo(50, 90, 22, 76);
  ctx.quadraticCurveTo(8, 64, 14, 46);
  ctx.closePath();
  paint(ctx, vshade(ctx, YELLOW, 30, 86, 0.25), { line: 5 });
  // křídlo
  ctx.beginPath();
  ctx.moveTo(30, 58);
  ctx.quadraticCurveTo(46, 52, 58, 62);
  ctx.quadraticCurveTo(44, 74, 30, 58);
  paint(ctx, darken(YELLOW, 0.1), { line: 3.5 });
  // hlava a zobáček
  poly(ctx, [[80, 30], [98, 34], [82, 42]], 3);
  paint(ctx, '#ff9f43', { line: 3.5 });
  circle(ctx, 66, 30, 20);
  paint(ctx, rshade(ctx, YELLOW, 66, 30, 20, 0.3), { line: 4.5 });
  circle(ctx, 72, 26, 4.5);
  paint(ctx, '#5b3a29', { line: false });
  circle(ctx, 70.5, 24.5, 1.6);
  paint(ctx, '#ffffff', { line: false });
  ellipse(ctx, 62, 37, 5, 3);
  paint(ctx, 'rgba(255,120,130,0.5)', { line: false });
  gloss(ctx, 58, 18, 6, 3, 0.6, -0.5);
}

function starToy(ctx: Ctx): void {
  softShadow(ctx, 48, 90, 36, 5, 0.25);
  star(ctx, 48, 50, 44, 22);
  paint(ctx, rshade(ctx, YELLOW, 48, 50, 44, 0.35), { line: 5 });
  star(ctx, 48, 50, 44, 22);
  ctx.save();
  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = darken(YELLOW, 0.35);
  ctx.translate(48, 50);
  ctx.scale(0.82, 0.82);
  ctx.translate(-48, -50);
  star(ctx, 48, 50, 44, 22);
  ctx.stroke();
  ctx.restore();
  face(ctx, 48, 52, 30, 'joy');
}

/** Ikona úkolu: tři barevné krabice. */
function toysIcon(ctx: Ctx): void {
  [[8, RED], [40, BLUE], [72, YELLOW]].forEach(([x, c]) => {
    const x0 = x as number;
    const color = c as string;
    poly(ctx, [[x0, 46], [x0 + 32, 46], [x0 + 28, 100], [x0 + 4, 100]], 4);
    paint(ctx, vshade(ctx, color, 46, 100), { line: 4 });
    rrect(ctx, x0 - 2, 40, 36, 10, 4);
    paint(ctx, lighten(color, 0.15), { line: 3.5 });
  });
  circle(ctx, 28, 30, 14);
  paint(ctx, rshade(ctx, RED, 28, 30, 14), { line: 3.5 });
  star(ctx, 84, 28, 15, 7);
  paint(ctx, rshade(ctx, YELLOW, 84, 28, 15), { line: 3.5 });
}

function dustPuff(ctx: Ctx): void {
  const r = rand(55);
  blob(ctx, 20, 20, 16, r, 9, 0.35);
  const g = ctx.createRadialGradient(16, 16, 2, 20, 20, 18);
  g.addColorStop(0, 'rgba(240,235,228,0.95)');
  g.addColorStop(1, 'rgba(190,182,170,0.6)');
  ctx.fillStyle = g;
  ctx.fill();
}

// ---------- shrnutý koberec ----------

/** Geometrie koberce v jeho textuře (stejná jako v `rug()`). */
function rugShape(): { cx: number; cy: number; rx: number; ry: number } {
  const { w, h } = LIVINGROOM.rug;
  return { cx: w / 2, cy: h / 2, rx: w / 2 - 16, ry: h / 2 - 6 };
}

/** Kde koberec začíná (vlevo nahoře) v pokoji. */
const RUG_LEFT = LIVINGROOM.rug.x - LIVINGROOM.rug.w / 2;
const RUG_TOP = LIVINGROOM.rug.y - LIVINGROOM.rug.h / 2;

/**
 * Přeložený konec koberce rubem nahoru. Přehyb je na pravém okraji textury, konec koberce
 * je zrcadlově otočený doleva. Rub je režný, prosvítá na něm jen červený okraj.
 */
function rugFlap(ctx: Ctx): void {
  const { flapW, hinge } = LIVINGROOM.rugFold;
  const { cx, cy, rx, ry } = rugShape();
  const h = LIVINGROOM.rug.h;
  // střed koberce zrcadlený přes přehyb
  const mx = flapW + (hinge - (RUG_LEFT + cx));
  const body = () => ellipse(ctx, mx, cy, rx, ry);
  const left = () => {
    ctx.beginPath();
    ctx.rect(0, 0, flapW - 1, h);
  };
  clipped(ctx, left, () => {
    // stín přeloženého kusu na koberci
    ctx.save();
    ctx.translate(-7, 7);
    body();
    ctx.fillStyle = 'rgba(60,35,20,0.25)';
    ctx.fill();
    ctx.restore();
    // třásně na konci (zrcadlově)
    ctx.strokeStyle = '#fff4dc';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = -4; i <= 4; i++) {
      const y = cy + i * 9;
      const x0 = mx - (cx - 14) * Math.sqrt(1 - ((i * 9) / (cy - 6)) ** 2);
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 - 9, y + 2);
      ctx.stroke();
    }
    body();
    paint(ctx, vshade(ctx, '#efe0c2', cy - ry, cy + ry, 0.15), { line: false });
    clipped(ctx, body, () => {
      // prosvítající okraj vzoru
      ellipse(ctx, mx, cy, rx, ry);
      ctx.fillStyle = 'rgba(233,137,126,0.45)';
      ctx.fill();
      ellipse(ctx, mx, cy, rx * 0.86, ry * 0.86);
      ctx.fillStyle = '#efe0c2';
      ctx.fill();
      // tkanina rubu: jemná mřížka
      ctx.strokeStyle = 'rgba(150,115,70,0.28)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < flapW; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(flapW, y);
        ctx.stroke();
      }
      // u přehybu tmavší (kus se tam ohýbá), na konci světlejší
      const g = ctx.createLinearGradient(0, 0, flapW, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.35)');
      g.addColorStop(0.6, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(90,55,25,0.3)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, flapW, h);
    });
    body();
    outline(ctx, 5);
  });
  // přehyb: obrys podél ohybu
  const half = ry * Math.sqrt(1 - ((mx - flapW) / rx) ** 2);
  ctx.beginPath();
  ctx.moveTo(flapW - 3, cy - half + 3);
  ctx.lineTo(flapW - 3, cy + half - 3);
  outline(ctx, 5);
  shine(ctx, 24, cy - 30, 10, 40, 0.35);
}

/** Podlaha tam, odkud se konec koberce přeložil (stejná prkna jako pozadí pokoje). */
function rugUnder(ctx: Ctx): void {
  const { underW, hinge } = LIVINGROOM.rugFold;
  const { cx, cy, rx, ry } = rugShape();
  clipped(
    ctx,
    () => {
      // celý konec koberce i s obrysem a třásněmi
      ctx.beginPath();
      ctx.ellipse(RUG_LEFT + cx - hinge, cy, rx + 16, ry + 5, 0, 0, Math.PI * 2);
    },
    () => {
      ctx.save();
      ctx.translate(-hinge, -RUG_TOP);
      woodFloor(ctx, LIVINGROOM.floorSeam, FLOOR);
      ctx.restore();
    },
  );
  // trocha prachu, který byl pod kobercem
  const r = rand(41);
  ctx.fillStyle = 'rgba(200,190,175,0.5)';
  for (let i = 0; i < 6; i++) {
    circle(ctx, 20 + r() * (underW - 50), cy - 30 + r() * 60, 2 + r() * 3);
    ctx.fill();
  }
}

/** Ikona: kulatý koberec s přeloženým koncem a šipkou "narovnej doprava". */
function rugFoldIcon(ctx: Ctx): void {
  const cy = 66;
  const hinge = 70;
  const body = () => ellipse(ctx, 52, cy, 46, 26);
  clipped(ctx, () => { ctx.beginPath(); ctx.rect(0, 0, hinge, 110); }, () => {
    const rings: [number, string][] = [[1, '#e9897e'], [0.82, '#fff4dc'], [0.68, '#8ccfc0'], [0.45, '#fff4dc'], [0.3, '#f7b955']];
    for (const [k, c] of rings) {
      ellipse(ctx, 52, cy, 46 * k, 26 * k);
      paint(ctx, c, { line: false });
    }
    body();
    outline(ctx, 4);
    // přeložený kus rubem nahoru
    const flap = () => ellipse(ctx, 2 * hinge - 52, cy, 46, 26);
    ctx.save();
    ctx.translate(-3, 3);
    flap();
    ctx.fillStyle = 'rgba(60,35,20,0.25)';
    ctx.fill();
    ctx.restore();
    flap();
    paint(ctx, '#efe0c2', { line: 4 });
  });
  ctx.beginPath();
  ctx.moveTo(hinge - 1.5, cy - 20);
  ctx.lineTo(hinge - 1.5, cy + 20);
  outline(ctx, 4);
  // šipka přes přehyb doprava
  ctx.beginPath();
  ctx.moveTo(50, 30);
  ctx.quadraticCurveTo(78, 8, 96, 30);
  outline(ctx, 11);
  ctx.beginPath();
  ctx.moveTo(50, 30);
  ctx.quadraticCurveTo(78, 8, 96, 30);
  outline(ctx, 5, YELLOW);
  poly(ctx, [[104, 22], [102, 44], [84, 34]], 2);
  paint(ctx, YELLOW, { line: 3.5 });
}

// ---------- ovladač ----------

/** Ovladač od televize shora: tmavé tělo, červené tlačítko, kříž a barevné čudlíky. */
function remote(ctx: Ctx): void {
  softShadow(ctx, 65, 52, 58, 7, 0.3);
  rrect(ctx, 6, 10, 118, 40, 18);
  paint(ctx, vshade(ctx, '#4a4f5c', 10, 50, 0.3), { line: 4.5 });
  // vysílač na konci
  rrect(ctx, 112, 20, 9, 20, 4);
  paint(ctx, '#e8574f', { line: 2.5 });
  // zapínací tlačítko
  circle(ctx, 24, 30, 7.5);
  paint(ctx, rshade(ctx, '#e8574f', 24, 30, 7.5), { line: 2.5 });
  // kříž
  for (const [dx, dy] of [[0, -9], [0, 9], [-9, 0], [9, 0]] as const) {
    circle(ctx, 54 + dx, 30 + dy, 5);
    paint(ctx, '#c3ced8', { line: 2 });
  }
  circle(ctx, 54, 30, 5.5);
  paint(ctx, '#ffffff', { line: 2 });
  // barevné čudlíky
  [['#ffd23f', 18], ['#7cc96b', 30], ['#5aa9e6', 42]].forEach(([c, y]) => {
    rrect(ctx, 76, (y as number) - 4.5, 10, 9, 3);
    paint(ctx, c as string, { line: 2 });
    rrect(ctx, 91, (y as number) - 4.5, 10, 9, 3);
    paint(ctx, c as string, { line: 2 });
  });
  shine(ctx, 16, 14, 60, 4, 0.35);
}

// ---------- pozadí ----------

function picture(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(60,90,110,0.15)';
  rrect(ctx, x + 6, y + 8, w, h, 8);
  ctx.fill();
  rrect(ctx, x, y, w, h, 8);
  paint(ctx, vshade(ctx, '#e0a45c', y, y + h, 0.2), { line: 5 });
  rrect(ctx, x + 12, y + 12, w - 24, h - 24, 4);
  const sky = ctx.createLinearGradient(0, y + 12, 0, y + h - 12);
  sky.addColorStop(0, '#ffcf9e');
  sky.addColorStop(1, '#fff1d6');
  paint(ctx, sky, { line: 3 });
  clipped(ctx, () => rrect(ctx, x + 12, y + 12, w - 24, h - 24, 4), () => {
    circle(ctx, x + w * 0.7, y + h * 0.45, 16);
    paint(ctx, '#ff9f68', { line: false });
    for (const [cx, rx, c] of [[0.3, 0.5, '#8fd17a'], [0.8, 0.45, '#6cbf5f']] as const) {
      ellipse(ctx, x + w * cx, y + h - 10, w * rx, h * 0.38);
      paint(ctx, c, { line: false });
    }
  });
  circle(ctx, x + w / 2, y - 14, 5);
  paint(ctx, '#c3ced8', { line: 3 });
  ctx.beginPath();
  ctx.moveTo(x + 20, y + 2);
  ctx.lineTo(x + w / 2, y - 14);
  ctx.lineTo(x + w - 20, y + 2);
  outline(ctx, 2.5);
}

function lamp(ctx: Ctx, x: number, floor: number): void {
  const glow = ctx.createRadialGradient(x, 250, 10, x, 250, 150);
  glow.addColorStop(0, 'rgba(255,236,170,0.55)');
  glow.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 160, 100, 320, 320);
  softShadow(ctx, x, floor + 4, 46, 8, 0.3);
  ellipse(ctx, x, floor - 4, 34, 10);
  paint(ctx, vshade(ctx, '#7d8a96', floor - 14, floor + 6), { line: 4 });
  rrect(ctx, x - 5, 270, 10, floor - 274, 5);
  paint(ctx, hshade(ctx, '#c3ced8', x - 5, x + 5, 0.4), { line: 3.5 });
  poly(ctx, [[x - 38, 196], [x + 38, 196], [x + 56, 276], [x - 56, 276]], 8);
  paint(ctx, vshade(ctx, '#ffe9a8', 196, 276, 0.15), { line: 5 });
  clipped(ctx, () => poly(ctx, [[x - 38, 196], [x + 38, 196], [x + 56, 276], [x - 56, 276]], 8), () => {
    ctx.fillStyle = 'rgba(255,160,120,0.35)';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 60, 210 + i * 18, 120, 6);
  });
}

function windowWithCurtains(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  rrect(ctx, x, y, w, h, 10);
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#7ec8f5');
  sky.addColorStop(1, '#d6f0ff');
  paint(ctx, sky, { line: false });
  clipped(ctx, () => rrect(ctx, x, y, w, h, 10), () => {
    for (const [cx, cy, r] of [[x + 36, y + 50, 16], [x + 56, y + 44, 20], [x + 78, y + 52, 14]] as const) {
      circle(ctx, cx, cy, r);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ellipse(ctx, x + w / 2, y + h + 10, w * 0.8, 60);
    paint(ctx, '#8fd17a', { line: false });
  });
  rrect(ctx, x, y, w, h, 10);
  outline(ctx, 12);
  rrect(ctx, x, y, w, h, 10);
  outline(ctx, 7, '#ffffff');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
  rrect(ctx, x - 14, y + h, w + 28, 14, 5);
  paint(ctx, vshade(ctx, '#ffffff', y + h, y + h + 14, 0.15), { line: 4 });
  for (const sx of [x - 26, x + w - 4]) {
    poly(ctx, [[sx, y - 16], [sx + 30, y - 16], [sx + 26, y + h + 20], [sx + 2, y + h + 20]], 8);
    paint(ctx, vshade(ctx, '#f7b955', y - 16, y + h + 20, 0.2), { line: 4.5 });
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let k = 0; k < 5; k++) {
      circle(ctx, sx + 15, y + 6 + k * 40, 3.5);
      ctx.fill();
    }
  }
  rrect(ctx, x - 34, y - 24, w + 68, 10, 5);
  paint(ctx, vshade(ctx, WOOD, y - 24, y - 14), { line: 4 });
}

/** Polička s knížkami a kytičkou nad televizí. */
function shelf(ctx: Ctx, x: number, y: number, w: number): void {
  const books: [number, number, string][] = [[0, 58, '#e8574f'], [16, 66, '#5aa9e6'], [34, 52, '#7cc96b'], [50, 62, '#c77dff'], [66, 56, '#ffd23f']];
  for (const [dx, h, c] of books) {
    rrect(ctx, x + 20 + dx, y - h, 15, h, 3);
    paint(ctx, vshade(ctx, c, y - h, y, 0.2), { line: 3.5 });
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(x + 23 + dx, y - h + 10, 9, 3);
  }
  // kytka v květináči
  const px = x + w - 60;
  for (const [dx, dy] of [[-16, -54], [0, -66], [16, -54], [-8, -40], [10, -42]] as const) {
    ellipse(ctx, px + dx, y - 26 + dy * 0.6, 10, 16);
    paint(ctx, '#5fae52', { line: 3 });
  }
  poly(ctx, [[px - 22, y - 34], [px + 22, y - 34], [px + 16, y], [px - 16, y]], 4);
  paint(ctx, vshade(ctx, '#e07a4f', y - 34, y), { line: 4 });
  softShadow(ctx, x + w / 2, y + 16, w / 2, 6, 0.2);
  rrect(ctx, x, y, w, 14, 4);
  paint(ctx, vshade(ctx, WOOD, y, y + 14, 0.2), { line: 4 });
}

function cabinet(ctx: Ctx): void {
  const { x, y, w, h } = LIVINGROOM.cabinet;
  const sp = LIVINGROOM.cabinetSprite;
  // textura začíná vlevo nahoře od středu skříňky, kreslí se ale v souřadnicích pokoje
  ctx.translate(-(sp.x - sp.w / 2), -(sp.y - sp.h / 2));
  softShadow(ctx, x + w / 2, y + h + 6, w / 2 + 20, 12, 0.3);
  for (const lx of [x + 16, x + w - 30]) {
    rrect(ctx, lx, y + h - 6, 14, 16, 4);
    paint(ctx, '#7a4d26', { line: 3.5 });
  }
  rrect(ctx, x, y + 10, w, h - 12, 8);
  paint(ctx, vshade(ctx, '#f1d3a6', y + 10, y + h, 0.15), { line: 5 });
  const dw = (w - 24) / 2;
  for (let i = 0; i < 2; i++) {
    const dx = x + 8 + i * (dw + 8);
    rrect(ctx, dx, y + 22, dw, h - 34, 6);
    paint(ctx, vshade(ctx, lighten('#f1d3a6', 0.2), y + 22, y + h - 12, 0.1), { line: 3, stroke: '#b88a56' });
    circle(ctx, i === 0 ? dx + dw - 16 : dx + 16, y + 22 + (h - 34) / 2, 6);
    paint(ctx, rshade(ctx, '#ffd23f', i === 0 ? dx + dw - 16 : dx + 16, y + 22 + (h - 34) / 2, 6), { line: 2.5 });
  }
  rrect(ctx, x - 8, y, w + 16, 16, 5);
  paint(ctx, vshade(ctx, WOOD, y, y + 16, 0.25), { line: 4.5 });
  shine(ctx, x, y + 3, w - 20, 3, 0.4);
}

function livingroom(ctx: Ctx): void {
  const L = LIVINGROOM;
  const wall = '#d4ecf7';
  ctx.fillStyle = vshade(ctx, wall, 0, L.floorSeam, 0.12);
  ctx.fillRect(0, 0, W, L.floorSeam);
  // tapeta: jemné puntíky
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let y = 24; y < L.floorSeam - 20; y += 40) {
    for (let x = ((y / 40) % 2) * 30 + 10; x < W; x += 60) {
      circle(ctx, x, y, 4);
      ctx.fill();
    }
  }
  const top = ctx.createLinearGradient(0, 0, 0, 60);
  top.addColorStop(0, 'rgba(60,90,120,0.18)');
  top.addColorStop(1, 'rgba(60,90,120,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 60);

  picture(ctx, 250, 170, 210, 140);
  windowWithCurtains(ctx, 1118, 170, 112, 190);
  shelf(ctx, 820, 236, 220);

  // lišta a podlaha
  rrect(ctx, -10, L.floorSeam - 14, W + 20, 16, 4);
  paint(ctx, vshade(ctx, '#ffffff', L.floorSeam - 14, L.floorSeam + 2, 0.15), { line: 4 });
  woodFloor(ctx, L.floorSeam, FLOOR);

  lamp(ctx, 668, 548);
  // skříňka pod televizí je samostatný obrázek `cabinet` (ovladač se na ni pokládá)

  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.75);
  v.addColorStop(0, 'rgba(40,60,90,0)');
  v.addColorStop(1, 'rgba(40,60,90,0.16)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

export const LIVINGROOM_ART: Record<string, ArtDef> = {
  room_livingroom: { w: W, h: H, draw: livingroom },
  sofa: { w: LIVINGROOM.sofa.w, h: LIVINGROOM.sofa.h, draw: sofa },
  pillow_pink: { w: 110, h: 100, draw: (ctx) => pillow(ctx, '#ff8fb1', 'heart') },
  pillow_purple: { w: 110, h: 100, draw: (ctx) => pillow(ctx, '#b68cf0', 'dots') },
  pillow_orange: { w: 110, h: 100, draw: (ctx) => pillow(ctx, '#ffa94d', 'stripes') },
  rug: { w: LIVINGROOM.rug.w, h: LIVINGROOM.rug.h, draw: (ctx) => rug(ctx, false) },
  rug_clean: { w: LIVINGROOM.rug.w, h: LIVINGROOM.rug.h, draw: (ctx) => rug(ctx, true) },
  rug_dirt: { w: LIVINGROOM.rug.w, h: LIVINGROOM.rug.h, draw: rugDirt },
  crumbs: {
    w: 192, h: 48,
    frames: { c0: [0, 0, 48, 48], c1: [48, 0, 48, 48], c2: [96, 0, 48, 48], c3: [144, 0, 48, 48] },
    draw: crumbs,
  },
  vacuum: { w: 150, h: 250, draw: vacuum },
  tv: { w: LIVINGROOM.tv.w, h: LIVINGROOM.tv.h, draw: (ctx) => tv(ctx, false) },
  tv_clean: { w: LIVINGROOM.tv.w, h: LIVINGROOM.tv.h, draw: (ctx) => tv(ctx, true) },
  dust: {
    w: 192, h: 64,
    frames: { d0: [0, 0, 64, 64], d1: [64, 0, 64, 64], d2: [128, 0, 64, 64] },
    draw: dust,
  },
  dustpuff: { w: 40, h: 40, draw: dustPuff },
  duster: { w: 90, h: 180, draw: duster },
  toybox_red: { w: BOX_W, h: BOX_H, draw: (ctx) => toybox(ctx, RED, 'front') },
  toybox_red_inside: { w: BOX_W, h: BOX_H, draw: (ctx) => toybox(ctx, RED, 'inside') },
  toybox_blue: { w: BOX_W, h: BOX_H, draw: (ctx) => toybox(ctx, BLUE, 'front') },
  toybox_blue_inside: { w: BOX_W, h: BOX_H, draw: (ctx) => toybox(ctx, BLUE, 'inside') },
  toybox_yellow: { w: BOX_W, h: BOX_H, draw: (ctx) => toybox(ctx, YELLOW, 'front') },
  toybox_yellow_inside: { w: BOX_W, h: BOX_H, draw: (ctx) => toybox(ctx, YELLOW, 'inside') },
  toy_ball: { w: 90, h: 90, draw: ball },
  toy_car: { w: 110, h: 80, draw: car },
  toy_block: { w: 92, h: 92, draw: block },
  toy_bear: { w: 96, h: 104, draw: bear },
  toy_duck: { w: 100, h: 92, draw: duck },
  toy_star: { w: 96, h: 100, draw: starToy },
  toys: { w: 110, h: 110, draw: toysIcon },
  cabinet: { w: LIVINGROOM.cabinetSprite.w, h: LIVINGROOM.cabinetSprite.h, draw: cabinet },
  remote: { w: 130, h: 62, draw: remote },
  rug_flap: { w: LIVINGROOM.rugFold.flapW, h: LIVINGROOM.rug.h, draw: rugFlap },
  rug_under: { w: LIVINGROOM.rugFold.underW, h: LIVINGROOM.rug.h, draw: rugUnder },
  rug_fold: { w: 110, h: 110, draw: rugFoldIcon },
};
