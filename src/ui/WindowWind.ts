import Phaser from 'phaser';
import { KITCHEN_WINDOW } from '../art/backdrops';
import { sfx } from '../core/audio';

/** Kolik lístků vítr přes okno přežene. */
const LEAVES = 10;

/**
 * Okno nad dřezem: na ťuknutí zafouká vítr a za sklem prolétnou lístky ze stromu.
 * Lístky jsou vidět jen ve skle mezi záclonkami (maska), příčle okna zůstanou před nimi.
 */
export class WindowWind {
  private busy = false;
  /** Kolikrát už zafoukalo (testy). */
  blown = 0;
  private readonly mask: Phaser.Display.Masks.GeometryMask;

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y, w, h } = KITCHEN_WINDOW;
    // sklo mezi záclonkami (záclonky se dolů zužují)
    const left: [number, number][] = [[x + 30, y], [x + 22, y + h * 0.25], [x + 12, y + h * 0.5], [x + 8, y + h * 0.72], [x + 6, y + h]];
    const pts = [...left, ...left.slice().reverse().map(([px, py]) => [2 * x + w - px, py] as [number, number])];
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillPoints(pts.map(([px, py]) => new Phaser.Math.Vector2(px, py)), true);
    this.mask = shape.createGeometryMask();
    // příčle okna před lístky (stejné jako v pozadí)
    scene.add.rectangle(x + w / 2, y + h / 2, 8, h, 0xffffff).setDepth(1.2);
    scene.add.rectangle(x + w / 2, y + h / 2, w - 8, 8, 0xffffff).setDepth(1.2);
    const zone = scene.add
      .zone(x + w / 2, y + h / 2, w, h)
      .setDepth(1.5)
      .setInteractive({ useHandCursor: true })
      .setName('window');
    zone.on('pointerdown', () => this.blow());
  }

  blow(): void {
    if (this.busy) return;
    this.busy = true;
    this.blown++;
    const { scene } = this;
    const { x, y, w, h } = KITCHEN_WINDOW;
    sfx.wind();
    for (let i = 0; i < LEAVES; i++) {
      const y0 = y + 8 + Math.random() * (h - 16);
      const leaf = scene.add
        .image(x - 20, y0, 'wind_leaf', Math.random() < 0.6 ? 'green' : 'orange')
        .setDepth(1.1)
        .setMask(this.mask)
        .setScale(0.8 + Math.random() * 0.5);
      const fly = { t: 0 };
      const wave = 8 + Math.random() * 12;
      const spin = (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 360);
      const lift = (Math.random() - 0.5) * 30;
      scene.tweens.add({
        targets: fly,
        t: 1,
        delay: i * 110 + Math.random() * 80,
        duration: 1000 + Math.random() * 600,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          leaf.x = Phaser.Math.Linear(x - 20, x + w + 20, fly.t);
          leaf.y = y0 + lift * fly.t + Math.sin(fly.t * Math.PI * 2.5) * wave;
          leaf.angle = spin * fly.t;
        },
        onComplete: () => leaf.destroy(),
      });
    }
    scene.time.delayedCall(LEAVES * 110 + 700, () => {
      this.busy = false;
    });
  }
}
