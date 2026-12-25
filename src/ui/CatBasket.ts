import Phaser from 'phaser';
import { playSample } from '../core/audio';

/**
 * Kočička v košíku v prádelně. Spí stočená do klubíčka a občas jí z hlavy vyletí „z“.
 * Na ťuknutí se probudí, posadí, mňoukne a pošle srdíčka; po chvíli zase usne.
 * `x`, `y` = střed obrázku.
 */
export class CatBasket {
  private awake = false;
  private readonly img: Phaser.GameObjects.Image;
  private sleepTimer: Phaser.Time.TimerEvent | null = null;
  /** Kolikrát se kočička probudila (testy). */
  woke = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    this.img = scene.add.image(x, y, 'cat_basket').setDepth(3);
    const zone = scene.add.zone(x, y, 170, 130).setInteractive({ useHandCursor: true }).setName('cat_basket');
    zone.on('pointerdown', () => this.wake());
    // spinká: dech (košík se maličko nadechne) a občas „zzz“
    scene.tweens.add({ targets: this.img, scaleY: 1.02, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.time.addEvent({ delay: 2200, loop: true, callback: () => !this.awake && this.zzz() });
  }

  private zzz(): void {
    const { scene } = this;
    const z = scene.add.image(this.img.x - 30, this.img.y - 30, 'cat_zzz').setDepth(3.5).setScale(0.4).setAlpha(0.9);
    scene.tweens.add({
      targets: z,
      x: z.x - 30,
      y: z.y - 70,
      scale: 0.9,
      alpha: 0,
      duration: 1800,
      ease: 'Sine.easeOut',
      onComplete: () => z.destroy(),
    });
  }

  wake(): void {
    const { scene } = this;
    this.sleepTimer?.remove();
    this.woke++;
    playSample('meow');
    if (!this.awake) {
      this.awake = true;
      this.img.setTexture('cat_basket_awake');
      scene.tweens.add({ targets: this.img, y: this.img.y - 8, duration: 120, yoyo: true, ease: 'Sine.easeOut' });
    }
    for (let i = 0; i < 3; i++) {
      const h = scene.add.image(this.img.x + (i - 1) * 26, this.img.y - 50, 'cat_heart').setDepth(3.5).setScale(0.3);
      scene.tweens.add({
        targets: h,
        y: h.y - 80 - i * 14,
        x: h.x + (i - 1) * 16,
        scale: 0.8,
        alpha: 0,
        delay: i * 120,
        duration: 1300,
        ease: 'Sine.easeOut',
        onComplete: () => h.destroy(),
      });
    }
    this.sleepTimer = scene.time.delayedCall(3500, () => {
      this.awake = false;
      this.img.setTexture('cat_basket');
    });
  }
}
