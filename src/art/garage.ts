/**
 * Garáž: uprostřed vzadu rolovací vrata a před nimi zablácené autíčko, vlevo na zdi polička
 * s rádiem a naviják s hadicí, vpravo děrovaná deska na nářadí s obrysy, pod ní kolo
 * s pumpičkou a koště. Rozměry a pozice tady musí sedět s rozmístěním
 * v `src/data/rooms/garage.json` (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, gloss, hshade, lighten, outline, paint, poly, rand,
  rrect, rshade, shine, softShadow, star, vshade,
} from './paint';
import { sparkleStar } from './objects';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

const RED = '#ff6b6b';
const BLUE = '#4a8fe0';
const SKY = '#8fd3ff';
const YELLOW = '#ffd23f';
const GREEN = '#5fbf5a';
const ORANGE = '#ffa94d';
const MINT = '#7fd8c3';
const STEEL = '#b8c4cf';
const WOOD = '#e0a96d';
const MUD = '#8a5a32';

/** Rozvržení garáže v návrhových souřadnicích 1280×800 (středy objektů). */
export const GARAGE = {
  floorSeam: 470,
  /** rolovací vrata za autem */
  door: { x: 190, y: 70, w: 540, h: 400 },
  shelf: { x: 20, y: 200, w: 270 },
  radio: { x: 150, y: 152 },
  /** naviják hadice na zdi a kde k němu hadice vede */
  reel: { x: 90, y: 318, r: 46 },
  /** hubice hadice (bod, ze kterého stříká); visí ústím doprava, stříká zleva doprava */
  nozzle: { x: 176, y: 432 },
  car: { x: 420, y: 560, w: 520, h: 230 },
  /** bláto na autě (hadicí opláchnout) */
  mud: [
    { x: 262, y: 600 },
    { x: 420, y: 518 },
    { x: 585, y: 600 },
  ],
  bike: { x: 900, y: 560 },
  /** bláto na kolech (taky hadicí, hadrem se kolo neotře); na splasklém kole, zvedá se s ním */
  wheelMud: [
    { x: 800, y: 568 },
    { x: 980, y: 568 },
  ],
  wheels: [
    { x: 810, y: 586 },
    { x: 990, y: 586 },
  ],
  wheelR: 62,
  /** o kolik je splasklé kolo (ráfek, náboj i rám kola) níž než nafouknuté */
  tireSag: 12,
  pump: { x: 1150, y: 566, w: 90, h: 190 },
  board: { x: 1010, y: 262, w: 420, h: 220 },
  /** obrysy nářadí na desce (střed obrysu) */
  outlines: { hammer: 870, screwdriver: 960, wrench: 1050, pliers: 1145 } as Record<string, number>,
  outlineY: 262,
  /** prach a piliny po celém předním pruhu podlahy (ne pod kolem a pumpičkou): koštětem zamést */
  mess: { x: 720, y: 738, w: 1100, h: 120 },
  /** louže vody před autem (po opláchnutí hadicí): vytřít hadrem */
  puddles: { x: 430, y: 738, w: 540, h: 112 },
  /** budík na pumpičce: střed vůči středu pumpičky, ručička od `from` (prázdné) po `to` (plné) */
  gauge: { dx: 0, dy: 41, from: -110, to: 110 },
  /** kde hadička vychází z pumpičky (vlevo dole na podstavci) */
  pumpOutlet: { x: 1112, y: 646 },
  /** ventilek na ráfku kola (posun od středu kola) */
  valve: { dx: 30, dy: 34 },
  /** rám kola je samostatný obrázek (nad prachem na podlaze): levý horní roh a rozměr */
  bikeTex: { x: 730, y: 436, w: 300, h: 200 },
  broom: { x: 1240, y: 772 },
  /** háček na zdi s obrysem koštěte: sem koště po zametení pověsíme (spodek štětin) */
  broomHook: { x: 1246, y: 452 },
  /** kbelík s vodou, houbička leží na něm (střed kbelíku) */
  bucket: { x: 96, y: 742 },
  /** krabice v rohu, ze které vykukuje myška (střed krabice) */
  box: { x: 74, y: 548, w: 112, h: 84 },
  /** zvonek na řídítkách kola (střed) */
  bell: { x: 826, y: 450 },
} as const;

/** Horní okraj textury poličky (plechovky mají víčka nad poličkou). */
export const SHELF_TOP = 150;

/** Práh přes spodek vrat: levý horní roh a šířka (výška 20, lišta jako spára zdi a podlahy). */
export const THRESHOLD = { x: GARAGE.door.x - 24, y: GARAGE.floorSeam - 13, w: GARAGE.door.w + 48 } as const;
/** Háček na koště: levý horní roh textury vůči spodku štětin pověšeného koštěte. */
export const HOOK_AT = { dx: -20, dy: -278 - 12 } as const;

/** O kolik je koště v textuře posunuté dolů (nahoře je poutko na pověšení). */
const LOOP = 30;
/** Rozměr textury koštěte (origin dole uprostřed = spodek štětin). */
export const BROOM_SIZE = { w: 74, h: 256 + LOOP, originY: 0.972 } as const;

/** Rozměr textury nářadí (visí svisle, hlavou nahoru). */
export const TOOL_SIZE = { w: 84, h: 170 } as const;

// ---------- auto ----------

/** Obrys karoserie (auto čelem doleva). */
function carBody(ctx: Ctx): void {
  const { w } = GARAGE.car;
  ctx.beginPath();
  ctx.moveTo(18, 150);
  ctx.quadraticCurveTo(14, 96, 70, 92);
  ctx.lineTo(150, 86);
  ctx.quadraticCurveTo(190, 18, 262, 16);
  ctx.lineTo(352, 16);
  ctx.quadraticCurveTo(404, 20, 432, 86);
  ctx.lineTo(470, 92);
  ctx.quadraticCurveTo(w - 12, 98, w - 14, 150);
  ctx.lineTo(w - 16, 176);
  ctx.quadraticCurveTo(w - 18, 192, w - 40, 192);
  ctx.lineTo(40, 192);
  ctx.quadraticCurveTo(16, 192, 16, 174);
  ctx.closePath();
}

function wheel(ctx: Ctx, cx: number, cy: number, r: number): void {
  circle(ctx, cx, cy, r);
  paint(ctx, rshade(ctx, '#3d4450', cx, cy, r, 0.25), { line: 4.5 });
  circle(ctx, cx, cy, r * 0.55);
  paint(ctx, rshade(ctx, STEEL, cx, cy, r * 0.55, 0.3), { line: 3.5 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    circle(ctx, cx + Math.cos(a) * r * 0.32, cy + Math.sin(a) * r * 0.32, 3.5);
    paint(ctx, darken(STEEL, 0.2), { line: false });
  }
  circle(ctx, cx, cy, r * 0.14);
  paint(ctx, '#ffffff', { line: 2.5 });
}

function car(ctx: Ctx, clean: boolean): void {
  const { w, h } = GARAGE.car;
  softShadow(ctx, w / 2, h - 12, w / 2 - 20, 12, 0.35);
  carBody(ctx);
  paint(ctx, vshade(ctx, RED, 16, 192, 0.22), { line: 5.5 });
  // okna
  for (const [x0, x1] of [[164, 282], [298, 414]] as const) {
    ctx.beginPath();
    if (x0 === 164) {
      ctx.moveTo(x0, 88);
      ctx.quadraticCurveTo(196, 32, 262, 30);
      ctx.lineTo(x1, 30);
      ctx.lineTo(x1, 88);
    } else {
      ctx.moveTo(x0, 30);
      ctx.lineTo(350, 30);
      ctx.quadraticCurveTo(392, 34, x1, 88);
      ctx.lineTo(x0, 88);
    }
    ctx.closePath();
    paint(ctx, vshade(ctx, SKY, 30, 88, 0.2), { line: 4 });
    clipped(ctx, () => {
      ctx.beginPath();
      ctx.rect(x0, 28, x1 - x0, 62);
    }, () => {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      poly(ctx, [[x0 + 20, 90], [x0 + 40, 90], [x0 + 80, 28], [x0 + 60, 28]]);
      ctx.fill();
    });
  }
  // dveře, klika, lišta
  ctx.beginPath();
  ctx.moveTo(290, 30);
  ctx.lineTo(290, 176);
  outline(ctx, 3.5);
  rrect(ctx, 312, 104, 30, 9, 4);
  paint(ctx, STEEL, { line: 2.5 });
  rrect(ctx, 30, 136, w - 60, 10, 5);
  paint(ctx, darken(RED, 0.15), { line: false });
  // světla: přední (oko s úsměvem) a zadní
  ellipse(ctx, 40, 118, 16, 14);
  paint(ctx, rshade(ctx, YELLOW, 40, 118, 16, 0.2), { line: 3.5 });
  circle(ctx, 36, 116, 6);
  paint(ctx, '#3a2a20', { line: false });
  circle(ctx, 34, 113, 2.4);
  paint(ctx, '#ffffff', { line: false });
  ctx.beginPath();
  ctx.arc(46, 154, 14, 0.2 * Math.PI, 0.8 * Math.PI);
  outline(ctx, 4);
  rrect(ctx, w - 30, 112, 16, 22, 5);
  paint(ctx, ORANGE, { line: 3 });
  // nárazníky
  rrect(ctx, 6, 160, 44, 18, 8);
  paint(ctx, vshade(ctx, STEEL, 160, 178, 0.3), { line: 3.5 });
  rrect(ctx, w - 50, 160, 44, 18, 8);
  paint(ctx, vshade(ctx, STEEL, 160, 178, 0.3), { line: 3.5 });
  // kola (lehce do karoserie)
  wheel(ctx, 110, 186, 40);
  wheel(ctx, w - 110, 186, 40);
  if (clean) {
    gloss(ctx, 230, 60, 46, 8, 0.6, -0.2);
    shine(ctx, 70, 100, 120, 6, 0.6);
    shine(ctx, 320, 100, 150, 6, 0.6);
    sparkleStar(ctx, 120, 70, 12);
    sparkleStar(ctx, 450, 80, 10);
    sparkleStar(ctx, 270, 160, 9);
  } else {
    // zašedlý, zaprášený lak
    clipped(ctx, () => carBody(ctx), () => {
      ctx.fillStyle = 'rgba(120,100,80,0.16)';
      ctx.fillRect(0, 0, w, h);
    });
  }
}

function carIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(4, 26);
  ctx.scale(0.2, 0.3);
  car(ctx, true);
  ctx.restore();
  ctx.save();
  ctx.translate(56, 54);
  ctx.scale(0.45, 0.45);
  rrect(ctx, 5, 44, 100, 31, 10);
  paint(ctx, vshade(ctx, GREEN, 44, 75, 0.25), { line: 8 });
  rrect(ctx, 5, 8, 100, 40, 12);
  paint(ctx, vshade(ctx, YELLOW, 8, 48, 0.25), { line: 8 });
  ctx.restore();
}

/** Bláto: kulatý cákanec od kola s kapičkami kolem, hadicí se opláchne, zmizí. */
function mud(ctx: Ctx, seed: number): void {
  const r = rand(seed);
  const cx = 70;
  const cy = 46;
  const edge = darken(MUD, 0.3);
  // odletující kapičky (pod hlavním flekem)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.8;
    const d = 40 + r() * 12;
    const x = cx + Math.cos(a) * d * 1.3;
    const y = cy + Math.sin(a) * d * 0.8;
    if (x < 10 || x > 130 || y < 10 || y > 90) continue;
    circle(ctx, x, y, 3 + r() * 3.5);
    paint(ctx, MUD, { line: 2, stroke: edge });
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.3, 0.85);
  blob(ctx, 0, 0, 34, r, 12, 0.5);
  ctx.restore();
  paint(ctx, vshade(ctx, MUD, 10, 90, 0.18), { line: 3, stroke: edge });
  // tmavší jádro a hrudky
  ctx.save();
  ctx.translate(cx + 4, cy + 2);
  ctx.scale(1.3, 0.85);
  blob(ctx, 0, 0, 18, r, 9, 0.4);
  ctx.restore();
  ctx.fillStyle = darken(MUD, 0.12);
  ctx.fill();
  // stékající čůrek
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 20);
  ctx.lineTo(cx - 9, cy + 36);
  ctx.quadraticCurveTo(cx - 4, cy + 44, cx + 1, cy + 36);
  ctx.lineTo(cx + 2, cy + 22);
  ctx.closePath();
  paint(ctx, MUD, { line: 2.5, stroke: edge });
  // mokrý lesk
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ellipse(ctx, cx - 16, cy - 10, 10, 4);
  ctx.fill();
}

/** Prach a stříkance z cesty (houbičkou vydrhnout). Výřezy s poloměrem ~28 px. */
function roadDirt(ctx: Ctx): void {
  for (let i = 0; i < 3; i++) {
    const r = rand(900 + i);
    const cx = 32 + i * 64;
    blob(ctx, cx, 32, 24, r, 9, 0.35);
    ctx.fillStyle = 'rgba(150,120,90,0.75)';
    ctx.fill();
    for (let k = 0; k < 5; k++) {
      circle(ctx, cx + (r() - 0.5) * 44, 32 + (r() - 0.5) * 44, 2 + r() * 3);
      ctx.fillStyle = 'rgba(110,80,55,0.85)';
      ctx.fill();
    }
  }
}

// ---------- hadice ----------

/** Hubice hadice: pistole se zeleným držadlem, stříká vlevo (origin = ústí). */
function nozzle(ctx: Ctx): void {
  // hlaveň
  rrect(ctx, 6, 30, 70, 20, 8);
  paint(ctx, hshade(ctx, YELLOW, 6, 76, 0.3), { line: 4 });
  rrect(ctx, 2, 28, 14, 24, 5);
  paint(ctx, darken(YELLOW, 0.15), { line: 3.5 });
  // držadlo
  poly(ctx, [[60, 44], [86, 44], [98, 92], [74, 92]], 6);
  paint(ctx, hshade(ctx, GREEN, 60, 98, 0.3), { line: 4 });
  // spoušť
  ctx.beginPath();
  ctx.moveTo(56, 50);
  ctx.quadraticCurveTo(50, 70, 64, 76);
  outline(ctx, 5);
  // přípojka hadice vzadu
  rrect(ctx, 74, 24, 30, 26, 7);
  paint(ctx, vshade(ctx, STEEL, 24, 50, 0.3), { line: 3.5 });
  gloss(ctx, 30, 36, 14, 3, 0.6, 0);
}

/** Naviják s namotanou hadicí. */
function reel(ctx: Ctx, cx: number, cy: number, r: number): void {
  rrect(ctx, cx - 10, cy - r - 18, 20, 30, 5);
  paint(ctx, STEEL, { line: 3.5 });
  circle(ctx, cx, cy, r);
  paint(ctx, rshade(ctx, '#3e8f3a', cx, cy, r, 0.3), { line: 4.5 });
  for (let k = r - 9; k > r * 0.4; k -= 9) {
    circle(ctx, cx, cy, k);
    outline(ctx, 2.5, '#2d6b2a');
  }
  circle(ctx, cx, cy, r * 0.36);
  paint(ctx, rshade(ctx, YELLOW, cx, cy, r * 0.36), { line: 3.5 });
  circle(ctx, cx, cy, 5);
  paint(ctx, '#ffffff', { line: 2 });
}

// ---------- kolo a pumpička ----------

/** Pneumatika kola: `flat` = splasklá (dole placatá, svraštělá), jinak nafouknutá a lesklá. */
function tire(ctx: Ctx, flat: boolean): void {
  const R = GARAGE.wheelR;
  const c = R + 14;
  if (flat) {
    // splasklá pneumatika: stejně tlustá jako nafouknutá, ale ráfek klesl k zemi (obrázek leží
    // o `tireSag` níž), takže se guma dole rozplácla do šířky a nahoře je kolem ráfku tenčí
    const sag = GARAGE.tireSag;
    const bottom = R + 6 - sag; // dole se dotýká země tam, kde nafouknutá
    const outer = () => {
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const sy = Math.sin(a);
        let x = Math.cos(a) * (R + 6);
        let y = sy * (R + 6);
        // spodek se rozplácne: přitlačí se k zemi a vyboulí do stran
        if (y > 0) {
          const k = sy * sy;
          y = Math.min(y, bottom + (y - bottom) * 0.1);
          x *= 1 + 0.16 * k;
        }
        if (i === 0) ctx.moveTo(c + x, c + y);
        else ctx.lineTo(c + x, c + y);
      }
      ctx.closePath();
    };
    outer();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#5b3a29';
    ctx.stroke();
    // guma mezi obrysem a ráfkem
    outer();
    ctx.moveTo(c + R - 7, c);
    ctx.arc(c, c, R - 7, 0, Math.PI * 2, true);
    ctx.fillStyle = '#59606c';
    ctx.fill('evenodd');
    circle(ctx, c, c, R - 7);
    outline(ctx, 3);
    // vrásky na rozpláclém spodku
    for (const x of [-30, -14, 14, 30]) {
      ctx.beginPath();
      ctx.moveTo(c + x * 1.1, c + bottom - 9);
      ctx.quadraticCurveTo(c + x * 1.18, c + bottom - 4, c + x * 1.1, c + bottom - 1);
      outline(ctx, 2.5);
    }
  } else {
    circle(ctx, c, c, R);
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#5b3a29';
    ctx.stroke();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#333a44';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c, c, R, 1.1 * Math.PI, 1.45 * Math.PI);
    outline(ctx, 3, 'rgba(255,255,255,0.6)');
  }
  // ráfek a dráty
  circle(ctx, c, c, R - 10);
  outline(ctx, 3, darken(STEEL, 0.1));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a) * (R - 10), c + Math.sin(a) * (R - 10));
    outline(ctx, 1.6, '#8a96a3');
  }
  circle(ctx, c, c, 9);
  paint(ctx, STEEL, { line: 3 });
  if (!flat) {
    sparkleStar(ctx, c + R * 0.6, c - R * 0.75, 9);
  }
}

/** Rám kola (v pozadí): rám, sedlo, řídítka, košík. */
function bikeFrame(ctx: Ctx): void {
  const [a, b] = GARAGE.wheels;
  const seat = { x: 930, y: 488 };
  const bar = { x: 840, y: 470 };
  const crank = { x: 905, y: 590 };
  const col = MINT;
  const tubes: [number, number, number, number][] = [
    [b.x, b.y, crank.x, crank.y],
    [crank.x, crank.y, seat.x - 4, seat.y + 14],
    [seat.x - 4, seat.y + 14, b.x, b.y],
    [crank.x, crank.y, bar.x + 8, bar.y + 34],
    [seat.x - 6, seat.y + 30, bar.x + 6, bar.y + 40],
    [bar.x + 2, bar.y + 10, a.x, a.y],
  ];
  for (const [x0, y0, x1, y1] of tubes) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    outline(ctx, 13);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    outline(ctx, 7, col);
  }
  // sedlo, řídítka
  rrect(ctx, seat.x - 26, seat.y - 6, 50, 14, 7);
  paint(ctx, vshade(ctx, '#5b3a29', seat.y - 6, seat.y + 8, 0.2), { line: 3 });
  ctx.beginPath();
  ctx.moveTo(bar.x + 2, bar.y + 10);
  ctx.lineTo(bar.x - 4, bar.y - 8);
  ctx.lineTo(bar.x - 30, bar.y - 12);
  outline(ctx, 10);
  ctx.beginPath();
  ctx.moveTo(bar.x + 2, bar.y + 10);
  ctx.lineTo(bar.x - 4, bar.y - 8);
  ctx.lineTo(bar.x - 30, bar.y - 12);
  outline(ctx, 5, STEEL);
  rrect(ctx, bar.x - 40, bar.y - 18, 16, 12, 5);
  paint(ctx, RED, { line: 2.5 });
  // šlapka
  circle(ctx, crank.x, crank.y, 13);
  paint(ctx, STEEL, { line: 3.5 });
  rrect(ctx, crank.x + 4, crank.y + 14, 24, 8, 3);
  paint(ctx, '#555c66', { line: 2.5 });
  // košík vpředu s kytičkou
  poly(ctx, [[bar.x - 66, bar.y + 6], [bar.x - 16, bar.y + 6], [bar.x - 22, bar.y + 44], [bar.x - 60, bar.y + 44]], 4);
  paint(ctx, vshade(ctx, WOOD, bar.y + 6, bar.y + 44, 0.2), { line: 3.5 });
  star(ctx, bar.x - 40, bar.y - 2, 11, 5, 5);
  paint(ctx, YELLOW, { line: 2.5 });
}

/** Tělo pumpičky: podstavec, válec s budíkem. Píst s rukojetí je samostatný obrázek. */
function pump(ctx: Ctx): void {
  const { w, h } = GARAGE.pump;
  softShadow(ctx, w / 2, h - 6, w / 2 - 4, 6, 0.3);
  rrect(ctx, 4, h - 22, w - 8, 16, 6);
  paint(ctx, vshade(ctx, '#555c66', h - 22, h - 6, 0.2), { line: 3.5 });
  rrect(ctx, w / 2 - 17, 64, 34, h - 84, 10);
  paint(ctx, hshade(ctx, BLUE, w / 2 - 17, w / 2 + 17, 0.3), { line: 4 });
  circle(ctx, w / 2, h - 54, 16);
  paint(ctx, '#ffffff', { line: 3.5 });
  // stupnice: červená (prázdné kolo) až zelená (nafouknuté); ručička je samostatná (pump_needle)
  for (const [a0, a1, c] of [[-200, -130, RED], [-130, -50, YELLOW], [-50, 20, GREEN]] as const) {
    ctx.beginPath();
    ctx.arc(w / 2, h - 54, 11, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180);
    outline(ctx, 3.5, c);
  }
  rrect(ctx, w / 2 - 12, 58, 24, 12, 4);
  paint(ctx, STEEL, { line: 3 });
}

/** Píst s rukojetí (stejný rozměr jako pumpička, jezdí nahoru a dolů). */
function pumpHandle(ctx: Ctx): void {
  const { w } = GARAGE.pump;
  rrect(ctx, w / 2 - 4, 26, 8, 44, 3);
  paint(ctx, STEEL, { line: 3 });
  rrect(ctx, 4, 12, w - 8, 18, 9);
  paint(ctx, vshade(ctx, RED, 12, 30, 0.25), { line: 4 });
  shine(ctx, 12, 15, w - 30, 3, 0.6);
}

// ---------- nářadí ----------

type ToolKind = 'hammer' | 'screwdriver' | 'wrench' | 'pliers';

/** Tvar nářadí (svisle, hlavou nahoru) v textuře TOOL_SIZE. */
function toolShape(ctx: Ctx, kind: ToolKind, fill: (part: 'metal' | 'grip') => void): void {
  const { w } = TOOL_SIZE;
  const c = w / 2;
  if (kind === 'hammer') {
    rrect(ctx, c - 9, 30, 18, 132, 7);
    fill('grip');
    ctx.beginPath();
    ctx.moveTo(c - 38, 12);
    ctx.lineTo(c + 20, 12);
    ctx.quadraticCurveTo(c + 40, 18, c + 38, 40);
    ctx.lineTo(c + 18, 30);
    ctx.lineTo(c + 18, 40);
    ctx.lineTo(c - 38, 40);
    ctx.closePath();
    fill('metal');
  } else if (kind === 'screwdriver') {
    rrect(ctx, c - 4, 8, 8, 82, 3);
    fill('metal');
    rrect(ctx, c - 14, 84, 28, 78, 12);
    fill('grip');
  } else if (kind === 'wrench') {
    ctx.beginPath();
    ctx.moveTo(c - 8, 46);
    ctx.lineTo(c + 8, 46);
    ctx.lineTo(c + 9, 142);
    ctx.arc(c, 148, 14, 0.1 * Math.PI, 0.9 * Math.PI, false);
    ctx.lineTo(c - 9, 142);
    ctx.closePath();
    fill('metal');
    ctx.beginPath();
    ctx.arc(c, 34, 22, 0.62 * Math.PI, 0.38 * Math.PI, false);
    ctx.lineTo(c + 7, 18);
    ctx.lineTo(c + 7, 4);
    ctx.lineTo(c - 7, 4);
    ctx.lineTo(c - 7, 18);
    ctx.closePath();
    fill('metal');
  } else {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(c + s * 4, 10);
      ctx.lineTo(c + s * 12, 12);
      ctx.lineTo(c + s * 10, 62);
      ctx.lineTo(c + s * 2, 62);
      ctx.closePath();
      fill('metal');
      ctx.beginPath();
      ctx.moveTo(c + s * 4, 70);
      ctx.quadraticCurveTo(c + s * 28, 110, c + s * 24, 160);
      ctx.lineTo(c + s * 12, 160);
      ctx.quadraticCurveTo(c + s * 14, 112, c - s * 2, 76);
      ctx.closePath();
      fill('grip');
    }
    circle(ctx, c, 66, 9);
    fill('metal');
  }
}

const TOOL_GRIP: Record<ToolKind, string> = { hammer: WOOD, screwdriver: ORANGE, wrench: STEEL, pliers: RED };

function tool(ctx: Ctx, kind: ToolKind): void {
  toolShape(ctx, kind, (part) => {
    const col = part === 'metal' ? STEEL : TOOL_GRIP[kind];
    paint(ctx, hshade(ctx, col, 10, TOOL_SIZE.w - 10, 0.3), { line: 4 });
  });
  gloss(ctx, TOOL_SIZE.w / 2 - 4, 30, 5, 10, 0.5, 0);
}

/** Obrys nářadí na děrované desce (kam patří). */
function toolOutline(ctx: Ctx, kind: ToolKind): void {
  toolShape(ctx, kind, () => {
    ctx.fillStyle = 'rgba(70,90,110,0.22)';
    ctx.fill();
    ctx.setLineDash([7, 6]);
    outline(ctx, 3, 'rgba(255,255,255,0.95)');
    ctx.setLineDash([]);
  });
}

/** Části koštěte (v textuře BROOM_SIZE): násada, objímka, štětiny. */
function broomParts(ctx: Ctx, each: (part: 'loop' | 'stick' | 'ball' | 'band' | 'bristles') => void): void {
  // poutko na pověšení (provázek nad kuličkou)
  ctx.beginPath();
  ctx.ellipse(37, 19, 9, 14, 0, 0, Math.PI * 2);
  each('loop');
  ctx.translate(0, LOOP);
  rrect(ctx, 31, 4, 12, 196, 6);
  each('stick');
  circle(ctx, 37, 10, 6);
  each('ball');
  rrect(ctx, 14, 194, 46, 18, 6);
  each('band');
  poly(ctx, [[12, 210], [62, 210], [70, 252], [4, 252]], 4);
  each('bristles');
  ctx.translate(0, -LOOP);
}

/** Koště: dlouhá násada, kartáč dole (origin = spodek štětin). */
function broom(ctx: Ctx): void {
  broomParts(ctx, (part) => {
    if (part === 'loop') {
      outline(ctx, 7);
      outline(ctx, 3.5, RED);
    } else if (part === 'stick') paint(ctx, hshade(ctx, WOOD, 31, 43, 0.3), { line: 3.5 });
    else if (part === 'ball') paint(ctx, RED, { line: 2.5 });
    else if (part === 'band') paint(ctx, vshade(ctx, BLUE, 194, 212, 0.2), { line: 3.5 });
    else paint(ctx, vshade(ctx, YELLOW, 210, 252, 0.2), { line: 3.5 });
  });
  for (let x = 14; x < 64; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, LOOP + 214);
    ctx.lineTo(x + (x - 37) * 0.25, LOOP + 250);
    outline(ctx, 1.5, darken(YELLOW, 0.3));
  }
}

/** Háček na zdi a čárkovaný obrys koštěte (kam koště patří); `x`, `y` = spodek štětin. */
function broomPlace(ctx: Ctx, x: number, y: number): void {
  const left = x - BROOM_SIZE.w / 2;
  const top = y - BROOM_SIZE.h * BROOM_SIZE.originY;
  ctx.save();
  ctx.translate(left, top);
  broomParts(ctx, (part) => {
    if (part !== 'loop') {
      ctx.fillStyle = 'rgba(70,90,110,0.18)';
      ctx.fill();
    }
    ctx.setLineDash([7, 6]);
    outline(ctx, 3, 'rgba(255,255,255,0.95)');
    ctx.setLineDash([]);
  });
  ctx.restore();
  // háček je samostatný obrázek nad koštětem (broom_hook): provlečený poutkem
}

/** Háček na koště: destička ve zdi a háček, který prochází poutkem (nad koštětem). */
function broomHook(ctx: Ctx): void {
  rrect(ctx, 12, 3, 16, 9, 3);
  paint(ctx, STEEL, { line: 3 });
  const hook = () => {
    ctx.beginPath();
    ctx.moveTo(20, 8);
    ctx.lineTo(20, 19);
    ctx.quadraticCurveTo(20, 26, 26, 26);
    ctx.quadraticCurveTo(31, 26, 31, 18);
  };
  hook();
  outline(ctx, 8);
  hook();
  outline(ctx, 4, STEEL);
}

/**
 * Práh garážových vrat: výřez lišty mezi zdí a podlahou přes spodek vrat, nakreslený přesně
 * jako v pozadí (stejná lišta i kousek podlahy pod ní), ať na sebe navazuje bez švu.
 */
function threshold(ctx: Ctx): void {
  const G = GARAGE;
  ctx.translate(-THRESHOLD.x, -THRESHOLD.y);
  rrect(ctx, -10, G.floorSeam - 10, W + 20, 14, 4);
  paint(ctx, vshade(ctx, '#9aa7b4', G.floorSeam - 10, G.floorSeam + 4, 0.15), { line: 4 });
  ctx.fillStyle = vshade(ctx, '#cfd4da', G.floorSeam, H, 0.15);
  ctx.fillRect(0, G.floorSeam + 4, W, H - G.floorSeam);
  vignette(ctx);
}

/** Nepořádek na podlaze: prach, piliny a stopy od bot po celém předním pruhu (koštětem zamést). */
function messDirt(ctx: Ctx): void {
  const { w, h } = GARAGE.mess;
  const r = rand(321);
  // pruh s nepravidelným, zvlněným okrajem
  const shape = () => {
    ctx.beginPath();
    const n = 26;
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) pts.push([10 + (i / n) * (w - 20), 10 + r() * 10]);
    for (let i = 0; i <= 3; i++) pts.push([w - 8 - r() * 8, 20 + (i / 3) * (h - 40)]);
    for (let i = n; i >= 0; i--) pts.push([10 + (i / n) * (w - 20), h - 10 - r() * 10]);
    for (let i = 3; i >= 0; i--) pts.push([8 + r() * 8, 20 + (i / 3) * (h - 40)]);
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    ctx.closePath();
  };
  clipped(ctx, shape, () => {
    ctx.fillStyle = 'rgba(150,120,90,0.32)';
    ctx.fillRect(0, 0, w, h);
    // prachové šmouhy
    for (let i = 0; i < 30; i++) {
      ellipse(ctx, r() * w, r() * h, 30 + r() * 50, 8 + r() * 10);
      ctx.fillStyle = 'rgba(120,95,70,0.14)';
      ctx.fill();
    }
    // piliny a kamínky
    for (let i = 0; i < 320; i++) {
      ellipse(ctx, r() * w, r() * h, 3 + r() * 5, 1.5 + r() * 2);
      ctx.fillStyle = r() < 0.5 ? 'rgba(232,183,125,0.95)' : 'rgba(120,90,60,0.7)';
      ctx.fill();
    }
    // stopy od bot
    for (const [x, y] of [[300, 50], [350, 80], [420, 46], [470, 76], [760, 40], [810, 70], [860, 44]] as const) {
      ellipse(ctx, x, y, 13, 7);
      ctx.fillStyle = 'rgba(90,65,45,0.45)';
      ctx.fill();
    }
  });
}

// ---------- rádio ----------

function radio(ctx: Ctx): void {
  // anténa
  ctx.beginPath();
  ctx.moveTo(110, 30);
  ctx.lineTo(134, 10);
  outline(ctx, 4);
  circle(ctx, 134, 10, 4.5);
  paint(ctx, RED, { line: 2 });
  softShadow(ctx, 75, 98, 66, 5, 0.25);
  rrect(ctx, 8, 28, 134, 70, 16);
  paint(ctx, vshade(ctx, ORANGE, 28, 98, 0.22), { line: 4.5 });
  rrect(ctx, 42, 18, 66, 14, 6);
  paint(ctx, darken(ORANGE, 0.15), { line: 3.5 });
  // reproduktor
  circle(ctx, 46, 63, 24);
  paint(ctx, rshade(ctx, '#fff4dc', 46, 63, 24, 0.2), { line: 3.5 });
  ctx.fillStyle = 'rgba(91,58,41,0.6)';
  for (let y = 48; y <= 78; y += 8) {
    for (let x = 30; x <= 62; x += 8) {
      if ((x - 46) ** 2 + (y - 63) ** 2 < 300) {
        circle(ctx, x, y, 2.2);
        ctx.fill();
      }
    }
  }
  // stupnice a knoflíky
  rrect(ctx, 80, 42, 50, 20, 5);
  paint(ctx, '#fff4dc', { line: 3 });
  ctx.beginPath();
  ctx.moveTo(100, 44);
  ctx.lineTo(100, 60);
  outline(ctx, 2.5, RED);
  for (const x of [90, 120]) {
    circle(ctx, x, 78, 8);
    paint(ctx, rshade(ctx, MINT, x, 78, 8), { line: 3 });
  }
}

function musicNote(ctx: Ctx): void {
  ellipse(ctx, 14, 40, 11, 8);
  paint(ctx, BLUE, { line: 3 });
  rrect(ctx, 22, 6, 5, 36, 2);
  paint(ctx, BLUE, { line: 3 });
  ctx.beginPath();
  ctx.moveTo(25, 6);
  ctx.quadraticCurveTo(38, 12, 34, 26);
  outline(ctx, 6);
  ctx.beginPath();
  ctx.moveTo(25, 6);
  ctx.quadraticCurveTo(38, 12, 34, 26);
  outline(ctx, 2.5, BLUE);
}

// ---------- živé věci (GarageLife) ----------

/** Rolovací vrata (bez rámu): lamely, okénka a madlo dole; vytahují se nahoru. */
function door(ctx: Ctx): void {
  const { w, h } = GARAGE.door;
  ctx.fillStyle = vshade(ctx, '#dfe5ea', 0, h, 0.12);
  ctx.fillRect(0, 0, w, h);
  for (let y = 26; y < h; y += 26) {
    ctx.beginPath();
    ctx.moveTo(4, y);
    ctx.lineTo(w - 4, y);
    outline(ctx, 3, 'rgba(90,110,130,0.35)');
  }
  for (let i = 0; i < 4; i++) {
    rrect(ctx, 40 + i * 122, 60, 96, 40, 6);
    paint(ctx, vshade(ctx, SKY, 60, 100, 0.2), { line: 3.5 });
    shine(ctx, 52 + i * 122, 68, 30, 5, 0.6);
  }
  // spodní lišta s madlem
  ctx.fillStyle = '#b8c2cc';
  ctx.fillRect(0, h - 16, w, 16);
  ctx.beginPath();
  ctx.moveTo(0, h - 16);
  ctx.lineTo(w, h - 16);
  outline(ctx, 3, 'rgba(90,110,130,0.6)');
  rrect(ctx, w / 2 - 34, h - 40, 68, 16, 8);
  paint(ctx, vshade(ctx, STEEL, h - 40, h - 24, 0.3), { line: 3.5 });
}

/** Kbelík s vodou a pěnou (houbička na něm leží). */
function bucket(ctx: Ctx): void {
  const w = 120;
  softShadow(ctx, w / 2, 100, 52, 8, 0.3);
  poly(ctx, [[12, 30], [108, 30], [96, 100], [24, 100]], 8);
  paint(ctx, hshade(ctx, BLUE, 12, 108, 0.3), { line: 4.5 });
  rrect(ctx, 18, 56, 84, 7, 3);
  paint(ctx, darken(BLUE, 0.15), { line: false });
  // voda s pěnou nahoře
  ellipse(ctx, w / 2, 30, 48, 12);
  paint(ctx, vshade(ctx, SKY, 18, 42, 0.25), { line: 4 });
  const r = rand(55);
  for (let i = 0; i < 7; i++) {
    circle(ctx, 22 + r() * 76, 24 + r() * 10, 5 + r() * 5);
    paint(ctx, '#ffffff', { line: 2, stroke: '#9cc8e6' });
  }
  // ucho
  ctx.beginPath();
  ctx.moveTo(16, 36);
  ctx.quadraticCurveTo(w / 2, 4, 104, 36);
  outline(ctx, 4, darken(STEEL, 0.2));
}

/** Krabice: zadní díl s tmavým vnitřkem a odklopenými chlopněmi (myška vykukuje zpoza předního). */
function boxBack(ctx: Ctx): void {
  const { w } = GARAGE.box;
  const t = 26; // horní hrana krabice v textuře
  poly(ctx, [[8, t], [30, 4], [64, t]], 3);
  paint(ctx, vshade(ctx, '#d9a066', 4, t, 0.2), { line: 3.5 });
  poly(ctx, [[w - 8, t], [w - 26, 2], [w - 60, t]], 3);
  paint(ctx, vshade(ctx, '#d9a066', 2, t, 0.2), { line: 3.5 });
  ellipse(ctx, w / 2, t + 2, w / 2 - 8, 8);
  paint(ctx, '#7a5534', { line: 3.5 });
}

/** Přední stěna krabice (přes myšku). */
function boxFront(ctx: Ctx): void {
  const { w, h } = GARAGE.box;
  const t = 28;
  softShadow(ctx, w / 2, h + 14, w / 2 - 4, 7, 0.3);
  rrect(ctx, 8, t, w - 16, h - 6, 5);
  paint(ctx, vshade(ctx, '#e8b77d', t, t + h, 0.2), { line: 4 });
  // páska a nápis šipky
  rrect(ctx, w / 2 - 9, t, 18, 26, 2);
  paint(ctx, 'rgba(255,240,200,0.8)', { line: false });
  ctx.beginPath();
  ctx.moveTo(30, t + 60);
  ctx.lineTo(30, t + 44);
  ctx.moveTo(24, t + 50);
  ctx.lineTo(30, t + 44);
  ctx.lineTo(36, t + 50);
  outline(ctx, 3, 'rgba(91,58,41,0.6)');
}

/** Myška (hlava s ušima a tlapkami), kouká nahoru z krabice. */
function mouse(ctx: Ctx, blink: boolean): void {
  const cx = 35;
  const cy = 34;
  const GREY = '#b9b3c4';
  for (const dx of [-18, 18]) {
    circle(ctx, cx + dx, cy - 14, 13);
    paint(ctx, GREY, { line: 3.5 });
    circle(ctx, cx + dx, cy - 14, 7.5);
    paint(ctx, '#f7b6c8', { line: false });
  }
  ellipse(ctx, cx, cy + 2, 21, 19);
  paint(ctx, rshade(ctx, GREY, cx, cy, 21, 0.2), { line: 3.5 });
  // oči
  for (const dx of [-8, 8]) {
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(cx + dx - 4, cy - 2);
      ctx.quadraticCurveTo(cx + dx, cy + 2, cx + dx + 4, cy - 2);
      outline(ctx, 2.5);
    } else {
      circle(ctx, cx + dx, cy - 2, 3.6);
      paint(ctx, '#3a2a20', { line: false });
      circle(ctx, cx + dx - 1.2, cy - 3.4, 1.3);
      paint(ctx, '#ffffff', { line: false });
    }
  }
  // čumáček a vousky
  circle(ctx, cx, cy + 9, 3.6);
  paint(ctx, '#ff8fab', { line: 2 });
  for (const [dx, dy] of [[1, -1], [1, 2], [-1, -1], [-1, 2]] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 7, cy + 10);
    ctx.lineTo(cx + dx * 26, cy + 10 + dy * 3);
    outline(ctx, 1.5, 'rgba(91,58,41,0.7)');
  }
  // tlapky na kraji krabice
  for (const dx of [-12, 12]) {
    ellipse(ctx, cx + dx, cy + 22, 6, 4.5);
    paint(ctx, '#f7c9d6', { line: 2.5 });
  }
}

/** Zvonek na řídítkách. */
function bell(ctx: Ctx): void {
  rrect(ctx, 14, 26, 8, 8, 2);
  paint(ctx, STEEL, { line: 2.5 });
  ctx.beginPath();
  ctx.moveTo(4, 26);
  ctx.quadraticCurveTo(4, 6, 18, 5);
  ctx.quadraticCurveTo(32, 6, 32, 26);
  ctx.closePath();
  paint(ctx, rshade(ctx, YELLOW, 14, 12, 16, 0.3), { line: 3 });
  circle(ctx, 18, 5, 3);
  paint(ctx, STEEL, { line: 2 });
  gloss(ctx, 12, 15, 4, 7, 0.6, 0.3);
}

/** Záře rozsvíceného světla auta (žlutá, do ztracena). */
function carLight(ctx: Ctx): void {
  const g = ctx.createRadialGradient(40, 40, 4, 40, 40, 38);
  g.addColorStop(0, 'rgba(255,250,200,1)');
  g.addColorStop(0.35, 'rgba(255,230,120,0.75)');
  g.addColorStop(1, 'rgba(255,220,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 80, 80);
}

/** Zatroubení: tři obloučky (zvuk letí doleva). */
function honk(ctx: Ctx): void {
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(64, 34, 14 + i * 14, Math.PI * 0.75, Math.PI * 1.25);
    outline(ctx, 7);
    ctx.beginPath();
    ctx.arc(64, 34, 14 + i * 14, Math.PI * 0.75, Math.PI * 1.25);
    outline(ctx, 3.5, YELLOW);
  }
}

/** Polička s plechovkami barev (rádio na ní je živé); přes vrata, proto zvlášť. Textura od (0, SHELF_TOP). */
function shelf(ctx: Ctx): void {
  const G = GARAGE;
  ctx.translate(0, -SHELF_TOP);
  const S = G.shelf;
  for (const x of [S.x + 24, S.x + S.w - 24]) {
    poly(ctx, [[x - 7, S.y + 10], [x + 7, S.y + 10], [x + 2, S.y + 34], [x - 2, S.y + 34]], 2);
    paint(ctx, darken(WOOD, 0.1), { line: 3.5 });
  }
  rrect(ctx, S.x, S.y, S.w, 14, 5);
  paint(ctx, vshade(ctx, WOOD, S.y, S.y + 14, 0.25), { line: 4.5 });
  for (const [x, c] of [[S.x + 222, BLUE], [S.x + 254, GREEN]] as const) {
    rrect(ctx, x - 14, S.y - 38, 28, 38, 4);
    paint(ctx, hshade(ctx, c, x - 14, x + 14, 0.3), { line: 3.5 });
    rrect(ctx, x - 15, S.y - 42, 30, 7, 3);
    paint(ctx, STEEL, { line: 2.5 });
    blob(ctx, x - 3, S.y - 36, 6, rand(x), 6, 0.3);
    paint(ctx, lighten(c, 0.2), { line: false });
  }
}

/** Rám kola jako samostatný obrázek (textura `bikeTex`). */
function bike(ctx: Ctx): void {
  const T = GARAGE.bikeTex;
  ctx.translate(-T.x, -T.y);
  bikeFrame(ctx);
}

/** Hadr na vytírání: modrá utěrka s bílým proužkem, přehnutá (visí přes okraj kbelíku). */
function rag(ctx: Ctx): void {
  const C = '#6fb7ff';
  ctx.beginPath();
  ctx.moveTo(10, 14);
  ctx.quadraticCurveTo(40, 6, 70, 12);
  ctx.lineTo(66, 46);
  // zvlněný spodní kraj
  ctx.quadraticCurveTo(60, 58, 52, 50);
  ctx.quadraticCurveTo(44, 60, 36, 52);
  ctx.quadraticCurveTo(26, 62, 18, 52);
  ctx.quadraticCurveTo(10, 58, 8, 46);
  ctx.closePath();
  paint(ctx, vshade(ctx, C, 8, 58, 0.25), { line: 4 });
  // proužek a přehyb
  ctx.beginPath();
  ctx.moveTo(9, 36);
  ctx.quadraticCurveTo(38, 30, 67, 36);
  outline(ctx, 5, '#ffffff');
  ctx.beginPath();
  ctx.moveTo(12, 20);
  ctx.quadraticCurveTo(40, 14, 68, 20);
  outline(ctx, 3, darken(C, 0.25));
  ctx.beginPath();
  ctx.moveTo(30, 24);
  ctx.lineTo(28, 48);
  outline(ctx, 2, darken(C, 0.2));
}

/** Louže vody na podlaze (hadrem vytřít): velká louže a pár menších kolem. */
function puddles(ctx: Ctx): void {
  const { w, h } = GARAGE.puddles;
  const pools: [number, number, number, number][] = [
    [w * 0.3, h * 0.5, 150, 40],
    [w * 0.66, h * 0.52, 130, 38],
    [w * 0.5, h * 0.42, 110, 30],
    [w * 0.14, h * 0.62, 50, 18],
    [w * 0.88, h * 0.4, 46, 16],
  ];
  const r = rand(4242);
  for (const [cx, cy, rx, ry] of pools) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / 40, ry / 40);
    blob(ctx, 0, 0, 40, r, 11, 0.3);
    ctx.restore();
    ctx.fillStyle = 'rgba(120,190,240,0.6)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(80,150,210,0.7)';
    ctx.stroke();
  }
  // odlesky
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (const [cx, cy, rx, ry] of pools) {
    ellipse(ctx, cx - rx * 0.35, cy - ry * 0.3, rx * 0.22, ry * 0.14);
    ctx.fill();
  }
}

/** Ikona úkolu: kbelík s hadrem. */
function puddleIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(4, 4);
  ctx.scale(0.85, 0.85);
  bucket(ctx);
  ctx.restore();
  ctx.save();
  ctx.translate(36, 6);
  ctx.scale(0.7, 0.7);
  rag(ctx);
  ctx.restore();
}

/** Koncovka hadičky pumpičky (nasazuje se na ventilek). */
function hoseClip(ctx: Ctx): void {
  rrect(ctx, 6, 8, 24, 16, 6);
  paint(ctx, vshade(ctx, '#3d4450', 8, 24, 0.3), { line: 3 });
  rrect(ctx, 26, 11, 10, 10, 3);
  paint(ctx, vshade(ctx, YELLOW, 11, 21, 0.3), { line: 2.5 });
  shine(ctx, 10, 11, 14, 3, 0.5);
}

/** Proud vody z hadice: od ústí (vpravo) se rozšiřuje doleva a trochu klesá, s bílými proužky. */
function waterJet(ctx: Ctx): void {
  const w = 200;
  const path = (k: number) => {
    ctx.beginPath();
    ctx.moveTo(w - 2, 18 - 5 * k);
    ctx.quadraticCurveTo(w * 0.45, 12 - 7 * k, 6, 26 - 13 * k);
    ctx.quadraticCurveTo(2, 28, 6, 26 + 13 * k);
    ctx.quadraticCurveTo(w * 0.45, 26 + 9 * k, w - 2, 18 + 5 * k);
    ctx.closePath();
  };
  path(1);
  ctx.fillStyle = 'rgba(120,195,255,0.75)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(70,150,220,0.8)';
  ctx.stroke();
  path(0.45);
  ctx.fillStyle = 'rgba(220,240,255,0.85)';
  ctx.fill();
  // kapičky odlétající z kraje proudu
  const r = rand(17);
  for (let i = 0; i < 9; i++) {
    const x = 10 + r() * (w - 60);
    const y = 26 + (r() < 0.5 ? -1 : 1) * (12 + r() * 6);
    circle(ctx, x, y, 2 + r() * 2);
    ctx.fillStyle = 'rgba(120,195,255,0.9)';
    ctx.fill();
  }
}

// ---------- pozadí ----------

function garage(ctx: Ctx): void {
  const G = GARAGE;
  // zeď: světlé dřevěné obložení
  ctx.fillStyle = vshade(ctx, '#e4ecf3', 0, G.floorSeam, 0.1);
  ctx.fillRect(0, 0, W, G.floorSeam);
  ctx.strokeStyle = 'rgba(90,110,130,0.18)';
  ctx.lineWidth = 3;
  for (let x = 0; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, G.floorSeam);
    ctx.stroke();
  }
  // rolovací vrata: rám a otvor (samotná vrata jsou zvlášť a dají se vytáhnout, GarageLife)
  const D = G.door;
  rrect(ctx, D.x - 16, D.y - 16, D.w + 32, D.h + 16, 10);
  paint(ctx, vshade(ctx, '#9aa7b4', D.y - 16, D.y + D.h, 0.2), { line: 5 });
  ctx.fillStyle = SKY;
  ctx.fillRect(D.x, D.y, D.w, D.h);
  // naviják hadice
  reel(ctx, G.reel.x, G.reel.y, G.reel.r);
  // děrovaná deska na nářadí
  const B = G.board;
  const bl = B.x - B.w / 2;
  const bt = B.y - B.h / 2;
  softShadow(ctx, B.x, bt + B.h + 6, B.w / 2, 8, 0.2);
  rrect(ctx, bl, bt, B.w, B.h, 12);
  paint(ctx, vshade(ctx, '#f0c98c', bt, bt + B.h, 0.15), { line: 5 });
  ctx.fillStyle = 'rgba(120,80,40,0.35)';
  for (let y = bt + 18; y < bt + B.h - 8; y += 22) {
    for (let x = bl + 18; x < bl + B.w - 8; x += 22) {
      circle(ctx, x, y, 3);
      ctx.fill();
    }
  }
  // háček s obrysem koštěte vpravo na zdi
  broomPlace(ctx, G.broomHook.x, G.broomHook.y);
  // podlaha: beton se žlutými čarami
  rrect(ctx, -10, G.floorSeam - 10, W + 20, 14, 4);
  paint(ctx, vshade(ctx, '#9aa7b4', G.floorSeam - 10, G.floorSeam + 4, 0.15), { line: 4 });
  ctx.fillStyle = vshade(ctx, '#cfd4da', G.floorSeam, H, 0.15);
  ctx.fillRect(0, G.floorSeam + 4, W, H - G.floorSeam);
  const r = rand(77);
  ctx.fillStyle = 'rgba(90,100,110,0.12)';
  for (let i = 0; i < 160; i++) {
    circle(ctx, r() * W, G.floorSeam + 10 + r() * (H - G.floorSeam), 1.5 + r() * 2.5);
    ctx.fill();
  }
  for (const x of [120, 720]) {
    poly(ctx, [[x, G.floorSeam + 30], [x + 18, G.floorSeam + 30], [x + 40 - (x < 400 ? 80 : -60), H], [x + 6 - (x < 400 ? 80 : -60), H]]);
    ctx.fillStyle = 'rgba(255,210,63,0.75)';
    ctx.fill();
  }

  vignette(ctx);
}

/** Ztmavení do krajů přes celou garáž (i přes práh, ať navazuje). */
function vignette(ctx: Ctx): void {
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.75);
  v.addColorStop(0, 'rgba(40,50,70,0)');
  v.addColorStop(1, 'rgba(40,50,70,0.18)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

const TOOLS: ToolKind[] = ['hammer', 'screwdriver', 'wrench', 'pliers'];
const TIRE = 2 * GARAGE.wheelR + 28;

export const GARAGE_ART: Record<string, ArtDef> = {
  room_garage: { w: W, h: H, draw: garage },
  car: { w: GARAGE.car.w, h: GARAGE.car.h, draw: (ctx) => car(ctx, false) },
  car_clean: { w: GARAGE.car.w, h: GARAGE.car.h, draw: (ctx) => car(ctx, true) },
  car_icon: { w: 110, h: 110, draw: carIcon },
  mud_a: { w: 140, h: 100, draw: (ctx) => mud(ctx, 11) },
  mud_b: { w: 140, h: 100, draw: (ctx) => mud(ctx, 23) },
  mud_c: { w: 140, h: 100, draw: (ctx) => mud(ctx, 37) },
  roaddirt: {
    w: 192, h: 64,
    frames: { r0: [0, 0, 64, 64], r1: [64, 0, 64, 64], r2: [128, 0, 64, 64] },
    draw: roadDirt,
  },
  nozzle: { w: 108, h: 98, draw: nozzle },
  tire_flat: { w: TIRE, h: TIRE, draw: (ctx) => tire(ctx, true) },
  tire_full: { w: TIRE, h: TIRE, draw: (ctx) => tire(ctx, false) },
  pump: { w: GARAGE.pump.w, h: GARAGE.pump.h, draw: pump },
  pump_handle: { w: GARAGE.pump.w, h: GARAGE.pump.h, draw: pumpHandle },
  ...Object.fromEntries(
    TOOLS.flatMap((k) => [
      [`tool_${k}`, { w: TOOL_SIZE.w, h: TOOL_SIZE.h, draw: (ctx: Ctx) => tool(ctx, k) }],
      [`outline_${k}`, { w: TOOL_SIZE.w, h: TOOL_SIZE.h, draw: (ctx: Ctx) => toolOutline(ctx, k) }],
    ]),
  ),
  broom: { w: BROOM_SIZE.w, h: BROOM_SIZE.h, draw: broom },
  broom_icon: { w: 110, h: 110, draw: (ctx) => {
    ctx.translate(80, 2);
    ctx.rotate(0.6);
    ctx.scale(0.38, 0.38);
    broom(ctx);
  } },
  garage_mess: { w: GARAGE.mess.w, h: GARAGE.mess.h, draw: () => {} },
  garage_mess_dirt: { w: GARAGE.mess.w, h: GARAGE.mess.h, draw: messDirt },
  radio: { w: 150, h: 104, draw: radio },
  music_note: { w: 44, h: 52, draw: musicNote },
  g_bike: { w: GARAGE.bikeTex.w, h: GARAGE.bikeTex.h, draw: bike },
  g_rag: { w: 78, h: 66, draw: rag },
  g_puddles: { w: GARAGE.puddles.w, h: GARAGE.puddles.h, draw: () => {} },
  g_puddles_dirt: { w: GARAGE.puddles.w, h: GARAGE.puddles.h, draw: puddles },
  puddle_icon: { w: 110, h: 110, draw: puddleIcon },
  g_hose_clip: { w: 40, h: 32, draw: hoseClip },
  water_jet: { w: 200, h: 48, draw: waterJet },
  broom_hook: { w: 40, h: 32, draw: broomHook },
  g_threshold: { w: THRESHOLD.w, h: 20, draw: threshold },
  pump_needle: { w: 10, h: 18, draw: (ctx) => {
    poly(ctx, [[5, 2], [7.5, 15], [2.5, 15]]);
    paint(ctx, '#3a2a20', { line: false });
    circle(ctx, 5, 15, 2.6);
    paint(ctx, '#3a2a20', { line: false });
  } },
  g_shelf: { w: GARAGE.shelf.x + GARAGE.shelf.w + 10, h: 100, draw: shelf },
  garage_door: { w: GARAGE.door.w, h: GARAGE.door.h, draw: door },
  g_bucket: { w: 120, h: 112, draw: bucket },
  g_box: { w: GARAGE.box.w, h: GARAGE.box.h, draw: boxBack },
  g_box_front: { w: GARAGE.box.w, h: GARAGE.box.h + 28, draw: boxFront },
  g_mouse: { w: 70, h: 64, draw: (ctx) => mouse(ctx, false) },
  g_mouse_blink: { w: 70, h: 64, draw: (ctx) => mouse(ctx, true) },
  g_bell: { w: 36, h: 38, draw: bell },
  car_light: { w: 80, h: 80, draw: carLight },
  honk: { w: 80, h: 68, draw: honk },
};
