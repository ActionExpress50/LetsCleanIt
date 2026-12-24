import Phaser from 'phaser';
import { CLOCK_HAND_PIVOT, KITCHEN_CLOCK } from '../art/backdrops';
import { clockAngles } from '../core/clock';
import { playSample, sfx } from '../core/audio';
import { sparkleBurst } from './effects';

/** Jak dlouho trvá, než se ručičky protočí o 12 hodin dokola. */
export const CLOCK_SPIN_MS = 2400;

/**
 * Nástěnné hodiny ukazují skutečný čas zařízení. Ciferník je nakreslený v pozadí místnosti,
 * tady jsou jen ručičky a knoflík uprostřed (`decor` s texturou `clock_pin`).
 * Na ťuknutí se ručičky protočí o 12 hodin (velká 12× dokola, malá jednou) a zase ukazují,
 * kolik je hodin.
 */
export function addWallClock(scene: Phaser.Scene, x: number, y: number): void {
  const hand = (key: string) => {
    const img = scene.add.image(x, y, key).setDepth(2);
    return img.setOrigin(0.5, 1 - CLOCK_HAND_PIVOT / img.height);
  };
  const hour = hand('clock_hour');
  const minute = hand('clock_minute');
  scene.add.image(x, y, 'clock_pin').setDepth(2);
  let spinning = false;
  const tick = () => {
    if (spinning) return;
    const a = clockAngles(new Date());
    hour.setAngle(a.hour);
    minute.setAngle(a.minute);
  };
  tick();
  scene.time.addEvent({ delay: 1000, loop: true, callback: tick });

  const zone = scene.add
    .zone(x, y, KITCHEN_CLOCK.r * 2, KITCHEN_CLOCK.r * 2)
    .setInteractive({ useHandCursor: true })
    .setName('clock');
  scene.data.set('clockSpins', 0);
  zone.on('pointerdown', () => {
    if (spinning) return;
    spinning = true;
    scene.data.inc('clockSpins');
    sfx.tap();
    // tolik "tiků", kolik hodin uběhne
    for (let i = 1; i <= 12; i++) scene.time.delayedCall((CLOCK_SPIN_MS * i) / 13, () => playSample('tick'));
    const a = clockAngles(new Date(Date.now() + CLOCK_SPIN_MS));
    const ease = 'Cubic.easeInOut';
    scene.tweens.add({ targets: minute, angle: minute.angle + 360 * 12, duration: CLOCK_SPIN_MS, ease });
    scene.tweens.add({
      targets: hour,
      angle: hour.angle + 360,
      duration: CLOCK_SPIN_MS,
      ease,
      onComplete: () => {
        hour.setAngle(a.hour);
        minute.setAngle(a.minute);
        spinning = false;
        sfx.ding();
        sparkleBurst(scene, x, y, 10);
        scene.tweens.add({ targets: [hour, minute], scale: 1.15, duration: 120, yoyo: true });
      },
    });
  });
}
