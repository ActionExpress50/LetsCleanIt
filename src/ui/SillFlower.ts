import Phaser from 'phaser';
import { SILL_FLOWER } from '../art/backdrops';
import { sfx } from '../core/audio';
import { sparkleBurst } from './effects';

type Img = Phaser.GameObjects.Image;

/** Kolik okvětních lístků má kytička. */
const PETALS = 6;
/** Kam lísteček dopadne (horní hrana parapetu). */
const SILL_Y = 250;

/**
 * Kytička v květináči na parapetu: na ťuknutí se zakývá a upadne jí jeden lísteček,
 * který se snese na parapet a zmizí. Když opadají všechny, vyrostou nové.
 * Stonek, lístky a střed květu jsou v kontejneru s osou v květináči (kvůli kývání).
 * `x` = stonek, `y` = pata stonku v květináči.
 */
export class SillFlower {
  private readonly plant: Phaser.GameObjects.Container;
  private readonly petals: Img[] = [];
  private regrowing = false;
  /** Kolikrát už lísteček upadl (testy). */
  dropped = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    const top = -SILL_FLOWER.blossom;
    const stem = scene.add.image(0, 0, 'flower_stem').setOrigin(0.5, 1);
    this.plant = scene.add.container(x, y, [stem]).setDepth(2);
    for (let i = 0; i < PETALS; i++) {
      const p = scene.add.image(0, top, 'flower_petal').setOrigin(0.5, 0.95).setAngle((360 / PETALS) * i);
      this.petals.push(p);
      this.plant.add(p);
    }
    this.plant.add(scene.add.image(0, top, 'flower_center'));
    // květináč stojí před stonkem
    scene.add.image(x, y + 13, 'flower_pot').setDepth(2.1);
    const zone = scene.add
      .zone(x, y - 20, 60, 100)
      .setDepth(3)
      .setInteractive({ useHandCursor: true })
      .setName('flower');
    zone.on('pointerdown', () => this.tap());
  }

  tap(): void {
    const { scene, plant } = this;
    sfx.tap();
    scene.tweens.killTweensOf(plant);
    scene.tweens.chain({
      targets: plant,
      tweens: [
        { angle: 9, duration: 140, ease: 'Sine.easeOut' },
        { angle: -6, duration: 220, ease: 'Sine.easeInOut' },
        { angle: 3, duration: 200, ease: 'Sine.easeInOut' },
        { angle: 0, duration: 180, ease: 'Sine.easeIn' },
      ],
    });
    const left = this.petals.filter((p) => p.visible);
    if (!left.length) return;
    this.drop(Phaser.Utils.Array.GetRandom(left));
    if (left.length === 1) this.regrow();
  }

  /** Lísteček se utrhne a snáší se na parapet (kolébá se ze strany na stranu). */
  private drop(petal: Img): void {
    const { scene } = this;
    this.dropped++;
    const m = petal.getWorldTransformMatrix();
    petal.setVisible(false);
    // lísteček začne tam, kde byl na květu (střed obrázku, ne pata)
    const a = Phaser.Math.DegToRad(petal.angle + this.plant.angle);
    const startX = m.tx + Math.sin(a) * 11;
    const startY = m.ty - Math.cos(a) * 11;
    const leaf = scene.add.image(startX, startY, 'flower_petal').setAngle(petal.angle + this.plant.angle).setDepth(3);
    const side = Math.random() < 0.5 ? -1 : 1;
    const fall = { t: 0 };
    scene.tweens.add({
      targets: fall,
      t: 1,
      duration: 1700,
      ease: 'Sine.easeIn',
      onUpdate: () => {
        leaf.y = Phaser.Math.Linear(startY, SILL_Y - 6, fall.t);
        leaf.x = startX + side * (Math.sin(fall.t * Math.PI * 3) * 14 + fall.t * 26);
        leaf.angle = Math.sin(fall.t * Math.PI * 3) * 60 + 90 * side;
      },
      onComplete: () => {
        scene.tweens.add({ targets: leaf, alpha: 0, delay: 700, duration: 400, onComplete: () => leaf.destroy() });
      },
    });
  }

  /** Všechny lístečky opadaly: za chvilku vyrostou nové. */
  private regrow(): void {
    if (this.regrowing) return;
    this.regrowing = true;
    const { scene } = this;
    scene.time.delayedCall(2200, () => {
      this.petals.forEach((p, i) => {
        p.setVisible(true).setScale(0);
        scene.tweens.add({ targets: p, scale: 1, duration: 300, delay: i * 90, ease: 'Back.easeOut' });
      });
      scene.time.delayedCall(PETALS * 90 + 200, () => {
        sfx.correct();
        sparkleBurst(scene, this.plant.x, this.plant.y - SILL_FLOWER.blossom, 10);
        this.regrowing = false;
      });
    });
  }
}
