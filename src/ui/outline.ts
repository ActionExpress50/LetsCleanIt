import Phaser from 'phaser';

type Img = Phaser.GameObjects.Image;

/**
 * Žluté ohraničení „sem to teď pustíš“. Jedno pravidlo pro celou hru: rozsvítí se místo, nad kterým
 * dítě drží předmět. Svítí i nad špatným místem, takže neprozradí, kam věc patří.
 */
export const OUTLINE_COLOR = 0xffd633;
/** nad cílem i sousedními krabicemi, pod uloženými předměty (10) */
export const OUTLINE_DEPTH = 9;
/** šířka ohraničení v px */
const WIDTH = 7;
/** kolikrát se tvar obtiskne dokola (víc = hladší okraj) */
const STEPS = 16;

/** Ohraničení obdélníkového místa bez vlastní kresby (přihrádka v myčce, dřez). */
export function outlineRect(g: Phaser.GameObjects.Graphics, r: { x: number; y: number; w: number; h: number }): void {
  const x = r.x - r.w / 2;
  const y = r.y - r.h / 2;
  g.clear();
  g.fillStyle(0xfff3b0, 0.35).fillRoundedRect(x, y, r.w, r.h, 10);
  g.lineStyle(5, OUTLINE_COLOR, 1).strokeRoundedRect(x, y, r.w, r.h, 10);
}

/** Žluté siluety textur (bez měkkých stínů kolem kresby), každá se počítá jen jednou. */
const silhouettes = new Map<string, HTMLCanvasElement>();

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** Obtiskne `src` dokola do vzdálenosti `r` (tvar ztloustne o `r` px); `solid` = i uvnitř, bez mezer. */
function grow(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, r: number, solid = false): void {
  for (let i = 0; i < STEPS; i++) {
    const a = (i / STEPS) * Math.PI * 2;
    ctx.drawImage(src, Math.cos(a) * r, Math.sin(a) * r);
    if (solid) ctx.drawImage(src, (Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2);
  }
  if (solid) ctx.drawImage(src, 0, 0);
}

/**
 * Zaplní díry (vnitřek vany, sklo dvířek, ucho košíku) a mezery mezi čárkami obrysu na zdi,
 * ať se obtáhne jen vnější okraj. `shape` má kolem kresby okraj aspoň `WIDTH` + 1 px.
 */
function fillHoles(shape: HTMLCanvasElement): void {
  const { width: w, height: h } = shape;
  const [thick, tctx] = canvas(w, h);
  grow(tctx, shape, WIDTH, true);
  const im = tctx.getImageData(0, 0, w, h);
  const d = im.data;
  // co je z rohu dosažitelné po prázdných bodech, je venku
  const outside = new Uint8Array(w * h);
  const stack = [0];
  outside[0] = 1;
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w;
    for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
      if (q < 0 || q >= outside.length || outside[q] || d[q * 4 + 3] > 127) continue;
      outside[q] = 1;
      stack.push(q);
    }
  }
  for (let p = 0; p < outside.length; p++) d[p * 4 + 3] = outside[p] ? 255 : 0;
  tctx.putImageData(im, 0, 0);
  // vnitřek = všechno, co je od venku dál než WIDTH (ztloustnutí se tím vrátí zpátky)
  const [inner, ictx] = canvas(w, h);
  ictx.fillStyle = `#${OUTLINE_COLOR.toString(16)}`;
  ictx.fillRect(0, 0, w, h);
  ictx.globalCompositeOperation = 'destination-out';
  grow(ictx, thick, WIDTH, true);
  shape.getContext('2d')!.drawImage(inner, 0, 0);
}

/** okraj kolem siluety */
const PAD = WIDTH + 2;

function silhouette(frame: Phaser.Textures.Frame): HTMLCanvasElement {
  const key = `${frame.texture.key}/${frame.name}`;
  const known = silhouettes.get(key);
  if (known) return known;
  const { cutX, cutY, cutWidth: w, cutHeight: h } = frame;
  const [c, ctx] = canvas(w + 2 * PAD, h + 2 * PAD);
  ctx.drawImage(frame.source.image as CanvasImageSource, cutX, cutY, w, h, PAD, PAD, w, h);
  const im = ctx.getImageData(0, 0, c.width, c.height);
  const d = im.data;
  // hranice kresby podle nejsytějšího místa: obrys pánve na zdi je celý průsvitný
  let max = 1;
  for (let i = 3; i < d.length; i += 4) max = Math.max(max, d[i]);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = OUTLINE_COLOR >> 16;
    d[i + 1] = (OUTLINE_COLOR >> 8) & 255;
    d[i + 2] = OUTLINE_COLOR & 255;
    d[i + 3] = (d[i + 3] / max - 0.5) * 4 * 255;
  }
  ctx.putImageData(im, 0, 0);
  fillHoles(c);
  silhouettes.set(key, c);
  return c;
}

/**
 * Ohraničení podle tvaru cíle. Cíl se může skládat z víc obrázků (koš a víko, krabice a hračky v ní),
 * obtáhne se jejich společný tvar. Dokud svítí, sleduje jejich pohyb (odklápění víka, zvětšení).
 */
export class ShapeOutline {
  private static count = 0;
  private static made = 0;
  private img: Img | null = null;
  private tex: Phaser.Textures.CanvasTexture | null = null;
  private mask: CanvasRenderingContext2D | null = null;
  /** kde ve scéně leží plátno, na které se kreslí */
  private area = new Phaser.Geom.Rectangle();
  /** poloha částí při posledním kreslení (překresluje se, jen když se něco pohne) */
  private drawn = '';
  visible = false;

  /** `reach` = rezerva kolem tvaru, ať se plátno při každém pohybu (odklápění víka) nemusí zvětšovat. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parts: () => (Img | null)[],
    private readonly reach = 20,
    private readonly depth = OUTLINE_DEPTH,
  ) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hide();
      this.dispose();
    });
    // siluety se připraví předem a postupně, ať se tažení na pomalém tabletu nezadrhne
    scene.time.delayedCall(400 + (ShapeOutline.made++ % 12) * 80, () => this.shown().forEach((p) => silhouette(p.frame)));
  }

  show(): void {
    if (this.visible) return;
    this.visible = true;
    this.redraw();
    this.img?.setVisible(true);
    this.scene.events.on(Phaser.Scenes.Events.UPDATE, this.redraw, this);
  }

  hide(): void {
    if (!this.visible) return;
    this.visible = false;
    this.img?.setVisible(false);
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.redraw, this);
  }

  private shown(): Img[] {
    return this.parts().filter((p): p is Img => Boolean(p?.visible));
  }

  private dispose(): void {
    if (this.img) this.scene.textures.remove(this.img.texture.key);
    this.img?.destroy();
    this.img = null;
  }

  /** Plátno, na které se tvar vejde. Zvětší se, když tvar vyroste (na věšáku přibyl ručník). */
  private fit(parts: Img[]): void {
    const box = parts.map((p) => p.getBounds()).reduce((a, b) => Phaser.Geom.Rectangle.Union(a, b));
    if (this.img && Phaser.Geom.Rectangle.ContainsRect(this.area, Phaser.Geom.Rectangle.Inflate(box, WIDTH, WIDTH))) return;
    Phaser.Geom.Rectangle.Inflate(box, this.reach, this.reach);
    const a = this.img ? Phaser.Geom.Rectangle.Union(this.area, box) : box;
    this.dispose();
    const left = Math.floor(a.x);
    const top = Math.floor(a.y);
    this.area = new Phaser.Geom.Rectangle(left, top, Math.ceil(a.right) - left, Math.ceil(a.bottom) - top);
    const { x, y, width: w, height: h } = this.area;
    const key = `outline:${ShapeOutline.count++}`;
    this.tex = this.scene.textures.createCanvas(key, w, h);
    this.mask = canvas(w, h)[1];
    this.img = this.scene.add.image(x, y, key).setOrigin(0, 0).setDepth(this.depth).setVisible(this.visible);
  }

  private redraw(): void {
    const parts = this.shown();
    const now = parts.map((p) => [p.texture.key, p.x, p.y, p.scaleX, p.scaleY, p.rotation].join()).join(';');
    if (!parts.length || now === this.drawn) return;
    this.drawn = now;
    this.fit(parts);
    const { tex, mask } = this;
    if (!tex || !mask) return;
    const { width: w, height: h } = tex;

    mask.setTransform(1, 0, 0, 1, 0, 0);
    mask.clearRect(0, 0, w, h);
    for (const p of parts) {
      mask.setTransform(1, 0, 0, 1, p.x - this.area.x, p.y - this.area.y);
      mask.rotate(p.rotation);
      mask.scale(p.scaleX * (p.flipX ? -1 : 1), p.scaleY * (p.flipY ? -1 : 1));
      const ox = p.flipX ? 1 - p.originX : p.originX;
      const oy = p.flipY ? 1 - p.originY : p.originY;
      mask.drawImage(silhouette(p.frame), -p.width * ox - PAD, -p.height * oy - PAD);
    }

    // tvar obtisknutý dokola a uprostřed vyříznutý = jen okraj
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);
    grow(ctx, mask.canvas, WIDTH);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(mask.canvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    tex.refresh();
  }
}
