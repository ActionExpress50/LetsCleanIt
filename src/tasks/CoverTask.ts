import Phaser from 'phaser';
import type { CoverTaskDef, PutAway } from '../data/types';
import { playSample, sfx } from '../core/audio';
import { HandStrokes } from '../core/handStrokes';
import { CoverageGrid } from '../core/coverage';
import { Task, type Hint } from './Task';
import { ToolView } from './tool';
import { WipeStroke } from './wipe';
import { bubbles, dustPuff, puff, sparkleBurst } from '../ui/effects';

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
  /** začátky tahů, podle nich zní hadr nebo koště */
  private readonly hand = new HandStrokes();
  private lastRefuse = -Infinity;
  /** vysávání na víc tahů (`passes`) */
  private stroke!: WipeStroke;
  /** drobky a chuchvalce na koberci: vysavač je nasaje, úkol je hotový, až zmizí všechny */
  private crumbs: Phaser.GameObjects.Image[] = [];
  /** věci pod objektem (žehlicí prkno), které se po splnění uklidí */
  private props: Phaser.GameObjects.Image[] = [];
  /** špína ještě není vidět (`appearAfter`: louže až po opláchnutí auta) */
  private hidden = false;
  /** kde byl nástroj naposledy (koště: kam letí smetené drobky) */
  private prevX = 0;
  /** hromádka, kam se shrabané drobky hrnou (`pile`) */
  private pile: Phaser.GameObjects.Image | null = null;

  private get radius(): number {
    return this.def.brushRadius ?? 48;
  }

  create(): void {
    const { object: o } = this.def;
    for (const p of this.def.props ?? []) {
      this.props.push(this.scene.add.image(p.x, p.y, p.sprite).setDepth(p.depth ?? 1.5).setName(p.sprite));
    }
    this.object = this.scene.add.image(o.x, o.y, o.sprite).setDepth(2).setName(o.sprite);
    if (this.def.pile) {
      const p = this.def.pile;
      this.pile = this.scene.add.image(p.x, p.y, p.sprite).setOrigin(0.5, 1).setDepth((this.def.layer ?? 3) + 0.5).setScale(0).setName(p.sprite);
    }
    const left = o.x - o.w / 2;
    const top = o.y - o.h / 2;
    this.dirt = this.scene.add.renderTexture(left, top, o.w, o.h).setOrigin(0, 0).setDepth(this.def.layer ?? 3);
    const dirtKey = `${o.sprite}_dirt`;
    if (this.scene.textures.exists(dirtKey)) this.dirt.draw(dirtKey, 0, 0);

    // drobky a chuchvalce prachu, pokaždé jinde (jen uvnitř elipsy, ne přes třásně);
    // jsou to samostatné obrázky, ať je vysavač může nasát
    const crumbKey = this.def.crumbSprite ?? 'crumbs';
    if (this.scene.textures.exists(crumbKey)) {
      const frames = this.scene.textures.get(crumbKey).getFrameNames().filter((f) => f !== '__BASE');
      for (let i = 0; i < (this.def.crumbs ?? 10); i++) {
        const area = this.def.crumbArea;
        let x: number;
        let y: number;
        if (area) {
          x = area.x + (this.rng() - 0.5) * area.w;
          y = area.y + (this.rng() - 0.5) * area.h;
        } else {
          const a = this.rng() * Math.PI * 2;
          const d = Math.sqrt(this.rng()) * 0.8;
          x = o.x + Math.cos(a) * d * (o.w / 2);
          y = o.y + Math.sin(a) * d * (o.h / 2);
        }
        const crumb = this.scene.add
          .image(x, y, crumbKey, frames[i % frames.length])
          .setDepth(this.def.layer ?? 3)
          .setAngle(this.rng() * 360)
          .setScale(0.8 + this.rng() * 0.4);
        this.crumbs.push(crumb);
      }
    }

    // měří se elipsa o něco menší než koberec: okraj s třásněmi dítě trefovat nemusí
    this.grid = new CoverageGrid(o.w, o.h, 10);
    if (this.def.shape === 'rect') this.grid.markRectDirty(o.w * 0.04, o.h * 0.08, o.w * 0.96, o.h * 0.92);
    else this.grid.markEllipseDirty(o.w / 2, o.h / 2, o.w * 0.46, o.h * 0.44);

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

    if (this.def.appearAfter) this.hideUntil(this.def.appearAfter);
    if (this.def.cleanedBy) this.listenCleaning(this.def.cleanedBy);

    // prstem na koberec: nic se nevysaje, vysavač poskočí ("vezmi mě")
    this.dirt.setInteractive();
    this.dirt.on('pointerdown', () => {
      if (this.done || this.hidden || this.tool.inHand) return;
      this.events.onActivity();
      this.tool.nudge();
    });
  }

  /** Špína je neviditelná, dokud není hotový úkol `id` (pak se objeví: voda steče na zem). */
  private hideUntil(id: string): void {
    const { scene } = this;
    this.hidden = true;
    const layers = [this.dirt, ...this.crumbs];
    for (const l of layers) l.setAlpha(0);
    const onDone = (doneId: string, quiet: boolean) => {
      if (doneId !== id) return;
      scene.events.off('task-done', onDone);
      this.hidden = false;
      if (this.done) return;
      if (quiet) {
        for (const l of layers) l.setAlpha(1);
        return;
      }
      if (this.def.sound?.appear) playSample(this.def.sound.appear);
      else sfx.pour();
      scene.tweens.add({ targets: layers, alpha: 1, duration: 900, ease: 'Sine.easeOut' });
    };
    scene.events.on('task-done', onDone);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off('task-done', onDone));
  }

  /** Úkol `id` (hadr) uklízí i tuhle špínu: kudy jede, tam zmizí prach i drobky. */
  private listenCleaning(id: string): void {
    const { scene } = this;
    const onClean = (by: string, x: number, y: number, r: number) => {
      if (by !== id || this.done) return;
      const lx = x - this.dirt.x;
      const ly = y - this.dirt.y;
      this.brush.setAlpha(1);
      this.dirt.erase(this.brush, lx, ly);
      this.grid.paint(lx, ly, r, 1);
      for (const c of [...this.crumbs]) {
        if (Math.abs(c.x - x) > r || Math.abs(c.y - y) > r) continue;
        this.crumbs.splice(this.crumbs.indexOf(c), 1);
        scene.tweens.add({ targets: c, alpha: 0, scale: c.scale * 0.5, duration: 250, onComplete: () => c.destroy() });
      }
    };
    scene.events.on('cover-clean', onClean);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off('cover-clean', onClean));
  }

  /** Úkol je zablokovaný (louže na zemi): nástroj, kterým se to uklízí, poskočí ("napřed já"). */
  nudgeLeftovers(): void {
    if (!this.done) this.tool.nudge();
  }

  private cleanAt(x: number, y: number): void {
    if (this.done || this.hidden) return;
    const { w, h } = this.def.object;
    const r = this.radius;
    const near = x - this.dirt.x >= -r && y - this.dirt.y >= -r && x - this.dirt.x <= w + r && y - this.dirt.y <= h + r;
    if (!near) return;
    this.suckCrumbs(x, y);
    for (const s of this.stroke.move(x, y, this.scene.time.now)) {
      // i drobky mezi body rychlého tahu
      this.suckCrumbs(s.x, s.y);
      const lx = s.x - this.dirt.x;
      const ly = s.y - this.dirt.y;
      this.brush.setAlpha(s.alpha);
      this.dirt.erase(this.brush, lx, ly);
      // měří se jen kruh uvnitř stopy (ta je plochá), ať se nepočítá místo, které je pořád vidět špinavé
      this.grid.paint(lx, ly, r * 0.7, s.amount);
      // jiný úkol může uklízet s námi (hadr smyje i prach pod vodou)
      this.scene.events.emit('cover-clean', this.def.id, s.x, s.y, r * 0.7);
    }
    const ratio = this.grid.ratio();
    this.growPile(ratio);

    const now = this.scene.time.now;
    const work = this.def.sound?.work;
    if (work) playSample(work, { turn: this.hand.move(x, y, now) });
    if (now - this.lastSound > 140) {
      this.lastSound = now;
      const style = this.def.style ?? 'vacuum';
      if (style === 'iron') {
        if (!work) sfx.hiss();
        if (this.rng() < 0.6) puff(this.scene, x, y - 30);
      } else if (style === 'mop') {
        if (!work) sfx.scrub();
        if (this.rng() < 0.6) bubbles(this.scene, x, y - 6, 2, this.radius * 0.5);
      } else if (style === 'vacuum') {
        if (!work) sfx.vacuum();
        if (this.rng() < 0.5) dustPuff(this.scene, x, y - 10, 1, this.radius * 0.6);
      } else {
        if (!work) sfx.sweep();
        // koště: prach se zvedá za štětinami
        if (style === 'broom') dustPuff(this.scene, x - Math.sign(x - this.prevX) * 24, y - 4, this.rng() < 0.5 ? 2 : 1, this.radius * 0.5);
      }
      if (this.rng() < 0.2) sparkleBurst(this.scene, x, y, 2, 'white');
    }
    this.prevX = x;
    if (ratio >= this.def.threshold && this.crumbs.length === 0) this.finish();
  }

  /** Hromádka roste, jak se hrabe (nejvíc, když je skoro hotovo). */
  private growPile(ratio: number): void {
    const pile = this.pile;
    if (!pile) return;
    const k = 0.3 + 0.6 * Phaser.Math.Clamp(ratio / this.def.threshold, 0, 1);
    if (k > pile.scaleX && !this.scene.tweens.isTweening(pile)) pile.setScale(k);
  }

  /** Shrabaný drobek (lísteček) letí obloukem na hromádku a hromádka poskočí. */
  private toPile(c: Phaser.GameObjects.Image): void {
    const { scene } = this;
    const pile = this.pile!;
    const tx = pile.x + (this.rng() - 0.5) * pile.width * 0.4;
    const ty = pile.y - pile.height * 0.45 * Math.max(pile.scaleY, 0.3);
    const from = { x: c.x, y: c.y };
    const lift = Math.min(from.y, ty) - 50;
    c.setDepth(pile.depth + 0.1);
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 520,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        c.setPosition(from.x + (tx - from.x) * t, (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * lift + t * t * ty);
        c.setAngle(c.angle + 9);
      },
      onComplete: () => {
        c.destroy();
        if (this.done) return;
        if (pile.scaleX < 0.3) pile.setScale(0.3);
        scene.tweens.add({ targets: pile, scaleY: pile.scaleY * 1.1, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
      },
    });
  }

  /** Drobky pod hubicí vysavače vyletí do hubice a zmizí (s malým "ššup"). */
  private suckCrumbs(x: number, y: number): void {
    const reach = this.radius * 0.9;
    for (const c of [...this.crumbs]) {
      if (Math.abs(c.x - x) > reach || Math.abs(c.y - y) > reach * 0.75) continue;
      this.crumbs.splice(this.crumbs.indexOf(c), 1);
      const crumb = this.def.sound?.crumb;
      if (crumb) playSample(crumb);
      else if (crumb !== false) sfx.pick();
      if (this.pile) {
        this.toPile(c);
        continue;
      }
      if (this.def.style === 'broom') {
        // koště drobky nenasaje, ale smete: odletí ve směru tahu, poskočí a zmizí v prachu
        const dir = Math.sign(x - this.prevX) || 1;
        const tx = c.x + dir * (60 + this.rng() * 40);
        this.scene.tweens.add({
          targets: c,
          x: tx,
          angle: c.angle + dir * 200,
          duration: 420,
          ease: 'Quad.easeOut',
        });
        this.scene.tweens.add({
          targets: c,
          y: c.y - 16,
          duration: 210,
          yoyo: true,
          ease: 'Sine.easeOut',
        });
        this.scene.tweens.add({
          targets: c,
          alpha: 0,
          scale: c.scale * 0.6,
          delay: 260,
          duration: 200,
          onComplete: () => {
            dustPuff(this.scene, tx, c.y, 1, 10);
            c.destroy();
          },
        });
        continue;
      }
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

  private finish(quiet = false): void {
    if (this.done) return;
    this.dirt.disableInteractive();
    this.scene.tweens.killTweensOf([this.dirt, ...this.crumbs]);
    // nástroj s `stow` (vysavač) dojede na své místo (do nabíječky)
    const toolMs = this.tool.finish();
    if (this.def.tool.stow) this.finishMs = Math.max(this.finishMs, toolMs);
    // co vysavač nenasál (forceComplete), zmizí s vrstvou špíny
    for (const c of this.crumbs) this.scene.tweens.add({ targets: c, alpha: 0, duration: 600, onComplete: () => c.destroy() });
    this.crumbs = [];
    // hromádka je celá (shrabané listí)
    if (this.pile) {
      this.scene.tweens.killTweensOf(this.pile);
      if (quiet) this.pile.setScale(1);
      else this.scene.tweens.add({ targets: this.pile, scaleX: 1, scaleY: 1, duration: 500, ease: 'Back.easeOut' });
    }
    this.scene.tweens.add({ targets: this.dirt, alpha: 0, duration: 600 });
    const clean = `${this.def.object.sprite}_clean`;
    if (this.scene.textures.exists(clean)) this.object.setTexture(clean);
    this.scene.tweens.add({ targets: this.object, scaleX: 1.04, scaleY: 1.06, duration: 200, yoyo: true, ease: 'Sine.easeInOut' });
    const { x, y, w } = this.def.object;
    for (const dx of [-w / 3, 0, w / 3]) sparkleBurst(this.scene, x + dx, y, 10);
    sfx.correct();
    // vyžehlená košile se složí na poličku a prkno se sklapne ke zdi
    let putMs = 0;
    if (this.def.putAway) putMs = this.putAway(this.object, this.def.putAway, quiet);
    (this.def.props ?? []).forEach((p, i) => {
      if (p.putAway) putMs = Math.max(putMs, this.putAway(this.props[i], p.putAway, quiet));
    });
    this.finishMs = Math.max(this.finishMs, putMs);
    this.complete();
  }

  /**
   * Věc se uklidí na své místo: zmáčkne se (složí), vyletí obloukem na místo a tam se
   * ukáže v podobě `to.sprite`. Vrací, za jak dlouho (ms) je hotovo.
   */
  private putAway(img: Phaser.GameObjects.Image, to: PutAway, quiet: boolean): number {
    const { scene } = this;
    const depth = to.depth ?? img.depth;
    const done = () => {
      if (to.sprite) img.setTexture(to.sprite);
      img.setPosition(to.x, to.y).setScale(1).setAngle(0).setDepth(depth);
    };
    if (quiet) {
      done();
      return 0;
    }
    const delay = to.delay ?? 900;
    const fold = 260;
    const fly = 650;
    scene.time.delayedCall(delay, () => {
      scene.tweens.killTweensOf(img);
      if (!to.sound) sfx.pick();
      // složí se: zmáčkne se do sebe a zatřpytí
      scene.tweens.add({
        targets: img,
        scaleX: 0.35,
        scaleY: 0.35,
        duration: fold,
        ease: 'Quad.easeIn',
        onComplete: () => {
          puff(scene, img.x, img.y);
          if (to.sprite) img.setTexture(to.sprite);
          img.setDepth(30);
          const from = { x: img.x, y: img.y };
          const lift = Math.min(from.y, to.y) - 90;
          scene.tweens.addCounter({
            from: 0,
            to: 1,
            duration: fly,
            ease: 'Sine.easeInOut',
            onUpdate: (tw) => {
              const t = tw.getValue() ?? 0;
              // oblouk nahoru a dolů na místo
              const x = from.x + (to.x - from.x) * t;
              const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * lift + t * t * to.y;
              img.setPosition(x, y).setScale(0.35 + 0.65 * t);
            },
            onComplete: () => {
              done();
              if (to.sound) playSample(to.sound);
              else sfx.drop();
              sparkleBurst(scene, to.x, to.y, 8);
            },
          });
        },
      });
    });
    return delay + fold + fly + 200;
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
    this.finish(true);
  }

  describe(): Record<string, unknown> {
    const { x, y, w, h } = this.def.object;
    const tool = { x: this.def.tool.x, y: this.def.tool.y };
    const crumbs = this.crumbs.map((c) => ({ x: c.x, y: c.y }));
    const pile = this.pile ? { x: this.pile.x, y: this.pile.y, scale: this.pile.scaleX } : null;
    return { pile, toolStowed: this.tool.stowed, type: 'cover', done: this.done, blocked: this.blocked, ratio: this.grid.ratio(), x, y, w, h, threshold: this.def.threshold, tool, crumbs };
  }
}
