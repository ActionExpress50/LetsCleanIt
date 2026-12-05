import Phaser from 'phaser';
import { DESIGN_W } from '../core/validate';

/** Mraky, které pomalu plují oblohou a za okrajem se vrátí na začátek. [x, y, měřítko] */
export function driftingClouds(scene: Phaser.Scene, clouds: [number, number, number][]): void {
  for (const [x, y, s] of clouds) {
    const c = scene.add.image(x, y, 'cloud').setScale(s).setAlpha(0.95);
    const speed = 9 + s * 8; // px za sekundu, bližší (větší) mraky rychleji
    const margin = 140 * s;
    const run = (from: number) => {
      c.x = from;
      scene.tweens.add({
        targets: c,
        x: DESIGN_W + margin,
        duration: ((DESIGN_W + margin - from) / speed) * 1000,
        onComplete: () => run(-margin),
      });
    };
    run(x);
  }
}

/** Pomocníček: pohupuje se, mrká, občas zamává. */
export function mascotIdle(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Image {
  const m = scene.add.image(x, y, 'mascot').setOrigin(0.5, 0.95);
  scene.tweens.add({ targets: m, scaleY: 0.96, scaleX: 1.03, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const blink = () => {
    if (!m.active) return;
    m.setTexture('mascot_blink');
    scene.time.delayedCall(140, () => m.active && m.setTexture('mascot'));
    scene.time.delayedCall(2200 + Math.random() * 2400, blink);
  };
  scene.time.delayedCall(1500, blink);
  return m;
}
