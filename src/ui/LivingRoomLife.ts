import Phaser from 'phaser';
import { CACTUS_FLOWERS, CURTAIN, LIVINGROOM } from '../art/livingroom';
import { sfx } from '../core/audio';
import { sparkleBurst } from './effects';

/**
 * Živé věci v obýváku, na ťuknutí:
 *  - stojací lampa se rozsvítí a zhasne,
 *  - závěsy na okně se zatáhnou a roztáhnou,
 *  - kaktus vykvete (a zase odkvete),
 *  - televize se zapne a ukáže obrázek s medvídkem.
 */

/** Stojací lampa: ťuknutí rozsvítí (záře kolem stínidla a světlo na podlaze), další zhasne. */
export class FloorLamp {
  on = false;
  private readonly lamp: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    const L = LIVINGROOM.lamp;
    const G = LIVINGROOM.lampGlow;
    this.glow = scene.add.image(G.x, G.y, 'lamp_glow').setOrigin(0, 0).setDepth(1).setAlpha(0);
    this.lamp = scene.add.image(L.x, L.y, 'floor_lamp').setOrigin(0, 0).setDepth(1.2);
    scene.add
      .zone(L.cx, (L.y + L.floor) / 2, 120, L.floor - L.y)
      .setDepth(3)
      .setInteractive({ useHandCursor: true })
      .setName('floor_lamp')
      .on('pointerdown', () => this.toggle());
  }

  toggle(): void {
    const { scene } = this;
    this.on = !this.on;
    sfx.tap();
    scene.tweens.killTweensOf(this.glow);
    this.lamp.setTexture(this.on ? 'floor_lamp_on' : 'floor_lamp');
    scene.tweens.add({ targets: this.glow, alpha: this.on ? 1 : 0, duration: this.on ? 260 : 200 });
    if (this.on) sparkleBurst(scene, LIVINGROOM.lamp.cx, 236, 6);
  }
}

/** Závěsy: ťuknutí na okno je zatáhne k sobě, další je zase roztáhne ke krajům. */
export class Curtains {
  closed = false;
  private readonly panels: Phaser.GameObjects.Image[];

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y, w, h } = LIVINGROOM.window;
    const top = y - 16;
    // levý závěs roste od levého kraje, pravý (zrcadlově) od pravého
    const left = scene.add.image(x - 26, top, 'curtain').setOrigin(0, 0).setDepth(1.4);
    const right = scene.add.image(x + w + 26, top, 'curtain').setOrigin(1, 0).setFlipX(true).setDepth(1.4);
    this.panels = [left, right];
    for (const p of this.panels) p.setScale(CURTAIN.open, 1);
    scene.add
      .zone(x + w / 2, y + h / 2, w + 60, h + 40)
      .setDepth(3)
      .setInteractive({ useHandCursor: true })
      .setName('curtains')
      .on('pointerdown', () => this.toggle());
  }

  toggle(): void {
    this.closed = !this.closed;
    sfx.lidOpen();
    this.scene.tweens.killTweensOf(this.panels);
    this.scene.tweens.add({
      targets: this.panels,
      scaleX: this.closed ? 1 : CURTAIN.open,
      duration: 650,
      ease: 'Sine.easeInOut',
    });
    // závěsy se při posouvání trochu zhoupnou
    this.scene.tweens.add({ targets: this.panels, scaleY: 1.02, duration: 220, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
  }
}

/** Kaktus na poličce: ťuknutí ho zakývá a vykvetou kytičky, další ťuknutí je zase schová. */
export class Cactus {
  bloomed = false;
  private readonly plant: Phaser.GameObjects.Image;
  private readonly flowers: Phaser.GameObjects.Image[];

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y } = LIVINGROOM.cactus;
    // pata květináče (dole v obrázku) stojí na poličce
    this.plant = scene.add.image(x, y + 6, 'cactus').setOrigin(0.5, 1).setDepth(2);
    this.flowers = CACTUS_FLOWERS.map(([dx, dy]) => scene.add.image(x + dx, y + dy, 'cactus_flower').setDepth(2.1).setScale(0));
    scene.add
      .zone(x, y - 50, 80, 110)
      .setDepth(3)
      .setInteractive({ useHandCursor: true })
      .setName('cactus')
      .on('pointerdown', () => this.tap());
  }

  tap(): void {
    const { scene, plant } = this;
    this.bloomed = !this.bloomed;
    scene.tweens.killTweensOf([plant, ...this.flowers]);
    scene.tweens.chain({
      targets: plant,
      tweens: [
        { angle: 6, duration: 110, ease: 'Sine.easeOut' },
        { angle: -5, duration: 180, ease: 'Sine.easeInOut' },
        { angle: 0, duration: 140, ease: 'Sine.easeIn' },
      ],
    });
    if (this.bloomed) {
      sfx.correct();
      this.flowers.forEach((f, i) => {
        f.setScale(0).setAngle(-90);
        scene.tweens.add({ targets: f, scale: 1, angle: 0, duration: 380, delay: 120 + i * 160, ease: 'Back.easeOut' });
        scene.time.delayedCall(200 + i * 160, () => sparkleBurst(scene, f.x, f.y, 5));
      });
    } else {
      sfx.tap();
      this.flowers.forEach((f, i) => {
        scene.tweens.add({ targets: f, scale: 0, angle: 90, duration: 260, delay: i * 80, ease: 'Back.easeIn' });
      });
    }
  }
}

/**
 * Televize: ťuknutí na obrazovku ji zapne (obraz se rozsvítí z čárky uprostřed jako u staré
 * televize) a ukáže obrázek s medvídkem, další ťuknutí ji vypne. Zapnout jde i zaprášená:
 * prach zůstane na skle před obrazem. Na obrazovku se neťuká přes dotykovou zónu, ať dál
 * funguje i "vezmi prachovku" (ťuknutí na prach prachovku zavolá).
 */
export class LivingTv {
  on = false;
  private readonly screen: Phaser.GameObjects.Image;
  private bob: Phaser.Tweens.Tween | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    const S = LIVINGROOM.tvScreen;
    // nad televizí (15), pod prachem (16)
    this.screen = scene.add.image(S.x, S.y, 'tv_bear').setDepth(15.5).setScale(1, 0).setVisible(false).setName('tv_bear');
    const area = new Phaser.Geom.Rectangle(S.x - S.w / 2, S.y - S.h / 2, S.w, S.h);
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (area.contains(p.worldX, p.worldY)) this.toggle();
    });
  }

  toggle(): void {
    const { scene, screen } = this;
    this.on = !this.on;
    scene.tweens.killTweensOf(screen);
    this.bob?.stop();
    this.bob = null;
    if (this.on) {
      sfx.ding();
      screen.setVisible(true).setScale(1, 0.03).setAlpha(1).setY(LIVINGROOM.tvScreen.y);
      scene.tweens.add({
        targets: screen,
        scaleY: 1,
        duration: 280,
        ease: 'Back.easeOut',
        onComplete: () => {
          // medvídek se lehce pohupuje
          this.bob = scene.tweens.add({ targets: screen, scaleX: 1.015, scaleY: 0.985, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        },
      });
    } else {
      sfx.tap();
      scene.tweens.chain({
        targets: screen,
        tweens: [
          { scaleY: 0.03, scaleX: 1, duration: 160, ease: 'Sine.easeIn' },
          { scaleX: 0, duration: 120, ease: 'Sine.easeIn', onComplete: () => screen.setVisible(false) },
        ],
      });
    }
  }
}
