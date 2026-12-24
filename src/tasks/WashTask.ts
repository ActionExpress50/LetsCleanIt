import Phaser from 'phaser';
import type { Voice, WashTaskDef } from '../data/types';
import type { SampleId } from '../data/sfx';
import { playSample, sfx, speak } from '../core/audio';
import { CoverageGrid } from '../core/coverage';
import { bubbles, sparkleBurst } from '../ui/effects';
import { outlineRect } from '../ui/outline';
import { ScrubTask } from './ScrubTask';
import type { Hint } from './Task';
import { ToolView } from './tool';
import { createTarget, type TargetView } from './targets';

type Img = Phaser.GameObjects.Image;
type Layer = Phaser.GameObjects.RenderTexture;

/** Kroky mytí: houbička → opláchnout → utřít → pověsit. */
export type WashStage = 'scrub' | 'rinse' | 'dry' | 'store' | 'done';

/**
 * `wash`: pánev se umyje celá, krok za krokem.
 *  1. houbičkou vydrhnout zaschlé jídlo (stejně jako `scrub`),
 *  2. v pánvi zůstane pěna s bylinkami → pánev se táhne do dřezu, z kohoutku teče voda a spláchne je,
 *  3. pánev se vrátí mokrá (kapky) → utěrkou z háčku ji utřít,
 *  4. čistou pánev pověsit na háček (na zdi je její obrys).
 * Každý krok má vlastní větu (`hintVoice`), ručička nápovědy ukazuje vždy ten, který je na řadě.
 */
export class WashTask extends ScrubTask<WashTaskDef> {
  static readonly RINSE_MS = 1700;
  stage: WashStage = 'scrub';
  private towel!: ToolView;
  private hook!: TargetView;
  private water!: Img;
  private sinkGlow!: Phaser.GameObjects.Graphics;
  /** pánev je nad dřezem (dřez se žlutě ohraničí) */
  private overSink = false;
  /** vrstva, která jezdí s pánví (pěna s bylinkami, pak kapky) */
  private layer: Layer | null = null;
  /** utírá utěrka (ne houbička, která zrovna dojíždí v ruce) */
  private wiping = false;
  /** pánev je v dřezu a oplachuje se */
  private busy = false;
  private home = { x: 0, y: 0 };

  create(): void {
    super.create();
    const { scene } = this;
    const o = this.def.object;
    this.home = { x: o.x, y: o.y };
    this.object.setName(o.sprite);

    // háček na zdi s obrysem pánve, utěrka visí vedle
    this.hook = createTarget(scene, this.def.store.target);
    this.towel = new ToolView(scene, this.def.dry.tool, {
      onActivity: () => this.events.onActivity(),
      onMove: (x, y) => this.wipe(x, y),
    });

    const { spout } = this.def.rinse;
    this.water = scene.add.image(spout.x, spout.y, 'water').setOrigin(0.5, 0).setDepth(62).setScale(1, 0).setVisible(false);
    this.sinkGlow = scene.add.graphics().setDepth(14);

    // pánev jde sebrat až po houbičce (opláchnout, pověsit)
    this.object.setInteractive({ draggable: true, useHandCursor: true });
    this.object.disableInteractive();
    this.bindPanDrag();

    scene.events.on(Phaser.Scenes.Events.UPDATE, this.syncLayer, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.syncLayer, this);
    });
  }

  /** Pěna / kapky jezdí s pánví (tažení, oplach v dřezu, pulzování nápovědy). */
  private syncLayer(): void {
    const l = this.layer;
    if (!l || !l.active) return;
    const p = this.object;
    const { w, h } = this.def.object;
    l.setScale(p.scaleX, p.scaleY)
      .setPosition(p.x - (w / 2) * p.scaleX, p.y - (h / 2) * p.scaleY)
      .setDepth(p.depth + 1);
  }

  /** Nová vrstva přes pánev s fleky `key`; vrací ji i mřížku, která měří, kolik zmizelo. */
  private makeLayer(key: string, spots: number): { rt: Layer; grid: CoverageGrid } {
    const o = this.def.object;
    const rt = this.scene.add.renderTexture(o.x - o.w / 2, o.y - o.h / 2, o.w, o.h).setOrigin(0, 0).setDepth(16);
    const grid = new CoverageGrid(o.w, o.h, 8);
    this.stampSpots(rt, grid, key, spots, 0.7);
    return { rt, grid };
  }

  // ---------- kroky ----------

  /** Houbička smí drhnout jen jídlo, utěrka jen kapky. */
  protected scrubAt(x: number, y: number): void {
    if (this.wiping ? this.stage !== 'dry' : this.stage !== 'scrub') return;
    super.scrubAt(x, y);
  }

  protected workSound(): SampleId | undefined {
    return this.wiping ? this.def.sound?.wipe : super.workSound();
  }

  private wipe(x: number, y: number): void {
    if (this.stage !== 'dry') return;
    this.wiping = true;
    this.scrubAt(x, y);
    this.wiping = false;
  }

  /** Vrstva špíny je pryč: houbička → oplach, utěrka → pověsit. */
  protected finish(): void {
    if (this.stage === 'scrub') this.toRinse();
    else if (this.stage === 'dry') this.toStore();
  }

  /** Jídlo je pryč, v pánvi zůstala pěna s bylinkami. Pánev jde sebrat a dát pod kohoutek. */
  private toRinse(): void {
    const { scene } = this;
    this.stage = 'rinse';
    this.tool?.finish();
    this.dirt.disableInteractive();
    scene.tweens.add({ targets: this.dirt, alpha: 0, duration: 500 });
    const { rt } = this.makeLayer('herbs', this.def.rinse.spots ?? 7);
    rt.setAlpha(0);
    scene.tweens.add({ targets: rt, alpha: 1, duration: 400 });
    this.layer = rt;
    const c = this.panCenter();
    bubbles(scene, c.x, c.y, 10, 70);
    sparkleBurst(scene, c.x, c.y, 10);
    sfx.correct();
    speak(this.def.rinse.voice);
    this.object.setInteractive();
    this.hop(this.object);
    this.events.onActivity();
  }

  /** Pánev je v dřezu: teče voda, pěna s bylinkami se spláchne, pánev se vrátí mokrá. */
  private rinse(): void {
    const { scene } = this;
    const { spout, sink } = this.def.rinse;
    const o = this.def.object;
    const area = o.area ?? { cx: 0.35, cy: 0.5 };
    this.busy = true;
    this.object.disableInteractive();
    this.sinkGlow.clear();
    this.clank(0.6);
    // vnitřek pánve přesně pod kohoutek
    const x = spout.x - (area.cx - 0.5) * o.w;
    const y = sink.y - (area.cy - 0.5) * o.h;
    scene.tweens.add({ targets: this.object, x, y, scale: 1, angle: 0, duration: 260, ease: 'Sine.easeOut' });
    scene.time.delayedCall(260, () => {
      if (this.stage !== 'rinse') return;
      const fall = Math.max(20, sink.y - spout.y);
      this.water.setVisible(true).setScale(1, 0);
      scene.tweens.add({ targets: this.water, scaleY: fall / this.water.height, duration: 180, ease: 'Sine.easeIn' });
      scene.tweens.add({ targets: this.water, scaleX: 0.85, duration: 120, yoyo: true, repeat: -1 });
      if (this.def.sound?.rinse) playSample(this.def.sound.rinse, { seconds: WashTask.RINSE_MS / 1000 });
      else sfx.wash(WashTask.RINSE_MS / 1000);
      if (this.layer) scene.tweens.add({ targets: this.layer, alpha: 0, duration: WashTask.RINSE_MS * 0.8, delay: 200 });
      const timer = scene.time.addEvent({
        delay: 130,
        repeat: Math.floor(WashTask.RINSE_MS / 130) - 1,
        callback: () => {
          const c = this.panCenter();
          bubbles(scene, c.x + (Math.random() - 0.5) * 60, c.y, 2, 30);
          this.leaf(c.x, c.y);
        },
      });
      scene.time.delayedCall(WashTask.RINSE_MS, () => {
        timer.remove();
        if (this.stage !== 'rinse') return;
        scene.tweens.killTweensOf(this.water);
        scene.tweens.add({
          targets: this.water,
          scaleY: 0,
          duration: 160,
          onComplete: () => this.water.setVisible(false).setScale(1, 0),
        });
        this.toDry();
      });
    });
  }

  /** Lísteček bylinky odplave z pánve. */
  private leaf(x: number, y: number): void {
    const frames = ['h0', 'h1', 'h2'];
    const img = this.scene.add
      .image(x + (Math.random() - 0.5) * 70, y, 'herbs', frames[Math.floor(Math.random() * 3)])
      .setDepth(63)
      .setScale(0.35)
      .setAngle(Math.random() * 360);
    this.scene.tweens.add({
      targets: img,
      x: img.x + (Math.random() - 0.5) * 90,
      y: y + 20 + Math.random() * 20,
      alpha: 0,
      angle: img.angle + 120,
      duration: 700,
      ease: 'Sine.easeOut',
      onComplete: () => img.destroy(),
    });
  }

  /** Opláchnutá pánev se vrátí na linku mokrá: kapky utře utěrka. */
  private toDry(): void {
    const { scene } = this;
    this.layer?.destroy();
    const { rt, grid } = this.makeLayer('drops', this.def.dry.spots ?? 10);
    this.dirt = rt;
    this.grid = grid;
    this.layer = rt;
    this.stage = 'dry';
    // prstem na kapky: nic se neutře, utěrka poskočí ("vezmi mě")
    rt.setInteractive();
    rt.on('pointerdown', () => {
      if (this.stage !== 'dry' || this.towel.inHand) return;
      this.events.onActivity();
      this.towel.nudge();
    });
    scene.tweens.add({
      targets: this.object,
      x: this.home.x,
      y: this.home.y,
      duration: 380,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.object.setDepth(15);
        this.busy = false;
        if (this.stage !== 'dry') return;
        speak(this.def.dry.voice);
        this.towel.nudge();
        this.events.onActivity();
      },
    });
  }

  /** Utřeno: pánev se usměje a jde pověsit na háček. */
  private toStore(): void {
    const { scene } = this;
    this.stage = 'store';
    this.towel.finish();
    this.dirt.disableInteractive();
    const layer = this.layer;
    this.layer = null;
    if (layer) scene.tweens.add({ targets: layer, alpha: 0, duration: 400, onComplete: () => layer.destroy() });
    const clean = `${this.def.object.sprite}_clean`;
    if (scene.textures.exists(clean)) this.object.setTexture(clean);
    const c = this.panCenter();
    sparkleBurst(scene, c.x, c.y, 16);
    sfx.correct();
    speak(this.def.store.voice);
    this.object.setInteractive();
    this.hop(this.object);
    const t = this.def.store.target;
    sparkleBurst(scene, t.x, t.y, 10);
    this.events.onActivity();
  }

  /** Pověsit na háček: pánev se otočí rukojetí nahoru (textura `<sprite>_hang`). */
  private hang(): void {
    this.stage = 'done';
    this.busy = false;
    const hangKey = `${this.def.object.sprite}_hang`;
    if (this.scene.textures.exists(hangKey)) this.object.setTexture(hangKey);
    this.object.disableInteractive().setScale(1).setAngle(0);
    this.hook.accept(this.object, this.def.store.target.id);
    this.clank();
    this.complete();
  }

  /** Pánev dosedne (na háček, do dřezu): cinkne a tišeji po ní zazní „správně“. */
  private clank(level = 1): void {
    const place = this.def.sound?.place;
    if (place) playSample(place, { level });
    sfx.correct(place ? 0.8 : 1, place ? 0.12 : 0);
  }

  // ---------- tažení pánve ----------

  private bindPanDrag(): void {
    const p = this.object;
    const { sink } = this.def.rinse;
    const overSink = (x: number, y: number) => Math.abs(x - sink.x) <= sink.w / 2 && Math.abs(y - sink.y) <= sink.h / 2;
    p.on('dragstart', () => {
      this.events.onActivity();
      this.scene.tweens.killTweensOf(p);
      p.setDepth(60).setScale(1.08).setAngle(0);
      if (this.def.sound?.pick) playSample(this.def.sound.pick);
      else sfx.pick();
    });
    p.on('drag', (_ptr: Phaser.Input.Pointer, x: number, y: number) => {
      p.setPosition(x, y);
      this.events.onActivity();
      if (this.stage === 'rinse') this.glowSink(overSink(x, y));
      if (this.stage === 'store') this.hook.hover(this.hook.contains(x, y));
    });
    p.on('dragend', () => {
      this.events.onActivity();
      this.glowSink(false);
      this.hook.hover(false);
      if (this.stage === 'rinse' && overSink(p.x, p.y)) this.rinse();
      else if (this.stage === 'store' && this.hook.contains(p.x, p.y)) this.hang();
      else this.returnPan();
    });
  }

  private glowSink(on: boolean): void {
    if (on) outlineRect(this.sinkGlow, this.def.rinse.sink);
    else this.sinkGlow.clear();
    this.overSink = on;
  }

  private returnPan(): void {
    sfx.neutral();
    this.scene.tweens.add({
      targets: this.object,
      x: this.home.x,
      y: this.home.y,
      scale: 1,
      duration: 420,
      ease: 'Back.easeOut',
      onComplete: () => this.object.setDepth(15),
    });
  }

  private hop(img: Img): void {
    const y = img.y;
    this.scene.tweens.add({ targets: img, y: y - 14, duration: 170, yoyo: true, repeat: 1, delay: 250, ease: 'Sine.easeOut' });
  }

  /** Střed vnitřku pánve (kde je špína), tam míří efekty a nápověda. */
  private panCenter(): { x: number; y: number } {
    const o = this.def.object;
    const area = o.area ?? { cx: 0.35, cy: 0.5 };
    return { x: this.object.x + (area.cx - 0.5) * o.w, y: this.object.y + (area.cy - 0.5) * o.h };
  }

  // ---------- nápověda, ladění ----------

  hintVoice(): Voice {
    switch (this.stage) {
      case 'rinse':
        return this.def.rinse.voice;
      case 'dry':
        return this.def.dry.voice;
      case 'store':
        return this.def.store.voice;
      default:
        return this.def.voice;
    }
  }

  getHint(): Hint | null {
    if (this.busy || this.done) return null;
    const from = { x: this.object.x, y: this.object.y };
    switch (this.stage) {
      case 'scrub':
        return super.getHint();
      case 'rinse':
        return { from, to: { x: this.def.rinse.sink.x, y: this.def.rinse.sink.y }, target: this.object };
      case 'dry': {
        const spot = this.grid.findDirtySpot();
        const to = spot ? { x: this.dirt.x + spot.x, y: this.dirt.y + spot.y } : this.panCenter();
        return { from: { x: this.towel.img.x, y: this.towel.img.y }, to, target: this.towel.img };
      }
      case 'store': {
        const t = this.def.store.target;
        const slot = t.slots?.[0] ?? t;
        return { from, to: { x: slot.x, y: slot.y }, target: this.object };
      }
      default:
        return null;
    }
  }

  /** Rovnou pověšená, umytá a utřená pánev (ladění, testy, obnovení uklizené kuchyně). */
  forceComplete(): void {
    if (this.done) return;
    const { scene } = this;
    scene.tweens.killTweensOf(this.object);
    scene.tweens.killTweensOf(this.water);
    this.water.setVisible(false);
    this.sinkGlow.clear();
    this.layer?.destroy();
    this.layer = null;
    this.dirt.setAlpha(0).disableInteractive();
    this.tool?.finish();
    this.towel.finish();
    this.hang();
  }

  describe(): Record<string, unknown> {
    const t = this.def.store.target;
    const slot = t.slots?.[0] ?? t;
    return {
      ...super.describe(),
      type: 'wash',
      stage: this.stage,
      busy: this.busy,
      pan: { x: this.object.x, y: this.object.y, texture: this.object.texture.key },
      sink: { x: this.def.rinse.sink.x, y: this.def.rinse.sink.y },
      hook: { x: slot.x, y: slot.y },
      outlined: [...(this.overSink ? ['sink'] : []), ...(this.hook.outlined ? [t.id] : [])],
      towel: { x: this.def.dry.tool.x, y: this.def.dry.tool.y },
    };
  }
}
