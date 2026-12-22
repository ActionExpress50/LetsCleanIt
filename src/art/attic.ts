/**
 * Podkroví: šikmý strop s trámy (díváme se ke štítové zdi), uprostřed vzadu vikýř s kulatým
 * okénkem, kterým je vidět ven. Vlevo pod šikminou stará postel, vpravo houpací křeslo
 * přikryté prostěradlem, vzadu truhla a starý stůl, uprostřed na podlaze starý koberec.
 * V koutech pavučiny s pavoučky. Rozměry a pozice tady musí sedět s rozmístěním
 * v `src/data/rooms/attic.json` (hlídá to unit test).
 */
import {
  type Ctx, blob, circle, clipped, darken, ellipse, face, gloss, hshade, lighten, outline, paint, poly, rand,
  rgba, rrect, rshade, shine, softShadow, star, vshade,
} from './paint';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;

const WOOD = '#d9a066';
const DARK_WOOD = '#a8703f';
const BEAM = '#b47c47';
const WALL = '#ecd2a8';
const CEIL = '#e3bd8a';
const FLOOR = '#c98f55';
const RED = '#e8574f';
const BLUE = '#5b9be0';
const YELLOW = '#ffd23f';
const GREEN = '#6cc070';
const PINK = '#ff9fc0';
const CREAM = '#fbf3e2';
const IRON = '#8c98a6';

/** Úběžník perspektivy: k němu se sbíhají trámy, prkna stropu i podlahy. */
const VP = { x: 640, y: 330 } as const;

/** Rozvržení podkroví v návrhových souřadnicích 1280×800 (středy objektů). */
export const ATTIC = {
  /** štítová zeď vzadu: svislé kraje x0/x1 od podlahy `floor` po `knee`, vrchol štítu `apex` */
  back: { x0: 330, x1: 950, knee: 380, floor: 500, apex: 150 },
  /** vikýř ve štítové zdi: vnější otvor a vnitřní čelo s kulatým okénkem */
  dormer: { x0: 530, x1: 750, top: 300, sill: 470, apex: 236, inset: 26 },
  /** kulaté okénko (střed, poloměr skla a rámu) */
  window: { x: 640, y: 382, r: 58, frame: 74 },
  /** stará postel pod šikminou vlevo (střed obrázku) */
  bed: { x: 175, y: 606, w: 330, h: 210 },
  /** houpací křeslo vpravo (spodek ližin = y + h/2) */
  chair: { x: 1160, y: 590, w: 240, h: 250 },
  /** truhla vzadu vlevo (přední stěna) a kde má víko pant (vůči hornímu okraji textury) */
  chest: { x: 460, y: 560, w: 220, h: 150, hinge: 22 },
  /** prach na zavřeném víku truhly (střed a rozměr plochy přes klenuté víko) */
  chestTop: { x: 460, y: 516, w: 200, h: 80 },
  /** smetáček na prach z víka: leží na zemi před postelí (bod = štětiny) */
  brush: { x: 312, y: 764 },
  /** koš na prádlo vpředu vlevo */
  basket: { x: 140, y: 728, w: 140, h: 130 },
  /** starý stůl vzadu vpravo přisunutý ke zdi (zadní hrana u štítové zdi); prach je na desce (`top` = horní hrana desky v textuře) */
  table: { x: 875, y: 475, w: 300, h: 150, left: 760, right: 1016, top: 455, foot: 539 },
  /** starý koberec na podlaze */
  rug: { x: 640, y: 700, w: 540, h: 130 },
  /** pavučiny v koutech (střed obrázku) */
  webs: {
    left: { x: 160, y: 320, w: 170, h: 140 },
    right: { x: 1120, y: 320, w: 170, h: 140 },
    gable: { x: 800, y: 268, w: 140, h: 120 },
    table: { x: 888, y: 524, w: 150, h: 80 },
  },
  /** hrací skříňka na konci stolu (střed spodku krabičky) */
  musicBox: { x: 962, y: 452 },
  /** prachovka na tyči opřená v koutě za truhlou (bod = peříčka) */
  duster: { x: 334, y: 326 },
  /** smeták: leží na zemi, po zametení se opře do kouta vpravo (spodek štětin) */
  broom: { x: 985, y: 752 },
  broomPlace: { x: 1012, y: 612 },
  /** hadřík na parapetu vikýře */
  cloth: { x: 690, y: 462 },
} as const;

/** Kde má víko truhly pant (px pod horním okrajem textury přední stěny). */
export const CHEST_HINGE = ATTIC.chest.hinge;
/** Zadní hrana vrchu zavřeného víka (px pod horním okrajem textury): kolem ní víko dopadá. */
export const CHEST_LID_HINGE = 15;

/** Rozměr textury smetáku (origin dole uprostřed = spodek štětin). */
export const SMETAK = { w: 104, h: 300, originY: 0.97 } as const;
/** Rozměr textury prachovky na tyči (origin = peříčka). */
export const DUSTER = { w: 100, h: 300, origin: [0.5, 0.16] as [number, number] } as const;
/** Pavouček visící na vlákně: rozměr textury (pavouček dole, vlákno nahoru). */
export const SPIDER_HANG = { w: 66, h: 110 } as const;
/** Kde pavoučci sedí na rámu okénka (pod sklem, uvnitř kruhu). */
export const SPIDER_SEATS: readonly [number, number][] = [[604, 424], [640, 434], [676, 424]];

/** Bod `p` posunutý od úběžníku `s`-krát (bližší trámy jsou dál od úběžníku). */
function persp(p: [number, number], s: number): [number, number] {
  return [VP.x + (p[0] - VP.x) * s, VP.y + (p[1] - VP.y) * s];
}

// ---------- pozadí ----------

/** Svislá prkna (zeď), mezi `x0` a `x1`, v aktuálním ořezu. */
function planks(ctx: Ctx, x0: number, x1: number, step: number, y0: number, y1: number): void {
  ctx.strokeStyle = 'rgba(120,70,30,0.22)';
  ctx.lineWidth = 3;
  for (let x = x0; x <= x1; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
  }
  // suky
  const r = rand(Math.round(x0 * 7 + y0));
  ctx.fillStyle = 'rgba(120,70,30,0.18)';
  for (let i = 0; i < (x1 - x0) / 40; i++) {
    ellipse(ctx, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 4 + r() * 4, 2 + r() * 2);
    ctx.fill();
  }
}

/** Trám přes šikminu: pás od `a` do `b` široký `w` (s jemným stínem pod ním). */
function beam(ctx: Ctx, a: [number, number], b: [number, number], w: number): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * (w / 2);
  const ny = (dx / len) * (w / 2);
  // stín
  ctx.fillStyle = 'rgba(80,45,20,0.18)';
  poly(ctx, [[a[0] + nx * 1.6, a[1] + ny * 1.6 + 8], [b[0] + nx * 1.6, b[1] + ny * 1.6 + 8], [b[0] - nx, b[1] - ny + 8], [a[0] - nx, a[1] - ny + 8]]);
  ctx.fill();
  poly(ctx, [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]);
  const g = ctx.createLinearGradient(a[0] + nx, a[1] + ny, a[0] - nx, a[1] - ny);
  g.addColorStop(0, lighten(BEAM, 0.2));
  g.addColorStop(1, darken(BEAM, 0.2));
  paint(ctx, g, { line: 4 });
}

/** Obrys smetáku (stejný tvar pro smeták i jeho čárkovaný obrys v koutě). x = střed, y = spodek štětin. */
function smetakShape(ctx: Ctx, x: number, y: number, part: 'all' | 'handle' | 'head' | 'bristles'): void {
  const hw = 7;
  const top = y - 286;
  if (part === 'handle' || part === 'all') {
    rrect(ctx, x - hw, top, hw * 2, 250, hw);
  }
  if (part === 'head' || part === 'all') {
    if (part === 'all') ctx.closePath();
    rrect(ctx, x - 46, y - 52, 92, 24, 8);
  }
  if (part === 'bristles' || part === 'all') {
    if (part === 'all') ctx.closePath();
    poly(ctx, [[x - 43, y - 30], [x + 43, y - 30], [x + 48, y - 2], [x - 48, y - 2]], 5);
  }
}

function smetakPlace(ctx: Ctx): void {
  const { x, y } = ATTIC.broomPlace;
  ctx.save();
  ctx.setLineDash([10, 9]);
  for (const part of ['handle', 'head', 'bristles'] as const) {
    ctx.beginPath();
    smetakShape(ctx, x, y, part);
    outline(ctx, 3.5, 'rgba(91,58,41,0.55)');
  }
  ctx.restore();
  // dřevěný kolíček na šikmině, o který se násada opírá
  rrect(ctx, x - 16, y - 296, 32, 14, 6);
  paint(ctx, vshade(ctx, DARK_WOOD, y - 296, y - 282), { line: 3 });
}

function attic(ctx: Ctx): void {
  const B = ATTIC.back;
  const D = ATTIC.dormer;
  const kneeL: [number, number] = [B.x0, B.knee];
  const apex: [number, number] = [VP.x, B.apex];
  const kneeR: [number, number] = [B.x1, B.knee];
  // kde se šikmina a podlaha potkají s krajem obrazovky
  const atX = (p: [number, number], x: number) => VP.y + ((p[1] - VP.y) / (p[0] - VP.x)) * (x - VP.x);
  const kneeEdge = atX(kneeL, 0);
  const floorEdge = atX([B.x0, B.floor], 0);

  // strop: dvě šikminy
  const ceilL = () => poly(ctx, [apex, [VP.x, -10], [-10, -10], [-10, kneeEdge], kneeL]);
  const ceilR = () => poly(ctx, [apex, [VP.x, -10], [W + 10, -10], [W + 10, kneeEdge], kneeR]);
  for (const [side, path] of [[-1, ceilL], [1, ceilR]] as const) {
    path();
    const g = ctx.createLinearGradient(VP.x, 0, VP.x + side * 640, 0);
    g.addColorStop(0, lighten(CEIL, 0.08));
    g.addColorStop(1, darken(CEIL, 0.18));
    ctx.fillStyle = g;
    ctx.fill();
    clipped(ctx, path, () => {
      // prkna stropu běží podél hřebene: čáry z úběžníku
      ctx.strokeStyle = 'rgba(120,70,30,0.2)';
      ctx.lineWidth = 3;
      for (let a = -Math.PI; a < Math.PI; a += 0.075) {
        ctx.beginPath();
        ctx.moveTo(VP.x, VP.y);
        ctx.lineTo(VP.x + Math.cos(a) * 1400, VP.y + Math.sin(a) * 1400);
        ctx.stroke();
      }
    });
  }
  // trámy: kopie hran štítu, čím blíž, tím širší
  for (const s of [1.32, 1.85, 2.7]) {
    for (const k of [kneeL, kneeR]) beam(ctx, persp(k, s), persp(apex, s), 16 * s);
  }
  // hřeben
  poly(ctx, [[VP.x - 12, B.apex], [VP.x + 12, B.apex], [VP.x + 40, -10], [VP.x - 40, -10]]);
  paint(ctx, hshade(ctx, BEAM, VP.x - 40, VP.x + 40, 0.25), { line: 4 });

  // nízké stěny pod šikminou (vlevo a vpravo)
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? B.x0 : B.x1;
    const xe = side < 0 ? -10 : W + 10;
    const knee = () => poly(ctx, [[x0, B.knee], [xe, kneeEdge], [xe, floorEdge], [x0, B.floor]]);
    knee();
    ctx.fillStyle = vshade(ctx, darken(WALL, 0.08), B.knee, floorEdge, 0.12);
    ctx.fill();
    clipped(ctx, knee, () => {
      ctx.strokeStyle = 'rgba(120,70,30,0.2)';
      ctx.lineWidth = 3;
      // svislá prkna, blíž širší
      for (let i = 1; i < 12; i++) {
        const x = x0 + side * (Math.pow(i / 11, 1.35) * 340);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
    });
    knee();
    outline(ctx, 4);
  }

  // štítová zeď
  const gable = () => poly(ctx, [[B.x0, B.floor], [B.x0, B.knee], apex, [B.x1, B.knee], [B.x1, B.floor]]);
  gable();
  ctx.fillStyle = vshade(ctx, WALL, B.apex, B.floor, 0.1);
  ctx.fill();
  clipped(ctx, gable, () => planks(ctx, B.x0 + 30, B.x1, 34, B.apex, B.floor));
  gable();
  outline(ctx, 4);
  // trámy štítu
  beam(ctx, kneeL, apex, 18);
  beam(ctx, kneeR, apex, 18);

  // vikýř: otvor ve štítu, uvnitř bočnice, stříška a čelo s kulatým okénkem
  const i = D.inset;
  const outer: [number, number][] = [[D.x0, D.sill], [D.x0, D.top], [VP.x, D.apex], [D.x1, D.top], [D.x1, D.sill]];
  const inner: [number, number][] = [
    [D.x0 + i, D.sill - 12], [D.x0 + i, D.top + 16], [VP.x, D.apex + 32], [D.x1 - i, D.top + 16], [D.x1 - i, D.sill - 12],
  ];
  softShadow(ctx, VP.x, D.sill + 6, 130, 12, 0.25);
  poly(ctx, outer);
  paint(ctx, darken(WALL, 0.25), { line: false });
  // stříška vikýře (šikmé plochy nahoře)
  for (const k of [[1, 2], [2, 3]]) {
    poly(ctx, [outer[k[0]], outer[k[1]], inner[k[1]], inner[k[0]]]);
    paint(ctx, darken(CEIL, 0.12), { line: 3, stroke: rgba('#5b3a29', 0.4) });
  }
  // bočnice
  poly(ctx, [outer[0], outer[1], inner[1], inner[0]]);
  paint(ctx, darken(WALL, 0.2), { line: 3, stroke: rgba('#5b3a29', 0.4) });
  poly(ctx, [outer[4], outer[3], inner[3], inner[4]]);
  paint(ctx, darken(WALL, 0.32), { line: 3, stroke: rgba('#5b3a29', 0.4) });
  // čelo vikýře
  poly(ctx, inner);
  paint(ctx, vshade(ctx, lighten(WALL, 0.1), D.apex, D.sill, 0.1), { line: 3, stroke: rgba('#5b3a29', 0.4) });
  // parapet (podlaha vikýře)
  poly(ctx, [[D.x0 - 10, D.sill + 8], [D.x1 + 10, D.sill + 8], [D.x1 - i + 4, D.sill - 12], [D.x0 + i - 4, D.sill - 12]]);
  paint(ctx, vshade(ctx, WOOD, D.sill - 12, D.sill + 8, 0.2), { line: 4 });
  rrect(ctx, D.x0 - 14, D.sill + 4, D.x1 - D.x0 + 28, 14, 6);
  paint(ctx, vshade(ctx, DARK_WOOD, D.sill + 4, D.sill + 18, 0.2), { line: 4 });
  // obrys otvoru
  poly(ctx, outer);
  outline(ctx, 6);
  // sklo okénka (venek kreslí AtticWindow přes masku; tohle je jen záloha)
  const Wn = ATTIC.window;
  circle(ctx, Wn.x, Wn.y, Wn.r + 4);
  ctx.fillStyle = vshade(ctx, '#9ad8ff', Wn.y - Wn.r, Wn.y + Wn.r, 0.15);
  ctx.fill();

  // podlaha z prken
  const floor = () => poly(ctx, [[B.x0, B.floor], [B.x1, B.floor], [W + 10, floorEdge], [W + 10, H + 10], [-10, H + 10], [-10, floorEdge]]);
  floor();
  ctx.fillStyle = vshade(ctx, FLOOR, B.floor, H, 0.15);
  ctx.fill();
  clipped(ctx, floor, () => {
    ctx.strokeStyle = 'rgba(100,55,20,0.28)';
    ctx.lineWidth = 3;
    // prkna míří k úběžníku
    for (let x = -1400; x <= W + 1400; x += 110) {
      ctx.beginPath();
      ctx.moveTo(VP.x + (x - VP.x) * ((B.floor - VP.y) / (H + 200 - VP.y)), B.floor);
      ctx.lineTo(x, H + 200);
      ctx.stroke();
    }
    // spáry napříč (blíž řidší)
    ctx.strokeStyle = 'rgba(100,55,20,0.14)';
    for (const y of [520, 548, 584, 630, 690, 764]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  });
  floor();
  outline(ctx, 4);
  // lišta u zdi
  ctx.beginPath();
  ctx.moveTo(-10, floorEdge);
  ctx.lineTo(B.x0, B.floor);
  ctx.lineTo(B.x1, B.floor);
  ctx.lineTo(W + 10, floorEdge);
  ctx.lineWidth = 9;
  ctx.strokeStyle = DARK_WOOD;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#5b3a29';
  ctx.stroke();

  // sluneční paprsek z okénka na podlahu
  const ray = ctx.createLinearGradient(Wn.x, Wn.y, Wn.x - 60, 760);
  ray.addColorStop(0, 'rgba(255,240,180,0.35)');
  ray.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = ray;
  poly(ctx, [[Wn.x - 40, Wn.y + 30], [Wn.x + 50, Wn.y + 20], [Wn.x + 120, 780], [Wn.x - 240, 780]]);
  ctx.fill();

  // kout pro smeták: čárkovaný obrys
  smetakPlace(ctx);

  // ztmavení do krajů (podkroví je přítmí)
  const v = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.35, W / 2, H * 0.48, W * 0.72);
  v.addColorStop(0, 'rgba(60,35,20,0)');
  v.addColorStop(1, 'rgba(60,35,20,0.32)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

// ---------- okénko ----------

/** Rám okénka s otevřeným křídlem (vykreslí se přes výhled ven). Textura 220×200, střed = střed okénka. */
function windowFrame(ctx: Ctx): void {
  const { r, frame } = ATTIC.window;
  const cx = 110;
  const cy = 100;
  // rám: mezikruží
  ctx.beginPath();
  ctx.arc(cx, cy, frame, 0, Math.PI * 2);
  ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
  ctx.closePath();
  paint(ctx, rshade(ctx, WOOD, cx, cy, frame, 0.25), { line: false });
  circle(ctx, cx, cy, frame);
  outline(ctx, 5);
  circle(ctx, cx, cy, r);
  outline(ctx, 4);
  // nýty rámu
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    circle(ctx, cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8), 2.6);
    paint(ctx, darken(WOOD, 0.35), { line: false });
  }
  gloss(ctx, cx - 40, cy - 46, 16, 5, 0.45, -0.7);
  // otevřené křídlo okna (otočené dovnitř na pantu vlevo, je vidět skoro z boku)
  const px = cx - r - 20;
  ellipse(ctx, px, cy, 15, r + 6);
  paint(ctx, vshade(ctx, WOOD, cy - r, cy + r, 0.2), { line: 4.5 });
  ellipse(ctx, px, cy, 9, r - 4);
  paint(ctx, 'rgba(190,230,255,0.85)', { line: 3 });
  ctx.beginPath();
  ctx.moveTo(px - 9, cy);
  ctx.lineTo(px + 9, cy);
  outline(ctx, 3);
  shine(ctx, px - 5, cy - 40, 4, 30, 0.6);
  // pant
  rrect(ctx, cx - r - 14, cy - 8, 12, 16, 3);
  paint(ctx, IRON, { line: 2.5 });
}

/** Modrý ptáček (stejný jako letící z úvodu) sedí na okénku: zobák vlevo, složené křídlo, nožičky. 66×70, nožičky dole na y 64. */
function birdSit(ctx: Ctx): void {
  const BIRD = '#5aa9e6';
  // nožičky s prstíky (kreslí se první, bříško je zakryje nahoře)
  ctx.lineCap = 'round';
  for (const x of [29, 39]) {
    ctx.beginPath();
    ctx.moveTo(x, 42);
    ctx.lineTo(x - 1, 62);
    ctx.moveTo(x - 7, 64);
    ctx.lineTo(x - 1, 62);
    ctx.lineTo(x + 4, 65);
    ctx.moveTo(x - 1, 62);
    ctx.lineTo(x - 3, 66);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#3a2a20';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ff9a3c';
    ctx.stroke();
  }
  // ocásek
  poly(ctx, [[48, 34], [64, 40], [60, 50]], 2);
  paint(ctx, darken(BIRD, 0.15), { line: 3 });
  ellipse(ctx, 34, 32, 20, 16);
  paint(ctx, rshade(ctx, BIRD, 30, 28, 20, 0.2), { line: 3.5 });
  ellipse(ctx, 30, 39, 11, 7);
  paint(ctx, '#e6f4ff', { line: false });
  poly(ctx, [[16, 27], [6, 31], [16, 34]], 1);
  paint(ctx, '#ff9a3c', { line: 2.5 });
  circle(ctx, 23, 26, 3.2);
  ctx.fillStyle = '#3a2a20';
  ctx.fill();
  circle(ctx, 22, 25, 1.1);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // složené křídlo
  ctx.beginPath();
  ctx.moveTo(30, 30);
  ctx.quadraticCurveTo(44, 24, 54, 38);
  ctx.quadraticCurveTo(44, 44, 34, 40);
  ctx.closePath();
  paint(ctx, darken(BIRD, 0.12), { line: 3 });
}

/** Jemná záře kolem okénka (cíl, kam se nosí pavoučci; při přiblížení se trochu nafoukne). */
function windowGlow(ctx: Ctx): void {
  // sytost klesne na půlku na okraji rámu okýnka, tam se pak obtáhne ohraničení (ui/outline.ts)
  const inner = 50;
  const outer = inner + (ATTIC.window.frame - inner) / 0.8;
  const g = ctx.createRadialGradient(100, 112, inner, 100, 112, outer);
  g.addColorStop(0, 'rgba(255,240,170,0)');
  g.addColorStop(0.6, 'rgba(255,240,170,0.18)');
  g.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = g;
  ctx.fillRect(2, 2, 196, 216);
}

// ---------- pavučiny a pavoučci ----------

/**
 * Pavučina v koutě: paprsky z rohu `corner` (0 = vlevo nahoře, 1 = vpravo nahoře, 2 = uprostřed nahoře)
 * a oblouky mezi nimi. Šedobílá, s jemným stínem, ať je na dřevě vidět.
 */
function web(ctx: Ctx, w: number, h: number, corner: 0 | 1 | 2 | 3, seed: number): void {
  const r = rand(seed);
  const pad = 6;
  const ox = corner === 0 ? pad : corner === 1 ? w - pad : w / 2;
  const oy = corner === 3 ? h / 2 : pad;
  const spokes: [number, number][] = [];
  const n = corner === 3 ? 10 : corner === 2 ? 9 : 7;
  for (let k = 0; k < n; k++) {
    let a: number;
    // paprsky v rohu nesmí mířit ven z textury: kousek od krajních směrů
    const t = 0.05 + 0.9 * (k / (n - 1));
    if (corner === 0) a = t * (Math.PI / 2);
    else if (corner === 1) a = Math.PI / 2 + t * (Math.PI / 2);
    else if (corner === 2) a = t * Math.PI;
    else a = (k / n) * Math.PI * 2;
    a += (r() - 0.5) * 0.05;
    // délka paprsku až k okraji textury
    const len = corner === 3 ? Math.min(w, h) / 2 - pad : corner === 2 ? Math.min(w / 2, h) - pad * 2 : Math.min(w, h) - pad * 2;
    const L = len * (0.85 + r() * 0.15);
    spokes.push([ox + Math.cos(a) * L, oy + Math.sin(a) * L * (corner === 3 ? h / w : 1)]);
  }
  const draw = (color: string, width: number, dx: number, dy: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    for (const [x, y] of spokes) {
      ctx.beginPath();
      ctx.moveTo(ox + dx, oy + dy);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
    }
    const rings = 5;
    for (let q = 1; q <= rings; q++) {
      const t = q / (rings + 0.6);
      ctx.beginPath();
      const list = corner === 3 ? [...spokes, spokes[0]] : spokes;
      list.forEach(([x, y], k) => {
        const px = ox + (x - ox) * t + dx;
        const py = oy + (y - oy) * t + dy;
        if (k === 0) ctx.moveTo(px, py);
        else {
          // vlákno se mezi paprsky prověsí
          const [x0, y0] = list[k - 1];
          const mx = ox + ((x0 + x) / 2 - ox) * t * 0.86 + dx;
          const my = oy + ((y0 + y) / 2 - oy) * t * 0.86 + dy;
          ctx.quadraticCurveTo(mx, my, px, py);
        }
      });
      ctx.stroke();
    }
  };
  draw('rgba(70,45,30,0.25)', 3.5, 1.5, 2);
  draw('rgba(255,255,255,0.92)', 2.2, 0, 0);
  // pár chuchvalců prachu ve vláknech
  ctx.fillStyle = 'rgba(200,190,180,0.55)';
  for (let k = 0; k < 3; k++) {
    const [x, y] = spokes[Math.floor(r() * spokes.length)];
    const t = 0.3 + r() * 0.5;
    blob(ctx, ox + (x - ox) * t, oy + (y - oy) * t, 5 + r() * 4, r, 7, 0.4);
    ctx.fill();
  }
}

/** Kulatý pavouček s velkýma očima a úsměvem (`wave` = mává nožkou). */
function spiderBody(ctx: Ctx, cx: number, cy: number, wave: boolean): void {
  const legs: [number, number, number][] = [
    [-1, -0.6, 0.2], [-1, -0.15, 0.45], [-1, 0.25, 0.7], [-1, 0.6, 0.95],
    [1, -0.6, 0.2], [1, -0.15, 0.45], [1, 0.25, 0.7], [1, 0.6, 0.95],
  ];
  ctx.lineCap = 'round';
  legs.forEach(([side, dy, bend], k) => {
    const up = wave && k === 4;
    const sx = cx + side * 12;
    const sy = cy + dy * 14;
    const kx = cx + side * 26;
    const ky = up ? cy - 26 : sy - 10 + bend * 4;
    const ex = cx + side * (up ? 30 : 30);
    const ey = up ? cy - 34 : sy + 12 + bend * 6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(kx, ky, ex, ey);
    outline(ctx, 5.5);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(kx, ky, ex, ey);
    outline(ctx, 2.5, '#7a5a8c');
  });
  circle(ctx, cx, cy, 17);
  paint(ctx, rshade(ctx, '#8b6aa8', cx, cy, 17, 0.3), { line: 4 });
  face(ctx, cx, cy - 2, 22, 'happy');
  gloss(ctx, cx - 8, cy - 10, 5, 3, 0.6, -0.6);
}

function spiderHang(ctx: Ctx): void {
  const { w, h } = SPIDER_HANG;
  ctx.beginPath();
  ctx.moveTo(w / 2, 4);
  ctx.lineTo(w / 2, h - 46);
  outline(ctx, 2.5, 'rgba(255,255,255,0.95)');
  spiderBody(ctx, w / 2, h - 36, false);
}

function spiderSit(ctx: Ctx): void {
  spiderBody(ctx, 33, 38, true);
}

function spiderIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(55, 58);
  ctx.scale(1.35, 1.35);
  ctx.translate(-33, -38);
  spiderBody(ctx, 33, 38, true);
  ctx.restore();
}

function webIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(5, 5);
  web(ctx, 100, 100, 3, 9);
  ctx.restore();
  circle(ctx, 55, 55, 6);
  paint(ctx, '#8b6aa8', { line: 2.5 });
}

// ---------- nábytek ----------

/** Patchworková deka: barevné čtverce s obrysem, ořezané cestou `path`. */
function patchwork(ctx: Ctx, path: () => void, x0: number, y0: number, w: number, h: number, size: number): void {
  const colors = [PINK, YELLOW, BLUE, GREEN, '#ffb36b', '#c9a7ff'];
  clipped(ctx, path, () => {
    let k = 0;
    for (let y = y0; y < y0 + h; y += size) {
      for (let x = x0; x < x0 + w; x += size) {
        ctx.fillStyle = colors[k++ % colors.length];
        ctx.fillRect(x, y, size, size);
        // puntíky nebo proužky
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        if (k % 2) {
          circle(ctx, x + size / 2, y + size / 2, size * 0.12);
          ctx.fill();
        } else ctx.fillRect(x, y + size * 0.45, size, size * 0.1);
      }
      k++;
    }
    ctx.strokeStyle = 'rgba(91,58,41,0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    for (let y = y0; y < y0 + h; y += size) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + w, y);
      ctx.stroke();
    }
    for (let x = x0; x < x0 + w; x += size) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 + h);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  });
}

/** Stará dřevěná postel zboku: čelo vlevo, pelest vpravo, patchworková deka. 330×210. */
function bed(ctx: Ctx): void {
  const { w, h } = ATTIC.bed;
  softShadow(ctx, w / 2, h - 10, w / 2 - 14, 10, 0.32);
  // nohy
  for (const x of [24, w - 30]) {
    rrect(ctx, x - 8, h - 46, 16, 38, 5);
    paint(ctx, vshade(ctx, DARK_WOOD, h - 46, h - 8), { line: 4 });
  }
  // rám
  rrect(ctx, 20, h - 76, w - 40, 34, 10);
  paint(ctx, vshade(ctx, WOOD, h - 76, h - 42, 0.2), { line: 4.5 });
  // matrace
  rrect(ctx, 34, h - 110, w - 68, 40, 16);
  paint(ctx, vshade(ctx, CREAM, h - 110, h - 70, 0.12), { line: 4 });
  // polštář u čela
  blob(ctx, 82, h - 120, 34, rand(4), 9, 0.18);
  paint(ctx, rshade(ctx, '#ffffff', 82, h - 120, 34, 0.12), { line: 4 });
  // deka přes matraci, převislá přes kraj
  const quilt = () => {
    ctx.beginPath();
    ctx.moveTo(108, h - 116);
    ctx.quadraticCurveTo(190, h - 128, w - 40, h - 114);
    ctx.lineTo(w - 36, h - 58);
    ctx.quadraticCurveTo(w - 100, h - 46, 200, h - 54);
    ctx.quadraticCurveTo(150, h - 50, 104, h - 60);
    ctx.closePath();
  };
  patchwork(ctx, quilt, 100, h - 130, w - 130, 90, 24);
  quilt();
  outline(ctx, 4.5);
  // čelo postele (vyšší, oblé)
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(12, h - 44);
    ctx.lineTo(12, 40);
    ctx.quadraticCurveTo(12, 8, 44, 10);
    ctx.quadraticCurveTo(58, 10, 60, 36);
    ctx.lineTo(60, h - 44);
    ctx.closePath();
  };
  head();
  paint(ctx, hshade(ctx, WOOD, 12, 60, 0.25), { line: 5 });
  for (const y of [56, 90, 124]) {
    rrect(ctx, 22, y, 28, 20, 8);
    paint(ctx, darken(WOOD, 0.12), { line: 2.5, stroke: rgba('#5b3a29', 0.5) });
  }
  circle(ctx, 36, 22, 8);
  paint(ctx, darken(WOOD, 0.2), { line: 3 });
  // pelest (nižší)
  const foot = () => {
    ctx.beginPath();
    ctx.moveTo(w - 46, h - 44);
    ctx.lineTo(w - 46, 98);
    ctx.quadraticCurveTo(w - 46, 74, w - 26, 74);
    ctx.quadraticCurveTo(w - 8, 74, w - 8, 98);
    ctx.lineTo(w - 8, h - 44);
    ctx.closePath();
  };
  foot();
  paint(ctx, hshade(ctx, WOOD, w - 46, w - 8, 0.25), { line: 5 });
  circle(ctx, w - 27, 88, 7);
  paint(ctx, darken(WOOD, 0.2), { line: 3 });
  gloss(ctx, 26, 60, 4, 16, 0.4, 0);
}

/** Houpací křeslo s květovaným čalouněním a ližinami. 240×250, spodek ližin dole. */
function armchair(ctx: Ctx): void {
  const { w, h } = ATTIC.chair;
  softShadow(ctx, w / 2, h - 10, w / 2 - 20, 9, 0.3);
  const FAB = '#e07a8a';
  // dvě ližiny (pod každou područkou jedna), vedou od nás dozadu: vpředu u země se špička
  // stočí nahoru, dozadu se zvedají a schovávají pod sedák. Křeslo je k nám čelem, souměrné.
  const runner = (x: number, side: number) => {
    const rod = () => {
      ctx.beginPath();
      ctx.moveTo(x + side * 14, h - 74);
      ctx.quadraticCurveTo(x + side * 2, h - 14, x - side * 2, h - 16);
      ctx.quadraticCurveTo(x - side * 8, h - 18, x - side * 9, h - 30);
    };
    rod();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 17;
    ctx.strokeStyle = '#5b3a29';
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.strokeStyle = DARK_WOOD;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba('#ffffff', 0.35);
    ctx.beginPath();
    ctx.moveTo(x + side * 11, h - 66);
    ctx.quadraticCurveTo(x + side * 1, h - 22, x - side * 3, h - 20);
    ctx.stroke();
  };
  // nožky stojí na ližinách
  const LEG = 52;
  for (const [x, side] of [[LEG, 1], [w - LEG, -1]]) {
    rrect(ctx, x - 7, h - 84, 14, 62, 5);
    paint(ctx, vshade(ctx, DARK_WOOD, h - 84, h - 22), { line: 4 });
    runner(x, side);
  }
  // látka s pravidelným vzorem kytiček (řady posunuté o půl kroku, jako na potahu)
  const flower = (x: number, y: number, s = 1) => {
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
      circle(ctx, x + Math.cos(a) * 5 * s, y + Math.sin(a) * 5 * s, 4 * s);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fill();
    }
    circle(ctx, x, y, 2.8 * s);
    ctx.fillStyle = YELLOW;
    ctx.fill();
  };
  // opěradlo
  const back = () => rrect(ctx, 46, 14, w - 92, 150, 40);
  back();
  paint(ctx, vshade(ctx, FAB, 14, 164, 0.2), { line: false });
  clipped(ctx, back, () => {
    for (let row = 0; row < 4; row++) {
      const y = 36 + row * 32;
      const shift = row % 2 ? 20 : 0;
      for (let x = 60 + shift; x < w - 40; x += 40) flower(x, y);
    }
  });
  back();
  outline(ctx, 5);
  // sedák
  const seat = () => rrect(ctx, 34, 130, w - 68, 56, 22);
  seat();
  paint(ctx, vshade(ctx, lighten(FAB, 0.05), 130, 186, 0.2), { line: false });
  clipped(ctx, seat, () => {
    for (let x = 80; x < w - 40; x += 40) flower(x, 160, 0.9);
  });
  seat();
  outline(ctx, 5);
  // područky
  for (const x of [20, w - 64]) {
    rrect(ctx, x, 92, 44, 100, 20);
    paint(ctx, hshade(ctx, FAB, x, x + 44, 0.22), { line: 5 });
    for (const y of [116, 152]) flower(x + 22, y, 0.85);
  }
  gloss(ctx, 80, 34, 22, 7, 0.4, -0.3);
}

/** Bílé prostěradlo přehozené přes křeslo (zakrývá ho celé). 280×270. */
function sheet(ctx: Ctx): void {
  const w = 280;
  const h = 270;
  softShadow(ctx, w / 2, h - 12, w / 2 - 14, 10, 0.3);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(22, h - 16);
    ctx.quadraticCurveTo(12, 150, 26, 118);
    ctx.quadraticCurveTo(40, 96, 58, 104);
    ctx.quadraticCurveTo(56, 30, 110, 18);
    ctx.quadraticCurveTo(140, 10, 170, 18);
    ctx.quadraticCurveTo(224, 30, 222, 104);
    ctx.quadraticCurveTo(240, 96, 254, 118);
    ctx.quadraticCurveTo(268, 150, 258, h - 16);
    // zvlněný spodní lem
    for (let x = 258; x > 22; x -= 34) ctx.quadraticCurveTo(x - 17, h - 4, x - 34, h - 16);
    ctx.closePath();
  };
  shape();
  paint(ctx, vshade(ctx, '#f4f1ea', 10, h, 0.12), { line: 5 });
  // záhyby
  ctx.strokeStyle = 'rgba(120,110,100,0.3)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[90, 60, 70, 180], [140, 40, 132, 170], [190, 60, 214, 190], [50, 150, 46, 240], [236, 150, 238, 236], [120, 200, 110, 250], [170, 198, 176, 250]]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + 8, (y0 + y1) / 2, x1, y1);
    ctx.stroke();
  }
  // prach na prostěradle
  ctx.fillStyle = 'rgba(160,140,120,0.22)';
  const r = rand(5);
  for (let k = 0; k < 14; k++) {
    blob(ctx, 40 + r() * 200, 30 + r() * 210, 6 + r() * 10, r, 8, 0.4);
    ctx.fill();
  }
  gloss(ctx, 112, 36, 24, 7, 0.5, -0.3);
}

/** Zmuchlané prostěradlo v náruči a v koši. 120×90. */
function sheetBundle(ctx: Ctx): void {
  softShadow(ctx, 60, 80, 48, 6, 0.25);
  const r = rand(17);
  blob(ctx, 60, 48, 40, r, 11, 0.3);
  paint(ctx, rshade(ctx, '#f4f1ea', 60, 48, 40, 0.15), { line: 4.5 });
  ctx.strokeStyle = 'rgba(120,110,100,0.35)';
  ctx.lineWidth = 3;
  for (const [a, b, c, d] of [[30, 40, 54, 30], [60, 62, 84, 50], [40, 64, 52, 74], [70, 28, 86, 38]]) {
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.quadraticCurveTo((a + c) / 2, (b + d) / 2 - 8, c, d);
    ctx.stroke();
  }
  // cíp, co kouká ven
  poly(ctx, [[84, 26], [108, 12], [100, 36]], 4);
  paint(ctx, '#f4f1ea', { line: 4 });
}

/** Pletená šála s proužky a třásněmi (leží na posteli). 140×64. */
function scarf(ctx: Ctx): void {
  softShadow(ctx, 70, 56, 58, 5, 0.22);
  const band = () => {
    ctx.beginPath();
    ctx.moveTo(14, 26);
    ctx.quadraticCurveTo(70, 8, 126, 24);
    ctx.lineTo(126, 44);
    ctx.quadraticCurveTo(70, 28, 14, 46);
    ctx.closePath();
  };
  clipped(ctx, band, () => {
    for (let x = 0; x < 140; x += 18) {
      ctx.fillStyle = (x / 18) % 2 ? '#7fd8c3' : RED;
      ctx.fillRect(x, 0, 18, 64);
    }
  });
  band();
  outline(ctx, 4);
  // třásně
  ctx.lineCap = 'round';
  for (const [x, y, s] of [[14, 30, -1], [14, 40, -1], [126, 28, 1], [126, 38, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + s * 10, y + 4);
    outline(ctx, 4);
  }
}

/** Starý medvídek se záplatou. 100×110. */
function teddy(ctx: Ctx): void {
  const C = '#c48a52';
  softShadow(ctx, 50, 102, 36, 5, 0.25);
  for (const x of [28, 72]) {
    circle(ctx, x, 16, 11);
    paint(ctx, rshade(ctx, C, x, 16, 11), { line: 4 });
    circle(ctx, x, 16, 5);
    paint(ctx, lighten(C, 0.35), { line: false });
  }
  ellipse(ctx, 50, 76, 30, 26);
  paint(ctx, rshade(ctx, C, 50, 76, 30), { line: 4.5 });
  for (const [x, y] of [[24, 98], [76, 98], [16, 70], [84, 70]]) {
    ellipse(ctx, x, y, 11, 9);
    paint(ctx, rshade(ctx, C, x, y, 11), { line: 4 });
  }
  ellipse(ctx, 50, 82, 15, 12);
  paint(ctx, lighten(C, 0.3), { line: false });
  // záplata
  rrect(ctx, 56, 66, 16, 16, 3);
  paint(ctx, BLUE, { line: 2.5 });
  ctx.save();
  ctx.setLineDash([3, 3]);
  rrect(ctx, 58, 68, 12, 12, 2);
  outline(ctx, 1.5, '#ffffff');
  ctx.restore();
  circle(ctx, 50, 38, 26);
  paint(ctx, rshade(ctx, C, 50, 38, 26), { line: 4.5 });
  ellipse(ctx, 50, 48, 11, 8);
  paint(ctx, lighten(C, 0.35), { line: 3 });
  face(ctx, 50, 36, 26, 'happy');
  circle(ctx, 50, 44, 3.5);
  paint(ctx, '#5b3a29', { line: false });
  // mašle
  poly(ctx, [[36, 60], [50, 66], [36, 72]], 3);
  paint(ctx, RED, { line: 3 });
  poly(ctx, [[64, 60], [50, 66], [64, 72]], 3);
  paint(ctx, RED, { line: 3 });
}

/** Dřevěný houpací koník (hračka). 120×100. */
function horse(ctx: Ctx): void {
  softShadow(ctx, 60, 92, 48, 5, 0.25);
  // ližina
  ctx.beginPath();
  ctx.moveTo(10, 76);
  ctx.quadraticCurveTo(60, 100, 110, 76);
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#5b3a29';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = RED;
  ctx.stroke();
  for (const x of [34, 84]) {
    rrect(ctx, x - 5, 52, 10, 34, 4);
    paint(ctx, darken(WOOD, 0.1), { line: 3.5 });
  }
  // tělo
  ellipse(ctx, 58, 50, 34, 16);
  paint(ctx, vshade(ctx, '#f3e0c0', 34, 66, 0.15), { line: 4.5 });
  // krk a hlava
  poly(ctx, [[78, 44], [86, 16], [108, 18], [112, 30], [96, 34], [92, 50]], 6);
  paint(ctx, vshade(ctx, '#f3e0c0', 16, 50, 0.15), { line: 4.5 });
  circle(ctx, 98, 24, 2.8);
  paint(ctx, '#5b3a29', { line: false });
  // hříva a ocas
  for (const [x, y] of [[84, 18], [82, 28], [80, 38]]) {
    ellipse(ctx, x, y, 6, 5);
    paint(ctx, RED, { line: 2.5 });
  }
  poly(ctx, [[26, 44], [10, 40], [14, 56]], 3);
  paint(ctx, RED, { line: 3 });
  // sedlo
  rrect(ctx, 48, 34, 24, 10, 4);
  paint(ctx, BLUE, { line: 3 });
}

/** Starý slaměný klobouk s kytičkou. 120×70. */
function hat(ctx: Ctx): void {
  const S = '#f2cf7a';
  softShadow(ctx, 60, 62, 52, 5, 0.22);
  ellipse(ctx, 60, 50, 54, 14);
  paint(ctx, vshade(ctx, S, 36, 64, 0.2), { line: 4.5 });
  const crown = () => {
    ctx.beginPath();
    ctx.moveTo(32, 50);
    ctx.quadraticCurveTo(30, 10, 60, 10);
    ctx.quadraticCurveTo(90, 10, 88, 50);
    ctx.closePath();
  };
  crown();
  paint(ctx, vshade(ctx, S, 10, 50, 0.2), { line: 4.5 });
  // stuha
  clipped(ctx, crown, () => {
    ctx.fillStyle = PINK;
    ctx.fillRect(20, 36, 80, 10);
  });
  crown();
  outline(ctx, 4.5);
  // kytička
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    circle(ctx, 80 + Math.cos(a) * 5, 38 + Math.sin(a) * 5, 4.2);
    paint(ctx, '#ffffff', { line: 2 });
  }
  circle(ctx, 80, 38, 3);
  paint(ctx, YELLOW, { line: 1.5 });
}

// ---------- truhla ----------

const CH = ATTIC.chest;
/** horní hrana přední stěny truhly (zlomek výšky = BOX_RIM obýváku, ať do ní věci zapadnou stejně) */
const CH_RIM = Math.round(CH.h * 0.3);

/** Kovové kování (pásek s nýty). */
function strap(ctx: Ctx, x: number, y0: number, y1: number): void {
  rrect(ctx, x - 7, y0, 14, y1 - y0, 3);
  paint(ctx, vshade(ctx, IRON, y0, y1, 0.25), { line: 3 });
  for (let y = y0 + 10; y < y1 - 4; y += 22) {
    circle(ctx, x, y, 2.4);
    paint(ctx, darken(IRON, 0.35), { line: false });
  }
}

/** Přední stěna truhly (před věcmi). */
function chestFront(ctx: Ctx): void {
  const { w, h } = CH;
  softShadow(ctx, w / 2, h - 6, w / 2 - 8, 8, 0.3);
  const body = () => rrect(ctx, 8, CH_RIM, w - 16, h - CH_RIM - 10, 10);
  body();
  paint(ctx, vshade(ctx, '#b9733e', CH_RIM, h - 10, 0.2), { line: 5 });
  clipped(ctx, body, () => {
    ctx.strokeStyle = 'rgba(80,40,15,0.3)';
    ctx.lineWidth = 3;
    for (let y = CH_RIM + 28; y < h - 10; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
  for (const x of [40, w - 40]) strap(ctx, x, CH_RIM + 2, h - 12);
  // zámek
  rrect(ctx, w / 2 - 16, CH_RIM + 8, 32, 34, 7);
  paint(ctx, vshade(ctx, YELLOW, CH_RIM + 8, CH_RIM + 42, 0.25), { line: 3.5 });
  circle(ctx, w / 2, CH_RIM + 22, 4);
  paint(ctx, '#5b3a29', { line: false });
  poly(ctx, [[w / 2 - 2, CH_RIM + 24], [w / 2 + 2, CH_RIM + 24], [w / 2 + 3, CH_RIM + 34], [w / 2 - 3, CH_RIM + 34]]);
  paint(ctx, '#5b3a29', { line: false });
  // okraj
  rrect(ctx, 4, CH_RIM - 6, w - 8, 14, 6);
  paint(ctx, vshade(ctx, DARK_WOOD, CH_RIM - 6, CH_RIM + 8, 0.2), { line: 4.5 });
  shine(ctx, 14, CH_RIM - 3, 90, 4, 0.4);
}

/** Vnitřek truhly (zadní stěna a dno), za věcmi. */
function chestInside(ctx: Ctx): void {
  const { w } = CH;
  poly(ctx, [[16, CH.hinge], [w - 16, CH.hinge], [w - 8, CH_RIM + 4], [8, CH_RIM + 4]], 6);
  paint(ctx, vshade(ctx, '#7a4524', CH.hinge, CH_RIM, 0.2), { line: 4.5 });
  // červená výstelka
  poly(ctx, [[24, CH.hinge + 4], [w - 24, CH.hinge + 4], [w - 18, CH_RIM], [18, CH_RIM]], 4);
  paint(ctx, darken(RED, 0.25), { line: false });
}

/** Otevřené víko (vnitřní strana), stojí za truhlou. 220×110, spodek = pant. */
function chestLidOpen(ctx: Ctx): void {
  const { w } = CH;
  const h = 110;
  const lid = () => {
    ctx.beginPath();
    ctx.moveTo(14, h - 6);
    ctx.lineTo(18, 40);
    ctx.quadraticCurveTo(w / 2, -10, w - 18, 40);
    ctx.lineTo(w - 14, h - 6);
    ctx.closePath();
  };
  lid();
  paint(ctx, vshade(ctx, '#9a5a2e', 10, h, 0.2), { line: 5 });
  // výstelka víka
  const lining = () => {
    ctx.beginPath();
    ctx.moveTo(30, h - 14);
    ctx.lineTo(32, 46);
    ctx.quadraticCurveTo(w / 2, 6, w - 32, 46);
    ctx.lineTo(w - 30, h - 14);
    ctx.closePath();
  };
  lining();
  paint(ctx, vshade(ctx, darken(RED, 0.1), 10, h, 0.15), { line: 3 });
  star(ctx, w / 2, 60, 14, 6);
  paint(ctx, YELLOW, { line: 2.5 });
}

/** Zavřené víko (klenuté), sedí na přední stěně. Textura jako přední stěna (220×150). */
function chestLidClosed(ctx: Ctx): void {
  const { w } = CH;
  const lid = () => {
    ctx.beginPath();
    ctx.moveTo(4, CH_RIM + 8);
    ctx.lineTo(6, 22);
    ctx.quadraticCurveTo(w / 2, -6, w - 6, 22);
    ctx.lineTo(w - 4, CH_RIM + 8);
    ctx.closePath();
  };
  lid();
  paint(ctx, vshade(ctx, '#c47e46', 4, CH_RIM + 8, 0.25), { line: 5 });
  clipped(ctx, lid, () => {
    for (const x of [40, w - 40]) {
      ctx.fillStyle = IRON;
      ctx.fillRect(x - 7, 0, 14, CH_RIM + 10);
      ctx.strokeStyle = '#5b3a29';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 7, -4, 14, CH_RIM + 20);
    }
  });
  lid();
  outline(ctx, 5);
  rrect(ctx, w / 2 - 12, CH_RIM - 4, 24, 14, 5);
  paint(ctx, YELLOW, { line: 3 });
  gloss(ctx, 60, 14, 30, 6, 0.4, -0.15);
}

function chestIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(55, 62);
  ctx.scale(0.46, 0.46);
  ctx.translate(-CH.w / 2, -CH.h / 2);
  chestFront(ctx);
  chestLidClosed(ctx);
  ctx.restore();
}

// ---------- koš na prádlo ----------

const BK = ATTIC.basket;
const BK_RIM = Math.round(BK.h * 0.3);

function basketFront(ctx: Ctx): void {
  const { w, h } = BK;
  const C = '#e9c27d';
  softShadow(ctx, w / 2, h - 6, w / 2 - 8, 7, 0.3);
  const body = () => poly(ctx, [[8, BK_RIM], [w - 8, BK_RIM], [w - 18, h - 10], [18, h - 10]], 10);
  body();
  paint(ctx, vshade(ctx, C, BK_RIM, h - 10, 0.2), { line: 5 });
  // proplétání
  clipped(ctx, body, () => {
    ctx.strokeStyle = 'rgba(140,90,40,0.45)';
    ctx.lineWidth = 3;
    for (let y = BK_RIM + 14; y < h; y += 16) {
      for (let x = 0; x < w; x += 22) {
        const off = ((y - BK_RIM) / 16) % 2 ? 11 : 0;
        ctx.beginPath();
        ctx.arc(x + off, y, 9, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    }
  });
  // ucha
  for (const x of [20, w - 20]) {
    rrect(ctx, x - 10, BK_RIM + 14, 20, 10, 5);
    paint(ctx, darken(C, 0.35), { line: 3 });
  }
  rrect(ctx, 3, BK_RIM - 6, w - 6, 14, 7);
  paint(ctx, vshade(ctx, darken(C, 0.1), BK_RIM - 6, BK_RIM + 8, 0.2), { line: 4.5 });
}

function basketInside(ctx: Ctx): void {
  const { w } = BK;
  poly(ctx, [[16, 10], [w - 16, 10], [w - 6, BK_RIM + 4], [6, BK_RIM + 4]], 6);
  paint(ctx, vshade(ctx, '#b8894a', 10, BK_RIM, 0.2), { line: 4.5 });
}

function basketIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(55, 58);
  ctx.scale(0.62, 0.62);
  ctx.translate(-BK.w / 2, -BK.h / 2);
  basketInside(ctx);
  ctx.translate(10, -6);
  sheetBundle(ctx);
  ctx.translate(-10, 6);
  basketFront(ctx);
  ctx.restore();
}

// ---------- stůl ----------

const TB = ATTIC.table;

/**
 * Starý stůl ve stejné perspektivě jako místnost (úběžník VP): přední hrana je vodorovná,
 * boky míří do úběžníku, takže pravý bok běží souběžně s pravou stěnou a zadní hrana leží
 * u štítové zdi. Kreslí se v souřadnicích místnosti (`left`/`right` = přední rohy desky,
 * `top` = přední hrana desky, `foot` = kde stojí přední nohy). Je vidět i levý bok a zadní nohy.
 */
function table(ctx: Ctx, clean: boolean): void {
  const { x, y, w, h, left: FL, right: FR, top: FT, foot: FF } = TB;
  ctx.save();
  ctx.translate(-(x - w / 2), -(y - h / 2));
  // jak se věci zmenší u zdi (zadní nohy stojí na čáře zdi)
  const k = (ATTIC.back.floor - VP.y) / (FF - VP.y);
  const back = (px: number, py: number): [number, number] => [VP.x + (px - VP.x) * k, VP.y + (py - VP.y) * k];
  const LEG = 19;
  const APRON = 26;
  const EDGE = 11;
  softShadow(ctx, (FL + FR) / 2 - 6, FF - 4, (FR - FL) / 2, 7, 0.28);
  // zadní nohy (za stolem, tmavší a menší)
  for (const lx of [FL + LEG, FR - LEG]) {
    const [bx, by] = back(lx, FT + EDGE + APRON);
    const bw = 7 * k;
    poly(ctx, [[bx - bw, by], [bx + bw, by], [bx + bw * 0.7, ATTIC.back.floor], [bx - bw * 0.7, ATTIC.back.floor]], 3);
    paint(ctx, darken(DARK_WOOD, 0.22), { line: 3.5 });
  }
  // levý bok lubu (vidíme ho, stůl je vpravo od úběžníku)
  const [blx, bly] = back(FL + 8, FT + EDGE);
  const [, blyb] = back(FL + 8, FT + EDGE + APRON);
  poly(ctx, [[FL + 8, FT + EDGE], [blx, bly], [blx, blyb], [FL + 8, FT + EDGE + APRON]], 2);
  paint(ctx, darken(DARK_WOOD, 0.14), { line: 4 });
  // přední lub se zásuvkou
  rrect(ctx, FL + 8, FT + EDGE - 2, FR - FL - 16, APRON + 2, 5);
  paint(ctx, vshade(ctx, DARK_WOOD, FT + EDGE, FT + EDGE + APRON, 0.15), { line: 4.5 });
  const mid = (FL + FR) / 2;
  rrect(ctx, mid - 40, FT + EDGE + 4, 80, 16, 4);
  paint(ctx, darken(DARK_WOOD, 0.08), { line: 3 });
  circle(ctx, mid, FT + EDGE + 12, 3.5);
  paint(ctx, YELLOW, { line: 2 });
  // přední nohy
  for (const lx of [FL + LEG, FR - LEG]) {
    poly(ctx, [[lx - 9, FT + EDGE + APRON - 4], [lx + 9, FT + EDGE + APRON - 4], [lx + 6, FF], [lx - 6, FF]], 4);
    paint(ctx, hshade(ctx, DARK_WOOD, lx - 9, lx + 9, 0.25), { line: 4 });
    ellipse(ctx, lx, FT + EDGE + APRON + 24, 10, 6);
    paint(ctx, darken(DARK_WOOD, 0.1), { line: 3 });
  }
  // deska: vrch (lichoběžník do úběžníku), levá hrana a přední hrana
  const [bLx, bLy] = back(FL, FT);
  const [bRx] = back(FR, FT);
  poly(ctx, [[bLx, bLy], [bRx, bLy], [FR, FT], [FL, FT]], 4);
  paint(ctx, vshade(ctx, WOOD, bLy, FT, 0.15), { line: 4.5 });
  ctx.strokeStyle = 'rgba(120,70,30,0.22)';
  ctx.lineWidth = 2.5;
  for (const t of [0.33, 0.66]) {
    const fx = FL + t * (FR - FL);
    const [bx2, by2] = back(fx, FT);
    ctx.beginPath();
    ctx.moveTo(bx2, by2 + 2);
    ctx.lineTo(fx, FT - 2);
    ctx.stroke();
  }
  poly(ctx, [[FL, FT], [bLx, bLy], [bLx, bLy + EDGE * k], [FL, FT + EDGE]], 2);
  paint(ctx, darken(WOOD, 0.22), { line: 4 });
  rrect(ctx, FL - 2, FT - 1, FR - FL + 4, EDGE + 1, 4);
  paint(ctx, vshade(ctx, darken(WOOD, 0.1), FT, FT + EDGE, 0.2), { line: 4.5 });
  if (clean) {
    shine(ctx, FL + 30, FT - 16, 90, 4, 0.55);
    shine(ctx, FL + 140, FT - 9, 50, 3, 0.45);
  }
  ctx.restore();
}

function tableIcon(ctx: Ctx): void {
  ctx.save();
  // stůl (v textuře je kreslený mimo střed, s místem pro perspektivu vlevo)
  ctx.translate(55, 62);
  ctx.scale(0.36, 0.36);
  ctx.translate(-153, -88);
  table(ctx, true);
  ctx.restore();
  // hadřík
  ctx.save();
  ctx.translate(58, 6);
  ctx.scale(0.62, 0.62);
  cloth(ctx);
  ctx.restore();
}

/** Kostkovaný hadřík na prach, složený, s převislým cípem. 84×64. */
function cloth(ctx: Ctx): void {
  softShadow(ctx, 42, 56, 32, 5, 0.22);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(8, 22);
    ctx.quadraticCurveTo(24, 14, 42, 18);
    ctx.quadraticCurveTo(60, 12, 76, 20);
    ctx.quadraticCurveTo(80, 30, 74, 38);
    // převislý cíp
    ctx.quadraticCurveTo(70, 52, 60, 56);
    ctx.quadraticCurveTo(54, 48, 46, 42);
    ctx.quadraticCurveTo(26, 46, 10, 40);
    ctx.quadraticCurveTo(4, 30, 8, 22);
    ctx.closePath();
  };
  shape();
  paint(ctx, '#fff6cf', { line: false });
  clipped(ctx, shape, () => {
    ctx.fillStyle = 'rgba(255,196,0,0.55)';
    for (let x = 0; x < 90; x += 12) ctx.fillRect(x, 0, 6, 64);
    for (let y = 10; y < 64; y += 12) ctx.fillRect(0, y, 90, 6);
  });
  shape();
  outline(ctx, 4.5);
  // přehyb
  ctx.beginPath();
  ctx.moveTo(14, 30);
  ctx.quadraticCurveTo(42, 34, 70, 28);
  outline(ctx, 2.5, 'rgba(91,58,41,0.45)');
}

// ---------- koberec ----------

const RG = ATTIC.rug;

/** Obrys koberce v perspektivě (vzadu užší). */
function rugShape(ctx: Ctx, inset = 0): void {
  const { w, h } = RG;
  poly(ctx, [[60 + inset, 12 + inset], [w - 60 - inset, 12 + inset], [w - 14 - inset, h - 12 - inset], [14 + inset, h - 12 - inset]], 14);
}

function rug(ctx: Ctx): void {
  const { w, h } = RG;
  softShadow(ctx, w / 2, h - 10, w / 2 - 10, 10, 0.25);
  // třásně
  ctx.lineCap = 'round';
  for (let x = 30; x <= w - 30; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, h - 14);
    ctx.lineTo(x, h - 4);
    outline(ctx, 3, '#f3e6cc');
  }
  rugShape(ctx);
  paint(ctx, vshade(ctx, '#c0504d', 12, h - 12, 0.15), { line: 5 });
  rugShape(ctx, 14);
  paint(ctx, vshade(ctx, '#2f6c8f', 26, h - 26, 0.15), { line: 3 });
  rugShape(ctx, 26);
  paint(ctx, vshade(ctx, '#e9c27d', 38, h - 38, 0.12), { line: 3 });
  // vzor: kosočtverce
  const r = rand(3);
  for (let k = 0; k < 5; k++) {
    const x = 140 + k * 65;
    const y = h / 2 + 2;
    poly(ctx, [[x, y - 20], [x + 24, y], [x, y + 20], [x - 24, y]], 4);
    paint(ctx, k % 2 ? '#c0504d' : '#2f6c8f', { line: 2.5 });
    circle(ctx, x, y, 5 + r() * 2);
    paint(ctx, '#f3e6cc', { line: false });
  }
}

/** Prach na koberci: šedý závoj s kolečky prachu (přejet smetákem). */
function rugDirt(ctx: Ctx): void {
  const { w, h } = RG;
  clipped(ctx, () => rugShape(ctx, 4), () => {
    ctx.fillStyle = 'rgba(150,140,130,0.45)';
    ctx.fillRect(0, 0, w, h);
    const r = rand(12);
    ctx.fillStyle = 'rgba(120,110,100,0.35)';
    for (let k = 0; k < 40; k++) {
      blob(ctx, r() * w, r() * h, 8 + r() * 14, r, 8, 0.4);
      ctx.fill();
    }
  });
}

// ---------- nástroje ----------

/** Smeták: dlouhá násada a široký kartáč. Origin dole uprostřed (spodek štětin). */
function smetak(ctx: Ctx): void {
  const x = SMETAK.w / 2;
  const y = SMETAK.h * SMETAK.originY;
  ctx.beginPath();
  smetakShape(ctx, x, y, 'handle');
  paint(ctx, hshade(ctx, '#e8b26b', x - 7, x + 7, 0.25), { line: 4 });
  // díra na pověšení
  circle(ctx, x, y - 274, 3);
  paint(ctx, '#5b3a29', { line: false });
  ctx.beginPath();
  smetakShape(ctx, x, y, 'bristles');
  paint(ctx, vshade(ctx, '#5c4a3a', y - 30, y, 0.25), { line: 4 });
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let bx = x - 40; bx <= x + 40; bx += 8) {
    ctx.beginPath();
    ctx.moveTo(bx, y - 28);
    ctx.lineTo(bx + (bx - x) * 0.08, y - 4);
    ctx.stroke();
  }
  ctx.beginPath();
  smetakShape(ctx, x, y, 'head');
  paint(ctx, vshade(ctx, RED, y - 52, y - 28, 0.25), { line: 4 });
  shine(ctx, x - 38, y - 48, 50, 4, 0.5);
}

function smetakIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(84, 4);
  ctx.rotate(0.62);
  ctx.scale(0.36, 0.36);
  smetak(ctx);
  ctx.restore();
  // chuchvalec prachu
  blob(ctx, 30, 88, 12, rand(2), 8, 0.4);
  paint(ctx, '#bdb3a8', { line: 3 });
}

/** Smetáček (ruční kartáč na prach): rukojeť vlevo, štětiny dole. 130×56, origin = štětiny. */
function brush(ctx: Ctx): void {
  softShadow(ctx, 86, 50, 42, 4, 0.25);
  // rukojeť s dírkou na pověšení
  rrect(ctx, 6, 14, 64, 16, 8);
  paint(ctx, vshade(ctx, WOOD, 14, 30, 0.25), { line: 3.5 });
  circle(ctx, 18, 22, 3.2);
  paint(ctx, '#5b3a29', { line: false });
  // štětiny
  ctx.beginPath();
  ctx.moveTo(58, 26);
  ctx.lineTo(124, 26);
  ctx.lineTo(126, 50);
  ctx.quadraticCurveTo(92, 54, 56, 50);
  ctx.closePath();
  paint(ctx, vshade(ctx, '#e8cf8a', 26, 52, 0.2), { line: 3.5 });
  ctx.strokeStyle = 'rgba(140,100,40,0.45)';
  ctx.lineWidth = 2;
  for (let x = 64; x < 122; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x + 1, 48);
    ctx.stroke();
  }
  // dřevěný hřbet
  rrect(ctx, 52, 10, 76, 20, 8);
  paint(ctx, vshade(ctx, RED, 10, 30, 0.25), { line: 3.5 });
  shine(ctx, 60, 13, 50, 3, 0.45);
}

function brushIcon(ctx: Ctx): void {
  ctx.save();
  ctx.translate(55, 44);
  ctx.scale(0.5, 0.5);
  ctx.translate(-CH.w / 2, -CH.h / 2);
  chestFront(ctx);
  chestLidClosed(ctx);
  ctx.restore();
  ctx.fillStyle = 'rgba(150,140,130,0.6)';
  for (const [x, y] of [[40, 22], [62, 18], [76, 26]]) {
    blob(ctx, x, y, 7, rand(x), 7, 0.4);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(30, 66);
  ctx.rotate(-0.35);
  ctx.scale(0.55, 0.55);
  brush(ctx);
  ctx.restore();
}

/** Prachovka na dlouhé tyči: barevná peříčka nahoře. Origin = peříčka. */
function duster(ctx: Ctx): void {
  const { w, h } = DUSTER;
  const x = w / 2;
  const fy0 = h * DUSTER.origin[1];
  rrect(ctx, x - 5, fy0 + 14, 10, h - fy0 - 22, 5);
  paint(ctx, hshade(ctx, '#e8b26b', x - 5, x + 5, 0.25), { line: 3.5 });
  rrect(ctx, x - 9, h - 26, 18, 18, 6);
  paint(ctx, BLUE, { line: 3.5 });
  const colors = [PINK, YELLOW, '#7fd8c3', '#c9a7ff', '#ffb36b'];
  const r = rand(21);
  for (let k = 0; k < 13; k++) {
    const a = -Math.PI / 2 + (k / 12 - 0.5) * 2.6;
    const L = 18 + r() * 9;
    const fx = x + Math.cos(a) * L * 0.75;
    const fy = fy0 + Math.sin(a) * L;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(a + Math.PI / 2);
    ellipse(ctx, 0, 0, 6, 15);
    paint(ctx, colors[k % colors.length], { line: 3 });
    ctx.restore();
  }
  rrect(ctx, x - 9, fy0 + 8, 18, 14, 5);
  paint(ctx, BLUE, { line: 3.5 });
}

// ---------- živé věci ----------

/** Hrací skříňka: krabička (spodek), víko (zvlášť, odklopí se) a tanečnice. */
function musicBox(ctx: Ctx): void {
  softShadow(ctx, 40, 50, 34, 4, 0.3);
  rrect(ctx, 6, 18, 68, 32, 6);
  paint(ctx, vshade(ctx, '#6fc3df', 18, 50, 0.2), { line: 4 });
  for (const x of [22, 40, 58]) {
    star(ctx, x, 34, 6, 3);
    paint(ctx, YELLOW, { line: 2 });
  }
  // klička
  rrect(ctx, 72, 28, 6, 10, 2);
  paint(ctx, YELLOW, { line: 2 });
}

function musicBoxLid(ctx: Ctx): void {
  rrect(ctx, 4, 4, 72, 16, 6);
  paint(ctx, vshade(ctx, lighten('#6fc3df', 0.1), 4, 20, 0.2), { line: 4 });
  circle(ctx, 40, 12, 3.5);
  paint(ctx, PINK, { line: 2 });
}

/** Tanečnice z hrací skříňky. 40×56, spodek = nožička. */
function dancer(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(20, 54);
  ctx.lineTo(20, 38);
  outline(ctx, 3);
  poly(ctx, [[6, 38], [34, 38], [24, 24], [16, 24]], 4);
  paint(ctx, PINK, { line: 3 });
  ctx.beginPath();
  ctx.moveTo(16, 26);
  ctx.lineTo(6, 14);
  ctx.moveTo(24, 26);
  ctx.lineTo(34, 14);
  outline(ctx, 3);
  circle(ctx, 20, 15, 8);
  paint(ctx, '#ffe0c4', { line: 3 });
  circle(ctx, 20, 7, 5);
  paint(ctx, '#7a4a2a', { line: 2.5 });
}

/** Malá pavučinka venku za oknem (pavoučci si upředli nový domeček). */
function webOut(ctx: Ctx): void {
  web(ctx, 70, 60, 0, 44);
}

// ---------- karta na mapě ----------

/**
 * Karta podkroví na mapě, odemčená: štít s trámy a kulatým okénkem. Stejný tvar jako zamčená
 * `attic_card` (240×150), barva podle samolepky.
 */
function atticCardOpen(ctx: Ctx): void {
  const shape = (dx = 0, dy = 0) =>
    poly(ctx, [[12 + dx, 136 + dy], [12 + dx, 72 + dy], [120 + dx, 12 + dy], [228 + dx, 72 + dy], [228 + dx, 136 + dy]], 16);
  shape(4, 7);
  ctx.fillStyle = 'rgba(91,58,41,0.2)';
  ctx.fill();
  shape();
  paint(ctx, '#ffffff', { line: false });
  const win = () => poly(ctx, [[26, 100], [26, 80], [120, 28], [214, 80], [214, 100]], 12);
  win();
  paint(ctx, vshade(ctx, '#e6d3b3', 28, 100, 0.15), { line: false });
  clipped(ctx, win, () => {
    ctx.strokeStyle = rgba(BEAM, 0.55);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(120, 28);
    ctx.lineTo(120, 100);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(78, 70, 34, 10, -0.45, 0, Math.PI * 2);
    ctx.fill();
  });
  win();
  outline(ctx, 3, 'rgba(91,58,41,0.35)');
}

export const ATTIC_ART: Record<string, ArtDef> = {
  room_attic: { w: W, h: H, draw: attic },
  a_window: { w: 220, h: 200, draw: windowFrame },
  a_window_glow: { w: 200, h: 220, draw: windowGlow },
  a_bird_sit: { w: 70, h: 70, draw: birdSit },
  a_web_left: { w: ATTIC.webs.left.w, h: ATTIC.webs.left.h, draw: (ctx) => web(ctx, ATTIC.webs.left.w, ATTIC.webs.left.h, 0, 7) },
  a_web_right: { w: ATTIC.webs.right.w, h: ATTIC.webs.right.h, draw: (ctx) => web(ctx, ATTIC.webs.right.w, ATTIC.webs.right.h, 1, 13) },
  a_web_gable: { w: ATTIC.webs.gable.w, h: ATTIC.webs.gable.h, draw: (ctx) => web(ctx, ATTIC.webs.gable.w, ATTIC.webs.gable.h, 2, 29) },
  a_web_table: { w: ATTIC.webs.table.w, h: ATTIC.webs.table.h, draw: (ctx) => web(ctx, ATTIC.webs.table.w, ATTIC.webs.table.h, 2, 37) },
  a_web_out: { w: 70, h: 60, draw: webOut },
  a_spider_hang: { w: SPIDER_HANG.w, h: SPIDER_HANG.h, draw: spiderHang },
  a_spider: { w: 66, h: 70, draw: spiderSit },
  spider_icon: { w: 110, h: 110, draw: spiderIcon },
  web_icon: { w: 110, h: 110, draw: webIcon },
  a_bed: { w: ATTIC.bed.w, h: ATTIC.bed.h, draw: bed },
  a_armchair: { w: ATTIC.chair.w, h: ATTIC.chair.h, draw: armchair },
  a_sheet: { w: 280, h: 270, draw: sheet },
  a_sheet_bundle: { w: 120, h: 90, draw: sheetBundle },
  a_scarf: { w: 140, h: 64, draw: scarf },
  a_teddy: { w: 100, h: 110, draw: teddy },
  a_horse: { w: 120, h: 100, draw: horse },
  a_hat: { w: 120, h: 70, draw: hat },
  a_chest: { w: CH.w, h: CH.h, draw: chestFront },
  a_chest_inside: { w: CH.w, h: CH.h, draw: chestInside },
  a_chest_lid: { w: CH.w, h: CH.h, draw: chestLidClosed },
  a_chest_lidopen: { w: CH.w, h: 110, draw: chestLidOpen },
  chest_icon: { w: 110, h: 110, draw: chestIcon },
  a_basket: { w: BK.w, h: BK.h, draw: basketFront },
  a_basket_inside: { w: BK.w, h: BK.h, draw: basketInside },
  basket_icon: { w: 110, h: 110, draw: basketIcon },
  a_table: { w: TB.w, h: TB.h, draw: (ctx) => table(ctx, false) },
  a_table_clean: { w: TB.w, h: TB.h, draw: (ctx) => table(ctx, true) },
  table_icon: { w: 110, h: 110, draw: tableIcon },
  a_cloth: { w: 84, h: 64, draw: cloth },
  a_rug: { w: RG.w, h: RG.h, draw: rug },
  a_rug_dirt: { w: RG.w, h: RG.h, draw: rugDirt },
  a_smetak: { w: SMETAK.w, h: SMETAK.h, draw: smetak },
  smetak_icon: { w: 110, h: 110, draw: smetakIcon },
  a_brush: { w: 130, h: 56, draw: brush },
  brush_icon: { w: 110, h: 110, draw: brushIcon },
  // prach na zavřeném víku truhly: neviditelný podklad (víko kreslí truhla sama)
  a_chest_top: { w: ATTIC.chestTop.w, h: ATTIC.chestTop.h, draw: () => undefined },
  a_duster: { w: DUSTER.w, h: DUSTER.h, draw: duster },
  a_musicbox: { w: 84, h: 56, draw: musicBox },
  a_musicbox_lid: { w: 80, h: 24, draw: musicBoxLid },
  a_dancer: { w: 40, h: 56, draw: dancer },
  attic_card_open: { w: 240, h: 150, draw: atticCardOpen },
};
