/**
 * Předměty a vybavení místností. Rozměry a klíče odpovídají datům v JSONu
 * (střed obrázku = souřadnice v datech), proto je neměň bez kontroly rozmístění.
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, face, gloss, hshade, lighten, outline, paint, poly, rand,
  rrect, rshade, shine, vshade,
} from './paint';
import type { ArtDef } from './types';

const STEEL = '#c3ced8';
const WOOD = '#c98b4f';
const DARK_WOOD = '#9c6435';
const BLUE = '#5aa9e6';
const RED = '#e8574f';
const YELLOW = '#ffd23f';
const PAPER_BLUE = '#3d7dd8';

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
export const BIN_HINGE = { x: 6, y: 38 };

function drawBin(ctx: Ctx, color: string, symbol: 'plastic' | 'paper', part: 'body' | 'lid' | 'inside'): void {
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
  poly(ctx, [[x, 34], [x + 44, 34], [x + 40, 102], [x + 4, 102]], 6);
  paint(ctx, vshade(ctx, color, 34, 102), { line: 4 });
  rrect(ctx, x - 4, 24, 52, 14, 6);
  paint(ctx, vshade(ctx, lighten(color, 0.1), 24, 38), { line: 4 });
  circle(ctx, x + 22, 68, 12);
  paint(ctx, 'rgba(255,255,255,0.9)', { line: false });
}

function panBase(ctx: Ctx): void {
  // rukojeť
  rrect(ctx, 196, 70, 100, 28, 14);
  paint(ctx, vshade(ctx, DARK_WOOD, 70, 98, 0.3), { line: 6 });
  circle(ctx, 276, 84, 6);
  paint(ctx, '#4a2e17', { line: false });
  rrect(ctx, 186, 76, 22, 16, 5);
  paint(ctx, vshade(ctx, '#5c636b', 76, 92), { line: 4 });
  // pánev
  ellipse(ctx, 105, 85, 100, 80);
  paint(ctx, rshade(ctx, '#3a3f45', 105, 85, 100, 0.35), { line: 6 });
  ellipse(ctx, 105, 89, 82, 63);
  const g = ctx.createRadialGradient(90, 75, 10, 105, 89, 85);
  g.addColorStop(0, '#727a83');
  g.addColorStop(1, '#40464d');
  paint(ctx, g, { line: 3, stroke: 'rgba(0,0,0,0.35)' });
  // odlesk na okraji
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(105, 85, 92, 72, 0, Math.PI * 1.05, Math.PI * 1.45);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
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
function drawPlate(ctx: Ctx, clean: boolean): void {
  circle(ctx, 55, 55, 50);
  paint(ctx, rshade(ctx, '#f7f9fc', 55, 55, 50, 0.15));
  circle(ctx, 55, 57, 32);
  const g = ctx.createRadialGradient(55, 62, 4, 55, 57, 34);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#dfe7f0');
  paint(ctx, g, { line: 2.5, stroke: '#b9c7d6' });
  ctx.fillStyle = BLUE;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    circle(ctx, 55 + Math.cos(a) * 42, 55 + Math.sin(a) * 42, i % 2 ? 2.5 : 3.6);
    ctx.fill();
  }
  if (clean) {
    sparkleStar(ctx, 70, 40, 9);
    sparkleStar(ctx, 42, 70, 6);
  } else {
    // zbytky jídla
    const r = rand(7);
    blob(ctx, 48, 54, 11, r, 8, 0.4);
    paint(ctx, '#e3a35c', { line: false });
    blob(ctx, 47, 52, 5, r, 6, 0.4);
    paint(ctx, '#f6c98a', { line: false });
    circle(ctx, 67, 66, 5);
    paint(ctx, '#c8794a', { line: false });
    circle(ctx, 64, 45, 4);
    paint(ctx, '#7cc96b', { line: 1.5, stroke: '#4f9a42' });
  }
  gloss(ctx, 30, 30, 13, 6, 0.7);
}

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
  plate: { w: 110, h: 110, draw: (ctx) => drawPlate(ctx, false) },
  plate_clean: { w: 110, h: 110, draw: (ctx) => drawPlate(ctx, true) },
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
    poly(ctx, [[66, 12], [94, 0], [96, 14], [80, 16]], 3);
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

  pan: { w: 300, h: 170, draw: panBase },

  /** Umytá pánev: lesk a úsměv (vymění se po dokončení drhnutí). */
  pan_clean: { w: 300, h: 170, draw: (ctx) => {
    panBase(ctx);
    // obličej světlými barvami, ať je na tmavé pánvi vidět
    for (const sx of [-1, 1]) {
      circle(ctx, 105 + sx * 24, 80, 11);
      paint(ctx, '#ffffff', { line: false });
      circle(ctx, 105 + sx * 24 + 2, 82, 6);
      paint(ctx, '#2b2b2b', { line: false });
      circle(ctx, 105 + sx * 24, 79, 2.4);
      paint(ctx, '#ffffff', { line: false });
      ellipse(ctx, 105 + sx * 44, 98, 10, 6);
      paint(ctx, 'rgba(255,130,140,0.65)', { line: false });
    }
    ctx.beginPath();
    ctx.arc(105, 96, 18, Math.PI * 0.15, Math.PI * 0.85);
    outline(ctx, 5, '#ffffff');
    gloss(ctx, 70, 60, 22, 9, 0.35);
    sparkleStar(ctx, 150, 50, 12);
    sparkleStar(ctx, 52, 118, 8);
    sparkleStar(ctx, 168, 118, 7);
  } },

  dishwasher: { w: 250, h: 260, draw: (ctx) => {
    rrect(ctx, 4, 4, 242, 252, 16);
    paint(ctx, hshade(ctx, '#ccd6df', 4, 246, 0.2), { line: 6 });
    rrect(ctx, 16, 14, 218, 36, 10);
    paint(ctx, vshade(ctx, '#7d8a96', 14, 50, 0.25), { line: 3, stroke: '#5f6b76' });
    // tlačítka a kontrolka
    for (const x of [120, 146, 172]) {
      circle(ctx, x, 32, 7);
      paint(ctx, vshade(ctx, '#e8eef3', 25, 39), { line: 2.5, stroke: '#4a5560' });
    }
    const glow = ctx.createRadialGradient(208, 32, 2, 208, 32, 16);
    glow.addColorStop(0, 'rgba(160,255,140,0.9)');
    glow.addColorStop(1, 'rgba(160,255,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(190, 14, 36, 36);
    circle(ctx, 208, 32, 7);
    paint(ctx, '#7cff6b', { line: 2.5, stroke: '#2f7a28' });
    // ikona kapek (myčka = voda)
    for (const [x, s] of [[36, 1], [56, 0.75]] as const) {
      ctx.beginPath();
      ctx.moveTo(x, 20 + (1 - s) * 6);
      ctx.quadraticCurveTo(x + 10 * s, 34, x, 42);
      ctx.quadraticCurveTo(x - 10 * s, 34, x, 20 + (1 - s) * 6);
      ctx.closePath();
      paint(ctx, '#8fd3ff', { line: 2, stroke: '#2e6fa8' });
    }
    // otevřený vnitřek
    rrect(ctx, 18, 60, 214, 184, 12);
    const inside = ctx.createLinearGradient(0, 60, 0, 244);
    inside.addColorStop(0, '#5d6c7a');
    inside.addColorStop(1, '#8b9aa8');
    paint(ctx, inside, { line: 4, stroke: '#4a5560' });
    // drátěné koše
    ctx.strokeStyle = '#eef3f7';
    ctx.lineCap = 'round';
    for (const [top, bottom] of [[78, 146], [160, 230]] as const) {
      ctx.lineWidth = 4;
      for (let i = 0; i < 9; i++) {
        const x = 34 + i * 23;
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();
      }
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(26, bottom);
      ctx.lineTo(224, bottom);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(26, (top + bottom) / 2 + 10);
      ctx.lineTo(224, (top + bottom) / 2 + 10);
      ctx.stroke();
    }
    // bublinky
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    for (const [x, y, r] of [[200, 90, 7], [214, 112, 4], [40, 200, 6], [58, 186, 3.5]] as const) {
      circle(ctx, x, y, r);
      ctx.stroke();
    }
    shine(ctx, 10, 60, 5, 150, 0.35);
  } },

  /**
   * Dvířka myčky: zakryjí otevřený vnitřek (214×184, v textuře myčky od bodu DOOR_AT).
   * Zavírají se zespodu nahoru (origin dole, scaleY 0 → 1).
   */
  dishwasher_door: { w: 214, h: 184, draw: (ctx) => {
    rrect(ctx, 3, 3, 208, 178, 12);
    paint(ctx, hshade(ctx, '#dde5ec', 3, 211, 0.22), { line: 5, stroke: '#4a5560' });
    // kartáčovaný kov
    clipped(ctx, () => rrect(ctx, 3, 3, 208, 178, 12), () => {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let y = 40; y < 180; y += 9) ctx.fillRect(0, y, 214, 2);
    });
    // madlo
    rrect(ctx, 32, 14, 150, 16, 8);
    paint(ctx, vshade(ctx, '#8a96a1', 14, 30, 0.35), { line: 4, stroke: '#4a5560' });
    shine(ctx, 42, 17, 120, 4, 0.6);
    // znak: talíř s bublinkami
    circle(ctx, 107, 104, 30);
    paint(ctx, 'rgba(255,255,255,0.55)', { line: 3, stroke: '#9aa8b4' });
    circle(ctx, 107, 104, 18);
    paint(ctx, 'rgba(143,211,255,0.6)', { line: 2.5, stroke: '#6fa8d6' });
    ctx.strokeStyle = 'rgba(111,168,214,0.9)';
    ctx.lineWidth = 2.5;
    for (const [x, y, r] of [[142, 82, 7], [152, 98, 4.5], [70, 124, 5]] as const) {
      circle(ctx, x, y, r);
      ctx.stroke();
    }
    shine(ctx, 10, 40, 6, 120, 0.4);
  } },

  /** Vodní vír v kolečku na dvířkách – točí se, když myčka myje. */
  swirl: { w: 64, h: 64, draw: (ctx) => {
    circle(ctx, 32, 32, 29);
    paint(ctx, rshade(ctx, '#8fd3ff', 32, 32, 29, 0.35), { line: 3, stroke: '#4f8fc0' });
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(32, 32, 19, a, a + 1.4);
      outline(ctx, 4.5, 'rgba(255,255,255,0.9)');
      ctx.beginPath();
      ctx.arc(32, 32, 10, a + 1, a + 2.1);
      outline(ctx, 3.5, 'rgba(255,255,255,0.7)');
    }
    for (const [x, y, r] of [[44, 18, 3.5], [16, 40, 3], [40, 46, 2.5]] as const) {
      circle(ctx, x, y, r);
      paint(ctx, 'rgba(255,255,255,0.85)', { line: false });
    }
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

  bin_plastic: { w: 180, h: 200, draw: (ctx) => drawBin(ctx, YELLOW, 'plastic', 'body') },
  bin_plastic_lid: { w: 180, h: 200, draw: (ctx) => drawBin(ctx, YELLOW, 'plastic', 'lid') },
  bin_plastic_inside: { w: 180, h: 200, draw: (ctx) => drawBin(ctx, YELLOW, 'plastic', 'inside') },
  bin_paper: { w: 180, h: 200, draw: (ctx) => drawBin(ctx, PAPER_BLUE, 'paper', 'body') },
  bin_paper_lid: { w: 180, h: 200, draw: (ctx) => drawBin(ctx, PAPER_BLUE, 'paper', 'lid') },
  bin_paper_inside: { w: 180, h: 200, draw: (ctx) => drawBin(ctx, PAPER_BLUE, 'paper', 'inside') },

  bins: { w: 110, h: 110, draw: (ctx) => {
    miniBin(ctx, 6, YELLOW);
    miniBin(ctx, 60, PAPER_BLUE);
  } },

  counter: { w: 760, h: 92, draw: (ctx) => {
    // dvířka linky pod pracovní deskou
    rrect(ctx, 6, 16, 748, 74, 4);
    paint(ctx, vshade(ctx, '#9fd3c7', 16, 90, 0.15), { line: 5 });
    const doors = 4;
    const dw = (748 - 20) / doors;
    for (let i = 0; i < doors; i++) {
      const x = 16 + i * dw;
      rrect(ctx, x, 26, dw - 12, 56, 6);
      paint(ctx, vshade(ctx, '#b4e0d6', 26, 82, 0.12), { line: 3, stroke: '#5e9a8c' });
      rrect(ctx, x + dw / 2 - 26, 34, 40, 7, 3.5);
      paint(ctx, hshade(ctx, STEEL, x + dw / 2 - 26, x + dw / 2 + 14), { line: 2.5 });
    }
    // pracovní deska
    rrect(ctx, 0, 2, 760, 22, 6);
    paint(ctx, vshade(ctx, '#e7b77d', 2, 24, 0.25), { line: 5 });
    shine(ctx, 10, 6, 740, 4, 0.4);
  } },

  sink: { w: 420, h: 230, draw: (ctx) => {
    // kohoutek
    const spout = () => {
      ctx.beginPath();
      ctx.moveTo(210, 60);
      ctx.lineTo(210, 26);
      ctx.quadraticCurveTo(210, 8, 232, 8);
      ctx.quadraticCurveTo(256, 8, 256, 30);
      ctx.lineTo(256, 44);
    };
    spout();
    outline(ctx, 20);
    spout();
    ctx.lineWidth = 11;
    ctx.strokeStyle = hshade(ctx, STEEL, 200, 266, 0.4);
    ctx.lineCap = 'round';
    ctx.stroke();
    for (const [x, c] of [[160, '#ff8a80'], [260, '#80c8ff']] as const) {
      rrect(ctx, x - 14, 40, 28, 18, 7);
      paint(ctx, vshade(ctx, c, 40, 58, 0.3), { line: 4 });
    }
    rrect(ctx, 180, 50, 60, 16, 6);
    paint(ctx, vshade(ctx, STEEL, 50, 66, 0.3), { line: 4 });
    // kapka
    ctx.beginPath();
    ctx.moveTo(256, 54);
    ctx.quadraticCurveTo(263, 64, 256, 68);
    ctx.quadraticCurveTo(249, 64, 256, 54);
    paint(ctx, '#9fd8ff', { line: 2, stroke: '#2e6fa8' });
    // umyvadlo
    rrect(ctx, 10, 62, 400, 160, 26);
    paint(ctx, vshade(ctx, '#eef3f7', 62, 222, 0.2), { line: 6 });
    rrect(ctx, 30, 80, 360, 126, 20);
    const inner = ctx.createLinearGradient(0, 80, 0, 206);
    inner.addColorStop(0, '#a9bccb');
    inner.addColorStop(1, '#d4e0ea');
    paint(ctx, inner, { line: 3, stroke: '#8fa3b4' });
    // voda s pěnou
    clipped(ctx, () => rrect(ctx, 30, 80, 360, 126, 20), () => {
      ctx.fillStyle = 'rgba(143,211,255,0.75)';
      ctx.fillRect(30, 150, 360, 60);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const r = rand(11);
      for (let i = 0; i < 26; i++) {
        circle(ctx, 40 + r() * 340, 150 + r() * 10 - 4, 5 + r() * 9);
        ctx.fill();
      }
    });
    shine(ctx, 40, 68, 340, 5, 0.6);
  } },

  shelf: { w: 480, h: 44, draw: (ctx) => {
    for (const x of [40, 440]) {
      poly(ctx, [[x - 14, 22], [x + 14, 22], [x, 42]], 3);
      paint(ctx, vshade(ctx, DARK_WOOD, 22, 42), { line: 4 });
    }
    rrect(ctx, 2, 4, 476, 22, 6);
    paint(ctx, vshade(ctx, WOOD, 4, 26, 0.25), { line: 5 });
    shine(ctx, 10, 8, 460, 4, 0.35);
  } },
};

