import Phaser from 'phaser';
import type { Hint } from '../tasks/Task';

/** Ukazující ručička + pulzování předmětu, když dítě neví, co dál. */
export class HintHand {
  private hand: Phaser.GameObjects.Image;
  private tweens: Phaser.Tweens.BaseTween[] = [];
  private pulsed: { obj: Phaser.GameObjects.Components.Transform; scale: number } | null = null;
  active = false;

  constructor(private readonly scene: Phaser.Scene) {
    // Ručička ukazuje bříškem prstu (horní okraj obrázku) na bod.
    this.hand = scene.add.image(0, 0, 'hand').setOrigin(0.47, 0.02).setDepth(400).setVisible(false);
  }

  show(hint: Hint): void {
    this.hide();
    this.active = true;
    const { from, to } = hint;
    this.hand.setPosition(from.x, from.y).setAlpha(0).setVisible(true);

    if (hint.target) {
      const obj = hint.target;
      this.pulsed = { obj, scale: obj.scale };
      this.tweens.push(
        this.scene.tweens.add({ targets: obj, scale: obj.scale * 1.15, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      );
    }

    if (to) {
      // tahni odsud tam, znovu a znovu
      this.tweens.push(
        this.scene.tweens.chain({
          targets: this.hand,
          loop: -1,
          tweens: [
            { alpha: 1, duration: 250 },
            { x: to.x, y: to.y, duration: 1100, ease: 'Sine.easeInOut' },
            { alpha: 0, duration: 250 },
            { x: from.x, y: from.y, duration: 10 },
            { alpha: 0, duration: 500 },
          ],
        }),
      );
    } else if (hint.wiggle) {
      this.hand.setAlpha(1);
      this.tweens.push(
        this.scene.tweens.add({ targets: this.hand, x: from.x + 50, duration: 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      );
    } else {
      this.hand.setAlpha(1);
      this.tweens.push(
        this.scene.tweens.add({ targets: this.hand, y: from.y + 20, duration: 400, yoyo: true, repeat: -1 }),
      );
    }
  }

  hide(): void {
    // stop(), ne remove(): TweenChain.remove(x) odebírá dílčí tween, ne celý řetěz.
    for (const t of this.tweens) t.stop();
    this.tweens = [];
    if (this.pulsed) {
      this.pulsed.obj.setScale(this.pulsed.scale);
      this.pulsed = null;
    }
    this.hand.setVisible(false);
    this.active = false;
  }
}
