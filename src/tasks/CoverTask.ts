import Phaser from 'phaser';
import type { CoverTaskDef } from '../data/types';
import { sfx } from '../core/audio';
import { CoverageGrid } from '../core/coverage';
import { Task, type Hint } from './Task';
import { ToolView } from './tool';
import { WipeStroke } from './wipe';
import { dustPuff, puff, sparkleBurst } from '../ui/effects';

/**
 * `cover`: přejeď nástrojem celou plochu (vysát koberec). Přes objekt leží vrstva
 * `<sprite>_dirt` (zašedlý koberec s drobky) a pár náhodných drobků a chuchvalců navíc.
 * Kudy nástroj projede, tam vrstva zesvětlá (s `passes` je potřeba přejet víckrát) a drobky
 * vyletí do hubice. CoverageGrid měří celou elipsu koberce, takže nestačí vysát drobky:
 * je potřeba projet (skoro) všechno a nasát každý drobek.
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
  /** vysávání na víc tahů (`passes`) */
  private stroke!: WipeStroke;
  /** drobky a chuchvalce na koberci: vysavač je nasaje, úkol je hotový, až zmizí všechny */
  private crumbs: Phaser.GameObjects.Image[] = [];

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

    // drobky a chuchvalce prachu, pokaždé jinde (jen uvnitř elipsy, ne přes třásně);
    // jsou to samostatné obrázky, ať je vysavač může nasát
    const crumbKey = this.def.crumbSprite ?? 'crumbs';
    if (this.scene.textures.exists(crumbKey)) {
      const frames = this.scene.textures.get(crumbKey).getFrameNames().filter((f) => f !== '__BASE');
      for (let i = 0; i < (this.def.crumbs ?? 10); i++) {
        const a = this.rng() * Math.PI * 2;
        const d = Math.sqrt(this.rng()) * 0.8;
        const x = o.x + Math.cos(a) * d * (o.w / 2);
        const y = o.y + Math.sin(a) * d * (o.h / 2);
        const crumb = this.scene.add
          .image(x, y, crumbKey, frames[i % frames.length])
          .setDepth(3)
          .setAngle(this.rng() * 360)
          .setScale(0.8 + this.rng() * 0.4);
        this.crumbs.push(crumb);
      }
    }

    // měří se elipsa o něco menší než koberec: okraj s třásněmi dítě trefovat nemusí
    this.grid = new CoverageGrid(o.w, o.h, 10);
    this.grid.markEllipseDirty(o.w / 2, o.h / 2, o.w * 0.46, o.h * 0.44);

    this.brush = this.scene.make.image({ key: 'brush', add: false });
    // stopa hubice je širší než vyšší (vysavač jezdí po koberci zboku viděném)
    this.brush.setScale((this.radius * 2) / this.brush.width, (this.radius * 1.4) / this.brush.height);
    this.stroke = new WipeStroke(this.radius * 0.7, this.radius, this.def.passes);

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
    const { w, h } = this.def.object;
    const r = this.radius;
    const near = x - this.dirt.x >= -r && y - this.dirt.y >= -r && x - this.dirt.x <= w + r && y - this.dirt.y <= h + r;
    if (!near) return;
    this.suckCrumbs(x, y);
    for (const s of this.stroke.move(x, y, this.scene.time.now)) {
      const lx = s.x - this.dirt.x;
      const ly = s.y - this.dirt.y;
      this.brush.setAlpha(s.alpha);
      this.dirt.erase(this.brush, lx, ly);
      // měří se jen kruh uvnitř stopy (ta je plochá), ať se nepočítá místo, které je pořád vidět špinavé
      this.grid.paint(lx, ly, r * 0.7, s.amount);
    }
    const ratio = this.grid.ratio();

    const now = this.scene.time.now;
    if (now - this.lastSound > 140) {
      this.lastSound = now;
      const style = this.def.style ?? 'vacuum';
      if (style === 'iron') {
        sfx.hiss();
        if (this.rng() < 0.6) puff(this.scene, x, y - 30);
      } else if (style === 'vacuum') {
        sfx.vacuum();
        if (this.rng() < 0.5) dustPuff(this.scene, x, y - 10, 1, this.radius * 0.6);
      } else {
        sfx.sweep();
        if (style === 'broom' && this.rng() < 0.5) dustPuff(this.scene, x, y - 4, 1, this.radius * 0.6);
      }
      if (this.rng() < 0.2) sparkleBurst(this.scene, x, y, 2, 'white');
    }
    if (ratio >= this.def.threshold && this.crumbs.length === 0) this.finish();
  }

  /** Drobky pod hubicí vysavače vyletí do hubice a zmizí (s malým "ššup"). */
  private suckCrumbs(x: number, y: number): void {
    const reach = this.radius * 0.9;
    for (const c of [...this.crumbs]) {
      if (Math.abs(c.x - x) > reach || Math.abs(c.y - y) > reach * 0.75) continue;
      this.crumbs.splice(this.crumbs.indexOf(c), 1);
      sfx.pick();
      this.scene.tweens.add({
        targets: c,
        x,
        y: y - 6,
        scale: 0.1,
        angle: c.angle + 270,
        duration: 220,
        ease: 'Quad.easeIn',
        onComplete: () => c.destroy(),
      });
    }
  }

  private finish(): void {
    if (this.done) return;
    this.dirt.disableInteractive();
    // nástroj s `stow` (vysavač) dojede na své místo (do nabíječky)
    const toolMs = this.tool.finish();
    if (this.def.tool.stow) this.finishMs = Math.max(this.finishMs, toolMs);
    // co vysavač nenasál (forceComplete), zmizí s vrstvou špíny
    for (const c of this.crumbs) this.scene.tweens.add({ targets: c, alpha: 0, duration: 600, onComplete: () => c.destroy() });
    this.crumbs = [];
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
    // nejdřív drobky (jsou vidět), pak ještě nevysátá místa
    const crumb = this.crumbs[0];
    if (crumb) return { from: { x: this.tool.img.x, y: this.tool.img.y }, to: { x: crumb.x, y: crumb.y }, target: this.tool.img };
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
    const crumbs = this.crumbs.map((c) => ({ x: c.x, y: c.y }));
    return { toolStowed: this.tool.stowed, type: 'cover', done: this.done, blocked: this.blocked, ratio: this.grid.ratio(), x, y, w, h, threshold: this.def.threshold, tool, crumbs };
  }
}
