import Phaser from 'phaser';
import { sfx, unlockAudio } from '../core/audio';
import { bounce } from './effects';

/** Velké kulaté tlačítko z textury (domeček, play…). Min. dotyková plocha je velikost textury. */
export function iconButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  texture: string,
  onTap: () => void,
): Phaser.GameObjects.Image {
  const b = scene.add.image(x, y, texture).setDepth(60).setInteractive({ useHandCursor: true });
  b.on('pointerdown', () => {
    unlockAudio();
    sfx.tap();
    bounce(scene, b, 1.12);
    scene.time.delayedCall(150, onTap);
  });
  return b;
}
