import Phaser from 'phaser';
import { sfx } from '../core/audio';

/** Veselá písnička k úklidu (vlastní jednoduchá melodie, frekvence v Hz, 0 = pauza). */
const SONG = [392, 523, 523, 659, 523, 784, 0, 698, 659, 587, 523, 0, 587, 659, 523];

/**
 * Rádio na poličce v garáži: na ťuknutí zahraje písničku, poskakuje do rytmu a vylétají
 * z něj noty. Další ťuknutí během písničky nic nepokazí. `x`, `y` = střed rádia.
 */
export class Radio {
  private playing = false;
  /** Kolikrát rádio hrálo (testy). */
  played = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    const img = scene.add.image(x, y, 'radio').setDepth(3).setOrigin(0.5, 1);
    img.setY(y + img.height / 2);
    const zone = scene.add.zone(x, y, 150, 104).setInteractive({ useHandCursor: true }).setName('radio');
    zone.on('pointerdown', () => this.play(img));
  }

  private play(img: Phaser.GameObjects.Image): void {
    if (this.playing) return;
    this.playing = true;
    this.played++;
    const { scene } = this;
    const step = 0.22;
    sfx.tap();
    sfx.tune(SONG, step);
    const ms = SONG.length * step * 1000;
    scene.tweens.add({ targets: img, scaleY: 0.9, scaleX: 1.06, duration: step * 500, yoyo: true, repeat: SONG.length - 1, ease: 'Sine.easeInOut' });
    const timer = scene.time.addEvent({
      delay: step * 2000,
      repeat: Math.floor(SONG.length / 2) - 1,
      startAt: step * 1800,
      callback: () => {
        const n = scene.add
          .image(img.x + (Math.random() - 0.5) * 60, img.y - img.height, 'music_note')
          .setDepth(3.5)
          .setScale(0.5)
          .setAngle((Math.random() - 0.5) * 30);
        scene.tweens.add({
          targets: n,
          y: n.y - 90,
          x: n.x + (Math.random() - 0.3) * 80,
          scale: 0.9,
          alpha: 0,
          duration: 1400,
          ease: 'Sine.easeOut',
          onComplete: () => n.destroy(),
        });
      },
    });
    scene.time.delayedCall(ms + 200, () => {
      timer.remove();
      img.setScale(1);
      this.playing = false;
    });
  }
}
