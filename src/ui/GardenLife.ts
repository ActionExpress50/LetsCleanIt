import Phaser from 'phaser';
import { GARDEN, FRONT_GRASS } from '../art/garden';
import type { DragTask } from '../tasks/DragTask';
import { playSample, sfx } from '../core/audio';
import { sparkleBurst } from './effects';

/**
 * Živé věci na zahradě, na ťuknutí:
 *  - slunce: přijede mráček, chvilku zaprší, mráček odpluje a nad plotem se ukáže duha,
 *  - hromádka shrabaného listí (až po hrabání): vykoukne z ní ježek, zafuní a schová se,
 *  - rozkvetlá kytka (až po zalití): zahoupe se a vyletí z ní motýlek, sedne si na jinou kytku
 *    a odletí pryč,
 *  - jabloň: z listí vykoukne ptáček, rozhlédne se, zacvrliká a zase se schová,
 *  - plot: za plotem proběhne koník (plot, okraj trávy a jabloň jsou vrstva `garden_front` před ním).
 * Po nakrmení králíčka zbylé mrkvičky zajedou pod zem, sní je zespodu myška (`CarrotMouse`).
 * U jabloně je čárkovaný obrys hrábí (`addRakePlace`), ať je vidět, kam hrábě patří.
 * Ptačí budka je zvlášť (`BirdHouse`), králíček poskočí sám (`EatTarget.poke`).
 * Každý efekt se sám vrátí, ať jde pustit znovu.
 */

/** Jak dlouho efekty trvají (ms). */
export const GARDEN_LIFE_MS = { treeBird: 2600, cloudIn: 900, rain: 2200, rainbow: 2600, hedgehog: 2400, butterfly: 4200, pony: 3200 } as const;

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
    // slunce mrkne, mráček přijede zprava a zakryje kus slunce
    this.sun.setTexture('garden_sun_blink');
    scene.time.delayedCall(260, () => this.sun.setTexture('garden_sun'));
    scene.tweens.add({ targets: cloud, x: this.x + 30, y: this.y + 10, duration: M.cloudIn, ease: 'Sine.easeOut' });
    scene.time.delayedCall(M.cloudIn, () => {
      rain.setPosition(cloud.x, cloud.y + 30).start();
      playSample('rain', { seconds: M.rain / 1000 });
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

/** Ježek je menší než jeho kresba (Mira: „o něco menší“). */
const HEDGEHOG_SCALE = 0.72;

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
    const y = P.y - 24;
    this.hidden = { x: P.x - 4, y };
    this.out = { x: P.x + P.w / 2 - 4, y };
    // ježek je za hromádkou (hromádka má vrstvu 3.5); vlevo od středu hromádky ho nic neukáže
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillRect(P.x - 10, P.y - 200, 300, 200 - 6);
    this.hog = scene.add
      .image(this.hidden.x, this.hidden.y, 'hedgehog')
      .setScale(HEDGEHOG_SCALE)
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
    playSample('leaves');
    if (pile) scene.tweens.add({ targets: pile, scaleX: 1.06, scaleY: 0.94, duration: 90, yoyo: true, repeat: 2, onComplete: () => pile.setScale(1) });
    hog.setVisible(true).setPosition(this.hidden.x, this.hidden.y).setTexture('hedgehog').setAngle(0);
    // hlavička vykoukne z boku hromádky, čumáček napřed
    scene.tweens.add({ targets: hog, x: this.out.x, duration: 520, delay: 250, ease: 'Sine.easeOut' });
    scene.time.delayedCall(800, () => {
      playSample('sniff');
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
    if (flower) swayFromFoot(scene, flower, 7);
    playSample('wings', { level: 0.4 });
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
    playSample('neigh');
    const gallop = scene.time.addEvent({
      delay: 140,
      loop: true,
      callback: () => {
        pony.setTexture(pony.texture.key === 'pony' ? 'pony_run' : 'pony');
        pony.y = pony.texture.key === 'pony_run' ? y - 8 : y;
        playSample('hoof');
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

/** Jak dlouho se mrkvička zavrtí, zajede pod zem a myška vykoukne z díry (ms). */
const CARROT_MOUSE_MS = { wait: 1300, wiggle: 450, sink: 700, gap: 200, peek: 1700 } as const;

/**
 * Myška a zbylé mrkvičky: když je králíček nakrmený, mrkvičky, které nechtěl, se jedna po
 * druhé zavrtí a zajedou pod zem (myška je zespodu tahá a jí). Nakonec se vedle bedýnky
 * otevře myší díra, myška z ní vykoukne, olízne se, mrkne a zase zaleze. Díra už zůstane.
 */
export class CarrotMouse {
  /** Kolik mrkviček myška snědla (testy). */
  ate = 0;
  busy = false;
  private readonly mouse: Phaser.GameObjects.Image;
  private readonly hole: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    const H = CarrotMouse.HOLE;
    this.hole = scene.add.image(H.x, H.y, 'mouse_hole').setDepth(20.4).setAlpha(0).setName('mouse_hole');
    // myška je vidět jen nad okrajem díry
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillRect(H.x - 60, H.y - 120, 120, 120 + 2);
    this.mouse = scene.add
      .image(H.x, H.y + 40, 'g_mouse')
      .setDepth(20.5)
      .setVisible(false)
      .setMask(shape.createGeometryMask())
      .setName('garden_mouse');
    scene.events.on('task-done', (id: string, quiet: boolean) => {
      if (id !== 'rabbit') return;
      const task = (scene as unknown as { tasks: { def: { id: string } }[] }).tasks.find((t) => t.def.id === 'rabbit') as
        | DragTask
        | undefined;
      const carrots = task?.takeLeftovers() ?? [];
      if (!carrots.length) return;
      if (quiet) {
        // uklizená zahrada: mrkvičky jsou snědené a díra po myšce zůstala
        for (const c of carrots) c.setVisible(false);
        this.ate += carrots.length;
        this.hole.setAlpha(1);
        return;
      }
      // počká, až králíček poskočí radostí; oslava místnosti počká, až myška zaleze
      const M = CARROT_MOUSE_MS;
      task!.finishMs = Math.max(task!.finishMs, M.wait + carrots.length * (M.wiggle + M.sink + M.gap) + M.peek + 300);
      this.busy = true;
      scene.time.delayedCall(M.wait, () => this.sink(carrots, 0));
    });
  }

  /** Myší díra vedle bedýnky s mrkví (střed). */
  static readonly HOLE = { x: GARDEN.crate.x - GARDEN.crate.w / 2 - 38, y: GARDEN.crate.y + GARDEN.crate.h / 2 + 4 } as const;

  /** Mrkvička se zavrtí a zajede pod zem (pod svou patou zmizí). */
  private sink(carrots: Phaser.GameObjects.Image[], i: number): void {
    const { scene } = this;
    const c = carrots[i];
    if (!c) {
      this.peek();
      return;
    }
    const M = CARROT_MOUSE_MS;
    const foot = c.y + c.displayHeight / 2 - 6;
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillRect(c.x - 80, foot - 300, 160, 300);
    c.setMask(shape.createGeometryMask());
    const angle = c.angle;
    playSample('leaf');
    scene.tweens.add({ targets: c, angle: { from: angle - 8, to: angle + 8 }, duration: 75, yoyo: true, repeat: 2, onComplete: () => c.setAngle(angle) });
    scene.time.delayedCall(M.wiggle, () => {
      playSample('crunch', { level: 0.5 });
      scene.tweens.add({ targets: c, x: c.x + 2, duration: 50, yoyo: true, repeat: Math.floor(M.sink / 100) });
      scene.tweens.add({
        targets: c,
        y: c.y + c.displayHeight + 10,
        duration: M.sink,
        ease: 'Quad.easeIn',
        onComplete: () => {
          c.setVisible(false).clearMask(true);
          this.ate++;
          sparkleBurst(scene, c.x, foot - 6, 4, 'white');
          scene.time.delayedCall(M.gap, () => this.sink(carrots, i + 1));
        },
      });
    });
  }

  /** Nasycená myška vykoukne z díry, olízne se, mrkne a zase zaleze; díra po ní zůstane. */
  private peek(): void {
    const { scene, mouse, hole } = this;
    const H = CarrotMouse.HOLE;
    const up = H.y - 20;
    playSample('mouse');
    scene.tweens.add({ targets: hole, alpha: 1, duration: 200 });
    mouse.setVisible(true).setY(H.y + 40).setTexture('g_mouse');
    scene.tweens.add({ targets: mouse, y: up, duration: 320, delay: 150, ease: 'Back.easeOut' });
    scene.time.delayedCall(600, () => {
      playSample('crunch', { level: 0.5 });
      scene.tweens.add({ targets: mouse, scaleX: 1.06, scaleY: 0.94, duration: 90, yoyo: true, repeat: 2 });
    });
    scene.time.delayedCall(1050, () => mouse.setTexture('g_mouse_blink'));
    scene.time.delayedCall(1200, () => {
      mouse.setTexture('g_mouse');
      sparkleBurst(scene, H.x, up - 30, 6);
    });
    scene.time.delayedCall(CARROT_MOUSE_MS.peek - 400, () => {
      scene.tweens.add({
        targets: mouse,
        y: H.y + 40,
        duration: 260,
        ease: 'Quad.easeIn',
        onComplete: () => {
          mouse.setVisible(false);
          // díra po myšce už zůstane
          this.busy = false;
        },
      });
    });
  }
}

/**
 * Kytka se zahoupe kolem paty stonku (pata stojí v hlíně, houpe se hlavně květ).
 * Obrázek má střed uprostřed, takže se při natočení posouvá, ať pata zůstane na místě.
 */
function swayFromFoot(scene: Phaser.Scene, img: Phaser.GameObjects.Image, deg: number): void {
  const half = img.displayHeight / 2;
  const foot = { x: img.x, y: img.y + half };
  const place = (a: number) => {
    const r = Phaser.Math.DegToRad(a);
    img.setAngle(a).setPosition(foot.x + Math.sin(r) * half, foot.y - Math.cos(r) * half);
  };
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 900,
    onUpdate: (tw) => {
      const t = tw.getValue() ?? 0;
      place(Math.sin(t * Math.PI * 3) * deg * (1 - t));
    },
    onComplete: () => place(0),
  });
}

/** Ptáček v jabloni je menší než jeho kresba (vykukuje z chomáčku jako ježek z hromádky). */
const TREE_BIRD_SCALE = 0.6;

/**
 * Jabloň: na ťuknutí na korunu se v listí zašustí chomáček a z jeho boku vykoukne ptáček
 * (stejně jako ježek z hromádky listí, jen menší), zacvrliká, rozhlédne se a zase zajede zpátky.
 * Pokaždé na jiném místě koruny, vždycky směrem ven z koruny.
 */
export class TreeBird {
  busy = false;
  /** Kolikrát ptáček vykoukl (testy). */
  peeked = 0;
  private spot = 0;
  private readonly bird: Phaser.GameObjects.Image;
  private readonly clump: Phaser.GameObjects.Image;
  private readonly mask: Phaser.GameObjects.Graphics;
  /** místa v koruně (střed chomáčku listí) */
  static readonly SPOTS = [
    { x: 100, y: 250 },
    { x: 255, y: 110 },
    { x: 280, y: 290 },
  ] as const;

  constructor(private readonly scene: Phaser.Scene) {
    // ptáček je za chomáčkem; na straně, odkud nevykukuje, ho nic neukáže
    this.mask = scene.make.graphics({}, false);
    this.bird = scene.add
      .image(0, 0, 'bird')
      .setScale(TREE_BIRD_SCALE)
      .setDepth(0.62)
      .setVisible(false)
      .setMask(this.mask.createGeometryMask())
      .setName('tree_bird');
    this.clump = scene.add.image(0, 0, 'leaf_clump').setDepth(0.64).setVisible(false).setName('leaf_clump');
    const T = GARDEN.tree;
    scene.add
      .zone(T.x, T.y, T.r * 1.8, T.r * 1.8)
      .setDepth(0.65)
      .setInteractive({ useHandCursor: true })
      .setName('apple_tree')
      .on('pointerdown', () => this.peek());
  }

  peek(): void {
    if (this.busy) return;
    this.busy = true;
    this.peeked++;
    const { scene, bird, clump } = this;
    const at = TreeBird.SPOTS[this.spot];
    this.spot = (this.spot + 1) % TreeBird.SPOTS.length;
    // vykukuje ven z koruny: vlevo od kmene doleva (zobáček je v kresbě vlevo), vpravo doprava
    const side = at.x < GARDEN.tree.x ? -1 : 1;
    const y = at.y + 2;
    const hidden = at.x - side * 6;
    const out = at.x + side * (clump.width / 2 + 6);
    this.mask.clear().fillStyle(0xffffff);
    if (side < 0) this.mask.fillRect(at.x - 200, at.y - 100, 206, 200);
    else this.mask.fillRect(at.x - 6, at.y - 100, 206, 200);
    // chomáček listí se zašustí
    playSample('leaves');
    clump.setVisible(true).setPosition(at.x, at.y).setScale(0.2).setAngle(0);
    scene.tweens.add({ targets: clump, scale: 1, duration: 220, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: clump, scaleX: 1.06, scaleY: 0.94, duration: 90, yoyo: true, repeat: 2, delay: 240 });
    // hlavička vykoukne z boku chomáčku, zobáček napřed
    bird.setVisible(true).setPosition(hidden, y).setFlipX(side > 0).setAngle(0);
    scene.tweens.add({ targets: bird, x: out, duration: 480, delay: 450, ease: 'Sine.easeOut' });
    scene.time.delayedCall(1000, () => {
      playSample('bird');
      scene.tweens.add({ targets: bird, angle: { from: 0, to: side * 10 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => bird.setAngle(0) });
    });
    scene.time.delayedCall(GARDEN_LIFE_MS.treeBird - 450, () => {
      scene.tweens.add({ targets: bird, x: hidden, duration: 380, ease: 'Quad.easeIn', onComplete: () => bird.setVisible(false) });
      scene.tweens.add({
        targets: clump,
        scale: 0.2,
        duration: 220,
        delay: 380,
        ease: 'Quad.easeIn',
        onComplete: () => {
          clump.setVisible(false);
          this.busy = false;
        },
      });
    });
  }
}
