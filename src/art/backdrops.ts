/**
 * Velká pozadí (1280×800): kuchyň, venku (úvod + mapa) a dům na mapě.
 * Pozadí kuchyně počítá s rozmístěním dekorací z kitchen.json (dřez, linka, police).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, gloss, lighten, outline, paint, poly, rand, rrect, rshade, shine,
  vshade,
} from './paint';
import { heart } from './objects';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

// ---------- kuchyň ----------

function kitchenWindow(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  // obloha s mráčkem a stromem
  rrect(ctx, x, y, w, h, 10);
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#7ec8f5');
  sky.addColorStop(1, '#d6f0ff');
  paint(ctx, sky, { line: false });
  clipped(ctx, () => rrect(ctx, x, y, w, h, 10), () => {
    circle(ctx, x + w - 46, y + 52, 26);
    paint(ctx, rshade(ctx, '#ffe066', x + w - 46, y + 52, 26, 0.3), { line: false });
    for (const [cx, cy, r] of [[x + 50, y + 70, 20], [x + 76, y + 62, 26], [x + 104, y + 72, 18]] as const) {
      circle(ctx, cx, cy, r);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ellipse(ctx, x + w / 2, y + h + 20, w * 0.75, 70);
    paint(ctx, '#8fd17a', { line: false });
    rrect(ctx, x + 40, y + h - 80, 14, 80, 4);
    paint(ctx, '#9c6435', { line: false });
    const r = rand(21);
    blob(ctx, x + 47, y + h - 96, 42, r, 9, 0.25);
    paint(ctx, '#5fae52', { line: false });
  });
  // rám a příčle
  rrect(ctx, x, y, w, h, 10);
  outline(ctx, 14, '#5b3a29');
  rrect(ctx, x, y, w, h, 10);
  outline(ctx, 8, '#ffffff');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
  // parapet
  rrect(ctx, x - 18, y + h, w + 36, 18, 6);
  paint(ctx, vshade(ctx, '#ffffff', y + h, y + h + 18, 0.15), { line: 5 });
  // květináč na parapetu
  poly(ctx, [[x + w - 70, y + h - 30], [x + w - 30, y + h - 30], [x + w - 36, y + h], [x + w - 64, y + h]], 4);
  paint(ctx, vshade(ctx, '#e07a4f', y + h - 30, y + h), { line: 4 });
  for (const [dx, dy] of [[-12, -46], [0, -56], [12, -46]] as const) {
    circle(ctx, x + w - 50 + dx, y + h - 30 + dy, 10);
    paint(ctx, dx === 0 ? '#ff8fb1' : '#ffd23f', { line: 3 });
  }
  ctx.strokeStyle = '#4f9a42';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + w - 50, y + h - 30);
  ctx.lineTo(x + w - 50, y + h - 76);
  ctx.stroke();
  // záclonky (pravá = zrcadlo levé)
  for (const mirror of [false, true]) {
    ctx.save();
    if (mirror) {
      ctx.translate(x + w / 2, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(x + w / 2), 0);
    }
    ctx.beginPath();
    ctx.moveTo(x - 24, y - 18);
    ctx.lineTo(x + 44, y - 18);
    ctx.quadraticCurveTo(x + 14, y + h * 0.35, x + 6, y + h * 0.6);
    ctx.quadraticCurveTo(x - 4, y + h * 0.72, x - 24, y + h * 0.8);
    ctx.closePath();
    paint(ctx, vshade(ctx, '#ff9fb5', y - 18, y + h * 0.8, 0.2), { line: 5 });
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const [dx, dy] of [[0, 20], [20, 46], [-6, 80], [6, 120]] as const) {
      circle(ctx, x + dx, y + dy, 4);
      ctx.fill();
    }
    rrect(ctx, x - 22, y + h * 0.56, 34, 10, 5);
    paint(ctx, '#ffd23f', { line: 3 });
    ctx.restore();
  }
  rrect(ctx, x - 40, y - 26, w + 80, 12, 6);
  paint(ctx, vshade(ctx, '#c98b4f', y - 26, y - 14), { line: 4 });
}

function clock(ctx: Ctx, cx: number, cy: number, r: number): void {
  ellipse(ctx, cx + 4, cy + 8, r, r);
  ctx.fillStyle = 'rgba(90,60,30,0.15)';
  ctx.fill();
  circle(ctx, cx, cy, r);
  paint(ctx, rshade(ctx, '#ff8a65', cx, cy, r, 0.3), { line: 6 });
  circle(ctx, cx, cy, r * 0.8);
  paint(ctx, '#fffaf0', { line: 4 });
  ctx.fillStyle = '#5b3a29';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circle(ctx, cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66, i % 3 === 0 ? 4.5 : 2.5);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#5b3a29';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - r * 0.48);
  ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.42, cy + r * 0.12);
  ctx.stroke();
  circle(ctx, cx, cy, 6);
  paint(ctx, '#e8574f', { line: 3 });
  gloss(ctx, cx - r * 0.4, cy - r * 0.45, r * 0.28, r * 0.12, 0.5, -0.7);
}

/** Dětský obrázek v rámečku: domeček, sluníčko a srdíčko. */
function drawing(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(90,60,30,0.15)';
  rrect(ctx, x + 6, y + 8, w, h, 8);
  ctx.fill();
  rrect(ctx, x, y, w, h, 8);
  paint(ctx, vshade(ctx, '#e0a45c', y, y + h, 0.2), { line: 5 });
  rrect(ctx, x + 12, y + 12, w - 24, h - 24, 4);
  paint(ctx, '#ffffff', { line: 3 });
  // "pastelkou": silnější čáry bez výplně
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#e8574f';
  ctx.beginPath();
  ctx.moveTo(x + 34, y + 62);
  ctx.lineTo(x + 56, y + 40);
  ctx.lineTo(x + 78, y + 62);
  ctx.stroke();
  ctx.strokeStyle = '#3d7dd8';
  ctx.strokeRect(x + 38, y + 62, 36, 30);
  ctx.strokeStyle = '#f4b400';
  circle(ctx, x + w - 36, y + 36, 11);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + w - 36 + Math.cos(a) * 15, y + 36 + Math.sin(a) * 15);
    ctx.lineTo(x + w - 36 + Math.cos(a) * 21, y + 36 + Math.sin(a) * 21);
    ctx.stroke();
  }
  ctx.strokeStyle = '#7cc96b';
  ctx.beginPath();
  ctx.moveTo(x + 18, y + h - 18);
  ctx.quadraticCurveTo(x + w / 2, y + h - 30, x + w - 18, y + h - 18);
  ctx.stroke();
  heart(ctx, x + w - 40, y + h - 40, 8);
  paint(ctx, '#ff6b8a', { line: false });
  // připínáček
  circle(ctx, x + w / 2, y + 6, 7);
  paint(ctx, rshade(ctx, '#e8574f', x + w / 2, y + 6, 7), { line: 3 });
}

function woodFloor(ctx: Ctx, top: number, base: string): void {
  const rows = [top, top + 26, top + 56, top + 92, top + 134, top + 182, H];
  const r = rand(9);
  for (let i = 0; i < rows.length - 1; i++) {
    const y0 = rows[i];
    const y1 = rows[i + 1];
    let x = -r() * 180;
    const len = 150 + i * 40;
    while (x < W) {
      const c = mix3(base, r());
      ctx.fillStyle = vshade(ctx, c, y0, y1, 0.08);
      ctx.fillRect(x, y0, len, y1 - y0);
      ctx.fillStyle = 'rgba(90,55,25,0.35)';
      ctx.fillRect(x, y0, 2.5, y1 - y0);
      x += len;
    }
    ctx.fillStyle = 'rgba(90,55,25,0.3)';
    ctx.fillRect(0, y1 - 2, W, 2.5);
  }
  // stín u zdi
  const g = ctx.createLinearGradient(0, top, 0, top + 70);
  g.addColorStop(0, 'rgba(80,45,20,0.3)');
  g.addColorStop(1, 'rgba(80,45,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, 70);
}

/** Lehce posune odstín prkna (světlejší / tmavší). */
function mix3(base: string, t: number): string {
  return t < 0.5 ? darken(base, (0.5 - t) * 0.18) : lighten(base, (t - 0.5) * 0.25);
}

function kitchen(ctx: Ctx): void {
  const wall = '#fbe3b8';
  // zeď s jemnými proužky
  ctx.fillStyle = vshade(ctx, wall, 0, 580, 0.12);
  ctx.fillRect(0, 0, W, 580);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let x = 0; x < W; x += 48) ctx.fillRect(x, 0, 20, 580);
  // stín u stropu
  const top = ctx.createLinearGradient(0, 0, 0, 60);
  top.addColorStop(0, 'rgba(120,80,40,0.18)');
  top.addColorStop(1, 'rgba(120,80,40,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 60);

  // obložení spodní části zdi
  ctx.fillStyle = vshade(ctx, '#f3cf9a', 470, 580, 0.1);
  ctx.fillRect(0, 470, W, 110);
  ctx.fillStyle = 'rgba(150,95,45,0.18)';
  for (let x = 20; x < W; x += 56) ctx.fillRect(x, 476, 3, 104);
  rrect(ctx, -10, 462, W + 20, 14, 5);
  paint(ctx, vshade(ctx, '#e0a45c', 462, 476), { line: 4 });

  // obklad za dřezem
  const tx = 356;
  const ty = 150;
  const tw = 492;
  const th = 340;
  rrect(ctx, tx, ty, tw, th, 8);
  paint(ctx, '#e4f4f0', { line: 5 });
  clipped(ctx, () => rrect(ctx, tx, ty, tw, th, 8), () => {
    const s = 41;
    for (let row = 0; row * s < th; row++) {
      for (let col = 0; col * s < tw; col++) {
        const x = tx + col * s;
        const y = ty + row * s;
        const alt = (row + col) % 2 === 0;
        rrect(ctx, x + 2, y + 2, s - 4, s - 4, 5);
        ctx.fillStyle = alt ? '#ffffff' : '#cdeee6';
        ctx.fill();
        gloss(ctx, x + 12, y + 10, 7, 3, alt ? 0.6 : 0.35, -0.5);
      }
    }
  });

  // odtok dřezu do linky
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#5b3a29';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(600, 400);
  ctx.lineTo(600, 432);
  ctx.quadraticCurveTo(600, 458, 626, 458);
  ctx.quadraticCurveTo(650, 458, 650, 480);
  ctx.lineTo(650, 492);
  ctx.stroke();
  ctx.strokeStyle = '#c3ced8';
  ctx.lineWidth = 13;
  ctx.stroke();

  kitchenWindow(ctx, 78, 160, 220, 216);
  clock(ctx, 960, 250, 60);
  drawing(ctx, 1088, 186, 150, 128);

  // lišta u podlahy
  rrect(ctx, -10, 570, W + 20, 16, 4);
  paint(ctx, vshade(ctx, '#ffffff', 570, 586, 0.15), { line: 4 });
  woodFloor(ctx, 584, '#d9a86c');

  // sluneční paprsek z okna
  ctx.fillStyle = 'rgba(255,245,200,0.13)';
  poly(ctx, [[298, 168], [298, 376], [760, 800], [1040, 800]]);
  ctx.fill();

  // jemná vinětace
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.75);
  v.addColorStop(0, 'rgba(80,45,20,0)');
  v.addColorStop(1, 'rgba(80,45,20,0.18)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

// ---------- venku ----------

function flower(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.strokeStyle = '#4f9a42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + r * 2.6);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    circle(ctx, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.6);
    ctx.fillStyle = color;
    ctx.fill();
  }
  circle(ctx, x, y, r * 0.45);
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
}

function outdoor(ctx: Ctx): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#6cc0f2');
  sky.addColorStop(1, '#dcf3ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // slunce
  const glow = ctx.createRadialGradient(1170, 100, 40, 1170, 100, 200);
  glow.addColorStop(0, 'rgba(255,240,160,0.8)');
  glow.addColorStop(1, 'rgba(255,240,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(900, 0, 380, 330);
  ctx.strokeStyle = 'rgba(255,214,80,0.9)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(1170 + Math.cos(a) * 74, 100 + Math.sin(a) * 74);
    ctx.lineTo(1170 + Math.cos(a) * 98, 100 + Math.sin(a) * 98);
    ctx.stroke();
  }
  circle(ctx, 1170, 100, 60);
  paint(ctx, rshade(ctx, '#ffd23f', 1170, 100, 60, 0.35), { line: 6, stroke: '#e0a800' });

  // vzdálené kopce
  const r = rand(4);
  for (const [cx, cy, rx, ry, c] of [
    [200, 660, 420, 150, '#b6e3a0'],
    [760, 680, 520, 150, '#a8dc8c'],
    [1220, 650, 360, 160, '#b6e3a0'],
  ] as const) {
    ellipse(ctx, cx, cy, rx, ry);
    paint(ctx, vshade(ctx, c, cy - ry, cy, 0.1), { line: false });
  }
  for (const [x, y] of [[120, 545], [330, 528], [880, 548], [1090, 520]] as const) {
    rrect(ctx, x - 3, y, 6, 22, 2);
    ctx.fillStyle = '#8a6a4a';
    ctx.fill();
    blob(ctx, x, y - 8, 16, r, 7, 0.25);
    ctx.fillStyle = '#7fc46a';
    ctx.fill();
  }

  // strom vpravo (u zahrady)
  rrect(ctx, 1218, 380, 34, 270, 10);
  paint(ctx, vshade(ctx, '#9c6435', 380, 650, 0.2), { line: 6 });
  for (const [x, y, rr] of [[1190, 330, 70], [1262, 300, 70], [1230, 250, 74], [1250, 380, 54]] as const) {
    blob(ctx, x, y, rr, r, 9, 0.18);
    paint(ctx, rshade(ctx, '#5fae52', x, y, rr, 0.25), { line: 6 });
  }
  for (const [x, y] of [[1200, 300], [1240, 230], [1268, 340], [1180, 360]] as const) {
    circle(ctx, x, y, 9);
    paint(ctx, rshade(ctx, '#e8574f', x, y, 9), { line: 3 });
  }

  // tráva
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= W; x += 40) ctx.quadraticCurveTo(x + 20, 628 + r() * 8, x + 40, 640);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  paint(ctx, vshade(ctx, '#7cc96b', 630, H, 0.15), { line: 5, stroke: '#4f9a42' });

  // plot u zahrady
  for (let x = 975; x < W; x += 34) {
    poly(ctx, [[x, 600], [x + 12, 586], [x + 24, 600], [x + 24, 664], [x, 664]], 3);
    paint(ctx, vshade(ctx, '#ffffff', 586, 664, 0.12), { line: 4 });
  }
  rrect(ctx, 968, 612, 320, 10, 4);
  paint(ctx, '#f2ead8', { line: 4 });
  rrect(ctx, 968, 644, 320, 10, 4);
  paint(ctx, '#f2ead8', { line: 4 });

  // trsy trávy a kytičky
  ctx.strokeStyle = '#4f9a42';
  ctx.lineWidth = 3;
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    const y = 660 + r() * 130;
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x - 9, y - 12);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 16);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 10, y - 11);
    ctx.stroke();
  }
  const colors = ['#ff8fb1', '#ffffff', '#c77dff', '#ff6b6b', '#8fd3ff'];
  for (let i = 0; i < 22; i++) {
    flower(ctx, 20 + r() * (W - 40), 664 + r() * 110, 6 + r() * 4, colors[i % colors.length]);
  }
}

/** Dům na mapě. Kreslí se do textury 940×640, umístěné na (20, 20). */
function house(ctx: Ctx): void {
  // komín (za střechou)
  rrect(ctx, 716, 34, 56, 110, 4);
  paint(ctx, vshade(ctx, '#c0583f', 34, 144, 0.2), { line: 7 });
  rrect(ctx, 706, 24, 76, 20, 5);
  paint(ctx, vshade(ctx, '#8a8a8a', 24, 44, 0.2), { line: 6 });
  // tělo domu
  rrect(ctx, 30, 140, 880, 490, 6);
  paint(ctx, vshade(ctx, '#fff4dc', 140, 630, 0.1), { line: 8 });
  clipped(ctx, () => rrect(ctx, 30, 140, 880, 490, 6), () => {
    ctx.fillStyle = 'rgba(190,140,80,0.12)';
    for (let y = 170; y < 630; y += 26) ctx.fillRect(30, y, 880, 3);
    const g = ctx.createLinearGradient(0, 150, 0, 210);
    g.addColorStop(0, 'rgba(120,70,30,0.25)');
    g.addColorStop(1, 'rgba(120,70,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(30, 150, 880, 60);
    ctx.fillStyle = vshade(ctx, '#c9b8a6', 606, 630, 0.15);
    ctx.fillRect(30, 606, 880, 24);
  });
  rrect(ctx, 30, 140, 880, 490, 6);
  outline(ctx, 8);
  // střecha s taškami
  const roof = () => poly(ctx, [[0, 156], [470, 8], [940, 156]], 14);
  roof();
  paint(ctx, vshade(ctx, '#e8574f', 8, 156, 0.2), { line: false });
  clipped(ctx, roof, () => {
    ctx.strokeStyle = 'rgba(120,30,25,0.35)';
    ctx.lineWidth = 3;
    for (let row = 0; row < 8; row++) {
      const y = 22 + row * 19;
      const off = row % 2 ? 16 : 0;
      for (let x = -32 + off; x < 960; x += 32) {
        ctx.beginPath();
        ctx.arc(x + 16, y, 16, 0, Math.PI);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    poly(ctx, [[0, 156], [470, 8], [470, 40], [60, 156]]);
    ctx.fill();
  });
  roof();
  outline(ctx, 8);
  // kulaté okénko v podkroví
  circle(ctx, 470, 92, 32);
  paint(ctx, '#ffffff', { line: 7 });
  circle(ctx, 470, 92, 22);
  paint(ctx, rshade(ctx, '#8fd3ff', 470, 92, 22, 0.3), { line: 4 });
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(448, 92);
  ctx.lineTo(492, 92);
  ctx.moveTo(470, 70);
  ctx.lineTo(470, 114);
  ctx.stroke();
  heart(ctx, 470, 92, 7);
  paint(ctx, '#ff6b8a', { line: false });
  shine(ctx, 60, 146, 820, 5, 0.25);
}

/** Malá chaloupka pro úvodní obrazovku: okna, dveře, truhlíky s kytkami. */
function cottage(ctx: Ctx): void {
  rrect(ctx, 228, 26, 34, 70, 4);
  paint(ctx, vshade(ctx, '#c0583f', 26, 96, 0.2), { line: 5 });
  rrect(ctx, 222, 18, 46, 14, 4);
  paint(ctx, '#8a8a8a', { line: 5 });
  rrect(ctx, 34, 120, 272, 176, 6);
  paint(ctx, vshade(ctx, '#fff4dc', 120, 296, 0.12), { line: 6 });
  clipped(ctx, () => rrect(ctx, 34, 120, 272, 176, 6), () => {
    ctx.fillStyle = 'rgba(190,140,80,0.14)';
    for (let y = 138; y < 296; y += 18) ctx.fillRect(34, y, 272, 2.5);
  });
  // střecha
  const roof = () => poly(ctx, [[10, 132], [170, 14], [330, 132]], 10);
  roof();
  paint(ctx, vshade(ctx, '#e8574f', 14, 132, 0.2), { line: false });
  clipped(ctx, roof, () => {
    ctx.strokeStyle = 'rgba(120,30,25,0.35)';
    ctx.lineWidth = 2.5;
    for (let row = 0; row < 8; row++) {
      const y = 30 + row * 15;
      for (let x = -12 + (row % 2) * 12; x < 340; x += 24) {
        ctx.beginPath();
        ctx.arc(x + 12, y, 12, 0, Math.PI);
        ctx.stroke();
      }
    }
  });
  roof();
  outline(ctx, 6);
  // dveře
  rrect(ctx, 146, 194, 52, 102, 24);
  paint(ctx, vshade(ctx, '#9c6435', 194, 296, 0.2), { line: 5 });
  circle(ctx, 186, 248, 5);
  paint(ctx, '#ffd23f', { line: 2.5 });
  heart(ctx, 172, 222, 8);
  paint(ctx, '#ff8fb1', { line: false });
  // okna s truhlíky
  for (const x of [60, 222]) {
    rrect(ctx, x, 166, 62, 58, 8);
    paint(ctx, rshade(ctx, '#bfe6ff', x + 31, 195, 40, 0.3), { line: 5 });
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 31, 168);
    ctx.lineTo(x + 31, 222);
    ctx.moveTo(x + 2, 195);
    ctx.lineTo(x + 60, 195);
    ctx.stroke();
    gloss(ctx, x + 16, 178, 8, 4, 0.7);
    for (let k = 0; k < 4; k++) {
      circle(ctx, x + 8 + k * 15, 226, 7);
      paint(ctx, k % 2 ? '#ffd23f' : '#ff8fb1', { line: 2.5 });
    }
    rrect(ctx, x - 4, 228, 70, 16, 4);
    paint(ctx, vshade(ctx, '#c98b4f', 228, 244), { line: 4 });
  }
  // kulaté okénko ve štítu
  circle(ctx, 170, 84, 20);
  paint(ctx, rshade(ctx, '#8fd3ff', 170, 84, 20, 0.3), { line: 5 });
}

export const BACKDROPS: Record<string, ArtDef> = {
  cottage: { w: 340, h: 300, draw: cottage },
  room_kitchen: { w: W, h: H, draw: kitchen },
  bg_outdoor: { w: W, h: H, draw: outdoor },
  house: { w: 940, h: 640, draw: house },
};
