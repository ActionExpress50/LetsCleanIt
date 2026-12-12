/** Společné kusy pozadí místností (podlaha). */
import { type Ctx, darken, lighten, rand, vshade } from './paint';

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
