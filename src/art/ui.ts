/**
 * Ovládací prvky, efekty a postavička Pomocníčka.
 */
import {
  type Ctx, blob, circle, clipped, ellipse, face, gloss, outline, paint, poly, rand, rrect, rshade,
  shine, softShadow, star, vshade,
} from './paint';
import { sparkleStar } from './objects';
import type { ArtDef } from './types';

const GOLD = '#ffc93c';
const GREEN = '#7cc96b';
const SKIN = '#ffd9b3';

/**
 * Kulaté tlačítko: světlá plocha se stejně silným obrysem dokola a měkký stín pod ním.
 * (Dřív mělo tmavší "spodek" pro 3D dojem, ten ale dělal dole silnější čáru a tlačítko
 * vypadalo zdvojené.) `depth` = jak daleko pod tlačítkem je stín.
 */
function roundButton(ctx: Ctx, cx: number, cy: number, r: number, color: string, depth: number): void {
  softShadow(ctx, cx, cy + r * 0.72 + depth * 0.6, r * 0.9, r * 0.24, 0.3);
  circle(ctx, cx, cy, r);
  paint(ctx, rshade(ctx, color, cx, cy, r, 0.3), { line: Math.max(5, r * 0.08) });
  gloss(ctx, cx - r * 0.38, cy - r * 0.5, r * 0.32, r * 0.14, 0.55, -0.6);
}

/** Pomocníček: veselá houbička. Pózy: stojí / mrká / jásá / mává (dvě polohy ruky). */
function mascot(ctx: Ctx, pose: 'idle' | 'blink' | 'joy' | 'wave1' | 'wave2'): void {
  softShadow(ctx, 100, 214, 64, 12, 0.25);
  // ruce (za tělem)
  const arms: [number, number, number, number][] =
    pose === 'joy'
      ? [[44, 120, 22, 70], [156, 120, 178, 70]] // ruce nahoře, ruka celá v textuře (200 px)
      : pose === 'wave1'
        ? [[44, 122, 22, 82], [156, 118, 183, 84]] // pravá ruka nahoře, ven
        : pose === 'wave2'
          ? [[44, 122, 22, 82], [156, 118, 177, 56]] // pravá ruka nahoře, k hlavě
          : [[44, 122, 22, 82], [156, 126, 178, 160]];
  for (const [x0, y0, x1, y1] of arms) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 4, x1, y1);
    outline(ctx, 11);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 4, x1, y1);
    outline(ctx, 5, '#f2c94c');
    circle(ctx, x1, y1, 12);
    paint(ctx, rshade(ctx, '#ffffff', x1, y1, 12, 0.15), { line: 4 });
  }
  // nohy a botičky
  for (const x of [80, 120]) {
    rrect(ctx, x - 7, 166, 14, 36, 6);
    paint(ctx, '#7a4d26', { line: 4 });
    ellipse(ctx, x + (x < 100 ? -4 : 4), 204, 19, 11);
    paint(ctx, vshade(ctx, '#e8574f', 193, 215, 0.3), { line: 4 });
    gloss(ctx, x + (x < 100 ? -10 : -2), 199, 6, 3, 0.6, 0);
  }
  // zelená drsná vrstva nahoře
  rrect(ctx, 36, 34, 128, 50, 22);
  paint(ctx, vshade(ctx, '#5fbf5a', 34, 84, 0.25), { line: 5 });
  clipped(ctx, () => rrect(ctx, 36, 34, 128, 50, 22), () => {
    ctx.strokeStyle = 'rgba(30,90,30,0.25)';
    ctx.lineWidth = 2;
    for (let x = 30; x < 180; x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, 30);
      ctx.lineTo(x + 20, 90);
      ctx.stroke();
    }
  });
  // žluté tělo
  const body = () => rrect(ctx, 36, 64, 128, 112, 28);
  body();
  paint(ctx, vshade(ctx, '#ffe066', 64, 176, 0.25), { line: 5 });
  clipped(ctx, body, () => {
    const r = rand(5);
    ctx.fillStyle = 'rgba(214,170,30,0.35)';
    for (let i = 0; i < 18; i++) {
      const x = 44 + r() * 112;
      const y = 72 + r() * 98;
      if (Math.abs(x - 100) < 44 && y > 92 && y < 152) continue; // obličej nech čistý
      ellipse(ctx, x, y, 3 + r() * 4, 2 + r() * 3);
      ctx.fill();
    }
  });
  gloss(ctx, 60, 82, 14, 6, 0.6, -0.3);
  face(ctx, 100, 116, 66, pose === 'blink' ? 'blink' : pose === 'joy' ? 'joy' : 'happy');
  // bublinky kolem
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(120,190,240,0.9)';
  for (const [x, y, rr] of [[176, 34, 12], [188, 12, 7], [20, 30, 8]] as const) {
    circle(ctx, x, y, rr);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
    ctx.stroke();
  }
}

/** Obrys poštovní známky: obdélník s vykousnutými zoubky (perforací) po celém okraji. */
function perforated(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const nx = Math.round(w / (r * 2.4));
  const ny = Math.round(h / (r * 2.4));
  const sx = w / nx;
  const sy = h / ny;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < nx; i++) ctx.arc(x + (i + 0.5) * sx, y, r, Math.PI, 0, true);
  ctx.lineTo(x + w, y);
  for (let i = 0; i < ny; i++) ctx.arc(x + w, y + (i + 0.5) * sy, r, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x + w, y + h);
  for (let i = nx - 1; i >= 0; i--) ctx.arc(x + (i + 0.5) * sx, y + h, r, 0, Math.PI, true);
  ctx.lineTo(x, y + h);
  for (let i = ny - 1; i >= 0; i--) ctx.arc(x, y + (i + 0.5) * sy, r, Math.PI / 2, -Math.PI / 2, true);
  ctx.closePath();
}

/** Známka za uklizenou místnost: poštovní známka s usměvavou hvězdičkou a razítkem přes roh. */
function stamp(ctx: Ctx): void {
  const x = 10, y = 8, w = 92, h = 108;
  ctx.save();
  ctx.translate(3, 5);
  perforated(ctx, x, y, w, h, 5);
  ctx.fillStyle = 'rgba(91,58,41,0.22)';
  ctx.fill();
  ctx.restore();
  perforated(ctx, x, y, w, h, 5);
  paint(ctx, '#ffffff', { line: 4 });
  // obrázek známky
  const pic = () => rrect(ctx, x + 11, y + 11, w - 22, h - 22, 6);
  pic();
  paint(ctx, vshade(ctx, '#8fd3ff', y + 11, y + h - 11, 0.25), { line: 3 });
  clipped(ctx, pic, () => {
    // kopeček dole a pár třpytek na nebi
    ctx.fillStyle = '#9be37a';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h - 6, 52, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [px, py, pr] of [[30, 30, 3], [84, 34, 2.5], [28, 70, 2], [86, 64, 2]] as const) {
      star(ctx, px, py, pr * 2, pr * 0.8, 4);
      ctx.fill();
    }
  });
  star(ctx, x + w / 2, y + 52, 30, 14);
  paint(ctx, rshade(ctx, GOLD, x + w / 2, y + 52, 30, 0.4), { line: 4 });
  face(ctx, x + w / 2, y + 56, 22, 'happy');
  gloss(ctx, x + w / 2 - 9, y + 38, 6, 3, 0.7, -0.7);
  // razítko přes pravý dolní roh
  ctx.save();
  ctx.strokeStyle = 'rgba(70,60,150,0.5)';
  ctx.lineWidth = 3;
  circle(ctx, x + w - 16, y + h - 18, 15);
  ctx.stroke();
  circle(ctx, x + w - 16, y + h - 18, 9);
  ctx.stroke();
  for (let k = 0; k < 3; k++) {
    const yy = y + h - 27 + k * 9;
    ctx.beginPath();
    ctx.moveTo(x + w - 66, yy);
    for (let t = 0; t <= 4; t++) ctx.quadraticCurveTo(x + w - 62 + t * 7 - 3.5, yy + (t % 2 ? -4 : 4), x + w - 62 + t * 7, yy);
    ctx.stroke();
  }
  ctx.restore();
}

export const UI: Record<string, ArtDef> = {
  stamp: { w: 112, h: 128, draw: stamp },
  star: { w: 84, h: 84, draw: (ctx) => {
    star(ctx, 42, 45, 37, 18);
    paint(ctx, rshade(ctx, GOLD, 42, 45, 37, 0.45), { line: 5 });
    star(ctx, 42, 45, 22, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fill();
    gloss(ctx, 32, 32, 7, 4, 0.75, -0.7);
  } },

  /** Třpytka ve třech barvách (Canvas renderer neumí obarvit texturu, tak jsou to výřezy). */
  sparkle: {
    w: 96, h: 32,
    frames: { w: [0, 0, 32, 32], g: [32, 0, 32, 32], b: [64, 0, 32, 32] },
    draw: (ctx) => {
      ([['#ffffff', 16], ['#fff09a', 48], ['#bfe9ff', 80]] as const).forEach(([c, x]) => {
        ctx.save();
        ctx.shadowColor = c === '#ffffff' ? 'rgba(255,230,120,0.9)' : c;
        ctx.shadowBlur = 6;
        sparkleStar(ctx, x, 16, 13, c);
        ctx.restore();
        sparkleStar(ctx, x, 16, 5, '#ffffff');
      });
    },
  },

  confetti: {
    w: 100, h: 48,
    frames: Object.fromEntries(
      Array.from({ length: 15 }, (_, i) => [`c${i}`, [(i % 5) * 20, Math.floor(i / 5) * 16, 20, 16]]),
    ) as Record<string, [number, number, number, number]>,
    draw: (ctx) => {
      const colors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff'];
      colors.forEach((c, i) => {
        const x = i * 20 + 10;
        rrect(ctx, x - 8, 3, 16, 10, 2);
        paint(ctx, c, { line: false });
        circle(ctx, x, 24, 6);
        paint(ctx, c, { line: false });
        star(ctx, x, 40, 8, 3.5);
        paint(ctx, c, { line: false });
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(x - 8, 3, 16, 3);
      });
    },
  },

  /** Guma pro drhnutí – musí být plný kruh. */
  brush: { w: 80, h: 80, draw: (ctx) => {
    circle(ctx, 40, 40, 40);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } },

  /** Fleky špíny na pánvi (tři tvary, poloměr ~28 px). */
  grime: {
    w: 192, h: 64,
    frames: { g0: [0, 0, 64, 64], g1: [64, 0, 64, 64], g2: [128, 0, 64, 64] },
    draw: (ctx) => {
      for (let i = 0; i < 3; i++) {
        const r = rand(100 + i);
        const cx = 32 + i * 64;
        blob(ctx, cx, 32, 28, r, 10, 0.3);
        const g = ctx.createRadialGradient(cx - 8, 24, 3, cx, 32, 30);
        g.addColorStop(0, i === 1 ? '#a0703c' : '#93602f');
        g.addColorStop(1, i === 2 ? '#5a3618' : '#6b4423');
        ctx.fillStyle = g;
        ctx.fill();
        blob(ctx, cx + 6, 36, 11, r, 7, 0.4);
        ctx.fillStyle = 'rgba(60,35,15,0.55)';
        ctx.fill();
        ctx.fillStyle = 'rgba(255,230,180,0.35)';
        ellipse(ctx, cx - 9, 22, 7, 3.5);
        ctx.fill();
        // drobky
        ctx.fillStyle = '#e8b04a';
        for (let k = 0; k < 3; k++) {
          circle(ctx, cx - 14 + r() * 28, 22 + r() * 22, 2 + r() * 2);
          ctx.fill();
        }
      }
    },
  },

  sponge: { w: 110, h: 80, draw: (ctx) => {
    rrect(ctx, 5, 44, 100, 31, 10);
    paint(ctx, vshade(ctx, '#5fbf5a', 44, 75, 0.25), { line: 5 });
    rrect(ctx, 5, 5, 100, 48, 12);
    paint(ctx, vshade(ctx, '#ffe066', 5, 53, 0.25), { line: 5 });
    ctx.fillStyle = 'rgba(214,170,30,0.4)';
    for (const [x, y] of [[16, 16], [90, 18], [20, 40], [88, 40], [76, 12]] as const) {
      ellipse(ctx, x, y, 3.5, 2.5);
      ctx.fill();
    }
    face(ctx, 55, 24, 36, 'joy');
  } },

  /**
   * Ukazující ručička (jako kurzor nad odkazem): natažený ukazováček, vedle něj klouby
   * pokrčených prstů, palec do strany, dole rukáv. Celá ruka je jeden obrys (nejdřív se
   * obtáhnou všechny části, pak se přes ně vybarví), ať prst nevypadá jako tyčka v pěsti.
   * Bříško prstu je v bodě (47, 5) = origin (0.47, 0.04).
   */
  hand: { w: 100, h: 124, draw: (ctx) => {
    const parts = [
      () => rrect(ctx, 36, 5, 22, 80, 11), // ukazováček
      () => rrect(ctx, 56, 40, 16, 52, 8), // prostředníček
      () => rrect(ctx, 70, 47, 14, 46, 7), // prsteníček
      () => rrect(ctx, 81, 55, 12, 38, 6), // malíček
      () => rrect(ctx, 30, 58, 63, 46, 18), // dlaň
      () => {
        ctx.beginPath();
        ctx.ellipse(25, 76, 10, 19, -0.55, 0, Math.PI * 2);
      }, // palec
    ];
    for (const p of parts) {
      p();
      outline(ctx, 8);
    }
    const skin = vshade(ctx, SKIN, 3, 104, 0.12);
    for (const p of parts) {
      p();
      ctx.fillStyle = skin;
      ctx.fill();
    }
    // nehet
    rrect(ctx, 40.5, 9, 13, 15, 6.5);
    paint(ctx, '#ffeee3', { line: 2, stroke: 'rgba(91,58,41,0.35)' });
    // záhyby mezi pokrčenými prsty a u palce
    ctx.lineCap = 'round';
    for (const [x, y0, y1] of [[57, 50, 64], [71, 56, 68], [83, 63, 72]] as const) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      outline(ctx, 3.5);
    }
    ctx.beginPath();
    ctx.moveTo(36, 66);
    ctx.quadraticCurveTo(34, 80, 40, 90);
    outline(ctx, 3, 'rgba(91,58,41,0.55)');
    // kloub ukazováčku
    ctx.beginPath();
    ctx.moveTo(41, 46);
    ctx.quadraticCurveTo(47, 49, 53, 46);
    outline(ctx, 2.5, 'rgba(91,58,41,0.45)');
    // rukáv
    rrect(ctx, 32, 100, 60, 20, 7);
    paint(ctx, vshade(ctx, '#8fd3ff', 100, 120, 0.25), { line: 5 });
    gloss(ctx, 43, 30, 3.5, 9, 0.55, 0);
  } },

  /** Nápověda: žlutá žárovka na kulatém tlačítku. Kdo chce, ťukne a ručička ukáže, co dál. */
  hint: { w: 104, h: 104, draw: (ctx) => {
    roundButton(ctx, 52, 48, 43, '#fff8e6', 6);
    // žárovka i s paprsky o kousek níž, ať je uprostřed tlačítka
    ctx.translate(0, 5);
    // paprsky
    ctx.lineCap = 'round';
    for (const a of [-2.6, -2.05, -1.57, -1.09, -0.54]) {
      ctx.beginPath();
      ctx.moveTo(52 + Math.cos(a) * 27, 42 + Math.sin(a) * 27);
      ctx.lineTo(52 + Math.cos(a) * 34, 42 + Math.sin(a) * 34);
      outline(ctx, 4, '#f4b400');
    }
    // patice
    rrect(ctx, 43, 58, 18, 15, 4);
    paint(ctx, vshade(ctx, '#c3ced8', 58, 73, 0.3), { line: 4 });
    ctx.beginPath();
    ctx.moveTo(44, 64);
    ctx.lineTo(60, 64);
    outline(ctx, 2.5);
    // baňka
    ctx.beginPath();
    ctx.arc(52, 40, 18, Math.PI * 0.8, Math.PI * 2.2);
    ctx.quadraticCurveTo(62, 52, 60, 59);
    ctx.lineTo(44, 59);
    ctx.quadraticCurveTo(42, 52, 37.5, 50.5);
    ctx.closePath();
    paint(ctx, rshade(ctx, '#ffe066', 52, 40, 20, 0.25), { line: 4.5 });
    // vlákno
    ctx.beginPath();
    ctx.moveTo(47, 58);
    ctx.lineTo(47, 46);
    ctx.quadraticCurveTo(52, 40, 57, 46);
    ctx.lineTo(57, 58);
    outline(ctx, 2.5, '#d9822b');
    gloss(ctx, 45, 32, 4, 7, 0.75, 0.5);
  } },

  home: { w: 104, h: 104, draw: (ctx) => {
    roundButton(ctx, 52, 48, 43, '#fff8e6', 6);
    poly(ctx, [[52, 18], [24, 46], [80, 46]], 5);
    paint(ctx, vshade(ctx, '#e8574f', 18, 46, 0.3), { line: 4.5 });
    rrect(ctx, 66, 20, 9, 18, 2);
    paint(ctx, '#b8433c', { line: 3.5 });
    rrect(ctx, 31, 44, 42, 30, 4);
    paint(ctx, vshade(ctx, '#ffd23f', 44, 74, 0.2), { line: 4.5 });
    rrect(ctx, 46, 54, 13, 20, 5);
    paint(ctx, '#9c6435', { line: 3 });
    rrect(ctx, 34, 51, 9, 9, 2);
    paint(ctx, '#8fd3ff', { line: 2.5 });
  } },

  /** „Začít od začátku“: domeček, kolem kterého se otáčí šipka zpátky. */
  reset_house: { w: 104, h: 104, draw: (ctx) => {
    roundButton(ctx, 52, 48, 43, '#fff8e6', 6);
    // šipka dokola proti směru hodin, hrot vlevo nahoře
    const R = 30;
    const a0 = Math.PI * 1.2;
    const arc = () => {
      ctx.beginPath();
      ctx.arc(52, 48, R, a0, Math.PI * 1.02 + Math.PI * 2 - Math.PI * 0.14);
    };
    ctx.lineCap = 'round';
    arc();
    outline(ctx, 12);
    const tip: [number, number] = [52 + Math.cos(a0) * R, 48 + Math.sin(a0) * R];
    poly(ctx, [[tip[0] - 13, tip[1] - 5], [tip[0] + 13, tip[1] - 1], [tip[0] - 7, tip[1] + 17]], 2);
    paint(ctx, '#4d96ff', { line: 4 });
    arc();
    outline(ctx, 6, '#4d96ff');
    // domeček uprostřed
    poly(ctx, [[52, 28], [34, 46], [70, 46]], 3);
    paint(ctx, vshade(ctx, '#e8574f', 28, 46, 0.3), { line: 3.5 });
    rrect(ctx, 39, 45, 26, 19, 3);
    paint(ctx, vshade(ctx, '#ffd23f', 45, 64, 0.2), { line: 3.5 });
    rrect(ctx, 48, 51, 9, 13, 3);
    paint(ctx, '#9c6435', { line: 2.5 });
  } },

  /** "Hotovo": zelená fajfka – zavře velkou oslavu. */
  finale_ok: { w: 104, h: 104, draw: (ctx) => {
    roundButton(ctx, 52, 48, 43, '#fff8e6', 6);
    const tick = () => {
      ctx.beginPath();
      ctx.moveTo(32, 50);
      ctx.lineTo(46, 63);
      ctx.lineTo(72, 33);
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    tick();
    outline(ctx, 17);
    tick();
    outline(ctx, 9, GREEN);
  } },

  lock: { w: 72, h: 84, draw: (ctx) => {
    ctx.beginPath();
    ctx.arc(36, 34, 18, Math.PI, 0);
    ctx.lineTo(54, 40);
    ctx.moveTo(18, 40);
    ctx.lineTo(18, 34);
    outline(ctx, 15);
    ctx.beginPath();
    ctx.arc(36, 34, 18, Math.PI, 0);
    ctx.lineTo(54, 40);
    ctx.moveTo(18, 40);
    ctx.lineTo(18, 34);
    outline(ctx, 7, '#c3ced8');
    rrect(ctx, 6, 36, 60, 44, 10);
    paint(ctx, vshade(ctx, GOLD, 36, 80, 0.3), { line: 5 });
    circle(ctx, 36, 53, 6);
    paint(ctx, '#5b3a29', { line: false });
    poly(ctx, [[33, 55], [39, 55], [41, 68], [31, 68]], 1.5);
    paint(ctx, '#5b3a29', { line: false });
    shine(ctx, 12, 42, 6, 30, 0.5);
  } },

  play: { w: 210, h: 210, draw: (ctx) => {
    roundButton(ctx, 105, 98, 90, GREEN, 10);
    ctx.save();
    ctx.translate(4, 6);
    poly(ctx, [[84, 56], [84, 140], [152, 98]], 12);
    ctx.fillStyle = 'rgba(40,90,30,0.35)';
    ctx.fill();
    ctx.restore();
    poly(ctx, [[84, 56], [84, 140], [152, 98]], 12);
    paint(ctx, vshade(ctx, '#ffffff', 56, 140, 0.1), { line: 5 });
  } },

  /** "Ještě jednou": zelená kruhová šipka – uklizenou místnost rozházet a uklidit znovu. */
  replay: { w: 104, h: 104, draw: (ctx) => {
    roundButton(ctx, 52, 48, 43, '#fff8e6', 6);
    const a0 = -Math.PI * 0.95;
    const a1 = Math.PI * 0.55;
    const arc = () => {
      ctx.beginPath();
      ctx.arc(52, 48, 22, a0, a1);
    };
    ctx.lineCap = 'round';
    arc();
    outline(ctx, 15);
    arc();
    outline(ctx, 8, GREEN);
    // hrot šipky na konci oblouku, ve směru pohybu (po směru hodinových ručiček)
    const hx = 52 + Math.cos(a1) * 22;
    const hy = 48 + Math.sin(a1) * 22;
    const tx = -Math.sin(a1);
    const ty = Math.cos(a1);
    poly(ctx, [
      [hx + tx * 15, hy + ty * 15],
      [hx - tx * 4 + ty * 14, hy - ty * 4 - tx * 14],
      [hx - tx * 4 - ty * 14, hy - ty * 4 + tx * 14],
    ], 3);
    paint(ctx, GREEN, { line: 4 });
  } },

  /** Stín pod předměty (přizpůsobí se šířce předmětu). */
  shadow: { w: 120, h: 36, draw: (ctx) => softShadow(ctx, 60, 18, 58, 16, 0.45) },

  bubble: { w: 48, h: 48, draw: (ctx) => {
    circle(ctx, 24, 24, 20);
    const g = ctx.createRadialGradient(24, 24, 6, 24, 24, 21);
    g.addColorStop(0, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.8, 'rgba(190,230,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0.7)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(120,180,230,0.8)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(24, 24, 15, Math.PI * 0.1, Math.PI * 0.45);
    outline(ctx, 2.5, 'rgba(255,150,220,0.6)');
    gloss(ctx, 16, 15, 6, 3.5, 0.9, -0.7);
  } },

  /** Paprsky za samolepkou při oslavě. */
  rays: { w: 640, h: 640, draw: (ctx) => {
    const cx = 320;
    const n = 16;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = a0 + Math.PI / n;
      ctx.moveTo(cx, cx);
      ctx.arc(cx, cx, 320, a0, a1);
      ctx.closePath();
    }
    const g = ctx.createRadialGradient(cx, cx, 40, cx, cx, 320);
    g.addColorStop(0, 'rgba(255,240,150,0.85)');
    g.addColorStop(0.6, 'rgba(255,220,110,0.35)');
    g.addColorStop(1, 'rgba(255,220,110,0)');
    ctx.fillStyle = g;
    ctx.fill();
  } },

  cloud: { w: 240, h: 128, draw: (ctx) => {
    const g = vshade(ctx, '#ffffff', 20, 110, 0.05);
    const parts: [number, number, number][] = [[60, 76, 34], [104, 56, 44], [154, 64, 38], [190, 82, 28], [120, 86, 34], [40, 92, 22]];
    // jemný obrys pod mraky
    for (const [x, y, r] of parts) {
      circle(ctx, x, y + 3, r + 2);
      ctx.fillStyle = 'rgba(120,170,210,0.25)';
      ctx.fill();
    }
    for (const [x, y, r] of parts) {
      circle(ctx, x, y, r);
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(200,225,245,0.6)';
    ellipse(ctx, 120, 104, 86, 8);
    ctx.fill();
  } },

  mascot: { w: 200, h: 224, draw: (ctx) => mascot(ctx, 'idle') },
  mascot_blink: { w: 200, h: 224, draw: (ctx) => mascot(ctx, 'blink') },
  mascot_joy: { w: 200, h: 224, draw: (ctx) => mascot(ctx, 'joy') },
  mascot_wave1: { w: 200, h: 224, draw: (ctx) => mascot(ctx, 'wave1') },
  mascot_wave2: { w: 200, h: 224, draw: (ctx) => mascot(ctx, 'wave2') },

  /** Kbelík s pěnou (úvodní obrazovka). */
  bucket: { w: 190, h: 180, draw: (ctx) => {
    softShadow(ctx, 95, 168, 80, 10, 0.25);
    // madlo: vrchol oblouku (66 − 54 = 12) i s obrysem 12 px zůstane uvnitř textury
    ctx.beginPath();
    ctx.ellipse(95, 66, 74, 54, 0, Math.PI, 0);
    outline(ctx, 12);
    ctx.beginPath();
    ctx.ellipse(95, 66, 74, 54, 0, Math.PI, 0);
    outline(ctx, 5, '#c3ced8');
    poly(ctx, [[22, 66], [168, 66], [150, 166], [40, 166]], 10);
    paint(ctx, vshade(ctx, '#5aa9e6', 66, 166, 0.3), { line: 6 });
    clipped(ctx, () => poly(ctx, [[22, 66], [168, 66], [150, 166], [40, 166]], 10), () => {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(0, 100, 190, 12);
      ctx.fillRect(0, 130, 190, 6);
    });
    const r = rand(3);
    for (let i = 0; i < 9; i++) {
      const x = 32 + i * 16;
      circle(ctx, x, 62 - r() * 14, 13 + r() * 8);
      paint(ctx, '#ffffff', { line: 3.5, stroke: '#a9c9e2' });
    }
    for (let i = 0; i < 9; i++) {
      const x = 32 + i * 16;
      circle(ctx, x, 62 - r() * 10, 10 + r() * 6);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    shine(ctx, 36, 78, 8, 60, 0.4);
    gloss(ctx, 60, 44, 8, 4, 0.9, 0);
  } },
};


