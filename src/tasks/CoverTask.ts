import Phaser from 'phaser';
import type { CoverTaskDef } from '../data/types';
import { sfx } from '../core/audio';
import { CoverageGrid } from '../core/coverage';
import { Task, type Hint } from './Task';
import { ToolView } from './tool';
import { dustPuff, sparkleBurst } from '../ui/effects';

/**
 * `cover`: přejeď nástrojem celou plochu (vysát koberec). Přes objekt leží vrstva
 * `<sprite>_dirt` (zašedlý koberec s drobky) a pár náhodných drobků navíc. Kudy nástroj
 * projede, tam vrstva zmizí a koberec je zase barevný. CoverageGrid měří celou elipsu
 * koberce, takže nestačí vysát drobky: je potřeba projet (skoro) všechno.
 *
 * Prst sám nic nevysaje: dítě musí vysavač sebrat. Ťuknutí na koberec vysavač "zavolá".
 */
export class CoverTask extends Task<CoverTaskDef> {
  private dirt!: Phaser.GameObjects.RenderTexture;
  private grid!: CoverageGrid;
  private brush!: Phaser.GameObjects.Image;
  private tool!: ToolView;
  private object!: Phaser.GameObjects.Image;
  private lastSound = 0;
  private lastRefuse = -Infinity;

  private get radius(): number {
    return this.def.brushRadius ?? 48;
  }

  create(): void {
    const { object: o } = this.def;
    this.object = this.scene.add.image(o.x, o.y, o.sprite).setDepth(2);
    const left = o.x - o.w / 2;
    const top = o.y - o.h / 2;
    this.dirt = this.scene.add.renderTexture(left, top, o.w, o.h).setOrigin(0, 0).setDepth(3);
    const dirtKey = `${o.sprite}_dirt`;
    if (this.scene.textures.exists(dirtKey)) this.dirt.draw(dirtKey, 0, 0);

    // pár drobků navíc, pokaždé jinde (jen uvnitř elipsy, ne přes třásně)
    if (this.scene.textures.exists('crumbs')) {
      const frames = this.scene.textures.get('crumbs').getFrameNames();
      for (let i = 0; i < (this.def.crumbs ?? 10); i++) {
        const a = this.rng() * Math.PI * 2;
        const d = Math.sqrt(this.rng()) * 0.8;
        const x = o.w / 2 + Math.cos(a) * d * (o.w / 2);
        const y = o.h / 2 + Math.sin(a) * d * (o.h / 2);
        this.dirt.stamp('crumbs', frames[i % frames.length], x, y, { angle: this.rng() * 360, scale: 0.8 + this.rng() * 0.4 });
      }
    }

    // měří se elipsa o něco menší než koberec: okraj s třásněmi dítě trefovat nemusí
    this.grid = new CoverageGrid(o.w, o.h, 10);
    this.grid.markEllipseDirty(o.w / 2, o.h / 2, o.w * 0.46, o.h * 0.44);

    this.brush = this.scene.make.image({ key: 'brush', add: false });
    // stopa hubice je širší než vyšší (vysavač jezdí po koberci zboku viděném)
    this.brush.setScale((this.radius * 2) / this.brush.width, (this.radius * 1.4) / this.brush.height);

    this.tool = new ToolView(
      this.scene,
      this.def.tool,
      { onActivity: () => this.events.onActivity(), onMove: (x, y) => (this.blocked ? this.refuse(x, y) : this.cleanAt(x, y)) },
      4,
    );

    // prstem na koberec: nic se nevysaje, vysavač poskočí ("vezmi mě")
    this.dirt.setInteractive();
    this.dirt.on('pointerdown', () => {
      if (this.done || this.tool.inHand) return;
      this.events.onActivity();
      this.tool.nudge();
    });
  }

  private cleanAt(x: number, y: number): void {
    if (this.done) return;
    const lx = x - this.dirt.x;
    const ly = y - this.dirt.y;
    const { w, h } = this.def.object;
    if (lx < -this.radius || ly < -this.radius || lx > w + this.radius || ly > h + this.radius) return;

    this.dirt.erase(this.brush, lx, ly);
    // měří se jen kruh uvnitř stopy (ta je plochá), ať se nepočítá místo, které je pořád vidět špinavé
    const ratio = this.grid.paint(lx, ly, this.radius * 0.7);

    const now = this.scene.time.now;
    if (now - this.lastSound > 140) {
      this.lastSound = now;
      sfx.vacuum();
      if (this.rng() < 0.5) dustPuff(this.scene, x, y - 10, 1, this.radius * 0.6);
      if (this.rng() < 0.2) sparkleBurst(this.scene, x, y, 2, 'white');
    }
    if (ratio >= this.def.threshold) this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.dirt.disableInteractive();
    this.tool.finish();
    this.scene.tweens.add({ targets: this.dirt, alpha: 0, duration: 600 });
    const clean = `${this.def.object.sprite}_clean`;
    if (this.scene.textures.exists(clean)) this.object.setTexture(clean);
    this.scene.tweens.add({ targets: this.object, scaleX: 1.04, scaleY: 1.06, duration: 200, yoyo: true, ease: 'Sine.easeInOut' });
    const { x, y, w } = this.def.object;
    for (const dx of [-w / 3, 0, w / 3]) sparkleBurst(this.scene, x + dx, y, 10);
    sfx.correct();
    this.complete();
  }

  /**
   * Na koberci ještě něco leží (hračky, polštáře, shrnutý kraj): vysavač nesaje.
   * Jen "bum" a věci, které je potřeba uklidit, poskočí.
   */
  private refuse(x: number, y: number): void {
    const { x: cx, y: cy, w, h } = this.def.object;
    if (Math.abs(x - cx) > w / 2 || Math.abs(y - cy) > h / 2) return;
    const now = this.scene.time.now;
    if (now - this.lastRefuse < 1200) return;
    this.lastRefuse = now;
    sfx.neutral();
    for (const b of this.blockers) if (!b.done) b.nudgeLeftovers();
  }

  getHint(): Hint | null {
    if (this.done) return null;
    const spot = this.grid.findDirtySpot();
    const at = spot
      ? { x: this.dirt.x + spot.x, y: this.dirt.y + spot.y }
      : { x: this.def.object.x, y: this.def.object.y };
    return { from: { x: this.tool.img.x, y: this.tool.img.y }, to: at, target: this.tool.img };
  }

  forceComplete(): void {
    this.finish();
  }

  describe(): Record<string, unknown> {
    const { x, y, w, h } = this.def.object;
    const tool = { x: this.def.tool.x, y: this.def.tool.y };
    return { type: 'cover', done: this.done, blocked: this.blocked, ratio: this.grid.ratio(), x, y, w, h, threshold: this.def.threshold, tool };
  }
}
