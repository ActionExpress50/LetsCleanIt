import Phaser from 'phaser';
import type { ScrubTaskDef } from '../data/types';
import { sfx } from '../core/audio';
import { CoverageGrid } from '../core/coverage';
import { Task, type Hint } from './Task';
import { sparkleBurst } from '../ui/effects';

/**
 * `scrub`: přes objekt je vrstva špíny (RenderTexture). Prstem se "gumuje",
 * CoverageGrid měří, kolik špíny už zmizelo. Po dosažení prahu se zbytek rozplyne.
 */
export class ScrubTask extends Task<ScrubTaskDef> {
  private dirt!: Phaser.GameObjects.RenderTexture;
  private grid!: CoverageGrid;
  private sponge!: Phaser.GameObjects.Image;
  private object!: Phaser.GameObjects.Image;
  private brush!: Phaser.GameObjects.Image;
  private lastSound = 0;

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
    const g = this.scene.make.graphics({}, false);
    const spots = this.def.dirtSpots ?? 12;
    const cx = o.w * 0.35;
    const cy = o.h / 2;
    for (let i = 0; i < spots; i++) {
      const a = this.rng() * Math.PI * 2;
      const d = Math.sqrt(this.rng()) * 0.75;
      const x = cx + Math.cos(a) * d * o.w * 0.26;
      const y = cy + Math.sin(a) * d * o.h * 0.36;
      const r = 14 + this.rng() * 14;
      g.fillStyle(i % 3 === 0 ? 0x6b4423 : 0x8b5a2b, 0.92).fillCircle(x, y, r);
      g.fillStyle(0x4a2e17, 0.6).fillCircle(x + r * 0.3, y - r * 0.2, r * 0.35);
      this.grid.markDirty(x, y, r);
    }
    this.dirt.draw(g);
    g.destroy();

    // Štětec pro gumování – kruh o poloměru brushRadius, vykreslený se středem v bodě dotyku.
    this.brush = this.scene.make.image({ key: 'brush', add: false });
    this.brush.setScale((this.radius * 2) / this.brush.width);
    this.sponge = this.scene.add.image(0, 0, 'sponge').setDepth(90).setVisible(false);

    this.dirt.setInteractive({ useHandCursor: true });
    this.dirt.on('pointerdown', (p: Phaser.Input.Pointer) => this.scrubAt(p));
    this.dirt.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) this.scrubAt(p);
    });
    this.dirt.on('pointerout', () => this.sponge.setVisible(false));
    this.dirt.on('pointerup', () => this.sponge.setVisible(false));
  }

  private scrubAt(p: Phaser.Input.Pointer): void {
    if (this.done) return;
    this.events.onActivity();
    const lx = p.worldX - this.dirt.x;
    const ly = p.worldY - this.dirt.y;
    this.sponge.setVisible(true).setPosition(p.worldX, p.worldY);

    this.dirt.erase(this.brush, lx, ly);
    const ratio = this.grid.paint(lx, ly, this.radius);

    const now = this.scene.time.now;
    if (now - this.lastSound > 120) {
      sfx.scrub();
      this.lastSound = now;
      if (this.rng() < 0.35) sparkleBurst(this.scene, p.worldX, p.worldY, 2, 0xbfe9ff);
    }
    if (ratio >= this.def.threshold) this.finish();
  }

  private finish(): void {
    this.sponge.setVisible(false);
    this.dirt.disableInteractive();
    this.scene.tweens.add({ targets: this.dirt, alpha: 0, duration: 500 });
    this.scene.tweens.add({ targets: this.object, scale: 1.08, duration: 180, yoyo: true, ease: 'Sine.easeInOut' });
    sparkleBurst(this.scene, this.def.object.x - 40, this.def.object.y, 16);
    sfx.correct();
    this.complete();
  }

  getHint(): Hint | null {
    if (this.done) return null;
    const spot = this.grid.findDirtySpot();
    const at = spot
      ? { x: this.dirt.x + spot.x, y: this.dirt.y + spot.y }
      : { x: this.def.object.x, y: this.def.object.y };
    return { from: at, wiggle: true };
  }

  forceComplete(): void {
    if (!this.done) this.finish();
  }

  describe(): Record<string, unknown> {
    const { x, y, w, h } = this.def.object;
    return { type: 'scrub', done: this.done, ratio: this.grid.ratio(), x, y, w, h, threshold: this.def.threshold };
  }
}
