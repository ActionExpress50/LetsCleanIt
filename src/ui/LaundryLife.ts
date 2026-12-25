import Phaser from 'phaser';
import { LAUNDRY } from '../art/laundry';
import { playSample, sfx } from '../core/audio';
import { dustPuff, sparkleBurst } from './effects';

/**
 * Živé věci v prádelně, na ťuknutí:
 *  - okénko: pokaždé jiné počasí (sluníčko, mráček s deštěm, bouřka s bleskem), pak se vyjasní,
 *  - sušicí kuličky na poličce spadnou na pračku a zase vyskáčou zpátky,
 *  - lahvička aviváže se překotí a rozlije, pak se sama postaví a loužička zmizí,
 *  - světlo na stropě se rozsvítí a po chvilce samo zhasne (ťuknutí ho zhasne hned).
 * Kočička v košíku je zvlášť (`CatBasket`). Každý efekt se sám vrátí, ať jde pustit znovu.
 */

/** Jak dlouho efekty trvají (ms). */
export const LAUNDRY_LIFE_MS = { weather: 3200, ballsDown: 1400, spilled: 1600, lampOn: 6000 } as const;

/** `Bounce.easeOut` poprvé dopadne po 1/2,75 délky animace: tehdy je slyšet úder. */
const BOUNCE_HIT = 1 / 2.75;

/** Koš na prádlo: zadní díl za prádlem, přední přes něj (prádlo z koše kouká). */
export function addHamper(scene: Phaser.Scene): void {
  const H = LAUNDRY.hamper;
  // zadní díl je před pračkou i jejími otevřenými dvířky (koš stojí před pračkou)
  scene.add.image(H.x, H.y, 'hamper').setDepth(8);
  scene.add.image(H.x, H.y, 'hamper_front').setDepth(21).setName('hamper_front');
}

export type Weather = 'sun' | 'rain' | 'storm';
const WEATHER: Weather[] = ['sun', 'rain', 'storm'];

/** Kulaté okénko: ťuknutí přivolá další počasí, po chvilce se zase vyjasní. */
export class LaundryWindow {
  busy = false;
  /** Jaká počasí už byla (testy). */
  shown: Weather[] = [];
  private next = 0;
  private readonly sun: Phaser.GameObjects.Image;
  private readonly cloud: Phaser.GameObjects.Image;
  private readonly dim: Phaser.GameObjects.Arc;
  private readonly flash: Phaser.GameObjects.Arc;
  private readonly bolt: Phaser.GameObjects.Image;
  private readonly rain: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y, r } = LAUNDRY.window;
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillCircle(x, y, r);
    const mask = shape.createGeometryMask();
    this.dim = scene.add.circle(x, y, r, 0x4a5670, 0).setDepth(1.1).setMask(mask);
    this.sun = scene.add.image(x, y + r + 50, 'lw_sun').setDepth(1.12).setScale(0.8).setMask(mask);
    this.cloud = scene.add.image(x - r - 90, y - 10, 'cloud_rain').setDepth(1.14).setScale(0.55).setMask(mask);
    this.bolt = scene.add.image(x + 6, y + 6, 'lw_bolt').setDepth(1.15).setAlpha(0).setMask(mask);
    this.flash = scene.add.circle(x, y, r, 0xffffff, 0).setDepth(1.16).setMask(mask);
    this.rain = scene.add
      .particles(x, y - 4, 'raindrop', {
        x: { min: -r + 12, max: r - 12 },
        speedY: { min: 200, max: 260 },
        lifespan: 360,
        frequency: 22,
        quantity: 2,
        scale: { min: 0.5, max: 0.7 },
        alpha: { start: 0.95, end: 0.5 },
        emitting: false,
      })
      .setDepth(1.13)
      .setMask(mask);
    // rám okénka přes počasí (stejný jako v pozadí)
    scene.add.circle(x, y, r).setStrokeStyle(14, 0x5b3a29).setDepth(1.2);
    scene.add.circle(x, y, r).setStrokeStyle(8, 0xffffff).setDepth(1.21);
    scene.add
      .zone(x, y, 2 * r + 30, 2 * r + 30)
      .setDepth(1.5)
      .setInteractive({ useHandCursor: true })
      .setName('laundry_window')
      .on('pointerdown', () => this.change());
  }

  change(): void {
    if (this.busy) return;
    this.busy = true;
    const w = WEATHER[this.next];
    this.next = (this.next + 1) % WEATHER.length;
    this.shown.push(w);
    const { scene } = this;
    const { x, y, r } = LAUNDRY.window;
    const hold = LAUNDRY_LIFE_MS.weather;
    if (w === 'sun') {
      // sluníčko vyjde zespodu a usměje se
      sfx.ding();
      scene.tweens.add({ targets: this.sun, y: y + 4, duration: 800, ease: 'Back.easeOut' });
      scene.tweens.add({ targets: this.sun, scale: 0.88, duration: 500, yoyo: true, repeat: 3, delay: 800, ease: 'Sine.easeInOut' });
      scene.time.delayedCall(800, () => sparkleBurst(scene, x, y, 10));
      scene.time.delayedCall(800 + hold, () =>
        scene.tweens.add({ targets: this.sun, y: y + r + 50, duration: 700, ease: 'Sine.easeIn' }),
      );
    } else {
      // mráček připluje, zatáhne se a zaprší; při bouřce je tma a blýská se
      // (je to venku: déšť i hrom zní jen tlumeně)
      const storm = w === 'storm';
      this.cloud.clearTint();
      if (storm) this.cloud.setTint(0x7d8799);
      scene.tweens.add({ targets: this.cloud, x: x - 4, duration: 700, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: this.dim, fillAlpha: storm ? 0.55 : 0.25, duration: 600 });
      scene.time.delayedCall(650, () => {
        this.rain.start();
        playSample('rain_window', { seconds: hold / 1000 });
      });
      if (storm) {
        for (const at of [900, 2100]) scene.time.delayedCall(at, () => this.lightning());
      }
      scene.time.delayedCall(650 + hold, () => {
        this.rain.stop();
        scene.tweens.add({ targets: this.cloud, x: x + r + 100, duration: 900, ease: 'Sine.easeIn', onComplete: () => this.cloud.setX(x - r - 90) });
        scene.tweens.add({ targets: this.dim, fillAlpha: 0, duration: 800 });
      });
    }
    scene.time.delayedCall(hold + 1700, () => {
      this.busy = false;
    });
  }

  /** Blesk: bílý záblesk, klikatý blesk a zahřmění. */
  private lightning(): void {
    const { scene } = this;
    playSample('thunder');
    scene.tweens.add({ targets: this.flash, fillAlpha: 0.85, duration: 60, yoyo: true, repeat: 1 });
    this.bolt.setAlpha(1).setScale(0.6);
    scene.tweens.add({ targets: this.bolt, scale: 1, duration: 120 });
    scene.tweens.add({ targets: this.bolt, alpha: 0, duration: 300, delay: 350 });
    scene.cameras.main.shake(180, 0.003);
  }
}

/** Sušicí kuličky na poličce: spadnou na pračku, chvilku poskakují a vyskáčou zpátky. */
export class ShelfBalls {
  busy = false;
  /** Kolikrát spadly (testy). */
  fell = 0;
  private readonly balls: Phaser.GameObjects.Image[];

  constructor(private readonly scene: Phaser.Scene) {
    const keys = ['l_ball_mint', 'l_ball_yellow', 'l_ball_sky'];
    this.balls = LAUNDRY.balls.map(([x, y], i) => scene.add.image(x, y, keys[i]).setDepth(5.5));
    const [x0] = LAUNDRY.balls[0];
    const [x1, y1] = LAUNDRY.balls[2];
    scene.add
      .zone((x0 + x1) / 2, y1 - 10, Math.max(80, x1 - x0 + 40), 80)
      .setDepth(5.6)
      .setInteractive({ useHandCursor: true })
      .setName('shelf_balls')
      .on('pointerdown', () => this.drop());
  }

  drop(): void {
    if (this.busy) return;
    this.busy = true;
    this.fell++;
    const { scene } = this;
    const washerTop = LAUNDRY.washer.y - LAUNDRY.washer.h / 2 + 4;
    this.balls.forEach((b, i) => {
      const [hx, hy] = LAUNDRY.balls[i];
      const landX = hx - 30 + i * 34;
      b.setDepth(8);
      // skutálí se z hrany poličky a dopadnou na pračku (s poskočením)
      scene.tweens.chain({
        targets: b,
        tweens: [
          { x: hx + 6, angle: 90, duration: 120 + i * 60, ease: 'Sine.easeIn' },
          { x: landX, y: washerTop - 9, angle: 300, duration: 420, ease: 'Bounce.easeOut', onStart: () => scene.time.delayedCall(BOUNCE_HIT * 420, () => playSample('dryer_ball')) },
        ],
      });
      // a zase vyskáčou zpátky na poličku
      scene.time.delayedCall(700 + LAUNDRY_LIFE_MS.ballsDown + i * 220, () => {
        playSample('dryer_ball', { level: 0.6 });
        scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 520,
          ease: 'Sine.easeInOut',
          onUpdate: (tw) => {
            const t = tw.getValue() ?? 0;
            const sx = landX + (hx - landX) * t;
            const sy = (1 - t) * (washerTop - 9) + t * hy - Math.sin(t * Math.PI) * 70;
            b.setPosition(sx, sy).setAngle(300 + 420 * t);
          },
          onComplete: () => {
            b.setPosition(hx, hy).setAngle(0).setDepth(5.5);
            playSample('dryer_ball', { level: 0.4 });
            dustPuff(scene, hx, hy + 8, 1, 8);
            if (i === this.balls.length - 1) this.busy = false;
          },
        });
      });
    });
  }
}

/** Lahvička aviváže: překotí se, vyteče z ní loužička, pak se sama postaví a loužička zmizí. */
export class SpillBottle {
  busy = false;
  /** Kolikrát se rozlila (testy). */
  spilled = 0;
  private readonly bottle: Phaser.GameObjects.Image;
  private readonly puddle: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    const B = LAUNDRY.bottle;
    // spodek lahvičky je na spodku textury, otáčí se kolem levého spodního rohu
    this.bottle = scene.add.image(B.x, B.y, 'l_bottle').setOrigin(0, 1).setDepth(5.5);
    // loužička vyteče z hrdla ležící lahvičky doleva, ke kraji poličky
    this.puddle = scene.add.image(B.x - 4, B.y - 3, 'l_spill').setOrigin(1, 0.5).setDepth(5.4).setScale(0, 1);
    scene.add
      .zone(B.x + B.w / 2, B.y - B.h / 2, 80, B.h + 10)
      .setDepth(5.6)
      .setInteractive({ useHandCursor: true })
      .setName('spill_bottle')
      .on('pointerdown', () => this.spill());
  }

  spill(): void {
    if (this.busy) return;
    this.busy = true;
    this.spilled++;
    const { scene, bottle } = this;
    const B = LAUNDRY.bottle;
    playSample('toy', { level: 0.4 });
    // zakolébá se a překotí doleva
    scene.tweens.chain({
      targets: bottle,
      tweens: [
        { angle: 8, duration: 120, ease: 'Sine.easeOut' },
        // lehne si na poličku (hrdlem doleva, celá na poličce)
        { angle: -90, x: B.x + B.h - 10, duration: 340, ease: 'Bounce.easeOut', onStart: () => scene.time.delayedCall(BOUNCE_HIT * 340, () => playSample('toy')) },
      ],
    });
    // z víčka kape aviváž: loužička na poličce a pár kapek dolů
    scene.time.delayedCall(500, () => {
      playSample('gel');
      scene.tweens.add({ targets: this.puddle, scaleX: 0.45, duration: 600, ease: 'Sine.easeOut' });
      // pár kapek steče přes kraj poličky
      const edge = LAUNDRY.shelf.x + 4;
      for (let i = 0; i < 4; i++) {
        const d = scene.add.image(edge + (i % 2) * 6, B.y + 8, 'l_drop').setDepth(5.3).setScale(0.8);
        scene.tweens.add({
          targets: d,
          y: B.y + 120 + i * 30,
          alpha: 0,
          delay: i * 180,
          duration: 520,
          ease: 'Quad.easeIn',
          onComplete: () => d.destroy(),
        });
      }
    });
    // sama se postaví a loužička se ztratí v třpytkách
    scene.time.delayedCall(820 + LAUNDRY_LIFE_MS.spilled, () => {
      scene.tweens.add({ targets: bottle, angle: 0, x: B.x, duration: 420, ease: 'Back.easeOut', onComplete: () => playSample('toy', { level: 0.5 }) });
      scene.tweens.add({ targets: this.puddle, scaleX: 0, alpha: 0, duration: 500, onComplete: () => this.puddle.setAlpha(1) });
      sparkleBurst(scene, B.x - 40, B.y - 6, 8, 'white');
      scene.time.delayedCall(520, () => {
        this.busy = false;
      });
    });
  }
}

/** Světlo na stropě: ťuknutí ho rozsvítí (a po chvilce samo zhasne), ťuknutí na rozsvícené zhasne. */
export class CeilingLamp {
  on = false;
  /** Kolikrát se rozsvítilo (testy). */
  lit = 0;
  private readonly lamp: Phaser.GameObjects.Image;
  private readonly light: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Rectangle;
  private offTimer: Phaser.Time.TimerEvent | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    const L = LAUNDRY.lamp;
    this.lamp = scene.add.image(L.x, 0, 'lw_lamp').setOrigin(0.5, 0).setDepth(9);
    this.light = scene.add.image(L.x, L.h - 30, 'lw_light').setOrigin(0.5, 0).setDepth(8.9).setAlpha(0);
    this.glow = scene.add.rectangle(640, 400, 1280, 800, 0xfff2b0, 0).setDepth(8.8);
    // pomalé pohupování na šňůře
    scene.tweens.add({ targets: this.lamp, angle: 1.5, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.add
      .zone(L.x, L.h / 2 + 10, Math.max(L.w, 90), L.h)
      .setDepth(9.1)
      .setInteractive({ useHandCursor: true })
      .setName('ceiling_lamp')
      .on('pointerdown', () => this.toggle());
  }

  toggle(): void {
    if (this.on) this.switchOff();
    else this.switchOn();
  }

  private switchOn(): void {
    this.on = true;
    this.lit++;
    playSample('switch');
    this.lamp.setTexture('lw_lamp_on');
    this.scene.tweens.killTweensOf([this.light, this.glow]);
    this.scene.tweens.add({ targets: this.light, alpha: 1, duration: 200 });
    this.scene.tweens.add({ targets: this.glow, fillAlpha: 0.12, duration: 200 });
    sparkleBurst(this.scene, LAUNDRY.lamp.x, LAUNDRY.lamp.h - 20, 6);
    this.offTimer = this.scene.time.delayedCall(LAUNDRY_LIFE_MS.lampOn, () => this.switchOff());
  }

  private switchOff(): void {
    this.on = false;
    this.offTimer?.remove();
    this.offTimer = null;
    playSample('switch');
    this.lamp.setTexture('lw_lamp');
    this.scene.tweens.killTweensOf([this.light, this.glow]);
    this.scene.tweens.add({ targets: this.light, alpha: 0, duration: 250 });
    this.scene.tweens.add({ targets: this.glow, fillAlpha: 0, duration: 250 });
  }
}
