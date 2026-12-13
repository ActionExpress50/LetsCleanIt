import Phaser from 'phaser';
import { KITCHEN_PICTURE, PICTURE_PARTS } from '../art/backdrops';
import { sfx } from '../core/audio';
import { sparkleBurst } from './effects';

type Img = Phaser.GameObjects.Image;

/**
 * Obrázek od dítěte na zdi: na ťuknutí ožije. Postupně se střídá:
 *  1. sluníčko zapadne za kopec, zase vyjde a usměje se,
 *  2. domeček se rozpadne a zase složí,
 *  3. sluníčko se usměje a poskočí.
 * Rámeček, papír, tráva a srdíčko jsou v pozadí, hýbou se jen sluníčko a kousky domečku.
 * `x`, `y` = levý horní roh rámečku.
 */
export class WallPicture {
  private readonly sun: Img;
  private readonly house: { img: Img; x: number; y: number }[] = [];
  private busy = false;
  private next = 0;
  /** Kolikrát už obrázek ožil (testy). */
  played = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
  ) {
    const P = PICTURE_PARTS;
    const { w, h } = KITCHEN_PICTURE;
    this.sun = scene.add.image(x + P.sun.x, y + P.sun.y, 'pic_sun').setDepth(2);
    // sluníčko zapadá za kopec: vidět je jen nad trávou
    const sky = scene.make.graphics({}, false).fillRect(x + 12, y + 12, w - 24, h - 40);
    this.sun.setMask(sky.createGeometryMask());
    // paprsky se pomalu vlní
    scene.tweens.add({ targets: this.sun, angle: { from: -8, to: 8 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (const key of ['wall', 'roof', 'door'] as const) {
      const p = P[key];
      this.house.push({ img: scene.add.image(x + p.x, y + p.y, `pic_${key}`).setDepth(2), x: x + p.x, y: y + p.y });
    }
    const zone = scene.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true }).setName('picture');
    zone.on('pointerdown', () => this.play());
  }

  play(): void {
    if (this.busy) return;
    this.busy = true;
    this.played++;
    sfx.tap();
    const anim = [() => this.sunset(), () => this.tumble(), () => this.smile()][this.next];
    this.next = (this.next + 1) % 3;
    anim();
  }

  private done = (): void => {
    this.busy = false;
  };

  /** Sluníčko zapadne, chvilku je tma, vyjde a usměje se. */
  private sunset(): void {
    const { scene, sun } = this;
    const y0 = this.y + PICTURE_PARTS.sun.y;
    scene.tweens.chain({
      targets: sun,
      tweens: [
        { y: y0 + 80, duration: 900, ease: 'Sine.easeIn' },
        { y: y0 + 80, duration: 500 },
        { y: y0, duration: 900, ease: 'Back.easeOut' },
      ],
      onComplete: () => this.smile(),
    });
  }

  /** Úsměv a poskočení, pak zase obyčejné sluníčko. */
  private smile(): void {
    const { scene, sun } = this;
    sun.setTexture('pic_sun_smile');
    sparkleBurst(scene, sun.x, sun.y, 8);
    sfx.correct();
    const y0 = this.y + PICTURE_PARTS.sun.y;
    scene.tweens.add({ targets: sun, y: y0 - 8, scale: 1.2, duration: 220, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
    scene.time.delayedCall(1800, () => {
      sun.setTexture('pic_sun');
      this.done();
    });
  }

  /** Domeček se rozsype (kousky odletí a spadnou na trávu) a zase se poskládá. */
  private tumble(): void {
    const { scene } = this;
    const ground = this.y + KITCHEN_PICTURE.h - 26;
    sfx.drop();
    this.house.forEach((p, i) => {
      const dx = (i - 1) * 26 + (Math.random() - 0.5) * 10;
      scene.tweens.chain({
        targets: p.img,
        tweens: [
          { x: p.x + dx, y: ground - p.img.height / 4, angle: (i - 1) * 50 + 20, duration: 500, ease: 'Bounce.easeOut' },
          { x: p.x + dx, duration: 600 },
          { x: p.x, y: p.y, angle: 0, duration: 550, ease: 'Back.easeOut', delay: i * 120 },
        ],
      });
    });
    scene.time.delayedCall(2000, () => {
      sparkleBurst(scene, this.x + PICTURE_PARTS.wall.x, this.y + PICTURE_PARTS.wall.y, 12);
      sfx.correct();
      this.done();
    });
  }
}
