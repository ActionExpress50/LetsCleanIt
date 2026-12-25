import Phaser from 'phaser';
import { playSample, sfx } from '../core/audio';
import { DESIGN_H, DESIGN_W } from '../core/validate';
import { sparkleBurst } from './effects';

/** Kde se na stropě a zdi rozsvítí hvězdičky (x, y, měřítko). */
const STARS: [number, number, number][] = [
  [330, 210, 1], [420, 160, 0.7], [560, 205, 0.9], [640, 150, 0.6], [880, 190, 1.1],
  [980, 150, 0.7], [1180, 190, 0.8], [300, 420, 0.6], [940, 330, 0.7], [1240, 300, 0.6],
];

/**
 * Noční lampička v dětském pokoji: zhasnutá spinká, na ťuknutí se rozsvítí a usměje, pokoj ztmavne, na stropě a zdi se
 * rozzáří hvězdičky a zahraje ukolébavka. Po chvíli (nebo dalším ťuknutí) zase zhasne.
 * `x`, `y` = střed lampičky.
 */
export class NightLamp {
  private on = false;
  private readonly lamp: Phaser.GameObjects.Image;
  private readonly dark: Phaser.GameObjects.Rectangle;
  private readonly stars: Phaser.GameObjects.Image[] = [];
  private offTimer: Phaser.Time.TimerEvent | null = null;
  /** Kolikrát se lampička rozsvítila (testy). */
  lit = 0;
  private readonly baseY: number;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    this.lamp = scene.add.image(x, y, 'nightlamp').setDepth(3);
    this.baseY = y;
    // tma je pod lištou úkolů (50) i pod předměty v ruce, aby šlo uklízet dál
    this.dark = scene.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x1d1640, 0).setDepth(45);
    for (const [sx, sy] of STARS) {
      this.stars.push(scene.add.image(sx, sy, 'nightstar').setDepth(46).setScale(0).setAlpha(0));
    }
    const zone = scene.add.zone(x, y, 100, 110).setInteractive({ useHandCursor: true }).setName('nightlamp');
    zone.on('pointerdown', () => this.toggle());
  }

  toggle(): void {
    const { scene } = this;
    this.on = !this.on;
    this.offTimer?.remove();
    playSample('switch');
    scene.tweens.killTweensOf([this.dark, ...this.stars]);
    if (this.on) {
      this.lit++;
      // svítí i ve tmě (nad ztmavnutím pokoje)
      this.lamp.setTexture('nightlamp_on').setDepth(45.5);
      // probudí se a usměje: radostně poskočí
      scene.tweens.add({ targets: this.lamp, scaleX: 1.12, scaleY: 0.9, duration: 120, yoyo: true, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: this.lamp, y: { from: this.baseY, to: this.baseY - 10 }, duration: 160, yoyo: true, delay: 120, ease: 'Sine.easeOut' });
      sparkleBurst(scene, this.lamp.x, this.lamp.y - 20, 8);
      scene.tweens.add({ targets: this.dark, fillAlpha: 0.45, duration: 500 });
      this.stars.forEach((st, i) => {
        const s = STARS[i][2];
        scene.tweens.add({ targets: st, scale: s, alpha: 1, angle: 20, duration: 400, delay: 200 + i * 90, ease: 'Back.easeOut' });
        scene.tweens.add({ targets: st, alpha: 0.55, duration: 600 + i * 40, yoyo: true, repeat: -1, delay: 700 + i * 90 });
      });
      // Spinkej, děťátko (vlastní jednoduchá melodie)
      sfx.tune([523, 659, 784, 659, 523, 0, 587, 698, 784, 698, 587], 0.28);
      this.offTimer = scene.time.delayedCall(6000, () => this.on && this.toggle());
      return;
    }
    this.lamp.setTexture('nightlamp').setDepth(3);
    scene.tweens.add({ targets: this.dark, fillAlpha: 0, duration: 500 });
    for (const st of this.stars) scene.tweens.add({ targets: st, scale: 0, alpha: 0, duration: 300 });
  }
}
