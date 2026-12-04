import Phaser from 'phaser';
import { generatePlaceholderArt } from '../core/placeholderArt';
import { config } from '../core/config';
import { ROOMS } from '../data/rooms';

/**
 * Načtení assetů. Zatím jen generuje placeholder grafiku.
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
    generatePlaceholderArt(this);
    if (config.startRoom && ROOMS[config.startRoom]) {
      this.scene.start('Room', { roomId: config.startRoom });
    } else {
      this.scene.start('Title');
    }
  }
}
