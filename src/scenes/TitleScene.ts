import Phaser from 'phaser';
import { unlockAudio } from '../core/audio';
import { iconButton } from '../ui/Button';
import { DESIGN_H, DESIGN_W } from '../core/validate';

/**
 * Úvodní obrazovka s jedním velkým tlačítkem ▶.
 * Je potřeba kvůli prohlížečům: zvuk a celá obrazovka jdou zapnout až po dotyku.
 */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#fff4dc');
    this.add
      .text(DESIGN_W / 2, 200, 'Pomocníček doma', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '72px',
        fontStyle: 'bold',
        color: '#5b3a29',
      })
      .setOrigin(0.5);
    this.add.text(DESIGN_W / 2, 290, '🧹 🧽 🧺', { fontSize: '64px' }).setOrigin(0.5);

    const play = iconButton(this, DESIGN_W / 2, DESIGN_H / 2 + 140, 'play', () => {
      unlockAudio();
      if (this.sys.game.device.input.touch && !this.scale.isFullscreen) {
        try {
          this.scale.startFullscreen();
        } catch {
          /* některé prohlížeče nepovolí – nevadí */
        }
      }
      this.scene.start('Map');
    });
    play.setName('play');
    this.tweens.add({ targets: play, scale: 1.08, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
}
