import Phaser from 'phaser';
import type { ScrubTaskDef, WashTaskDef } from '../data/types';
import type { SampleId } from '../data/sfx';
import { playSample, sfx } from '../core/audio';
import { HandStrokes } from '../core/handStrokes';
import { CoverageGrid } from '../core/coverage';
import { Task, type Hint } from './Task';
import { ToolView } from './tool';
import { WipeStroke } from './wipe';
import { bubbles, dustPuff, sparkleBurst } from '../ui/effects';

/**
 * `scrub`: přes objekt je vrstva špíny (RenderTexture), CoverageGrid měří, kolik už zmizelo.
 * Po dosažení prahu se zbytek rozplyne.
 *
 * S nástrojem (`tool`, houbička, prachovka): dítě musí nástroj sebrat a drhnout s ním, prst sám nic
 * neumyje. Myje se pod bodem `origin` nástroje. Po puštění se nástroj vrátí na své místo.
 * Bez nástroje se gumuje přímo prstem (houbička jen kreslí, kde se drhne).
 */
export class ScrubTask<D extends ScrubTaskDef | WashTaskDef = ScrubTaskDef> extends Task<D> {
  /** vrstva špíny, kterou se právě drhne (u `wash` se postupně mění: jídlo, kapky) */
  protected dirt!: Phaser.GameObjects.RenderTexture;
  protected grid!: CoverageGrid;
  private sponge!: Phaser.GameObjects.Image;
  protected object!: Phaser.GameObjects.Image;
  private brush!: Phaser.GameObjects.Image;
  private lastSound = 0;
  /** začátky tahů, podle nich zní houbička */
  private readonly hand = new HandStrokes();
  private lastRefuse = -Infinity;
  /** houbička / prachovka, kterou se drhne (když má úkol `tool`) */
  protected tool: ToolView | null = null;
  /** utírání na víc tahů (`passes`), bez něj je místo čisté hned */
  private stroke!: WipeStroke;
  /** špína ještě není vidět (`appearAfter`) */
  private hidden = false;

  /** Prach se utírá (obláček prachu), jídlo myje (bublinky). */
  private get dusty(): boolean {
    return this.def.dirt === 'dust';
  }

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

    this.stampSpots(this.dirt, this.grid, this.def.dirt ?? 'grime', this.def.dirtSpots ?? 12, this.def.dirtFlat ?? 0);

    // Štětec pro gumování – kruh o poloměru brushRadius, vykreslený se středem v bodě dotyku.
    this.brush = this.scene.make.image({ key: 'brush', add: false });
    this.brush.setScale((this.radius * 2) / this.brush.width);
    this.stroke = new WipeStroke(this.radius, this.radius, this.def.passes);
    this.sponge = this.scene.add.image(0, 0, 'sponge').setDepth(90).setVisible(false);

    if (this.def.appearAfter) this.hideUntil(this.def.appearAfter);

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

  /**
   * Fleky špíny – uvnitř elipsy pánve (levá ~2/3 obrázku), nikdy přes rukojeť.
   * Kreslí se razítkem textury `grime` / `dust` (výřezy s poloměrem ~28 px), měří se jako kruh o poloměru r.
   * `minFlat` = jak moc smí být flek zploštělý (kapky a bylinky mají zůstat poznat).
   */
  protected stampSpots(
    rt: Phaser.GameObjects.RenderTexture,
    grid: CoverageGrid,
    key: string,
    spots: number,
    minFlat = 0,
  ): void {
    const { object: o } = this.def;
    const frames = this.scene.textures.get(key).getFrameNames();
    const area = o.area ?? { cx: 0.35, cy: 0.5, rx: 0.26, ry: 0.36 };
    // fleky jsou navržené pro pánev 300 px širokou; na ploché (zboku viděné) pánvi se zploští
    const k = o.w / 300;
    const flat = Math.max(minFlat, Math.min(1, (area.ry * o.h) / (area.rx * o.w)));
    const cx = o.w * area.cx;
    const cy = o.h * area.cy;
    for (let i = 0; i < spots; i++) {
      const a = this.rng() * Math.PI * 2;
      const d = Math.sqrt(this.rng()) * 0.75;
      const x = cx + Math.cos(a) * d * o.w * area.rx;
      const y = cy + Math.sin(a) * d * o.h * area.ry;
      const r = (14 + this.rng() * 14) * k;
      const s = (r * 1.08) / 28;
      rt.stamp(key, frames[i % frames.length], x, y, { scaleX: s, scaleY: s * flat, angle: (this.rng() - 0.5) * 30 });
      grid.markDirty(x, y, r * (1 + flat) / 2);
    }
  }

  /**
   * Špína je neviditelná, dokud není hotový úkol `id`; objeví se, až doběhne jeho závěrečná
   * animace (víko truhly sklapne a teprve pak je na něm vidět prach).
   */
  private hideUntil(id: string): void {
    const { scene } = this;
    this.hidden = true;
    this.dirt.setAlpha(0);
    const onDone = (doneId: string, quiet: boolean) => {
      if (doneId !== id) return;
      scene.events.off('task-done', onDone);
      if (this.done) return;
      if (quiet) {
        this.hidden = false;
        this.dirt.setAlpha(1);
        return;
      }
      const wait = this.blockers.find((b) => b.def.id === id)?.finishMs ?? 0;
      scene.time.delayedCall(wait, () => {
        this.hidden = false;
        if (this.done) return;
        dustPuff(scene, this.def.object.x, this.def.object.y, 6, 70);
        scene.tweens.add({ targets: this.dirt, alpha: 1, duration: 600, ease: 'Sine.easeOut' });
      });
    };
    scene.events.on('task-done', onDone);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off('task-done', onDone));
  }

  /** Houbička u dřezu: sebrat, drhnout, pustit (vrátí se). Ťuknutí na pánev bez ní houbičku ukáže. */
  private createTool(): void {
    const tool = new ToolView(this.scene, this.def.tool!, {
      onActivity: () => this.events.onActivity(),
      onMove: (x, y) => this.scrubAt(x, y),
    });
    this.tool = tool;
    // prstem na pánev: nic se neumyje, houbička poskočí ("vezmi mě")
    this.dirt.setInteractive();
    this.dirt.on('pointerdown', () => {
      if (this.done || this.hidden || tool.inHand) return;
      this.events.onActivity();
      // ještě to nejde (štětka čeká na gel): poskočí to, co je na řadě dřív
      if (this.blocked) {
        for (const b of this.blockers) if (!b.done) b.nudgeLeftovers();
        return;
      }
      tool.nudge();
    });
  }

  /** Prst (bez nástroje): drhne se pod prstem a ukáže se houbička. */
  private scrubWithFinger(p: Phaser.Input.Pointer): void {
    if (this.done) return;
    this.sponge.setVisible(true).setPosition(p.worldX, p.worldY).setAngle(Math.sin(p.worldX / 14) * 12);
    this.scrubAt(p.worldX, p.worldY);
  }

  protected scrubAt(x: number, y: number): void {
    if (this.done) return;
    this.events.onActivity();
    if (this.blocked || this.hidden) {
      this.refuse(x, y);
      return;
    }
    const { w, h } = this.def.object;
    const r = this.radius;
    let ratio = this.grid.ratio();
    let touched = false;
    for (const s of this.stroke.move(x, y, this.scene.time.now)) {
      const lx = s.x - this.dirt.x;
      const ly = s.y - this.dirt.y;
      if (lx < -r || ly < -r || lx > w + r || ly > h + r) continue;
      this.brush.setAlpha(s.alpha);
      this.dirt.erase(this.brush, lx, ly);
      ratio = this.grid.paint(lx, ly, r, s.amount);
      touched = true;
    }
    if (!touched) return;

    const now = this.scene.time.now;
    const work = this.workSound();
    if (work) playSample(work, { turn: this.hand.move(x, y, now) });
    if (now - this.lastSound > 120) {
      if (!work) sfx.scrub();
      this.lastSound = now;
      if (this.dusty) dustPuff(this.scene, x, y, 2);
      else bubbles(this.scene, x, y, 2);
      if (this.rng() < 0.25) sparkleBurst(this.scene, x, y, 2, this.dusty ? 'white' : 'blue');
    }
    if (ratio >= this.def.threshold) this.finish();
  }

  /** Jak zní tah nástrojem (bez zvuku ze souboru krátký tón). */
  protected workSound(): SampleId | undefined {
    return this.def.sound?.work;
  }

  /** Ještě to nejde (auto od bláta): nic se neumyje, ozve se „hm“ a ukáže se, co je potřeba dřív. */
  private refuse(x: number, y: number): void {
    const { x: cx, y: cy, w, h } = this.def.object;
    if (Math.abs(x - cx) > w / 2 || Math.abs(y - cy) > h / 2) return;
    const now = this.scene.time.now;
    if (now - this.lastRefuse < 1200) return;
    this.lastRefuse = now;
    sfx.neutral();
    for (const b of this.blockers) if (!b.done) b.nudgeLeftovers();
  }

  protected finish(): void {
    this.sponge.setVisible(false);
    this.dirt.disableInteractive();
    // houbička, která zrovna není v ruce (forceComplete), se vrátí ke dřezu hned;
    // z ruky se vrátí po puštění
    // nástroj s `stow` (prachovka) se uklidí na své místo (do skříňky)
    const toolMs = this.tool?.finish() ?? 0;
    if (this.tool?.def.stow) this.finishMs = Math.max(this.finishMs, toolMs);
    this.scene.tweens.killTweensOf(this.dirt);
    this.scene.tweens.add({ targets: this.dirt, alpha: 0, duration: 500 });
    // umytý předmět se usměje / zaleskne (textura `<jméno>_clean`)
    const clean = `${this.def.object.sprite}_clean`;
    if (this.scene.textures.exists(clean)) this.object.setTexture(clean);
    this.scene.tweens.add({ targets: this.object, scale: 1.08, duration: 180, yoyo: true, ease: 'Sine.easeInOut' });
    // efekt nad špinavou částí (u pánve vlevo, rukojeť je vpravo)
    const { x: ox, y: oy, w, h } = this.def.object;
    const area = this.def.object.area ?? { cx: 0.35, cy: 0.5 };
    const x = ox - w / 2 + w * area.cx;
    const y = oy - h / 2 + h * area.cy;
    sparkleBurst(this.scene, x, y, 16);
    if (this.dusty) dustPuff(this.scene, x, y, 10, 80);
    else bubbles(this.scene, x, y, 10, 80);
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
    if (this.tool) return { from: { x: this.tool.img.x, y: this.tool.img.y }, to: at, target: this.tool.img };
    return { from: at, wiggle: true };
  }

  forceComplete(): void {
    if (!this.done) this.finish();
  }

  describe(): Record<string, unknown> {
    const { x, y, w, h } = this.def.object;
    const tool = this.def.tool ? { x: this.def.tool.x, y: this.def.tool.y } : null;
    const toolStowed = this.tool?.stowed ?? false;
    return { toolStowed, type: 'scrub', done: this.done, blocked: this.blocked, hidden: this.hidden, ratio: this.grid.ratio(), x, y, w, h, threshold: this.def.threshold, tool };
  }
}
