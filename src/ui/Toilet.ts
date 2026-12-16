import Phaser from 'phaser';
import { BATHROOM, TOILET_BOWL } from '../art/bathroom';
import { sfx } from '../core/audio';
import { bubbles, sparkleBurst } from './effects';

/** Úkol štětkou (vydrhnout záchod) a místo s gelem z úkolu před ním (v `bathroom.json`). */
const BRUSH_TASK = 'toilet_brush';
const GEL_SPOT = 'toilet_gel';

/**
 * Záchod v koupelně: na ťuknutí se spláchne. Tlačítko se zmáčkne, voda zašumí, v míse
 * se zatočí vír a vyletí bublinky. Po vydrhnutí štětkou se spláchne sám a odplaví modrý gel.
 * `x`, `y` = střed obrázku.
 */
export class Toilet {
  private busy = false;
  /** Kolikrát se spláchlo (testy). */
  flushed = 0;
  private readonly img: Phaser.GameObjects.Image;
  private readonly button: Phaser.GameObjects.Image;
  private readonly swirl: Phaser.GameObjects.Image;
  private readonly swirlBox: Phaser.GameObjects.Container;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    const T = BATHROOM.toilet;
    this.img = scene.add.image(x, y + T.h / 2, 'toilet').setDepth(3).setOrigin(0.5, 1);
    this.button = scene.add.image(x, y - T.h / 2 + 13, 'toilet_button').setDepth(3.1);
    // vír ve vodě: kruh zploštěný do mísy (kontejner zplošťuje, obrázek uvnitř se točí)
    const top = y - T.h / 2;
    this.swirl = scene.add.image(0, 0, 'toilet_swirl');
    this.swirlBox = scene.add
      .container(x, top + TOILET_BOWL.hole.cy + 2, [this.swirl])
      .setScale(1.3, 0.42)
      .setDepth(16.8)
      .setAlpha(0);
    const zone = scene.add.zone(x, y, T.w, T.h).setInteractive({ useHandCursor: true }).setName('toilet');
    zone.on('pointerdown', () => this.flush());
    const onDone = (id: string, quiet: boolean) => {
      if (id === BRUSH_TASK) this.washAway(quiet);
    };
    scene.events.on('task-done', onDone);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off('task-done', onDone));
  }

  /** Po vydrhnutí: spláchne se sám a voda odnese gel. */
  private washAway(quiet: boolean): void {
    const gel = this.scene.children.list.filter((o) => o.name === GEL_SPOT || o.name === `${GEL_SPOT}_done`);
    for (const g of gel) (g as Phaser.GameObjects.Image).disableInteractive();
    if (quiet) {
      for (const g of gel) (g as Phaser.GameObjects.Image).setVisible(false);
      return;
    }
    this.scene.time.delayedCall(500, () => {
      this.flush(true);
      this.scene.tweens.add({ targets: gel, alpha: 0, duration: 900, delay: 300 });
    });
  }

  flush(force = false): void {
    if (this.busy && !force) return;
    this.busy = true;
    this.flushed++;
    const { scene, button, swirl, swirlBox } = this;
    sfx.tap();
    const by = this.img.y - BATHROOM.toilet.h + 13;
    scene.tweens.killTweensOf(button);
    button.setY(by).setScale(1);
    scene.tweens.add({ targets: button, y: by + 4, scaleX: 0.9, duration: 100, yoyo: true, hold: 200 });
    scene.time.delayedCall(200, () => sfx.wash(1.3));
    // vír se roztočí a zase ztratí
    scene.tweens.killTweensOf([swirl, swirlBox]);
    swirl.setAngle(0);
    swirlBox.setAlpha(0);
    scene.tweens.add({ targets: swirl, angle: 720, duration: 1500, delay: 200, ease: 'Sine.easeIn' });
    scene.tweens.add({ targets: swirlBox, alpha: 1, duration: 250, delay: 200, yoyo: true, hold: 900 });
    const bowl = { x: this.img.x, y: this.img.y - BATHROOM.toilet.h + TOILET_BOWL.pool.cy };
    const timer = scene.time.addEvent({
      delay: 120,
      repeat: 8,
      startAt: 0,
      callback: () => bubbles(scene, bowl.x + (Math.random() - 0.5) * 80, bowl.y, 3, 24),
    });
    scene.time.delayedCall(1700, () => {
      timer.remove();
      sparkleBurst(scene, bowl.x, bowl.y - 10, 8, 'blue');
      this.busy = false;
    });
  }
}
