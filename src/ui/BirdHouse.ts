import Phaser from 'phaser';
import { playSample } from '../core/audio';
import { sparkleBurst } from './effects';

/**
 * Ptačí budka na tyči v zahradě. Na ťuknutí z dírky vykoukne ptáček, zacvrliká, obletí budku
 * a zase se schová. `x`, `y` = střed budky.
 */
export class BirdHouse {
  private busy = false;
  /** Kolikrát ptáček vylétl (testy). */
  chirped = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    const house = scene.add.image(x, y, 'birdhouse').setDepth(3);
    // dírka budky (vůči středu obrázku 120×150 je na 60, 80)
    const hole = { x: x, y: y + 5 };
    const bird = scene.add.image(hole.x, hole.y, 'bird').setDepth(2.9).setScale(0.2).setVisible(false);
    const zone = scene.add.zone(x, y, 130, 160).setInteractive({ useHandCursor: true }).setName('birdhouse');
    zone.on('pointerdown', () => this.fly(house, bird, hole));
  }

  private fly(house: Phaser.GameObjects.Image, bird: Phaser.GameObjects.Image, hole: { x: number; y: number }): void {
    if (this.busy) return;
    this.busy = true;
    this.chirped++;
    const { scene } = this;
    playSample('bird');
    playSample('wings', { level: 0.6 });
    scene.tweens.add({ targets: house, angle: { from: -4, to: 4 }, duration: 80, yoyo: true, repeat: 2, onComplete: () => house.setAngle(0) });
    bird.setVisible(true).setPosition(hole.x, hole.y).setScale(0.2).setDepth(3.1).setFlipX(false);
    // ven z dírky, kolečko kolem budky a zpátky
    const path = new Phaser.Curves.Path(hole.x, hole.y);
    path.splineTo([
      new Phaser.Math.Vector2(hole.x - 70, hole.y - 40),
      new Phaser.Math.Vector2(hole.x - 20, hole.y - 130),
      new Phaser.Math.Vector2(hole.x + 80, hole.y - 90),
      new Phaser.Math.Vector2(hole.x + 60, hole.y - 10),
      new Phaser.Math.Vector2(hole.x, hole.y),
    ]);
    const t = { p: 0 };
    let lastX = hole.x;
    scene.tweens.add({ targets: bird, scale: 1, duration: 300, ease: 'Back.easeOut' });
    scene.tweens.add({
      targets: t,
      p: 1,
      duration: 2200,
      delay: 250,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const pt = path.getPoint(t.p);
        bird.setPosition(pt.x, pt.y).setFlipX(pt.x > lastX);
        lastX = pt.x;
      },
      onComplete: () => {
        sparkleBurst(scene, hole.x, hole.y - 20, 6);
        scene.tweens.add({
          targets: bird,
          scale: 0.2,
          duration: 200,
          onComplete: () => {
            bird.setVisible(false);
            this.busy = false;
          },
        });
      },
    });
    scene.time.delayedCall(1300, () => playSample('bird', { level: 0.7 }));
  }
}
