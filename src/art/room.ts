/** Společné kusy pozadí místností (podlaha). */
import { type Ctx, darken, lighten, rand, rrect, vshade } from './paint';

const W = 1280;
const H = 800;

/** Dřevěná podlaha z prken od `top` dolů (prkna dole delší = perspektiva). */
export function woodFloor(ctx: Ctx, top: number, base: string): void {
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

/**
 * Dlaždičková podlaha od `top` dolů (koupelna, prádelna). Řady dlaždic dole vyšší = perspektiva,
 * spáry se rozbíhají od středu obzoru. `a`, `b` = střídající se barvy dlaždic.
 */
export function tileFloor(ctx: Ctx, top: number, a: string, b: string, grout = 'rgba(90,70,60,0.25)'): void {
  const rows = [top, top + 30, top + 66, top + 108, top + 158, top + 216, H];
  const cx = W / 2;
  const cols = 16;
  for (let i = 0; i < rows.length - 1; i++) {
    const y0 = rows[i];
    const y1 = rows[i + 1];
    // šířka řady roste dolů (perspektiva): na horní hraně je dlaždice užší
    const spread = (y: number) => 1 + ((y - top) / (H - top)) * 0.6;
    for (let c = -cols; c < cols; c++) {
      const xa0 = cx + c * 80 * spread(y0);
      const xa1 = cx + (c + 1) * 80 * spread(y0);
      const xb0 = cx + c * 80 * spread(y1);
      const xb1 = cx + (c + 1) * 80 * spread(y1);
      if (Math.max(xa1, xb1) < 0 || Math.min(xa0, xb0) > W) continue;
      ctx.beginPath();
      ctx.moveTo(xa0, y0);
      ctx.lineTo(xa1, y0);
      ctx.lineTo(xb1, y1);
      ctx.lineTo(xb0, y1);
      ctx.closePath();
      ctx.fillStyle = vshade(ctx, (i + c) % 2 === 0 ? a : b, y0, y1, 0.06);
      ctx.fill();
      ctx.strokeStyle = grout;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const g = ctx.createLinearGradient(0, top, 0, top + 70);
  g.addColorStop(0, 'rgba(60,60,80,0.22)');
  g.addColorStop(1, 'rgba(60,60,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, 70);
}

/** Obklad zdi: čtvercové dlaždice od `top` do `bottom`, nahoře pruh barevných dlaždic. */
export function wallTiles(ctx: Ctx, top: number, bottom: number, base: string, accent: string, size = 40): void {
  ctx.fillStyle = base;
  ctx.fillRect(0, top, W, bottom - top);
  for (let y = top; y < bottom; y += size) {
    for (let x = 0; x < W; x += size) {
      const accentRow = y === top;
      ctx.fillStyle = accentRow ? accent : (x / size + y / size) % 2 === 0 ? base : lighten(base, 0.35);
      ctx.fillRect(x + 1.5, y + 1.5, size - 3, size - 3);
      // odlesk v rohu dlaždice
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + 5, y + 5, size * 0.35, 3);
    }
  }
  ctx.fillStyle = 'rgba(120,150,160,0.35)';
  for (let y = top; y <= bottom; y += size) ctx.fillRect(0, y - 1, W, 2);
  for (let x = 0; x <= W; x += size) ctx.fillRect(x - 1, top, 2, bottom - top);
  // lišta nad obkladem
  rrect(ctx, -10, top - 10, W + 20, 14, 5);
  ctx.fillStyle = vshade(ctx, '#ffffff', top - 10, top + 4, 0.15);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(91,58,41,0.5)';
  ctx.stroke();
}
