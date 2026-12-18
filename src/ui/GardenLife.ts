import Phaser from 'phaser';
import { GARDEN, FRONT_GRASS } from '../art/garden';
import type { DragTask } from '../tasks/DragTask';
import { sfx } from '../core/audio';
import { sparkleBurst } from './effects';

/**
 * Živé věci na zahradě, na ťuknutí:
 *  - slunce: přijede mráček, chvilku zaprší, mráček odpluje a nad plotem se ukáže duha,
 *  - hromádka shrabaného listí (až po hrabání): vykoukne z ní ježek, zafuní a schová se,
 *  - rozkvetlá kytka (až po zalití): zahoupe se a vyletí z ní motýlek, sedne si na jinou kytku
 *    a odletí pryč,
 *  - plot: za plotem proběhne koník (plot, okraj trávy a jabloň jsou vrstva `garden_front` před ním).
 * Po nakrmení králíčka si zbylé mrkvičky z bedýnky odnese myška (`CarrotMouse`).
 * U jabloně je čárkovaný obrys hrábí (`addRakePlace`), ať je vidět, kam hrábě patří.
 * Ptačí budka je zvlášť (`BirdHouse`), králíček poskočí sám (`EatTarget.poke`).
 * Každý efekt se sám vrátí, ať jde pustit znovu.
 */

/** Jak dlouho efekty trvají (ms). */
export const GARDEN_LIFE_MS = { cloudIn: 900, rain: 2200, rainbow: 2600, hedgehog: 2400, butterfly: 4200, pony: 3200 } as const;

/** Slunce: ťuknutí přivolá mráček s deštěm, pak se nad plotem na chvilku ukáže duha. */
export class SunShower {
  busy = false;
  /** Kolikrát pršelo (testy). */
  rained = 0;
  private readonly cloud: Phaser.GameObjects.Image;
  private readonly rain: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly rainbow: Phaser.GameObjects.Image;
  private readonly home: { x: number; y: number };
  private readonly sun: Phaser.GameObjects.Image;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
  ) {
    this.home = { x: 1280 + 140, y: y - 20 };
    this.sun = scene.add.image(x, y, 'garden_sun').setDepth(0.3).setName('sun');
    this.cloud = scene.add.image(this.home.x, this.home.y, 'cloud_rain').setScale(0.75).setDepth(1.4).setName('sun_cloud');
    this.rain = scene.add
      .particles(0, 0, 'raindrop', {
        x: { min: -70, max: 70 },
        speedY: { min: 380, max: 460 },
        lifespan: { min: 650, max: 1000 },
        frequency: 20,
        quantity: 2,
        scale: { min: 0.6, max: 0.85 },
        alpha: { start: 0.95, end: 0.4 },
        emitting: false,
      })
      .setDepth(1.35);
    // duha nad plotem: konce mizí za plotem (maska jen nad plaňkami)
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillRect(0, 0, 1280, 346);
    this.rainbow = scene.add
      .image(x - 190, 350, 'rainbow')
      .setOrigin(0.5, 1)
      .setScale(0.4)
      .setDepth(0.5)
      .setAlpha(0)
      .setMask(shape.createGeometryMask())
      .setName('sun_rainbow');
    scene.add
      .zone(x, y, 180, 180)
      .setDepth(1.5)
      .setInteractive({ useHandCursor: true })
      .setName('garden_sun')
      .on('pointerdown', () => this.shower());
  }

  shower(): void {
    if (this.busy) return;
    this.busy = true;
    this.rained++;
    const { scene, cloud, rain } = this;
    const M = GARDEN_LIFE_MS;
    sfx.wind();
    // slunce mrkne, mráček přijede zprava a zakryje kus slunce
    this.sun.setTexture('garden_sun_blink');
    scene.time.delayedCall(260, () => this.sun.setTexture('garden_sun'));
    scene.tweens.add({ targets: cloud, x: this.x + 30, y: this.y + 10, duration: M.cloudIn, ease: 'Sine.easeOut' });
    scene.time.delayedCall(M.cloudIn, () => {
      rain.setPosition(cloud.x, cloud.y + 30).start();
      sfx.rain(M.rain / 1000);
      scene.tweens.add({ targets: cloud, angle: { from: -2, to: 2 }, duration: 300, yoyo: true, repeat: 2, onComplete: () => cloud.setAngle(0) });
    });
    scene.time.delayedCall(M.cloudIn + M.rain, () => {
      rain.stop();
      scene.tweens.add({ targets: cloud, x: this.home.x, y: this.home.y, duration: M.cloudIn, ease: 'Sine.easeIn' });
      // po dešti duha
      sfx.ding();
      scene.tweens.add({ targets: this.rainbow, alpha: 1, duration: 700 });
      sparkleBurst(scene, this.rainbow.x, 300, 10);
      scene.tweens.add({ targets: this.sun, scale: 1.08, duration: 220, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
    });
    scene.time.delayedCall(M.cloudIn + M.rain + M.rainbow, () => {
      scene.tweens.add({
        targets: this.rainbow,
        alpha: 0,
        duration: 900,
        onComplete: () => (this.busy = false),
      });
    });
  }
}

/**
 * Hromádka shrabaného listí: na ťuknutí se zašustí a vykoukne z ní ježek, zafuní, mrkne
 * a zase zaleze. Hromádka je až po hrabání (úkol `leaves`).
 */
export class LeafHedgehog {
  busy = false;
  /** Kolikrát ježek vykoukl (testy). */
  peeked = 0;
  private readonly hog: Phaser.GameObjects.Image;
  private readonly zone: Phaser.GameObjects.Zone;
  /** schovaný za hromádkou a vykouknutý z jejího pravého boku */
  private readonly hidden: { x: number; y: number };
  private readonly out: { x: number; y: number };

  constructor(private readonly scene: Phaser.Scene) {
    const P = GARDEN.pile;
    const y = P.y - 30;
    this.hidden = { x: P.x - 4, y };
    this.out = { x: P.x + P.w / 2 + 6, y };
    // ježek je za hromádkou (hromádka má vrstvu 3.5); vlevo od středu hromádky ho nic neukáže
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillRect(P.x - 10, P.y - 200, 300, 200 - 6);
    this.hog = scene.add
      .image(this.hidden.x, this.hidden.y, 'hedgehog')
      .setDepth(3.45)
      .setVisible(false)
      .setMask(shape.createGeometryMask())
      .setName('hedgehog');
    this.zone = scene.add.zone(P.x, P.y - P.h / 2, P.w, P.h + 10).setDepth(3.6).setName('leaf_pile_zone');
    this.zone.on('pointerdown', () => this.peek());
    scene.events.on('task-done', (id: string) => {
      if (id === 'leaves') this.zone.setInteractive({ useHandCursor: true });
    });
  }

  peek(): void {
    if (this.busy) return;
    this.busy = true;
    this.peeked++;
    const { scene, hog } = this;
    const pile = scene.children.getByName('leaf_pile') as Phaser.GameObjects.Image | null;
    sfx.sweep();
    if (pile) scene.tweens.add({ targets: pile, scaleX: 1.06, scaleY: 0.94, duration: 90, yoyo: true, repeat: 2, onComplete: () => pile.setScale(1) });
    hog.setVisible(true).setPosition(this.hidden.x, this.hidden.y).setTexture('hedgehog').setAngle(0);
    // hlavička vykoukne z boku hromádky, čumáček napřed
    scene.tweens.add({ targets: hog, x: this.out.x, duration: 520, delay: 250, ease: 'Sine.easeOut' });
    scene.time.delayedCall(800, () => {
      sfx.sniff();
      scene.tweens.add({ targets: hog, angle: { from: 0, to: -8 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => hog.setAngle(0) });
    });
    scene.time.delayedCall(1350, () => hog.setTexture('hedgehog_blink'));
    scene.time.delayedCall(1500, () => hog.setTexture('hedgehog'));
    scene.time.delayedCall(GARDEN_LIFE_MS.hedgehog - 450, () => {
      scene.tweens.add({
        targets: hog,
        x: this.hidden.x,
        duration: 420,
        ease: 'Quad.easeIn',
        onComplete: () => {
          hog.setVisible(false);
          this.busy = false;
        },
      });
    });
  }
}

/**
 * Rozkvetlé kytky: ťuknutá kytka se zahoupe a vyletí z ní motýlek. Udělá kolečko, sedne si
 * na jinou kytku, chvilku tam pomalu mává křídly a odletí pryč. Kytky jsou až po zalití.
 */
export class FlowerButterfly {
  busy = false;
  /** Kolikrát motýlek vyletěl (testy). */
  flown = 0;
  private readonly fly: Phaser.GameObjects.Image;
  private readonly zones: Phaser.GameObjects.Zone[];
  private flap: Phaser.Time.TimerEvent | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.fly = scene.add.image(0, 0, 'butterfly').setDepth(40).setVisible(false).setName('butterfly');
    // zóny jsou nad kytkami až po zalití (do té doby ťuknutí na kytku volá konev)
    this.zones = GARDEN.flowers.map((x, i) =>
      scene.add
        .zone(x, GARDEN.flowerY - 10, 100, 150)
        .setDepth(4.5)
        .setName(`flower_zone_${i}`)
        .on('pointerdown', () => this.flutter(i)),
    );
    scene.events.on('task-done', (id: string) => {
      if (id === 'water') for (const z of this.zones) z.setInteractive({ useHandCursor: true });
    });
  }

  /** Hlava rozkvetlé kytky `i` (střed květu). */
  private head(i: number): { x: number; y: number } {
    return { x: GARDEN.flowers[i], y: GARDEN.flowerY - 36 };
  }

  private flapEvery(ms: number): void {
    this.flap?.remove();
    this.flap = this.scene.time.addEvent({
      delay: ms,
      loop: true,
      callback: () => this.fly.setTexture(this.fly.texture.key === 'butterfly' ? 'butterfly_shut' : 'butterfly'),
    });
  }

  flutter(i: number): void {
    if (this.busy) return;
    this.busy = true;
    this.flown++;
    const { scene, fly } = this;
    const ids = ['pink', 'yellow', 'purple'];
    const flower = scene.children.getByName(ids[i]) as Phaser.GameObjects.Image | null;
    if (flower) {
      scene.tweens.add({ targets: flower, angle: { from: -5, to: 5 }, duration: 150, yoyo: true, repeat: 1, onComplete: () => flower.setAngle(0) });
    }
    sfx.pop();
    const from = this.head(i);
    const land = this.head((i + 1 + Math.floor(Math.random() * 2)) % 3);
    fly.setVisible(true).setPosition(from.x, from.y).setScale(0.3).setAngle(0).setTexture('butterfly');
    this.flapEvery(90);
    scene.tweens.add({ targets: fly, scale: 1.3, duration: 300, ease: 'Back.easeOut' });
    // kolečko nad záhonem a přistání na jiné kytce
    const path = new Phaser.Curves.Path(from.x, from.y);
    path.splineTo([
      new Phaser.Math.Vector2(from.x - 60, from.y - 90),
      new Phaser.Math.Vector2((from.x + land.x) / 2, from.y - 160),
      new Phaser.Math.Vector2(land.x + 70, land.y - 80),
      new Phaser.Math.Vector2(land.x, land.y - 14),
    ]);
    const t = { p: 0 };
    let lastX = from.x;
    scene.tweens.add({
      targets: t,
      p: 1,
      duration: 1700,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const pt = path.getPoint(t.p);
        fly.setPosition(pt.x, pt.y + Math.sin(t.p * 30) * 4).setAngle(Phaser.Math.Clamp((pt.x - lastX) * 3, -25, 25));
        lastX = pt.x;
      },
      onComplete: () => {
        // sedí na kytce a pomalu mává
        fly.setAngle(0);
        this.flapEvery(320);
        sparkleBurst(scene, land.x, land.y, 5);
      },
    });
    scene.time.delayedCall(1700 + 1100, () => {
      this.flapEvery(90);
      const sx = fly.x;
      const sy = fly.y;
      const away = { x: sx + (sx < 860 ? -360 : 360), y: -60 };
      scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: GARDEN_LIFE_MS.butterfly - 2800,
        ease: 'Sine.easeIn',
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 0;
          fly.setPosition(sx + (away.x - sx) * k + Math.sin(k * 14) * 30, sy + (away.y - sy) * k);
        },
        onComplete: () => {
          this.flap?.remove();
          this.flap = null;
          fly.setVisible(false);
          this.busy = false;
        },
      });
    });
  }
}

/** Čárkovaný obrys hrábí opřených o jabloň (kam hrábě patří); hrábě na místě ho zakryjí. */
export function addRakePlace(scene: Phaser.Scene): void {
  const R = GARDEN.rake;
  scene.add.image(R.x, R.y, 'rake_place').setOrigin(0.5, 0.98).setAngle(R.angle).setDepth(29).setName('rake_place');
}

/** Za plotem proběhne koník: plot s okrajem trávy a jabloní jsou nad ním (`garden_front`). */
export class FencePony {
  busy = false;
  /** Kolikrát koník proběhl (testy). */
  ran = 0;
  private readonly pony: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    scene.add.image(0, 0, 'garden_front').setOrigin(0, 0).setDepth(0.6);
    // kopyta končí pod okrajem trávy
    this.pony = scene.add.image(-140, FRONT_GRASS - 4, 'pony').setOrigin(0.5, 146 / 152).setDepth(0.55).setVisible(false).setName('pony');
    scene.add
      .zone(640, 378, 1280, 84)
      .setDepth(0.7)
      .setInteractive({ useHandCursor: true })
      .setName('garden_fence')
      .on('pointerdown', () => this.run());
  }

  run(): void {
    if (this.busy) return;
    this.busy = true;
    this.ran++;
    const { scene, pony } = this;
    const y = FRONT_GRASS - 4;
    pony.setVisible(true).setPosition(-140, y).setTexture('pony');
    sfx.neigh();
    const gallop = scene.time.addEvent({
      delay: 140,
      loop: true,
      callback: () => {
        pony.setTexture(pony.texture.key === 'pony' ? 'pony_run' : 'pony');
        pony.y = pony.texture.key === 'pony_run' ? y - 8 : y;
        sfx.hoof();
      },
    });
    scene.tweens.add({
      targets: pony,
      x: 1280 + 140,
      duration: GARDEN_LIFE_MS.pony,
      ease: 'Linear',
      onComplete: () => {
        gallop.remove();
        pony.setVisible(false);
        this.busy = false;
      },
    });
  }
}

/** Jak dlouho myška běží k bedýnce, jí jednu mrkvičku a utíká zpátky (ms). */
const CARROT_MOUSE_MS = { wait: 1300, run: 1200, eat: 1300, back: 1100 } as const;

/**
 * Myška a zbylé mrkvičky: když je králíček nakrmený, přiběhne zleva myška, mrkvičky, které
 * králíček nechtěl, jí jedna po druhé skočí z bedýnky do pusy, myška je schroupe a uteče.
 */
export class CarrotMouse {
  /** Kolik mrkviček myška snědla (testy). */
  ate = 0;
  busy = false;
  private readonly mouse: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    this.mouse = scene.add.image(-60, 0, 'garden_mouse').setDepth(21).setScale(1.2).setVisible(false).setName('garden_mouse');
    scene.events.on('task-done', (id: string, quiet: boolean) => {
      if (id !== 'rabbit') return;
      const task = (scene as unknown as { tasks: { def: { id: string } }[] }).tasks.find((t) => t.def.id === 'rabbit') as
        | DragTask
        | undefined;
      const carrots = task?.takeLeftovers() ?? [];
      if (!carrots.length) return;
      if (quiet) {
        for (const c of carrots) c.setVisible(false);
        this.ate += carrots.length;
        return;
      }
      // počká, až králíček poskočí radostí; oslava místnosti počká, až myška uteče
      const M = CARROT_MOUSE_MS;
      task!.finishMs = Math.max(task!.finishMs, M.wait + M.run + carrots.length * M.eat + M.back + 200);
      scene.time.delayedCall(M.wait, () => this.come(carrots));
    });
  }

  private come(carrots: Phaser.GameObjects.Image[]): void {
    const { scene, mouse } = this;
    this.busy = true;
    const C = GARDEN.crate;
    const y = C.y + C.h / 2 - 6;
    const stop = { x: C.x - C.w / 2 - 34, y };
    mouse.setVisible(true).setPosition(-60, y).setFlipX(false).setTexture('garden_mouse');
    sfx.squeak();
    const run = (to: number, ms: number, done: () => void) => {
      const hop = scene.tweens.add({ targets: mouse, y: y - 6, duration: 90, yoyo: true, repeat: -1 });
      scene.tweens.add({
        targets: mouse,
        x: to,
        duration: ms,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          hop.stop();
          mouse.setY(y);
          done();
        },
      });
    };
    run(stop.x, CARROT_MOUSE_MS.run, () => this.eat(carrots, 0, () => {
      // nasycená myška uteče zpátky
      sfx.squeak();
      mouse.setFlipX(true);
      run(-60, CARROT_MOUSE_MS.back, () => {
        mouse.setVisible(false);
        this.busy = false;
      });
    }));
  }

  /** Mrkvička skočí z bedýnky myšce do pusy a myška ji schroupe. */
  private eat(carrots: Phaser.GameObjects.Image[], i: number, done: () => void): void {
    const { scene, mouse } = this;
    const c = carrots[i];
    if (!c) {
      done();
      return;
    }
    const mouth = { x: mouse.x + 44, y: mouse.y + 4 };
    const from = { x: c.x, y: c.y };
    const lift = Math.min(from.y, mouth.y) - 70;
    c.setDepth(22);
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 450,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        c.setPosition(from.x + (mouth.x - from.x) * t, (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * lift + t * t * mouth.y);
        c.setAngle(c.angle - 12);
      },
      onComplete: () => {
        // schroupe ji: mrkvička se zmenšuje do pusy
        mouse.setTexture('garden_mouse_munch');
        sfx.munch();
        scene.tweens.add({ targets: mouse, scaleY: 1.1, scaleX: 1.26, duration: 90, yoyo: true, repeat: 3 });
        scene.tweens.add({
          targets: c,
          scale: 0.05,
          alpha: 0.3,
          duration: 650,
          onComplete: () => {
            c.setVisible(false);
            this.ate++;
            mouse.setTexture('garden_mouse');
            sparkleBurst(scene, mouth.x, mouth.y - 10, 4);
            scene.time.delayedCall(150, () => this.eat(carrots, i + 1, done));
          },
        });
      },
    });
  }
}
