import Phaser from 'phaser';
import { unlockAudio } from '../core/audio';
import { iconButton } from '../ui/Button';
import { DESIGN_H, DESIGN_W } from '../core/validate';
import { driftingClouds, mascotIdle, outdoorBackdrop } from '../ui/scenery';
import { COTTAGE, TitleLife } from '../ui/TitleLife';
import { ResetHouse } from '../ui/ResetHouse';
import { fadeIn } from '../ui/effects';
import app from '../../app.config.json';

/**
 * Úvodní obrazovka s jedním velkým tlačítkem ▶.
 * Je potřeba kvůli prohlížečům: zvuk a celá obrazovka jdou zapnout až po dotyku.
 */
export class TitleScene extends Phaser.Scene {
  /** Náhodné drobné příhody v pozadí (ptáček, veverka, déšť…). */
  life?: TitleLife;
  /** Nabídka „začít úplně od začátku“ (tlačítko v rohu, jen když je co mazat). */
  resetHouse?: ResetHouse;

  constructor() {
    super('Title');
  }

  create(): void {
    const outdoor = outdoorBackdrop(this);
    const clouds = driftingClouds(this, [
      [180, 120, 0.9],
      [560, 70, 0.6],
      [900, 170, 0.75],
    ]);
    this.add.image(COTTAGE.x, COTTAGE.y, 'cottage').setOrigin(0.5, 1).setScale(COTTAGE.scale);

    const title = this.add
      .text(DESIGN_W / 2, 210, app.name, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '84px',
        fontStyle: 'bold',
        color: '#5b3a29',
        stroke: '#ffffff',
        strokeThickness: 14,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, 'rgba(91,58,41,0.3)', 6, true, true)
      .setDepth(10);
    this.tweens.add({ targets: title, y: 200, angle: { from: -1.2, to: 1.2 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // kbelík s pěnou, ze kterého stoupají bublinky
    this.add.image(190, 650, 'bucket');
    this.add.particles(190, 600, 'bubble', {
      x: { min: -60, max: 60 },
      speedY: { min: -90, max: -40 },
      speedX: { min: -20, max: 20 },
      scale: { start: 0.3, end: 0.9 },
      alpha: { start: 0.9, end: 0 },
      lifespan: 3200,
      frequency: 420,
    });
    const mascot = mascotIdle(this, 370, 590);
    this.life = new TitleLife(this, outdoor, clouds, mascot);
    this.life.start();

    const play = iconButton(this, DESIGN_W / 2, DESIGN_H / 2 + 140, 'play', () => {
      unlockAudio();
      // V Android aplikaci je hra na celou obrazovku sama (MainActivity), prohlížeč o ni musí požádat.
      if (import.meta.env.MODE !== 'android' && this.sys.game.device.input.touch && !this.scale.isFullscreen) {
        try {
          this.scale.startFullscreen();
        } catch {
          /* některé prohlížeče nepovolí – nevadí */
        }
      }
      this.scene.start('Map');
    });
    play.setName('play').setDepth(10);
    this.tweens.add({ targets: play, scale: 1.08, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.resetHouse = new ResetHouse(this);
    fadeIn(this);
  }

  /** Je otevřené okénko s resetem domu? (tlačítko Zpět na Androidu ho zavře) */
  isResetOpen(): boolean {
    return this.resetHouse?.isOpen() ?? false;
  }

  /** Zavře okénko s resetem beze změny. */
  closeReset(): void {
    this.resetHouse?.close();
  }
}
