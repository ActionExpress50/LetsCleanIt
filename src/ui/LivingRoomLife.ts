import Phaser from 'phaser';
import { CACTUS_FLOWERS, CURTAIN, LIVINGROOM, TV_ANIMALS } from '../art/livingroom';
import { playSample, sfx } from '../core/audio';
import { sparkleBurst } from './effects';

/**
 * Živé věci v obýváku, na ťuknutí:
 *  - stojací lampa se rozsvítí a zhasne,
 *  - závěsy na okně se zatáhnou a roztáhnou,
 *  - kaktus vykvete (a zase odkvete),
 *  - televize se zapne a ukáže zvířátko (pokaždé jiné),
 *  - v obrázku nad gaučem zapadne slunce a přijde noc.
 * Každý efekt se po chvilce sám vrátí (lampa zhasne, závěsy se roztáhnou…), ať jde pustit znovu.
 * Ťuknutí, zatímco efekt běží, ho vrátí hned.
 */

/** Jak dlouho efekt vydrží, než se sám vrátí (ms). */
export const LIFE_MS = { lamp: 5000, curtains: 4000, cactus: 5000, tv: 6000, picture: 4500 } as const;

/** Odpočet, po kterém se efekt sám vrátí; nový odpočet starý zruší. */
export class AutoBack {
  private timer: Phaser.Time.TimerEvent | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  start(ms: number, back: () => void): void {
    this.cancel();
    this.timer = this.scene.time.delayedCall(ms, () => {
      this.timer = null;
      back();
    });
  }

  cancel(): void {
    this.timer?.remove();
    this.timer = null;
  }
}

/** Stojací lampa: ťuknutí rozsvítí (záře kolem stínidla a světlo na podlaze), další zhasne. */
export class FloorLamp {
  on = false;
  private readonly lamp: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly back: AutoBack;

  constructor(private readonly scene: Phaser.Scene) {
    this.back = new AutoBack(scene);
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
    playSample('switch');
    scene.tweens.killTweensOf(this.glow);
    this.lamp.setTexture(this.on ? 'floor_lamp_on' : 'floor_lamp');
    scene.tweens.add({ targets: this.glow, alpha: this.on ? 1 : 0, duration: this.on ? 260 : 200 });
    if (this.on) {
      sparkleBurst(scene, LIVINGROOM.lamp.cx, 236, 6);
      this.back.start(LIFE_MS.lamp, () => this.on && this.toggle());
    } else this.back.cancel();
  }
}

/** Závěsy: ťuknutí na okno je zatáhne k sobě, další je zase roztáhne ke krajům. */
export class Curtains {
  closed = false;
  private readonly panels: Phaser.GameObjects.Image[];
  private readonly back: AutoBack;

  constructor(private readonly scene: Phaser.Scene) {
    this.back = new AutoBack(scene);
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
    playSample('curtain');
    if (this.closed) this.back.start(LIFE_MS.curtains, () => this.closed && this.toggle());
    else this.back.cancel();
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
  private readonly back: AutoBack;

  constructor(private readonly scene: Phaser.Scene) {
    this.back = new AutoBack(scene);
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
      this.back.start(LIFE_MS.cactus, () => this.bloomed && this.tap());
      sfx.correct();
      this.flowers.forEach((f, i) => {
        f.setScale(0).setAngle(-90);
        scene.tweens.add({ targets: f, scale: 1, angle: 0, duration: 380, delay: 120 + i * 160, ease: 'Back.easeOut' });
        scene.time.delayedCall(200 + i * 160, () => sparkleBurst(scene, f.x, f.y, 5));
      });
    } else {
      this.back.cancel();
      sfx.tap();
      this.flowers.forEach((f, i) => {
        scene.tweens.add({ targets: f, scale: 0, angle: 90, duration: 260, delay: i * 80, ease: 'Back.easeIn' });
      });
    }
  }
}

/**
 * Televize: ťuknutí na obrazovku ji zapne (obraz se rozsvítí z čárky uprostřed jako u staré
 * televize) a ukáže zvířátko, po chvilce se sama vypne. Každé zapnutí ukáže další zvířátko.
 * Zapnout jde i zaprášená: prach zůstane na skle před obrazem. Na obrazovku se neťuká přes
 * dotykovou zónu, ať dál funguje i "vezmi prachovku" (ťuknutí na prach prachovku zavolá).
 */
export class LivingTv {
  on = false;
  /** kolikrát už se zapnula (= které zvířátko je na řadě) */
  shows = 0;
  private readonly screen: Phaser.GameObjects.Image;
  private bob: Phaser.Tweens.Tween | null = null;
  private readonly back: AutoBack;

  constructor(private readonly scene: Phaser.Scene) {
    this.back = new AutoBack(scene);
    const S = LIVINGROOM.tvScreen;
    // nad televizí (15), pod prachem (16)
    this.screen = scene.add.image(S.x, S.y, 'tv_bear').setDepth(15.5).setScale(1, 0).setVisible(false).setName('tv_screen');
    const area = new Phaser.Geom.Rectangle(S.x - S.w / 2, S.y - S.h / 2, S.w, S.h);
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (area.contains(p.worldX, p.worldY)) this.toggle();
    });
  }

  /** zvířátko, které televize zrovna ukazuje (nebo ukázala naposled) */
  get animal(): string {
    return this.screen.texture.key.replace('tv_', '');
  }

  toggle(): void {
    const { scene, screen } = this;
    this.on = !this.on;
    scene.tweens.killTweensOf(screen);
    this.bob?.stop();
    this.bob = null;
    if (this.on) {
      playSample('tv_on');
      sfx.ding();
      screen.setTexture(`tv_${TV_ANIMALS[this.shows % TV_ANIMALS.length]}`);
      this.shows++;
      screen.setVisible(true).setScale(1, 0.03).setAlpha(1);
      scene.tweens.add({
        targets: screen,
        scaleY: 1,
        duration: 280,
        ease: 'Back.easeOut',
        onComplete: () => {
          // zvířátko se lehce pohupuje
          this.bob = scene.tweens.add({ targets: screen, scaleX: 1.015, scaleY: 0.985, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        },
      });
      this.back.start(LIFE_MS.tv, () => this.on && this.toggle());
    } else {
      this.back.cancel();
      playSample('tv_off');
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

/**
 * Obrázek nad gaučem (krajinka): na ťuknutí slunce zapadne za kopce, setmí se, vyjdou
 * hvězdičky a měsíc. Po chvilce měsíc zase zapadne a vyjde slunce. Slunce a měsíc jsou
 * vidět jen uvnitř rámu (maska), kopce jsou před nimi.
 */
export class LivingPicture {
  night = false;
  private readonly sun: Phaser.GameObjects.Image;
  private readonly moon: Phaser.GameObjects.Image;
  private readonly sky: Phaser.GameObjects.Image;
  private readonly darkHills: Phaser.GameObjects.Image;
  private readonly sunAt: { x: number; y: number };
  private readonly moonAt: { x: number; y: number };
  /** kam slunce a měsíc zapadnou (pod kopce) */
  private readonly below: number;
  private readonly back: AutoBack;

  constructor(private readonly scene: Phaser.Scene) {
    this.back = new AutoBack(scene);
    const P = LIVINGROOM.picture;
    const ix = P.x + 12;
    const iy = P.y + 12;
    const iw = P.w - 24;
    const ih = P.h - 24;
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillRoundedRect(ix, iy, iw, ih, 4);
    const mask = shape.createGeometryMask();
    this.sunAt = { x: P.x + P.w * 0.7, y: P.y + P.h * 0.45 };
    this.moonAt = { x: P.x + P.w * 0.32, y: P.y + P.h * 0.36 };
    this.below = iy + ih + 24;
    // obrázky krajinky mají kolem 2 px okraj (obrys rámečku uvnitř)
    this.sky = scene.add.image(ix - 2, iy - 2, 'lr_pic_night').setOrigin(0, 0).setDepth(1.01).setAlpha(0);
    this.sun = scene.add.image(this.sunAt.x, this.sunAt.y, 'lr_pic_sun').setDepth(1.02).setMask(mask);
    this.moon = scene.add.image(this.moonAt.x, this.below, 'lr_pic_moon').setDepth(1.02).setMask(mask);
    scene.add.image(ix - 2, iy - 2, 'lr_pic_hills').setOrigin(0, 0).setDepth(1.03);
    this.darkHills = scene.add.image(ix - 2, iy - 2, 'lr_pic_hills_night').setOrigin(0, 0).setDepth(1.04).setAlpha(0);
    scene.add
      .zone(P.x + P.w / 2, P.y + P.h / 2, P.w, P.h)
      .setDepth(3)
      .setInteractive({ useHandCursor: true })
      .setName('picture')
      .on('pointerdown', () => this.toggle());
  }

  toggle(): void {
    const { scene } = this;
    this.night = !this.night;
    scene.tweens.killTweensOf([this.sun, this.moon, this.sky, this.darkHills]);
    if (this.night) {
      sfx.tap();
      scene.tweens.add({ targets: this.sun, y: this.below, duration: 900, ease: 'Sine.easeIn' });
      scene.tweens.add({ targets: [this.sky, this.darkHills], alpha: 1, duration: 900, delay: 300 });
      scene.tweens.add({
        targets: this.moon,
        y: this.moonAt.y,
        duration: 900,
        delay: 1000,
        ease: 'Back.easeOut',
        onComplete: () => sparkleBurst(scene, this.moonAt.x, this.moonAt.y, 6),
      });
      this.back.start(LIFE_MS.picture, () => this.night && this.toggle());
    } else {
      this.back.cancel();
      sfx.correct();
      scene.tweens.add({ targets: this.moon, y: this.below, duration: 700, ease: 'Sine.easeIn' });
      scene.tweens.add({ targets: [this.sky, this.darkHills], alpha: 0, duration: 800, delay: 300 });
      scene.tweens.add({ targets: this.sun, y: this.sunAt.y, duration: 900, delay: 700, ease: 'Back.easeOut' });
    }
  }
}
