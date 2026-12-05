import Phaser from 'phaser';
import { generateArt } from '../art';
import { config } from '../core/config';
import { ROOMS } from '../data/rooms';

/**
 * Načtení assetů. Grafiku zatím kreslí kód (src/art).
 * Skutečnou grafiku sem přidáš přes `this.load.image('plate', 'art/plate.png')` v preload().
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    // místo pro skutečné assety, např.:
    // this.load.image('plate', 'art/plate.png');
  }

  create(): void {
    generateArt(this);
    if (config.startRoom && ROOMS[config.startRoom]) {
      this.scene.start('Room', { roomId: config.startRoom });
    } else {
      this.scene.start('Title');
    }
  }
}
