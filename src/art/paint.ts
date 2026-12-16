/**
 * Pomůcky pro kreslení grafiky přes Canvas 2D (přechody, stíny, zaoblené obrysy).
 * Bez Phaseru, takže jdou použít v textuře i v jakémkoli jiném plátně.
 *
 * Jednotný styl: hnědý obrys s kulatými spoji, výplň s jemným přechodem
 * (nahoře světlejší, dole tmavší) a bílý odlesk vlevo nahoře.
 */

export type Ctx = CanvasRenderingContext2D;

export const OUTLINE = '#5b3a29';

/** Barva jako `#rrggbb` (nebo `#rgb`) → [r, g, b]. */
function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Smíchá dvě barvy, t = 0 → a, t = 1 → b. Vrací `#rrggbb`, ať jde výsledek znovu míchat. */
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`;
}

export const lighten = (c: string, t: number) => mix(c, '#ffffff', t);
export const darken = (c: string, t: number) => mix(c, '#3a2418', t);

export function rgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Svislý přechod: světlejší nahoře, tmavší dole. */
export function vshade(ctx: Ctx, color: string, y0: number, y1: number, amount = 0.25): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, lighten(color, amount));
  g.addColorStop(0.55, color);
  g.addColorStop(1, darken(color, amount * 0.9));
  return g;
}

/** Vodorovný přechod (válce, kovové tyčky): světlo vlevo. */
export function hshade(ctx: Ctx, color: string, x0: number, x1: number, amount = 0.3): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, darken(color, amount * 0.5));
  g.addColorStop(0.3, lighten(color, amount));
  g.addColorStop(0.65, color);
  g.addColorStop(1, darken(color, amount * 0.8));
  return g;
}

/** Kruhový přechod se světlem vlevo nahoře. */
export function rshade(ctx: Ctx, color: string, cx: number, cy: number, r: number, amount = 0.3): CanvasGradient {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
  g.addColorStop(0, lighten(color, amount));
  g.addColorStop(0.6, color);
  g.addColorStop(1, darken(color, amount * 0.7));
  return g;
}

// ---------- cesty ----------

export function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function circle(ctx: Ctx, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
}

export function ellipse(ctx: Ctx, cx: number, cy: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.closePath();
}

/** Mnohoúhelník se zaoblenými rohy (koše, kelímek, sáček). */
export function poly(ctx: Ctx, pts: [number, number][], r = 0): void {
  ctx.beginPath();
  if (r <= 0) {
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    return;
  }
  const n = pts.length;
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  const start = mid(pts[n - 1], pts[0]);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    ctx.arcTo(p[0], p[1], q[0], q[1], r);
  }
  ctx.closePath();
}

export function star(ctx: Ctx, cx: number, cy: number, outer: number, inner: number, n = 5, rot = -Math.PI / 2): void {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / n;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

/** Nepravidelná "kaňka" (špína, mraky, keře). `rnd` = deterministický generátor. */
export function blob(ctx: Ctx, cx: number, cy: number, r: number, rnd: () => number, lumps = 9, wobble = 0.28): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < lumps; i++) {
    const a = (i / lumps) * Math.PI * 2;
    const rr = r * (1 - wobble / 2 + rnd() * wobble);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  ctx.beginPath();
  const m0 = [(pts[lumps - 1][0] + pts[0][0]) / 2, (pts[lumps - 1][1] + pts[0][1]) / 2];
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < lumps; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % lumps];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.closePath();
}

/** Malý deterministický generátor, ať grafika vypadá pokaždé stejně. */
export function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- vyplnění a obrys ----------

export interface PaintOpts {
  /** Obrys; false = bez obrysu. */
  line?: number | false;
  stroke?: string;
}

/** Vyplní aktuální cestu a obtáhne ji jednotným obrysem. */
export function paint(ctx: Ctx, fill: string | CanvasGradient | CanvasPattern, opts: PaintOpts = {}): void {
  ctx.fillStyle = fill;
  ctx.fill();
  const line = opts.line ?? 5;
  if (line) {
    ctx.lineWidth = line;
    ctx.strokeStyle = opts.stroke ?? OUTLINE;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/** Jen obrys aktuální cesty. */
export function outline(ctx: Ctx, width = 5, color = OUTLINE): void {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** Bílý odlesk – oblouček nebo ovál, typicky vlevo nahoře. */
export function gloss(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, alpha = 0.55, rot = -0.5): void {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Odleskový proužek (lesklé plochy: sklo, kov, plast). */
export function shine(ctx: Ctx, x: number, y: number, w: number, h: number, alpha = 0.45): void {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  rrect(ctx, x, y, w, h, Math.min(w, h) / 2);
  ctx.fill();
  ctx.restore();
}

/** Kreslí dovnitř aktuální cesty (ořez), např. stín na spodku nebo vzor. */
export function clipped(ctx: Ctx, path: () => void, draw: () => void): void {
  ctx.save();
  path();
  ctx.clip();
  draw();
  ctx.restore();
}

/** Měkký stín pod předmětem (elipsa s rozmazaným okrajem). */
export function softShadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, alpha = 0.22): void {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
  g.addColorStop(0, `rgba(60,35,20,${alpha})`);
  g.addColorStop(0.7, `rgba(60,35,20,${alpha * 0.6})`);
  g.addColorStop(1, 'rgba(60,35,20,0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  ctx.translate(-cx, -cy);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Roztomilý obličej (oči, tvářičky, úsměv). mood: šťastný / smutný / nadšený. */
export function face(ctx: Ctx, cx: number, cy: number, size: number, mood: 'happy' | 'sad' | 'joy' | 'blink' | 'sleep' = 'happy'): void {
  const eyeDx = size * 0.32;
  const eyeR = size * 0.13;
  ctx.save();
  ctx.lineCap = 'round';
  // oči
  for (const sx of [-1, 1]) {
    const ex = cx + sx * eyeDx;
    if (mood === 'joy' || mood === 'blink' || mood === 'sleep') {
      ctx.beginPath();
      if (mood === 'joy') ctx.arc(ex, cy + eyeR * 0.4, eyeR, Math.PI * 1.15, Math.PI * 1.85);
      else ctx.arc(ex, cy - eyeR * 0.2, eyeR, Math.PI * 0.15, Math.PI * 0.85);
      outline(ctx, Math.max(3, size * 0.06));
    } else {
      circle(ctx, ex, cy, eyeR);
      ctx.fillStyle = OUTLINE;
      ctx.fill();
      circle(ctx, ex - eyeR * 0.35, cy - eyeR * 0.4, eyeR * 0.38);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }
  // tvářičky
  for (const sx of [-1, 1]) {
    ellipse(ctx, cx + sx * eyeDx * 1.45, cy + size * 0.2, size * 0.13, size * 0.08);
    ctx.fillStyle = 'rgba(255,120,130,0.5)';
    ctx.fill();
  }
  // pusa
  const my = cy + size * 0.24;
  ctx.beginPath();
  if (mood === 'sad') {
    ctx.arc(cx, my + size * 0.16, size * 0.14, Math.PI * 1.2, Math.PI * 1.8);
    outline(ctx, Math.max(3, size * 0.06));
  } else if (mood === 'sleep') {
    // spinká: malá kulatá pusinka
    ellipse(ctx, cx, my, size * 0.06, size * 0.05);
    outline(ctx, Math.max(2.5, size * 0.05));
  } else if (mood === 'joy') {
    ctx.moveTo(cx - size * 0.18, my - size * 0.02);
    ctx.arc(cx, my - size * 0.02, size * 0.18, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#c0392b';
    ctx.fill();
    outline(ctx, Math.max(3, size * 0.05));
  } else {
    ctx.arc(cx, my - size * 0.06, size * 0.15, Math.PI * 0.2, Math.PI * 0.8);
    outline(ctx, Math.max(3, size * 0.06));
  }
  ctx.restore();
}
