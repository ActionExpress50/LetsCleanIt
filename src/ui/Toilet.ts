import Phaser from 'phaser';
import { BATHROOM } from '../art/bathroom';
import { sfx } from '../core/audio';
import { bubbles, sparkleBurst } from './effects';

/**
 * Záchod v koupelně: na ťuknutí se spláchne. Tlačítko se zmáčkne, voda zašumí,
 * záchod se zavrtí a z mísy vyletí bublinky. `x`, `y` = střed obrázku.
 */
export class Toilet {
  private busy = false;
  /** Kolikrát se spláchlo (testy). */
  flushed = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    const T = BATHROOM.toilet;
    const img = scene.add.image(x, y, 'toilet').setDepth(3).setOrigin(0.5, 1);
    img.setY(y + T.h / 2);
    const button = scene.add.image(x, y - T.h / 2 + 13, 'toilet_button').setDepth(3.1);
    const zone = scene.add.zone(x, y, T.w, T.h).setInteractive({ useHandCursor: true }).setName('toilet');
    zone.on('pointerdown', () => this.flush(img, button));
  }

  private flush(img: Phaser.GameObjects.Image, button: Phaser.GameObjects.Image): void {
    if (this.busy) return;
    this.busy = true;
    this.flushed++;
    const { scene } = this;
    sfx.tap();
    const by = button.y;
    scene.tweens.add({ targets: button, y: by + 4, scaleX: 0.9, duration: 100, yoyo: true, hold: 200 });
    scene.time.delayedCall(200, () => sfx.wash(1.3));
    // záchod se zavrtí (kolem spodku, ať "stojí" na zemi)
    scene.tweens.add({ targets: img, angle: { from: -3, to: 3 }, duration: 90, yoyo: true, repeat: 5, delay: 200, onComplete: () => img.setAngle(0) });
    const bowl = { x: img.x, y: img.y - BATHROOM.toilet.h + 108 };
    const timer = scene.time.addEvent({
      delay: 120,
      repeat: 8,
      startAt: 0,
      callback: () => bubbles(scene, bowl.x + (Math.random() - 0.5) * 80, bowl.y, 3, 24),
    });
    scene.time.delayedCall(1500, () => {
      timer.remove();
      sparkleBurst(scene, bowl.x, bowl.y - 10, 8, 'blue');
      this.busy = false;
    });
  }
}
