/**
 * Předměty a vybavení místností. Rozměry a klíče odpovídají datům v JSONu
 * (střed obrázku = souřadnice v datech), proto je neměň bez kontroly rozmístění.
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, face, gloss, hshade, lighten, outline, paint, poly,
  rrect, shine, vshade,
} from './paint';
import type { ArtDef } from './types';
import { KITCHEN_ART } from './kitchen';

const STEEL = '#c3ced8';
const BLUE = '#5aa9e6';
const RED = '#e8574f';
const YELLOW = '#ffd23f';
const PAPER_BLUE = '#3d7dd8';
const GLASS_GREEN = '#4fb86a';

export function heart(ctx: Ctx, cx: number, cy: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.8);
  ctx.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.7, cy - s * 1.1, cx, cy - s * 0.45);
  ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.8);
  ctx.closePath();
}

/** Plastová láhev jako silueta (symbol na žlutém koši) nebo celý obrázek. */
function bottlePath(ctx: Ctx, x: number, y: number, s: number): void {
  // návrh pro výšku 122 (y 4..126), šířka 54 (x 8..62); s = měřítko, (x, y) = levý horní roh
  const P = (px: number, py: number): [number, number] => [x + (px - 8) * s, y + (py - 4) * s];
  ctx.beginPath();
  ctx.moveTo(...P(27, 18));
  ctx.lineTo(...P(43, 18));
  ctx.lineTo(...P(43, 30));
  ctx.quadraticCurveTo(...P(62, 38), ...P(62, 56));
  ctx.lineTo(...P(62, 112));
  ctx.quadraticCurveTo(...P(62, 126), ...P(48, 126));
  ctx.lineTo(...P(22, 126));
  ctx.quadraticCurveTo(...P(8, 126), ...P(8, 112));
  ctx.lineTo(...P(8, 56));
  ctx.quadraticCurveTo(...P(8, 38), ...P(27, 30));
  ctx.closePath();
}

/**
 * Koš ze tří vrstev (stejný rozměr 180×200, kreslí se přes sebe):
 *  - `inside` = tmavý otvor (vidět, jen když je víko otevřené),
 *  - `body` = nádoba s okrajem a symbolem,
 *  - `lid` = víko, otáčí se kolem pantu vlevo (BIN_HINGE).
 * Předmět padá mezi `inside` a `body`, takže zmizí uvnitř.
 */
/** Koše jsou nakreslené pro 180×200 a zmenšené (tři stojí na zemi vedle linky). */
export const BIN_SCALE = 0.7;
const BIN_W = Math.round(180 * BIN_SCALE);
const BIN_H = Math.round(200 * BIN_SCALE);
export const BIN_HINGE = { x: 6 * BIN_SCALE, y: 38 * BIN_SCALE };

/** Skleněná láhev (víno, šťáva) jako silueta: dlouhé hrdlo, kulatá ramena. (x, y) = levý horní roh 40×100. */
function glassBottlePath(ctx: Ctx, x: number, y: number, s: number): void {
  const P = (px: number, py: number): [number, number] => [x + px * s, y + py * s];
  ctx.beginPath();
  ctx.moveTo(...P(14, 0));
  ctx.lineTo(...P(26, 0));
  ctx.lineTo(...P(26, 30));
  ctx.quadraticCurveTo(...P(40, 38), ...P(40, 52));
  ctx.lineTo(...P(40, 92));
  ctx.quadraticCurveTo(...P(40, 100), ...P(32, 100));
  ctx.lineTo(...P(8, 100));
  ctx.quadraticCurveTo(...P(0, 100), ...P(0, 92));
  ctx.lineTo(...P(0, 52));
  ctx.quadraticCurveTo(...P(0, 38), ...P(14, 30));
  ctx.closePath();
}

function drawBin(ctx: Ctx, color: string, symbol: 'plastic' | 'paper' | 'glass', part: 'body' | 'lid' | 'inside'): void {
  ctx.scale(BIN_SCALE, BIN_SCALE);
  if (part === 'inside') {
    rrect(ctx, 18, 24, 144, 30, 12);
    const g = ctx.createLinearGradient(0, 24, 0, 54);
    g.addColorStop(0, '#2e2420');
    g.addColorStop(1, '#5a4a40');
    paint(ctx, g, { line: 5 });
    return;
  }
  if (part === 'lid') {
    rrect(ctx, 4, 22, 172, 32, 12);
    paint(ctx, vshade(ctx, lighten(color, 0.08), 22, 54, 0.3), { line: 6 });
    shine(ctx, 18, 28, 110, 7, 0.45);
    rrect(ctx, 68, 6, 44, 20, 8);
    paint(ctx, vshade(ctx, '#7d8a96', 6, 26), { line: 5 });
    return;
  }
  const body = () => poly(ctx, [[16, 46], [164, 46], [148, 194], [32, 194]], 12);
  body();
  paint(ctx, vshade(ctx, color, 46, 194, 0.22), { line: 6 });
  // žebrování a stín pod okrajem
  clipped(ctx, body, () => {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (const x of [40, 140]) {
      rrect(ctx, x - 5, 70, 10, 116, 5);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, 46, 180, 14);
  });
  // symbol, ať dítě pozná, co kam patří (nečte)
  circle(ctx, 90, 122, 40);
  paint(ctx, 'rgba(255,255,255,0.92)', { line: 4, stroke: darken(color, 0.35) });
  if (symbol === 'plastic') {
    bottlePath(ctx, 76, 88, 0.56);
    paint(ctx, darken(color, 0.25), { line: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(80, 121, 22, 8);
  } else if (symbol === 'glass') {
    // láhev a vedle ní zavařovačka
    glassBottlePath(ctx, 68, 90, 0.64);
    paint(ctx, darken(color, 0.3), { line: false });
    rrect(ctx, 96, 112, 22, 26, 5);
    paint(ctx, darken(color, 0.3), { line: false });
    rrect(ctx, 94, 106, 26, 8, 3);
    paint(ctx, darken(color, 0.45), { line: false });
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(72, 128, 18, 9);
  } else {
    ctx.save();
    ctx.translate(90, 122);
    ctx.rotate(-0.12);
    rrect(ctx, -26, -20, 52, 40, 4);
    paint(ctx, darken(color, 0.2), { line: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-19, -13, 38, 6);
    for (let i = 0; i < 3; i++) ctx.fillRect(-19, -2 + i * 7, 18, 4);
    ctx.fillRect(3, -2, 16, 18);
    ctx.restore();
  }
  // okraj nádoby (před otvorem)
  rrect(ctx, 10, 40, 160, 14, 7);
  paint(ctx, vshade(ctx, lighten(color, 0.15), 40, 54, 0.25), { line: 5 });
}

function miniBin(ctx: Ctx, x: number, color: string): void {
  poly(ctx, [[x, 34], [x + 30, 34], [x + 27, 102], [x + 3, 102]], 5);
  paint(ctx, vshade(ctx, color, 34, 102), { line: 4 });
  rrect(ctx, x - 3, 24, 36, 14, 6);
  paint(ctx, vshade(ctx, lighten(color, 0.1), 24, 38), { line: 4 });
  circle(ctx, x + 15, 68, 8.5);
  paint(ctx, 'rgba(255,255,255,0.9)', { line: false });
}

function sparkleStar(ctx: Ctx, x: number, y: number, r: number, color = '#ffffff'): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export { sparkleStar };

/** Nádobí: špinavé (zbytky jídla), nebo čisté s leskem (po umytí v myčce, klíč `<jméno>_clean`). */
function drawBowl(ctx: Ctx, clean: boolean): void {
  rrect(ctx, 42, 74, 36, 12, 5);
  paint(ctx, vshade(ctx, darken(RED, 0.15), 74, 86), { line: 4 });
  const body = () => {
    ctx.beginPath();
    ctx.ellipse(60, 32, 54, 48, 0, 0, Math.PI);
    ctx.closePath();
  };
  body();
  paint(ctx, vshade(ctx, RED, 32, 80, 0.3), { line: 5 });
  clipped(ctx, body, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [x, y, r] of [[28, 48, 6], [50, 62, 5], [74, 56, 6], [94, 44, 5], [62, 42, 4]] as const) {
      circle(ctx, x, y, r);
      ctx.fill();
    }
  });
  ellipse(ctx, 60, 32, 54, 13);
  paint(ctx, '#fff3ee', { line: 5 });
  ellipse(ctx, 60, 34, 45, 8);
  paint(ctx, clean ? '#fbe2d8' : '#f1c4b0', { line: false });
  if (!clean) {
    // zbytek cereálií
    ctx.fillStyle = '#e8b04a';
    for (const [x, y] of [[44, 34], [56, 36], [70, 33], [80, 35]] as const) {
      ellipse(ctx, x, y, 4, 2.5);
      ctx.fill();
    }
  }
  if (clean) sparkleStar(ctx, 92, 26, 8);
  gloss(ctx, 26, 50, 8, 4, 0.5, -0.9);
}

function drawCup(ctx: Ctx, clean: boolean): void {
  ctx.beginPath();
  ctx.arc(80, 60, 20, -Math.PI / 2, Math.PI / 2);
  outline(ctx, 15);
  ctx.beginPath();
  ctx.arc(80, 60, 20, -Math.PI / 2, Math.PI / 2);
  outline(ctx, 7, darken(BLUE, 0.1));
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(14, 26);
    ctx.lineTo(80, 26);
    ctx.lineTo(80, 88);
    ctx.quadraticCurveTo(80, 102, 66, 102);
    ctx.lineTo(28, 102);
    ctx.quadraticCurveTo(14, 102, 14, 88);
    ctx.closePath();
  };
  body();
  paint(ctx, hshade(ctx, BLUE, 14, 80, 0.3));
  heart(ctx, 47, 66, 13);
  paint(ctx, '#ffffff', { line: false });
  ellipse(ctx, 47, 26, 33, 9);
  paint(ctx, '#e8f3fb', { line: 5 });
  ellipse(ctx, 47, 27, 27, 5.5);
  paint(ctx, clean ? '#cfe6f5' : '#8b5a2b', { line: false });
  if (clean) sparkleStar(ctx, 66, 46, 8);
  shine(ctx, 20, 38, 7, 46, 0.4);
}

function drawFork(ctx: Ctx, clean: boolean): void {
  const g = hshade(ctx, STEEL, 10, 50, 0.35);
  for (let i = 0; i < 4; i++) {
    rrect(ctx, 11 + i * 10, 5, 7, 40, 3.5);
    paint(ctx, g, { line: 3.5 });
  }
  rrect(ctx, 10, 34, 40, 24, 11);
  paint(ctx, g, { line: 4 });
  rrect(ctx, 21, 52, 18, 64, 9);
  paint(ctx, hshade(ctx, STEEL, 21, 39, 0.4), { line: 4 });
  shine(ctx, 25, 60, 4, 46, 0.6);
  if (clean) {
    sparkleStar(ctx, 44, 22, 7);
  } else {
    // kousek jídla na vidličce
    circle(ctx, 31, 18, 6);
    paint(ctx, '#7cc96b', { line: 2, stroke: '#4f9a42' });
  }
}

export const OBJECTS: Record<string, ArtDef> = {
  ...KITCHEN_ART,
  bowl: { w: 120, h: 90, draw: (ctx) => drawBowl(ctx, false) },
  bowl_clean: { w: 120, h: 90, draw: (ctx) => drawBowl(ctx, true) },
  cup: { w: 110, h: 110, draw: (ctx) => drawCup(ctx, false) },
  cup_clean: { w: 110, h: 110, draw: (ctx) => drawCup(ctx, true) },
  fork: { w: 60, h: 120, draw: (ctx) => drawFork(ctx, false) },
  fork_clean: { w: 60, h: 120, draw: (ctx) => drawFork(ctx, true) },

  bottle: { w: 70, h: 130, draw: (ctx) => {
    bottlePath(ctx, 8, 4, 1);
    ctx.save();
    ctx.globalAlpha = 0.95;
    paint(ctx, hshade(ctx, '#9fd8ff', 8, 62, 0.3));
    ctx.restore();
    clipped(ctx, () => bottlePath(ctx, 8, 4, 1), () => {
      ctx.fillStyle = 'rgba(61,125,216,0.25)';
      ctx.fillRect(0, 96, 70, 40);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (const y of [104, 112]) {
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(62, y);
        ctx.stroke();
      }
    });
    rrect(ctx, 8, 62, 54, 24, 2);
    paint(ctx, '#ffffff', { line: 3 });
    ctx.beginPath();
    ctx.moveTo(10, 76);
    ctx.bezierCurveTo(24, 66, 40, 86, 60, 72);
    outline(ctx, 4, PAPER_BLUE);
    shine(ctx, 15, 40, 6, 20, 0.6);
    shine(ctx, 15, 90, 6, 26, 0.5);
    // víčko
    rrect(ctx, 22, 3, 26, 17, 4);
    paint(ctx, vshade(ctx, RED, 3, 20, 0.3), { line: 4 });
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 2;
    for (const x of [29, 35, 41]) {
      ctx.beginPath();
      ctx.moveTo(x, 7);
      ctx.lineTo(x, 16);
      ctx.stroke();
    }
  } },

  yogurt: { w: 100, h: 100, draw: (ctx) => {
    const cup = () => poly(ctx, [[12, 20], [88, 20], [78, 95], [22, 95]], 6);
    cup();
    paint(ctx, hshade(ctx, '#fbfbf8', 12, 88, 0.15));
    clipped(ctx, cup, () => {
      ctx.fillStyle = '#ff9fc0';
      ctx.fillRect(0, 40, 100, 34);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(0, 40, 100, 4);
    });
    cup();
    outline(ctx, 5);
    // jahoda
    heart(ctx, 50, 58, 11);
    paint(ctx, '#e8384f', { line: 2.5 });
    ctx.fillStyle = '#ffe9a0';
    for (const [x, y] of [[46, 56], [54, 56], [50, 62], [45, 63], [55, 63]] as const) {
      ellipse(ctx, x, y, 1.4, 2);
      ctx.fill();
    }
    poly(ctx, [[42, 47], [50, 44], [58, 47], [50, 50]], 2);
    paint(ctx, '#4f9a42', { line: false });
    // odloupnuté víčko
    rrect(ctx, 5, 10, 90, 14, 5);
    paint(ctx, vshade(ctx, '#d7dee5', 10, 24, 0.35), { line: 4 });
    poly(ctx, [[66, 13], [93, 4], [95, 17], [80, 18]], 3);
    paint(ctx, vshade(ctx, '#eef2f6', 0, 16, 0.3), { line: 3.5 });
    shine(ctx, 18, 30, 5, 50, 0.6);
  } },

  newspaper: { w: 130, h: 100, draw: (ctx) => {
    ctx.save();
    ctx.translate(65, 50);
    ctx.rotate(-0.05);
    ctx.translate(-65, -50);
    rrect(ctx, 9, 9, 112, 82, 4);
    paint(ctx, vshade(ctx, '#f6f2e7', 9, 91, 0.12));
    // přehyb uprostřed
    const fold = ctx.createLinearGradient(58, 0, 72, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(0,0,0,0.12)');
    fold.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fold;
    ctx.fillRect(58, 11, 14, 78);
    ctx.fillStyle = '#5b5b5b';
    rrect(ctx, 18, 17, 94, 10, 3);
    ctx.fill();
    ctx.fillStyle = '#a3a3a3';
    for (let i = 0; i < 4; i++) {
      rrect(ctx, 18, 36 + i * 12, 42, 5, 2.5);
      ctx.fill();
    }
    // obrázek v novinách: slunce a kopec
    rrect(ctx, 70, 34, 42, 46, 3);
    paint(ctx, '#cfe9ff', { line: 2.5, stroke: '#7a7a7a' });
    circle(ctx, 98, 46, 7);
    paint(ctx, YELLOW, { line: false });
    clipped(ctx, () => rrect(ctx, 70, 34, 42, 46, 3), () => {
      ellipse(ctx, 84, 84, 34, 18);
      paint(ctx, '#7cc96b', { line: false });
    });
    ctx.restore();
  } },

  box: { w: 110, h: 100, draw: (ctx) => {
    const C = '#d9a066';
    poly(ctx, [[12, 32], [98, 32], [92, 22], [18, 22]]);
    paint(ctx, '#7a4d26', { line: 4 });
    poly(ctx, [[12, 32], [2, 12], [42, 6], [50, 30]], 4);
    paint(ctx, vshade(ctx, lighten(C, 0.15), 6, 32), { line: 4 });
    poly(ctx, [[98, 32], [108, 12], [68, 6], [60, 30]], 4);
    paint(ctx, vshade(ctx, lighten(C, 0.08), 6, 32), { line: 4 });
    rrect(ctx, 10, 30, 90, 64, 4);
    paint(ctx, vshade(ctx, C, 30, 94, 0.2), { line: 5 });
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(46, 32, 18, 60);
    // šipky "nahoru"
    ctx.strokeStyle = '#7a4d26';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const x of [26, 84]) {
      ctx.beginPath();
      ctx.moveTo(x, 80);
      ctx.lineTo(x, 50);
      ctx.moveTo(x - 7, 58);
      ctx.lineTo(x, 50);
      ctx.lineTo(x + 7, 58);
      ctx.stroke();
    }
  } },

  bag: { w: 110, h: 110, draw: (ctx) => {
    for (const cx of [36, 74]) {
      ellipse(ctx, cx, 24, 11, 17);
      outline(ctx, 11);
      ellipse(ctx, cx, 24, 11, 17);
      outline(ctx, 5, '#eef5f8');
    }
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(18, 34);
      ctx.lineTo(92, 34);
      ctx.quadraticCurveTo(96, 70, 102, 98);
      ctx.quadraticCurveTo(104, 106, 94, 106);
      ctx.lineTo(16, 106);
      ctx.quadraticCurveTo(6, 106, 8, 98);
      ctx.quadraticCurveTo(14, 70, 18, 34);
      ctx.closePath();
    };
    body();
    paint(ctx, hshade(ctx, '#eef5f8', 8, 102, 0.2));
    // vrásky
    ctx.strokeStyle = 'rgba(120,140,160,0.45)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[28, 44, 34, 66], [84, 46, 80, 62], [24, 84, 36, 98], [88, 82, 80, 98]] as const) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2 + 4, (y0 + y1) / 2, x1, y1);
      ctx.stroke();
    }
    circle(ctx, 55, 72, 15);
    paint(ctx, '#7cc96b', { line: 3, stroke: '#4f9a42' });
    face(ctx, 55, 70, 22, 'happy');
    shine(ctx, 16, 44, 5, 30, 0.6);
  } },

  /** Vodní vír v kolečku na dvířkách – točí se, když myčka myje. */
  /** Proužek na displeji myčky: jak se myje, proužek se plní zleva doprava. */
  dw_progress: { w: 80, h: 10, draw: (ctx) => {
    rrect(ctx, 1, 1, 78, 8, 4);
    const g = ctx.createLinearGradient(0, 0, 80, 0);
    g.addColorStop(0, '#5ad1ff');
    g.addColorStop(1, '#7cff6b');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(4, 2, 72, 2);
  } },

  /** Kontrolka myčky: modrá = myje, zelená = hotovo. */
  led: {
    w: 64, h: 32,
    frames: { run: [0, 0, 32, 32], done: [32, 0, 32, 32] },
    draw: (ctx) => {
      ([['#5ad1ff', 16], ['#7cff6b', 48]] as const).forEach(([c, x]) => {
        const glow = ctx.createRadialGradient(x, 16, 2, x, 16, 16);
        glow.addColorStop(0, c);
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 16, 0, 32, 32);
        circle(ctx, x, 16, 7);
        paint(ctx, c, { line: 2.5, stroke: '#24506a' });
        circle(ctx, x - 2, 14, 2.5);
        paint(ctx, '#ffffff', { line: false });
      });
    },
  },

  /** Zelená skleněná láhev od šťávy (patří do zeleného koše na sklo). */
  glass_bottle: { w: 56, h: 136, draw: (ctx) => {
    const path = () => glassBottlePath(ctx, 6, 14, 1.15);
    path();
    paint(ctx, hshade(ctx, '#5fc27a', 6, 52, 0.35), { line: false });
    clipped(ctx, path, () => {
      // trocha šťávy na dně
      ctx.fillStyle = 'rgba(255,170,60,0.55)';
      ctx.fillRect(0, 112, 56, 30);
      // etiketa
      rrect(ctx, 0, 74, 56, 30, 0);
      ctx.fillStyle = '#fff6da';
      ctx.fill();
      circle(ctx, 29, 89, 9);
      paint(ctx, '#ff8a3d', { line: 2, stroke: '#c25a1c' });
      ctx.fillStyle = '#4f9a42';
      ellipse(ctx, 33, 79, 4, 2.2);
      ctx.fill();
    });
    path();
    outline(ctx, 4.5);
    // zátka
    rrect(ctx, 19, 4, 18, 14, 4);
    paint(ctx, vshade(ctx, '#e8574f', 4, 18, 0.3), { line: 3.5 });
    shine(ctx, 13, 66, 5, 40, 0.65);
    shine(ctx, 23, 22, 3, 18, 0.5);
  } },

  /** Prázdná sklenička od marmelády s víčkem (patří do zeleného koše na sklo). */
  jar: { w: 84, h: 96, draw: (ctx) => {
    const body = () => rrect(ctx, 10, 22, 64, 68, 16);
    body();
    ctx.save();
    ctx.globalAlpha = 0.9;
    paint(ctx, hshade(ctx, '#dff4ff', 10, 74, 0.25), { line: false });
    ctx.restore();
    clipped(ctx, body, () => {
      // zbytek marmelády na dně
      blob(ctx, 42, 92, 30, () => 0.5, 7, 0.1);
      ctx.fillStyle = 'rgba(214,40,80,0.75)';
      ctx.fill();
      // etiketa s jahodou
      rrect(ctx, 10, 44, 64, 26, 0);
      ctx.fillStyle = '#fff6da';
      ctx.fill();
    });
    heart(ctx, 42, 58, 8);
    paint(ctx, '#e8384f', { line: 2 });
    body();
    outline(ctx, 4.5);
    // hrdlo a víčko
    rrect(ctx, 16, 16, 52, 10, 3);
    paint(ctx, 'rgba(223,244,255,0.9)', { line: 3.5 });
    rrect(ctx, 12, 4, 60, 16, 5);
    paint(ctx, vshade(ctx, '#e8574f', 4, 20, 0.3), { line: 4 });
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let x = 20; x < 68; x += 10) {
      circle(ctx, x, 12, 2.2);
      ctx.fill();
    }
    shine(ctx, 18, 30, 5, 44, 0.7);
  } },

  bin_plastic: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, YELLOW, 'plastic', 'body') },
  bin_plastic_lid: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, YELLOW, 'plastic', 'lid') },
  bin_plastic_inside: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, YELLOW, 'plastic', 'inside') },
  bin_paper: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, PAPER_BLUE, 'paper', 'body') },
  bin_paper_lid: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, PAPER_BLUE, 'paper', 'lid') },
  bin_paper_inside: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, PAPER_BLUE, 'paper', 'inside') },
  bin_glass: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, GLASS_GREEN, 'glass', 'body') },
  bin_glass_lid: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, GLASS_GREEN, 'glass', 'lid') },
  bin_glass_inside: { w: BIN_W, h: BIN_H, draw: (ctx) => drawBin(ctx, GLASS_GREEN, 'glass', 'inside') },

  bins: { w: 110, h: 110, draw: (ctx) => {
    miniBin(ctx, 6, YELLOW);
    miniBin(ctx, 40, PAPER_BLUE);
    miniBin(ctx, 74, GLASS_GREEN);
  } },
};
