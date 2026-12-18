/**
 * Kresby pro velkou závěrečnou oslavu (src/ui/Finale.ts): noční obloha s kopečkem, měsíc,
 * barevné jiskry ohňostroje a větší kočička, která přijde na oslavu. Pohár a duha jsou
 * v zahradě (`src/art/garden.ts`).
 */
import { type Ctx, circle, face, lighten, paint, rand, rshade, vshade } from './paint';
import { sparkleStar } from './objects';
import { CAT_H, CAT_W, sittingCat } from './title';
import type { ArtDef } from './types';

const W = 1280;
const H = 800;
/** Horní hrana kopečku, na kterém tancují kamarádi (uprostřed). */
export const HILL_Y = 640;

/** Barvy jisker ohňostroje (výřezy textury `fw_spark`, canvas renderer neumí tint). */
export const SPARK_COLORS = ['r', 'o', 'y', 'g', 'b', 'p', 'w'] as const;
const SPARK_HEX: Record<(typeof SPARK_COLORS)[number], string> = {
  r: '#ff5a6e',
  o: '#ffa23c',
  y: '#ffe45c',
  g: '#6fe37a',
  b: '#6cc8ff',
  p: '#d18cff',
  w: '#ffffff',
};
const SPARK = 28;

function nightSky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#141038');
  g.addColorStop(0.55, '#2e2468');
  g.addColorStop(0.8, '#4a3c8c');
  g.addColorStop(1, '#4a3c8c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // drobné hvězdičky (blikající jsou zvlášť)
  const r = rand(33);
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const y = r() * (HILL_Y - 60);
    circle(ctx, x, y, 0.8 + r() * 1.6);
    ctx.fillStyle = `rgba(255,255,240,${0.35 + r() * 0.5})`;
    ctx.fill();
  }
  // vzdálené kopce
  ctx.beginPath();
  ctx.moveTo(0, HILL_Y - 10);
  ctx.bezierCurveTo(220, HILL_Y - 90, 420, HILL_Y - 60, 640, HILL_Y - 30);
  ctx.bezierCurveTo(860, HILL_Y - 70, 1080, HILL_Y - 100, W, HILL_Y - 20);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = '#2f5a52';
  ctx.fill();
  // kopeček vpředu
  ctx.beginPath();
  ctx.moveTo(0, HILL_Y + 20);
  ctx.bezierCurveTo(300, HILL_Y - 20, 980, HILL_Y - 20, W, HILL_Y + 20);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  paint(ctx, vshade(ctx, '#4f9a5a', HILL_Y - 20, H, 0.3), { line: 5 });
  // stébla trávy a kytičky
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    const y = HILL_Y + 30 + r() * (H - HILL_Y - 40);
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x, y - 9 - r() * 6);
    ctx.lineTo(x + 4, y);
    ctx.strokeStyle = 'rgba(30,70,40,0.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const x = 30 + r() * (W - 60);
    const y = HILL_Y + 50 + r() * (H - HILL_Y - 70);
    const col = ['#ffd23f', '#ff8fb1', '#ffffff', '#b68cf0'][i % 4];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, 3.6);
      ctx.fillStyle = col;
      ctx.fill();
    }
    circle(ctx, x, y, 2.6);
    ctx.fillStyle = '#ffb020';
    ctx.fill();
  }
}

function moon(ctx: Ctx): void {
  const [cx, cy, R] = [70, 70, 52];
  ctx.save();
  ctx.shadowColor = 'rgba(255,240,170,0.8)';
  ctx.shadowBlur = 22;
  circle(ctx, cx, cy, R);
  ctx.fillStyle = '#fff3b8';
  ctx.fill();
  ctx.restore();
  circle(ctx, cx, cy, R);
  paint(ctx, rshade(ctx, '#fff3b8', cx - 12, cy - 12, R, 0.18), { line: 4.5 });
  // krátery
  for (const [x, y, r] of [[cx + 22, cy - 22, 8], [cx - 26, cy + 18, 6], [cx + 28, cy + 20, 5]] as const) {
    circle(ctx, x, y, r);
    ctx.fillStyle = 'rgba(214,186,90,0.45)';
    ctx.fill();
  }
  face(ctx, cx, cy + 4, R * 0.9, 'happy');
}

function sparks(ctx: Ctx): void {
  SPARK_COLORS.forEach((k, i) => {
    const cx = i * SPARK + SPARK / 2;
    const cy = SPARK / 2;
    ctx.save();
    ctx.shadowColor = SPARK_HEX[k];
    ctx.shadowBlur = 8;
    circle(ctx, cx, cy, 7);
    ctx.fillStyle = SPARK_HEX[k];
    ctx.fill();
    ctx.restore();
    circle(ctx, cx, cy, 3.5);
    ctx.fillStyle = lighten(SPARK_HEX[k], 0.7);
    ctx.fill();
  });
}

/** Blikající hvězdička na noční obloze. */
function twinkle(ctx: Ctx): void {
  ctx.save();
  ctx.shadowColor = 'rgba(255,240,170,0.9)';
  ctx.shadowBlur = 6;
  sparkleStar(ctx, 14, 14, 11, '#fff6c4');
  ctx.restore();
}

const CAT_PARTY_K = 0.9;

export const FINALE_ART: Record<string, ArtDef> = {
  finale_sky: { w: W, h: H, draw: nightSky },
  finale_moon: { w: 140, h: 140, draw: moon },
  fw_spark: {
    w: SPARK * SPARK_COLORS.length,
    h: SPARK,
    frames: Object.fromEntries(SPARK_COLORS.map((k, i) => [k, [i * SPARK, 0, SPARK, SPARK]])),
    draw: sparks,
  },
  finale_twinkle: { w: 28, h: 28, draw: twinkle },
  cat_party: { w: Math.ceil(CAT_W * CAT_PARTY_K), h: Math.ceil(CAT_H * CAT_PARTY_K), draw: (ctx) => sittingCat(ctx, false, CAT_PARTY_K) },
  cat_party_blink: { w: Math.ceil(CAT_W * CAT_PARTY_K), h: Math.ceil(CAT_H * CAT_PARTY_K), draw: (ctx) => sittingCat(ctx, true, CAT_PARTY_K) },
};
