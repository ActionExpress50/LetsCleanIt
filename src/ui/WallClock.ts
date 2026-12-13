import Phaser from 'phaser';
import { CLOCK_HAND_PIVOT } from '../art/backdrops';
import { clockAngles } from '../core/clock';

/**
 * Nástěnné hodiny ukazují skutečný čas zařízení. Ciferník je nakreslený v pozadí místnosti,
 * tady jsou jen ručičky a knoflík uprostřed (`decor` s texturou `clock_pin`).
 */
export function addWallClock(scene: Phaser.Scene, x: number, y: number): void {
  const hand = (key: string) => {
    const img = scene.add.image(x, y, key).setDepth(2);
    return img.setOrigin(0.5, 1 - CLOCK_HAND_PIVOT / img.height);
  };
  const hour = hand('clock_hour');
  const minute = hand('clock_minute');
  scene.add.image(x, y, 'clock_pin').setDepth(2);
  const tick = () => {
    const a = clockAngles(new Date());
    hour.setAngle(a.hour);
    minute.setAngle(a.minute);
  };
  tick();
  scene.time.addEvent({ delay: 1000, loop: true, callback: tick });
}
