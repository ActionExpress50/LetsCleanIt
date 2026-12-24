import Phaser from 'phaser';
import type { FlattenTaskDef } from '../data/types';
import { playSample, sfx } from '../core/audio';
import { MIN_TOUCH } from '../core/validate';
import { Task, type Hint } from './Task';
import { sparkleBurst } from '../ui/effects';

/** Od jakého natažení (0–1) se kraj po puštění narovná sám. Méně = vrátí se zpátky. */
const SNAP = 0.35;

/**
 * `flatten`: shrnutý kraj koberce. Přeložený kus (`flap`, rubem nahoru) leží vlevo od
 * přehybu a tam, odkud se přeložil, je vidět podlaha (`under`). Dítě kus chytí a táhne
 * doprava: v první půlce tahu se kus zvedá a zužuje k přehybu, ve druhé se koberec
 * rozvíjí od přehybu ke kraji (podlaha mizí). Po puštění za třetinou se dorovná sám.
 */
export class FlattenTask extends Task<FlattenTaskDef> {
  private flap!: Phaser.GameObjects.Image;
  private under!: Phaser.GameObjects.Image;
  /** 0 = shrnutý, 1 = narovnaný */
  private progress = 0;
  private dragging = false;
  private startX = 0;
  private lastSound = 0;

  create(): void {
    const { flap: f, under } = this.def;
    // nad kobercem (2) a jeho špínou (3), pod hračkami (20) a nástroji
    this.under = this.scene.add.image(f.x, f.y, under).setOrigin(0, 0.5).setDepth(4);
    this.flap = this.scene.add.image(f.x, f.y, f.sprite).setDepth(5).setName(f.sprite);
    // přehyb je `overhang` px před pravým krajem obrázku (oblý ohyb přečnívá přes osu)
    const over = this.def.overhang ?? 0;
    this.flap.setOrigin((this.flap.width - over) / this.flap.width, 0.5);

    const img = this.flap;
    const w = Math.max(img.width, MIN_TOUCH + 20);
    const h = Math.max(img.height, MIN_TOUCH + 20);
    img.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(img.width - over - w, (img.height - h) / 2, w + over, h),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      draggable: true,
      useHandCursor: true,
    });
    img.on('dragstart', (p: Phaser.Input.Pointer) => {
      if (this.done) return;
      this.dragging = true;
      this.startX = p.x - this.progress * this.def.pull;
      this.scene.tweens.killTweensOf(this);
      this.events.onActivity();
      sfx.pick();
    });
    img.on('drag', (p: Phaser.Input.Pointer) => {
      if (this.done || !this.dragging) return;
      this.events.onActivity();
      this.render(Phaser.Math.Clamp((p.x - this.startX) / this.def.pull, 0, 1));
      if (this.def.sound?.work) playSample(this.def.sound.work);
      const now = this.scene.time.now;
      if (!this.def.sound?.work && now - this.lastSound > 160) {
        this.lastSound = now;
        sfx.scrub();
      }
    });
    img.on('dragend', () => {
      if (this.done || !this.dragging) return;
      this.dragging = false;
      this.events.onActivity();
      if (this.progress >= SNAP) this.finish();
      else this.springBack();
    });
    // ťuknutí bez tahu: kraj se nadzvedne ("chyť mě a táhni")
    img.on('pointerup', () => {
      if (!this.done && !this.dragging && this.progress === 0) this.nudgeLeftovers();
    });
  }

  /** Vykreslí stav natažení: nejdřív se přeložený kus zvedá, pak se koberec rozvíjí ke kraji. */
  private render(p: number): void {
    this.progress = p;
    if (p <= 0.5) {
      this.flap.setVisible(true).setScale(Math.max(0.02, 1 - 2 * p), 1);
      this.under.setCrop();
    } else {
      this.flap.setVisible(false);
      const cut = Math.min(this.under.width, (2 * p - 1) * this.under.width);
      this.under.setCrop(cut, 0, this.under.width - cut, this.under.height);
    }
  }

  private springBack(): void {
    sfx.neutral();
    this.scene.tweens.addCounter({
      from: this.progress,
      to: 0,
      duration: 280,
      ease: 'Back.easeOut',
      onUpdate: (t) => this.render(Math.max(0, t.getValue() ?? 0)),
    });
  }

  private finish(animate = true): void {
    if (this.done) return;
    this.flap.disableInteractive();
    const end = () => {
      this.render(1);
      this.flap.setVisible(false);
      this.under.setVisible(false);
    };
    if (animate) {
      this.scene.tweens.addCounter({
        from: this.progress,
        to: 1,
        duration: Math.round(320 * (1 - this.progress)) + 60,
        ease: 'Sine.easeOut',
        onUpdate: (t) => this.render(t.getValue() ?? 1),
        onComplete: () => {
          end();
          const { x, y } = this.def.flap;
          sparkleBurst(this.scene, x + this.under.width / 2, y, 12);
          sparkleBurst(this.scene, x - this.flap.width / 2, y, 8);
        },
      });
      const place = this.def.sound?.place;
      if (place) playSample(place);
      sfx.correct(place ? 0.8 : 1, place ? 0.12 : 0);
    } else {
      end();
    }
    this.complete();
  }

  nudgeLeftovers(): void {
    if (this.done || this.dragging || this.scene.tweens.isTweening(this.flap)) return;
    // kraj se kousek nadzvedne a zase lehne
    this.scene.tweens.add({ targets: this.flap, scaleX: 0.75, duration: 160, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
  }

  getHint(): Hint | null {
    if (this.done) return null;
    const { x, y } = this.def.flap;
    return {
      from: { x: x - (this.flap.width - (this.def.overhang ?? 0)) / 2, y },
      to: { x: x + this.def.pull * 0.8, y },
      target: this.flap,
    };
  }

  forceComplete(): void {
    this.finish(false);
  }

  describe(): Record<string, unknown> {
    const { x, y } = this.def.flap;
    return {
      type: 'flatten',
      done: this.done,
      progress: this.progress,
      // kde kraj chytit a kam ho dotáhnout
      from: { x: x - (this.flap.width - (this.def.overhang ?? 0)) / 2, y },
      to: { x: x + this.def.pull, y },
    };
  }
}
