import Phaser from 'phaser';
import type { ScrubTaskDef } from '../data/types';
import { sfx } from '../core/audio';
import { CoverageGrid } from '../core/coverage';
import { MIN_TOUCH } from '../core/validate';
import { Task, type Hint } from './Task';
import { bubbles, sparkleBurst } from '../ui/effects';

/**
 * `scrub`: přes objekt je vrstva špíny (RenderTexture), CoverageGrid měří, kolik už zmizelo.
 * Po dosažení prahu se zbytek rozplyne.
 *
 * S nástrojem (`tool`, houbička): dítě musí houbičku sebrat a drhnout s ní, prst sám nic
 * neumyje. Myje se pod středem houbičky. Po puštění se houbička vrátí na své místo.
 * Bez nástroje se gumuje přímo prstem (houbička jen kreslí, kde se drhne).
 */
export class ScrubTask extends Task<ScrubTaskDef> {
  private dirt!: Phaser.GameObjects.RenderTexture;
  private grid!: CoverageGrid;
  private sponge!: Phaser.GameObjects.Image;
  private object!: Phaser.GameObjects.Image;
  private brush!: Phaser.GameObjects.Image;
  private lastSound = 0;
  /** houbička, kterou se drhne (když má úkol `tool`) */
  private tool: Phaser.GameObjects.Image | null = null;
  private toolScale = 1;
  private toolInHand = false;

  private get radius(): number {
    return this.def.brushRadius ?? 34;
  }

  create(): void {
    const { object: o } = this.def;
    this.object = this.scene.add.image(o.x, o.y, o.sprite).setDepth(15);

    const left = o.x - o.w / 2;
    const top = o.y - o.h / 2;
    this.dirt = this.scene.add.renderTexture(left, top, o.w, o.h).setOrigin(0, 0).setDepth(16);
    this.grid = new CoverageGrid(o.w, o.h, 8);

    // Fleky špíny – uvnitř elipsy pánve (levá ~2/3 obrázku), nikdy přes rukojeť.
    // Kreslí se razítkem textury `grime` (poloměr ~28 px), měří se jako kruh o poloměru r.
    const spots = this.def.dirtSpots ?? 12;
    const area = o.area ?? { cx: 0.35, cy: 0.5, rx: 0.26, ry: 0.36 };
    // fleky jsou navržené pro pánev 300 px širokou; na ploché (zboku viděné) pánvi se zploští
    const k = o.w / 300;
    const flat = Math.min(1, (area.ry * o.h) / (area.rx * o.w));
    const cx = o.w * area.cx;
    const cy = o.h * area.cy;
    for (let i = 0; i < spots; i++) {
      const a = this.rng() * Math.PI * 2;
      const d = Math.sqrt(this.rng()) * 0.75;
      const x = cx + Math.cos(a) * d * o.w * area.rx;
      const y = cy + Math.sin(a) * d * o.h * area.ry;
      const r = (14 + this.rng() * 14) * k;
      const s = (r * 1.08) / 28;
      this.dirt.stamp('grime', `g${i % 3}`, x, y, { scaleX: s, scaleY: s * flat, angle: (this.rng() - 0.5) * 30 });
      this.grid.markDirty(x, y, r * (1 + flat) / 2);
    }

    // Štětec pro gumování – kruh o poloměru brushRadius, vykreslený se středem v bodě dotyku.
    this.brush = this.scene.make.image({ key: 'brush', add: false });
    this.brush.setScale((this.radius * 2) / this.brush.width);
    this.sponge = this.scene.add.image(0, 0, 'sponge').setDepth(90).setVisible(false);

    if (this.def.tool) {
      this.createTool();
      return;
    }
    this.dirt.setInteractive({ useHandCursor: true });
    this.dirt.on('pointerdown', (p: Phaser.Input.Pointer) => this.scrubWithFinger(p));
    this.dirt.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) this.scrubWithFinger(p);
    });
    this.dirt.on('pointerout', () => this.sponge.setVisible(false));
    this.dirt.on('pointerup', () => this.sponge.setVisible(false));
  }

  /** Houbička u dřezu: sebrat, drhnout, pustit (vrátí se). Ťuknutí na pánev bez ní houbičku ukáže. */
  private createTool(): void {
    const t = this.def.tool!;
    this.toolScale = t.scale ?? 1;
    const img = this.scene.add.image(t.x, t.y, t.sprite).setDepth(30).setScale(this.toolScale);
    // dotyková plocha aspoň MIN_TOUCH (v px obrazovky), ať se houbička dá chytit i malým prstem
    const w = Math.max(img.width, (MIN_TOUCH + 4) / this.toolScale);
    const h = Math.max(img.height, (MIN_TOUCH + 4) / this.toolScale);
    img.setInteractive({
      hitArea: new Phaser.Geom.Rectangle((img.width - w) / 2, (img.height - h) / 2, w, h),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      draggable: true,
      useHandCursor: true,
    });
    img.setName('sponge');
    this.tool = img;
    img.on('dragstart', () => {
      this.toolInHand = true;
      this.events.onActivity();
      this.scene.tweens.killTweensOf(img);
      img.setDepth(100).setScale(this.toolScale * 1.2);
      sfx.pick();
    });
    img.on('drag', (_p: Phaser.Input.Pointer, x: number, y: number) => {
      img.setPosition(x, y).setAngle(Math.sin(x / 14) * 12);
      this.scrubAt(x, y);
    });
    img.on('dragend', () => {
      this.toolInHand = false;
      if (this.done) img.disableInteractive();
      this.returnTool();
    });

    // prstem na pánev: nic se neumyje, houbička poskočí ("vezmi mě")
    this.dirt.setInteractive();
    this.dirt.on('pointerdown', () => {
      if (this.done || this.toolInHand) return;
      this.events.onActivity();
      sfx.neutral();
      this.scene.tweens.add({ targets: img, y: t.y - 18, duration: 160, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
    });
  }

  private returnTool(): void {
    const img = this.tool;
    const t = this.def.tool;
    if (!img || !t) return;
    this.events.onActivity();
    this.scene.tweens.add({
      targets: img,
      x: t.x,
      y: t.y,
      angle: 0,
      scale: this.toolScale,
      duration: 380,
      ease: 'Back.easeOut',
      onComplete: () => img.setDepth(30),
    });
  }

  /** Prst (bez nástroje): drhne se pod prstem a ukáže se houbička. */
  private scrubWithFinger(p: Phaser.Input.Pointer): void {
    if (this.done) return;
    this.sponge.setVisible(true).setPosition(p.worldX, p.worldY).setAngle(Math.sin(p.worldX / 14) * 12);
    this.scrubAt(p.worldX, p.worldY);
  }

  private scrubAt(x: number, y: number): void {
    if (this.done) return;
    this.events.onActivity();
    const lx = x - this.dirt.x;
    const ly = y - this.dirt.y;
    const { w, h } = this.def.object;
    if (lx < -this.radius || ly < -this.radius || lx > w + this.radius || ly > h + this.radius) return;

    this.dirt.erase(this.brush, lx, ly);
    const ratio = this.grid.paint(lx, ly, this.radius);

    const now = this.scene.time.now;
    if (now - this.lastSound > 120) {
      sfx.scrub();
      this.lastSound = now;
      bubbles(this.scene, x, y, 2);
      if (this.rng() < 0.25) sparkleBurst(this.scene, x, y, 2, 'blue');
    }
    if (ratio >= this.def.threshold) this.finish();
  }

  private finish(): void {
    this.sponge.setVisible(false);
    this.dirt.disableInteractive();
    // houbička, která zrovna není v ruce (forceComplete), se vrátí ke dřezu hned;
    // z ruky se vrátí po puštění
    if (this.tool && !this.toolInHand) {
      this.tool.disableInteractive();
      this.returnTool();
    }
    this.scene.tweens.add({ targets: this.dirt, alpha: 0, duration: 500 });
    // umytá pánev se usměje
    if (this.scene.textures.exists('pan_clean') && this.def.object.sprite === 'pan') this.object.setTexture('pan_clean');
    this.scene.tweens.add({ targets: this.object, scale: 1.08, duration: 180, yoyo: true, ease: 'Sine.easeInOut' });
    const { x, y } = this.def.object;
    sparkleBurst(this.scene, x - 40, y, 16);
    bubbles(this.scene, x - 40, y, 10, 80);
    sfx.correct();
    this.complete();
  }

  getHint(): Hint | null {
    if (this.done) return null;
    const spot = this.grid.findDirtySpot();
    const at = spot
      ? { x: this.dirt.x + spot.x, y: this.dirt.y + spot.y }
      : { x: this.def.object.x, y: this.def.object.y };
    // s houbičkou: ručička ukáže "vezmi houbičku a táhni ji na pánev"
    if (this.tool) return { from: { x: this.tool.x, y: this.tool.y }, to: at, target: this.tool };
    return { from: at, wiggle: true };
  }

  forceComplete(): void {
    if (!this.done) this.finish();
  }

  describe(): Record<string, unknown> {
    const { x, y, w, h } = this.def.object;
    const tool = this.def.tool ? { x: this.def.tool.x, y: this.def.tool.y } : null;
    return { type: 'scrub', done: this.done, ratio: this.grid.ratio(), x, y, w, h, threshold: this.def.threshold, tool };
  }
}
