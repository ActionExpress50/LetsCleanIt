import Phaser from 'phaser';
import type { DragItem, DragTaskDef } from '../data/types';
import { sfx } from '../core/audio';
import { jitter } from '../core/random';
import { MIN_TOUCH } from '../core/validate';
import { Task, type Hint } from './Task';
import { createTarget, type TargetView } from './targets';

interface ItemState {
  def: DragItem;
  img: Phaser.GameObjects.Image;
  /** měkký stín pod předmětem; při tažení se oddálí, ať je vidět, že předmět "letí" */
  shadow: Phaser.GameObjects.Image;
  home: { x: number; y: number };
  placed: boolean;
  dragging: boolean;
}


const HIT_PADDING = 20;

/**
 * `drag` i `sort`: předměty se přetahují na cíl, kam patří.
 * Špatně položený předmět se jemně vrátí na místo – žádný trest.
 */
export class DragTask extends Task<DragTaskDef> {
  private items: ItemState[] = [];
  private targets: TargetView[] = [];

  create(): void {
    for (const t of this.def.targets) this.targets.push(createTarget(this.scene, t));

    for (const item of this.def.items) {
      const home = jitter(item.x, item.y, 16, this.rng);
      const img = this.scene.add.image(home.x, home.y, item.sprite).setDepth(20);
      img.setAngle((this.rng() - 0.5) * 24);
      // Dotyková plocha aspoň MIN_TOUCH + rezerva, i když je obrázek menší (vidlička).
      const w = Math.max(img.width, MIN_TOUCH) + HIT_PADDING;
      const h = Math.max(img.height, MIN_TOUCH) + HIT_PADDING;
      img.setInteractive({
        hitArea: new Phaser.Geom.Rectangle((img.width - w) / 2, (img.height - h) / 2, w, h),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        draggable: true,
        useHandCursor: true,
      });
      const shadow = this.scene.add.image(home.x, home.y, 'shadow').setDepth(19);
      const state: ItemState = { def: item, img, shadow, home, placed: false, dragging: false };
      this.items.push(state);
      this.bindDrag(state);
    }

    this.scene.events.on(Phaser.Scenes.Events.UPDATE, this.syncShadows, this);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.syncShadows, this);
    });
  }

  /** Stíny sledují předměty (i během animací a pulzování nápovědy). */
  private syncShadows(): void {
    for (const s of this.items) {
      const { img, shadow } = s;
      if (s.placed) {
        shadow.setVisible(false);
        continue;
      }
      const lift = s.dragging ? 1 : 0;
      const w = img.displayWidth * (lift ? 0.75 : 0.95);
      shadow
        .setVisible(true)
        .setDepth(img.depth - 1)
        .setPosition(img.x + lift * 12, img.y + img.displayHeight * 0.42 + lift * 34)
        .setScale(w / shadow.width, (w / shadow.width) * 0.9)
        .setAlpha(lift ? 0.4 : 0.75);
    }
  }

  private bindDrag(s: ItemState): void {
    const { img } = s;
    img.on('dragstart', () => {
      this.events.onActivity();
      this.scene.tweens.killTweensOf(img);
      s.dragging = true;
      img.setDepth(100).setScale(1.15).setAngle(0);
      sfx.pick();
    });
    img.on('drag', (_p: Phaser.Input.Pointer, x: number, y: number) => {
      img.setPosition(x, y);
      this.events.onActivity();
      const under = this.targetUnder(img.x, img.y);
      for (const t of this.targets) t.hover(under === t);
    });
    img.on('dragend', () => {
      s.dragging = false;
      this.events.onActivity();
      const target = this.targetUnder(img.x, img.y);
      const ok = target && target.def.id === s.def.target;
      // Správný cíl si víko / animaci dořeší sám v accept(), ostatní se "uklidní".
      for (const t of this.targets) if (!ok || t !== target) t.hover(false);
      if (ok) this.place(s, target);
      else this.returnHome(s);
    });
  }

  private targetUnder(x: number, y: number): TargetView | undefined {
    return this.targets.find((t) => {
      const { x: tx, y: ty, w, h } = t.def;
      return Math.abs(x - tx) <= w / 2 && Math.abs(y - ty) <= h / 2;
    });
  }

  private place(s: ItemState, target: TargetView): void {
    s.placed = true;
    s.img.disableInteractive();
    sfx.correct();
    target.accept(s.img);
    if (this.items.every((i) => i.placed)) {
      // Závěrečná animace cílů (myčka se zavře a pustí) – oslava místnosti na ni počká.
      this.finishMs = Math.max(0, ...this.targets.map((t) => t.finish()));
      this.complete();
    }
  }

  private returnHome(s: ItemState): void {
    sfx.neutral();
    this.scene.tweens.add({
      targets: s.img,
      x: s.home.x,
      y: s.home.y,
      scale: 1,
      duration: 420,
      ease: 'Back.easeOut',
      onComplete: () => s.img.setDepth(20),
    });
  }

  getHint(): Hint | null {
    const next = this.items.find((i) => !i.placed);
    if (!next) return null;
    const target = this.targets.find((t) => t.def.id === next.def.target)!;
    return { from: { x: next.img.x, y: next.img.y }, to: { x: target.def.x, y: target.def.y }, target: next.img };
  }

  forceComplete(): void {
    for (const s of this.items) {
      if (s.placed) continue;
      const target = this.targets.find((t) => t.def.id === s.def.target)!;
      this.place(s, target);
    }
  }

  describe(): Record<string, unknown> {
    return {
      type: this.def.type,
      done: this.done,
      finishMs: this.finishMs,
      items: this.items.map((s) => ({
        id: s.def.id,
        x: s.img.x,
        y: s.img.y,
        target: s.def.target,
        placed: s.placed,
        visible: s.img.visible,
      })),
      targets: this.targets.map((t) => ({ id: t.def.id, x: t.def.x, y: t.def.y })),
    };
  }
}
