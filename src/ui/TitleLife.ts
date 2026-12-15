import Phaser from 'phaser';
import {
  COTTAGE_CHIMNEY, COTTAGE_DOOR, COTTAGE_WINDOW, COTTAGE_WINDOWS, FLOWER_H, FLOWER_HEAD, FLOWER_ROOT, PAD, SUN,
} from '../art/title';
import { OUTDOOR_DEPTH, type Mascot, type Outdoor } from './scenery';

/** Chaloupka na úvodní obrazovce (textura `cottage` 340×300, ukotvená dole uprostřed). */
export const COTTAGE = { x: 905, y: 664, scale: 0.95, w: 340, h: 300 } as const;
/** Bod v textuře chaloupky → bod na obrazovce. */
const cot = (x: number, y: number) => ({
  x: COTTAGE.x + (x - COTTAGE.w / 2) * COTTAGE.scale,
  y: COTTAGE.y + (y - COTTAGE.h) * COTTAGE.scale,
});

/** Kam se veverka schová (za korunu / kmen) a kde vykoukne. */
const SQUIRREL_SPOTS = [
  { hide: { x: 1224, y: 216 }, peek: { x: 1224, y: 164 }, angle: 0 }, // nad korunou
  { hide: { x: 1172, y: 330 }, peek: { x: 1113, y: 326 }, angle: -25 }, // z boku koruny
  { hide: { x: 1235, y: 505 }, peek: { x: 1198, y: 498 }, angle: -25 }, // zpoza kmene
] as const;

/** Kytičky v trávě, ze kterých opadávají lístky: [x, y paty stonku, barva]. */
const FLOWERS: [number, number, string][] = [
  [482, 790, 'p'],
  [748, 772, 'v'],
  [1150, 790, 'w'],
];
const FLOWER_SCALE = 1.1;

export const LIFE_EVENTS = ['bird', 'window', 'door', 'rain', 'apple', 'squirrel', 'petal', 'sun', 'wave'] as const;
export type LifeEvent = (typeof LIFE_EVENTS)[number];

/** Pauza mezi dvěma náhodnými příhodami (ms). */
const GAP = { min: 2000, max: 4000 } as const;

/**
 * Úvodní obrazovka žije: kouří se z komína, vedle dveří podřimuje kočička a občas se náhodně
 * něco stane (ptáček, okno, dveře, déšť, jablíčko, veverka, lístek, sluníčko, zamávání).
 */
export class TitleLife {
  /** Kolikrát která příhoda proběhla (testy). */
  readonly counts: Record<LifeEvent, number> = Object.fromEntries(LIFE_EVENTS.map((e) => [e, 0])) as Record<LifeEvent, number>;
  /** Spouštět příhody samy od sebe (testy to vypnou, ať se dá počkat na klid). */
  auto = true;
  private readonly busy = new Set<LifeEvent>();
  private last?: LifeEvent;
  private readonly windows: Phaser.GameObjects.Image[];
  private readonly door: Phaser.GameObjects.Image;
  private readonly sun: Phaser.GameObjects.Image;
  private readonly squirrel: Phaser.GameObjects.Image;
  private readonly flowers: Phaser.GameObjects.Image[];
  /** Jablíčka, která zrovna visí na stromě. */
  private readonly hanging: Set<Phaser.GameObjects.Image>;
  private lastApple?: Phaser.GameObjects.Image;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly outdoor: Outdoor,
    private readonly clouds: Phaser.GameObjects.Image[],
    private readonly mascot: Mascot,
  ) {
    const s = COTTAGE.scale;
    this.hanging = new Set(outdoor.apples);

    // kouř z komína
    const chimney = cot(COTTAGE_CHIMNEY.x, COTTAGE_CHIMNEY.y);
    // za chaloupkou (pod ní), ať se obláček nepřekrývá s hranou komína a vychází z něj
    const smoke = scene.add.particles(chimney.x, chimney.y + 4, 'cloud', {
      speedY: { min: -36, max: -22 },
      speedX: { min: 4, max: 14 },
      scale: { start: 0.06, end: 0.24 },
      alpha: { start: 0.85, end: 0 },
      lifespan: 3200,
      frequency: 650,
    });
    smoke.setDepth(-1); // chaloupka má hloubku 0

    // rozsvícená okna (zatím zhasnutá)
    this.windows = COTTAGE_WINDOWS.map((x) => {
      const p = cot(x - PAD, COTTAGE_WINDOW.y - PAD);
      return scene.add.image(p.x, p.y, 'window_light').setOrigin(0, 0).setScale(s).setAlpha(0);
    });

    // dveře na pantech vlevo, za nimi světlo z předsíně
    const d = COTTAGE_DOOR;
    const dw = cot(d.x - PAD, d.y - PAD);
    scene.add.image(dw.x, dw.y, 'cottage_doorway').setOrigin(0, 0).setScale(s);
    const hinge = cot(d.x, d.y + d.h / 2);
    this.door = scene.add
      .image(hinge.x, hinge.y, 'cottage_door')
      .setOrigin(PAD / (d.w + 2 * PAD), 0.5)
      .setScale(s);

    // kočička sedí vedle dveří a podřimuje (dýchá, létají z ní „Z“)
    const cat = scene.add.image(COTTAGE.x + 41, 667, 'cat_sit').setOrigin(0.5, 0.95);
    scene.tweens.add({ targets: cat, scaleY: 0.96, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.time.addEvent({
      delay: 2600,
      loop: true,
      callback: () => {
        const z = scene.add.image(cat.x + 10, cat.y - 42, 'cat_zzz').setScale(0.22).setAlpha(0);
        scene.tweens.add({ targets: z, alpha: 1, duration: 400 });
        scene.tweens.add({
          targets: z,
          x: z.x + 14,
          y: z.y - 40,
          scale: 0.45,
          duration: 2200,
          ease: 'Sine.easeOut',
          onComplete: () => z.destroy(),
        });
        scene.tweens.add({ targets: z, alpha: 0, delay: 1500, duration: 700 });
      },
    });

    // sluníčko s obličejem (přes sluníčko v pozadí)
    this.sun = scene.add.image(SUN.x, SUN.y, 'sun_face').setDepth(OUTDOOR_DEPTH.back + 1); // pod mraky

    // kytičky v trávě se pohupují
    this.flowers = FLOWERS.map(([x, y, c], i) => {
      const f = scene.add.image(x, y, 'title_flower', c).setOrigin(0.5, FLOWER_ROOT / FLOWER_H).setScale(FLOWER_SCALE);
      scene.tweens.add({
        targets: f,
        angle: { from: -4, to: 4 },
        duration: 1800 + i * 300,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      return f;
    });

    // veverka čeká schovaná za stromem
    this.squirrel = scene.add.image(0, 0, 'squirrel_peek').setDepth(OUTDOOR_DEPTH.behindTree).setVisible(false);
  }

  /** Spustí náhodné příhody (první brzy, ať je hned na co koukat). */
  start(): void {
    const tick = (delay: number) =>
      this.scene.time.delayedCall(delay, () => {
        if (this.auto) this.fireRandom();
        tick(Phaser.Math.Between(GAP.min, GAP.max));
      });
    tick(1200);
  }

  /** Spustí příhodu, pokud zrovna neběží. Vrací, jestli začala. */
  trigger(name: LifeEvent): boolean {
    if (this.busy.has(name)) return false;
    const done = () => this.busy.delete(name);
    const started = this.run(name, done);
    if (!started) return false;
    this.busy.add(name);
    this.counts[name]++;
    this.last = name;
    return true;
  }

  private fireRandom(): void {
    const options = Phaser.Utils.Array.Shuffle(LIFE_EVENTS.filter((e) => e !== this.last && !this.busy.has(e)));
    for (const e of options) if (this.trigger(e)) return;
  }

  private run(name: LifeEvent, done: () => void): boolean {
    switch (name) {
      case 'bird':
        return this.bird(done);
      case 'window':
        return this.windowLight(done);
      case 'door':
        return this.openDoor(done);
      case 'rain':
        return this.rain(done);
      case 'apple':
        return this.dropApple(done);
      case 'squirrel':
        return this.peekSquirrel(done);
      case 'petal':
        return this.dropPetal(done);
      case 'sun':
        return this.sunSmile(done);
      case 'wave':
        this.mascot.wave(done);
        return true;
    }
  }

  /** Ptáček přeletí oblohou a mává křídly. */
  private bird(done: () => void): boolean {
    const { scene } = this;
    const ltr = Math.random() < 0.5; // zleva doprava (textura kouká doleva → zrcadlit)
    const y0 = Phaser.Math.Between(70, 300);
    const from = ltr ? -50 : 1330;
    const to = ltr ? 1330 : -50;
    const b = scene.add.image(from, y0, 'bird_fly_up').setFlipX(ltr).setScale(0.9).setDepth(6);
    const flap = scene.time.addEvent({
      delay: 130,
      loop: true,
      callback: () => b.setTexture(b.texture.key === 'bird_fly_up' ? 'bird_fly_down' : 'bird_fly_up'),
    });
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: Phaser.Math.Between(5200, 6800),
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        b.x = from + (to - from) * t;
        b.y = y0 + Math.sin(t * Math.PI * 5) * 16;
      },
      onComplete: () => {
        flap.remove();
        b.destroy();
        done();
      },
    });
    return true;
  }

  /** V jednom okně se na chvíli rozsvítí. */
  private windowLight(done: () => void): boolean {
    const w = Phaser.Utils.Array.GetRandom(this.windows);
    this.scene.tweens.chain({
      targets: w,
      tweens: [
        { alpha: 1, duration: 350 },
        { alpha: 1, duration: Phaser.Math.Between(2000, 3200) },
        { alpha: 0, duration: 600 },
      ],
      onComplete: done,
    });
    return true;
  }

  /** Dveře se pootevřou a zase zavřou. */
  private openDoor(done: () => void): boolean {
    const s = COTTAGE.scale;
    this.scene.tweens.chain({
      targets: this.door,
      tweens: [
        { scaleX: s * 0.45, duration: 550, ease: 'Sine.easeOut' },
        { scaleX: s * 0.45, duration: Phaser.Math.Between(1400, 2200) },
        { scaleX: s, duration: 450, ease: 'Sine.easeIn' },
      ],
      onComplete: done,
    });
    return true;
  }

  /** Z mráčku, který je zrovna vidět, chvíli prší. */
  private rain(done: () => void): boolean {
    const { scene } = this;
    const cloud = this.clouds.find((c) => c.x > 140 && c.x < 1000);
    if (!cloud) return false;
    const s = cloud.scale;
    const grey = scene.add.image(cloud.x, cloud.y, 'cloud_rain').setScale(s).setAlpha(0).setDepth(cloud.depth);
    const drops = scene.add
      .particles(cloud.x, cloud.y, 'raindrop', {
        x: { min: -75 * s, max: 75 * s },
        y: { min: 20 * s, max: 34 * s },
        speedY: { min: 330, max: 400 },
        lifespan: 650,
        frequency: 30,
        quantity: 2,
        scale: { min: 1, max: 1.35 },
        alpha: { start: 0.95, end: 0.2 },
        emitting: false,
      })
      .setDepth(cloud.depth - 0.1);
    const follow = () => {
      grey.setPosition(cloud.x, cloud.y);
      drops.setPosition(cloud.x, cloud.y);
    };
    scene.events.on(Phaser.Scenes.Events.UPDATE, follow);
    scene.tweens.add({ targets: grey, alpha: 1, duration: 600 });
    scene.time.delayedCall(500, () => drops.start());
    scene.time.delayedCall(4500, () => {
      drops.stop();
      scene.tweens.add({ targets: grey, alpha: 0, delay: 300, duration: 700 });
    });
    scene.time.delayedCall(5700, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, follow);
      grey.destroy();
      drops.destroy();
      done();
    });
    return true;
  }

  /** Jablíčko se zatřese, spadne do trávy, odkutálí se a na stromě vyroste nové. */
  private dropApple(done: () => void): boolean {
    const { scene } = this;
    if (!this.hanging.size) return false;
    // pokaždé jiné než minule
    const options = [...this.hanging].filter((x) => x !== this.lastApple);
    const a = Phaser.Utils.Array.GetRandom(options.length ? options : [...this.hanging]);
    this.lastApple = a;
    this.hanging.delete(a);
    const home = { x: a.x, y: a.y };
    const ground = Phaser.Math.Between(694, 730);
    const roll = Phaser.Math.Between(30, 60);
    scene.tweens.chain({
      targets: a,
      tweens: [
        { angle: { from: -12, to: 12 }, duration: 90, yoyo: true, repeat: 2 },
        {
          y: ground,
          angle: 0,
          duration: 600,
          ease: 'Quad.easeIn',
          onStart: () => {
            a.setDepth(OUTDOOR_DEPTH.front + 1);
          },
        },
        { y: ground - 20, duration: 170, yoyo: true, ease: 'Quad.easeOut' },
        { x: home.x - roll, angle: -roll * 6, duration: 800, ease: 'Sine.easeOut' },
        { alpha: 0, delay: 2200, duration: 500 },
      ],
      onComplete: () => {
        // nové jablíčko vyroste na stejném místě
        a.setPosition(home.x, home.y).setAngle(0).setAlpha(1).setScale(0).setDepth(OUTDOOR_DEPTH.apples);
        scene.tweens.add({
          targets: a,
          scale: this.outdoor.appleScale,
          duration: 700,
          ease: 'Back.easeOut',
          onComplete: () => this.hanging.add(a),
        });
      },
    });
    scene.time.delayedCall(1700, done);
    return true;
  }

  /** Veverka 3× vykoukne ze stromu, pokaždé jinde, v náhodném pořadí. */
  private peekSquirrel(done: () => void): boolean {
    const { scene } = this;
    const sq = this.squirrel;
    const order = Phaser.Utils.Array.Shuffle([...SQUIRREL_SPOTS]);
    const peek = (i: number) => {
      if (i >= order.length) {
        sq.setVisible(false);
        done();
        return;
      }
      const spot = order[i];
      sq.setPosition(spot.hide.x, spot.hide.y).setAngle(spot.angle).setVisible(true);
      scene.tweens.chain({
        targets: sq,
        tweens: [
          { x: spot.peek.x, y: spot.peek.y, duration: 380, ease: 'Back.easeOut' },
          { angle: spot.angle + 12, duration: 260, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' },
          { angle: spot.angle, duration: Phaser.Math.Between(300, 600) },
          { x: spot.hide.x, y: spot.hide.y, duration: 300, ease: 'Sine.easeIn' },
        ],
        onComplete: () => scene.time.delayedCall(Phaser.Math.Between(400, 900), () => peek(i + 1)),
      });
    };
    peek(0);
    return true;
  }

  /** Z jedné kytičky opadne lístek a snese se do trávy. */
  private dropPetal(done: () => void): boolean {
    const { scene } = this;
    const i = Phaser.Math.Between(0, this.flowers.length - 1);
    const f = this.flowers[i];
    const color = FLOWERS[i][2];
    // hlavička kytičky (kytička je v textuře posunutá o 2 px)
    const rad = Phaser.Math.DegToRad(f.angle);
    const hx = (FLOWER_HEAD.x + 2 - 26) * FLOWER_SCALE;
    const hy = (FLOWER_HEAD.y + 2 - FLOWER_ROOT) * FLOWER_SCALE;
    const head = { x: f.x + hx * Math.cos(rad) - hy * Math.sin(rad), y: f.y + hx * Math.sin(rad) + hy * Math.cos(rad) };
    const a = Math.random() * Math.PI * 2;
    const p = scene.add
      .image(head.x + Math.cos(a) * 10, head.y + Math.sin(a) * 10, 'petal', color)
      .setAngle(Phaser.Math.Between(0, 360))
      .setScale(1.3)
      .setDepth(f.depth + 0.1);
    const dir = Math.random() < 0.5 ? -1 : 1;
    scene.tweens.add({ targets: p, x: p.x + dir * 34, duration: 650, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
    scene.tweens.chain({
      targets: p,
      tweens: [
        { y: f.y - 6, angle: p.angle + dir * 260, duration: 2600, ease: 'Sine.easeIn' },
        { alpha: 0, delay: 600, duration: 600 },
      ],
      onComplete: () => {
        p.destroy();
        done();
      },
    });
    return true;
  }

  /** Sluníčko se usměje a trošku poskočí. */
  private sunSmile(done: () => void): boolean {
    const { scene } = this;
    this.sun.setTexture('sun_smile');
    scene.tweens.add({ targets: this.sun, scale: 1.1, duration: 220, yoyo: true, ease: 'Sine.easeOut' });
    scene.time.delayedCall(Phaser.Math.Between(2200, 3000), () => {
      this.sun.setTexture('sun_face');
      done();
    });
    return true;
  }
}
