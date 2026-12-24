import Phaser from 'phaser';
import { BUNTING, KIDSROOM, PAPER_FLAT, POT_HEAD_FRAMES, POT_HEADS, POT_WILT, ROCKET, WARDROBE_STAR, WINDOW_GLASS } from '../art/kidsroom';
import { playSample, sfx } from '../core/audio';
import { dustPuff, sparkleBurst } from './effects';

/**
 * Živé věci v dětském pokoji, na ťuknutí:
 *  - duha v okně: zatáhne se, zaprší a duha zase vykoukne,
 *  - raketka na poličce odletí a po chvilce zase přistane,
 *  - kytička v květináčku zvadne, zalije ji pár kapek a zase ožije,
 *  - obrázek na stolku zvedne vítr, chvíli poletí a zase si lehne na stolek,
 *  - hvězdičky na zavřené skříni sjedou dolů a zase vyjedou nahoru.
 * Noční lampička je zvlášť (`NightLamp`). Každý efekt se sám vrátí, ať jde pustit znovu.
 */

/** Jak dlouho efekty trvají (ms). */
export const KIDS_LIFE_MS = { rain: 2600, rocketAway: 1800, starsDown: 1600, wilted: 1200 } as const;

/** Vlaječky přes zeď: visí před oknem i před deštěm za sklem. */
export function addBunting(scene: Phaser.Scene): void {
  scene.add.image(BUNTING.x, BUNTING.y, 'kr_bunting').setOrigin(0, 0).setDepth(1.3);
}

/** Okno s duhou: ťuknutí přivolá mráčky, zaprší, mráčky odplují a duha zase vykoukne. */
export class KidsWindow {
  busy = false;
  /** Kolikrát už pršelo (testy). */
  rained = 0;
  private readonly rainbow: Phaser.GameObjects.Image;
  private readonly dim: Phaser.GameObjects.Rectangle;
  private readonly clouds: Phaser.GameObjects.Image[];
  private readonly rain: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y, w, h } = KIDSROOM.window;
    const g = WINDOW_GLASS;
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillRoundedRect(x + g, y + g, w - 2 * g, h - 2 * g, 9);
    const mask = shape.createGeometryMask();
    this.rainbow = scene.add.image(x, y, 'kr_rainbow').setOrigin(0, 0).setDepth(1.05);
    this.dim = scene.add.rectangle(x + w / 2, y + h / 2, w, h, 0x56657e, 0).setDepth(1.1).setMask(mask);
    this.clouds = [
      scene.add.image(x - 70, y + 34, 'cloud_rain').setScale(0.5).setDepth(1.14).setMask(mask),
      scene.add.image(x + w + 70, y + 26, 'cloud_rain').setScale(0.42).setDepth(1.13).setMask(mask).setFlipX(true),
    ];
    this.rain = scene.add
      .particles(x + w / 2, y + 40, 'raindrop', {
        x: { min: -w / 2 + 10, max: w / 2 - 10 },
        speedY: { min: 220, max: 280 },
        lifespan: 520,
        frequency: 16,
        quantity: 2,
        scale: { min: 0.6, max: 0.85 },
        alpha: { start: 0.95, end: 0.5 },
        emitting: false,
      })
      .setDepth(1.12)
      .setMask(mask);
    // příčka okna před deštěm (stejná jako v pozadí)
    scene.add.rectangle(x + w / 2, y + h / 2, 7, h - 2 * g, 0xffffff).setDepth(1.2);
    scene.add
      .zone(x + w / 2, y + h / 2, w + 10, h + 10)
      .setDepth(1.5)
      .setInteractive({ useHandCursor: true })
      .setName('kids_window')
      .on('pointerdown', () => this.storm());
  }

  storm(): void {
    if (this.busy) return;
    this.busy = true;
    this.rained++;
    const { scene, clouds } = this;
    const { x, w } = KIDSROOM.window;
    playSample('wind');
    scene.tweens.add({ targets: clouds[0], x: x + w * 0.36, duration: 700, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: clouds[1], x: x + w * 0.72, duration: 800, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: this.dim, fillAlpha: 0.38, duration: 600 });
    scene.tweens.add({ targets: this.rainbow, alpha: 0, duration: 600 });
    scene.time.delayedCall(650, () => {
      this.rain.start();
      playSample('rain', { seconds: KIDS_LIFE_MS.rain / 1000 });
    });
    scene.time.delayedCall(650 + KIDS_LIFE_MS.rain, () => {
      this.rain.stop();
      scene.tweens.add({ targets: clouds[0], x: x - 70, duration: 900, ease: 'Sine.easeIn' });
      scene.tweens.add({ targets: clouds[1], x: x + w + 70, duration: 900, ease: 'Sine.easeIn' });
      scene.tweens.add({ targets: this.dim, fillAlpha: 0, duration: 800 });
    });
    // duha zase vykoukne
    scene.time.delayedCall(650 + KIDS_LIFE_MS.rain + 600, () => {
      sfx.ding();
      scene.tweens.add({ targets: this.rainbow, alpha: 1, duration: 700 });
      sparkleBurst(scene, x + w * 0.62, KIDSROOM.window.y + KIDSROOM.window.h - 30, 10);
    });
    scene.time.delayedCall(650 + KIDS_LIFE_MS.rain + 1400, () => {
      this.busy = false;
    });
  }
}

/** Raketka na poličce: zatřese se, odletí nahoru z obrazovky a po chvilce zase přistane. */
export class ShelfRocket {
  busy = false;
  /** Kolikrát odletěla (testy). */
  launched = 0;
  private readonly rocket: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly home: { x: number; y: number };

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y } = KIDSROOM.rocket;
    this.home = { x, y };
    this.shadow = scene.add.image(x, y - 2, 'shadow').setDepth(5.4).setScale(0.32, 0.22).setAlpha(0.6);
    this.rocket = scene.add.image(x, y, 'kr_rocket').setOrigin(0.5, ROCKET.foot / ROCKET.h).setDepth(5.5);
    scene.add
      .zone(x, y - 40, 70, 96)
      .setDepth(5.6)
      .setInteractive({ useHandCursor: true })
      .setName('rocket')
      .on('pointerdown', () => this.launch());
  }

  launch(): void {
    if (this.busy) return;
    this.busy = true;
    this.launched++;
    const { scene, rocket, home } = this;
    playSample('toy', { level: 0.6 });
    // zatřese se a nastartuje
    scene.tweens.add({ targets: rocket, x: home.x + 2, duration: 50, yoyo: true, repeat: 5 });
    scene.time.delayedCall(320, () => {
      rocket.setTexture('kr_rocket_fly').setDepth(40);
      dustPuff(scene, home.x, home.y, 5, 24);
      playSample('rocket');
      scene.tweens.add({ targets: this.shadow, alpha: 0, duration: 300 });
      scene.tweens.add({ targets: rocket, y: -120, duration: 900, ease: 'Quad.easeIn' });
    });
    // po chvilce se vrátí shora a jemně přistane
    scene.time.delayedCall(320 + 900 + KIDS_LIFE_MS.rocketAway, () => {
      playSample('rocket', { level: 0.5 });
      scene.tweens.add({
        targets: rocket,
        y: home.y,
        duration: 1300,
        ease: 'Quad.easeOut',
        onComplete: () => {
          rocket.setTexture('kr_rocket').setDepth(5.5);
          dustPuff(scene, home.x, home.y, 3, 18);
          playSample('toy');
          scene.tweens.add({ targets: this.shadow, alpha: 0.6, duration: 200 });
          this.busy = false;
        },
      });
    });
  }
}

/**
 * Květináček na poličce: kytička zvadne (stonky se svěsí, kvítky klesnou), pak ji zalije pár
 * kapek a ona zase ožije.
 */
export class PotFlowers {
  busy = false;
  /** Kolikrát zvadla (testy). */
  wilted = 0;
  private readonly pot: Phaser.GameObjects.Image;
  private readonly potWilt: Phaser.GameObjects.Image;
  private readonly heads: Phaser.GameObjects.Image[];
  private readonly fresh: { x: number; y: number }[];
  private readonly droop: { x: number; y: number }[];

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y } = KIDSROOM.pot;
    // spodek květináčku je 4 px nad spodkem textury
    this.pot = scene.add.image(x, y + 4, 'kr_pot').setOrigin(0.5, 1).setDepth(5.5);
    this.potWilt = scene.add.image(x, y + 4, 'kr_pot_wilt').setOrigin(0.5, 1).setDepth(5.5).setAlpha(0);
    this.fresh = POT_HEADS.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
    this.droop = POT_WILT.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
    this.heads = this.fresh.map((p, i) => scene.add.image(p.x, p.y, 'kr_pot_head', POT_HEAD_FRAMES[i]).setDepth(5.6));
    scene.add
      .zone(x, y - 36, 64, 84)
      .setDepth(5.7)
      .setInteractive({ useHandCursor: true })
      .setName('pot_flowers')
      .on('pointerdown', () => this.wilt());
  }

  wilt(): void {
    if (this.busy) return;
    this.busy = true;
    this.wilted++;
    const { scene, heads } = this;
    sfx.neutral();
    scene.tweens.add({ targets: this.potWilt, alpha: 1, duration: 700 });
    scene.tweens.add({ targets: this.pot, alpha: 0, duration: 700 });
    heads.forEach((h, i) => {
      const side = this.droop[i].x < this.fresh[i].x ? -1 : 1;
      scene.tweens.add({
        targets: h,
        x: this.droop[i].x,
        y: this.droop[i].y,
        angle: side * 70,
        scale: 0.8,
        alpha: 0.8,
        duration: 800,
        ease: 'Sine.easeIn',
      });
    });
    // zalití: pár kapek shora, kytka se narovná
    scene.time.delayedCall(800 + KIDS_LIFE_MS.wilted, () => {
      const { x, y } = KIDSROOM.pot;
      const rain = scene.add
        .particles(x, y - 90, 'raindrop', {
          x: { min: -16, max: 16 },
          speedY: { min: 160, max: 200 },
          lifespan: 300,
          frequency: 70,
          scale: { min: 0.5, max: 0.7 },
        })
        .setDepth(5.8);
      playSample('rain', { seconds: 0.7 });
      scene.time.delayedCall(700, () => {
        rain.stop();
        scene.time.delayedCall(400, () => rain.destroy());
        scene.tweens.add({ targets: this.pot, alpha: 1, duration: 500 });
        scene.tweens.add({ targets: this.potWilt, alpha: 0, duration: 500 });
        heads.forEach((h, i) => {
          scene.tweens.add({
            targets: h,
            x: this.fresh[i].x,
            y: this.fresh[i].y,
            angle: 0,
            scale: 1,
            alpha: 1,
            duration: 600,
            delay: i * 80,
            ease: 'Back.easeOut',
          });
        });
        scene.time.delayedCall(700, () => {
          sfx.ding();
          sparkleBurst(scene, x, y - 60, 8);
          this.busy = false;
        });
      });
    });
  }
}

/** Obrázek na stolku: vítr ho zvedne, chvíli s ním točí ve vzduchu a obrázek si zase lehne. */
export class TablePaper {
  busy = false;
  /** Kolikrát ho vítr zvedl (testy). */
  blown = 0;
  private readonly paper: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y } = KIDSROOM.paper;
    this.paper = scene.add.image(x, y, 'kr_paper').setDepth(3.5);
    scene.add
      .zone(x, y - 6, 90, 50)
      .setDepth(3.6)
      .setInteractive({ useHandCursor: true })
      .setName('paper')
      .on('pointerdown', () => this.blow());
  }

  blow(): void {
    if (this.busy) return;
    this.busy = true;
    this.blown++;
    const { scene, paper } = this;
    const { x, y } = KIDSROOM.paper;
    playSample('wind');
    scene.time.delayedCall(500, () => playSample('paper_fly'));
    // Papír leží naplocho: vítr ho zvedne (narovná se k nám), proletí blíž k nám (zvětší se)
    // a třepetá se, pak se zase vzdálí a položí se naplocho na stolek (zploští se).
    const FLAT = PAPER_FLAT;
    paper.setTexture('kr_paper_up').setDepth(40).setScale(1, FLAT);
    const path = new Phaser.Curves.Spline([x, y, x - 30, y - 80, x - 10, y - 170, x + 70, y - 150, x + 50, y - 60, x + 6, y - 6, x, y]);
    const t = { p: 0 };
    const ease = Phaser.Math.Easing.Sine.InOut;
    scene.tweens.add({
      targets: t,
      p: 1,
      duration: 3200,
      onUpdate: () => {
        const q = t.p;
        const pt = path.getPoint(ease(q));
        paper.setPosition(pt.x, pt.y);
        // zvedání (0–0,2): z ležícího se narovná; dopad (0,8–1): zase se položí
        const up = q < 0.2 ? ease(q / 0.2) : q > 0.8 ? 1 - ease((q - 0.8) / 0.2) : 1;
        // uprostřed letu je blíž k nám (větší)
        const near = 1 + 0.45 * Math.sin(Math.PI * Phaser.Math.Clamp((q - 0.1) / 0.75, 0, 1));
        // třepetání: papír se otáčí kolem svislé osy a kymácí se
        const flutter = 0.72 + 0.28 * Math.cos(q * Math.PI * 7);
        const wob = Math.sin(q * Math.PI * 5) * 22 * up;
        paper.setScale(near * (up * flutter + (1 - up)), near * (FLAT + (1 - FLAT) * up));
        paper.setAngle(wob);
      },
      onComplete: () => {
        paper.setTexture('kr_paper').setDepth(3.5).setAngle(0).setScale(1).setPosition(x, y);
        // dosedne: malinko se rozplácne
        scene.tweens.add({ targets: paper, scaleX: 1.06, scaleY: 0.85, duration: 90, yoyo: true });
        playSample('paper', { level: 0.6 });
        this.busy = false;
      },
    });
  }
}

/**
 * Hvězdičky na zavřené skříni: sjedou do spodních polí dvířek a zase vyjedou nahoru.
 * Dvířka patří úkolu s oblečením; dokud je skříň otevřená, ťuknutí nic nedělá.
 */
export class WardrobeStars {
  busy = false;
  /** Kolikrát hvězdičky sjely (testy). */
  slid = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const W = KIDSROOM.wardrobe;
    // pod oblečením na zemi i v ruce (ty jsou výš), ať ťuknutí na skříň neruší uklízení
    scene.add
      .zone(W.x, W.y, W.w, W.h)
      .setDepth(4)
      .setInteractive({ useHandCursor: true })
      .setName('wardrobe_stars')
      .on('pointerdown', () => this.slide());
  }

  /** Zavřená dvířka skříně (obrázky, které vytvořil úkol s oblečením). */
  private closedDoors(): Phaser.GameObjects.Image[] {
    const doors = this.scene.children.list.filter(
      (o): o is Phaser.GameObjects.Image => o instanceof Phaser.GameObjects.Image && o.texture.key === 'wardrobe_door',
    );
    return doors.length === 2 && doors.every((d) => Math.abs(d.scaleX - 1) < 0.01) ? doors : [];
  }

  slide(): void {
    if (this.busy) return;
    const doors = this.closedDoors();
    if (!doors.length) return;
    this.busy = true;
    this.slid++;
    const { scene } = this;
    const stars = doors.map((d) => {
      const b = d.getBounds();
      // pravé dvířko je zrcadlené
      const x = d.flipX ? b.right - WARDROBE_STAR.x : b.left + WARDROBE_STAR.x;
      d.setTexture('wardrobe_door_plain');
      const s = scene.add.image(x, b.top + WARDROBE_STAR.top, 'kr_door_star').setDepth(12.5);
      return { s, door: d, top: b.top + WARDROBE_STAR.top, bottom: b.top + WARDROBE_STAR.bottom };
    });
    // hvězdička ťukne o dřevo, když dopadne a když se odrazí (Bounce.easeOut)
    for (const [at, level] of [[0.364, 1], [0.727, 0.5]]) scene.time.delayedCall(700 * at, () => playSample('block', { level }));
    for (const { s, bottom } of stars) {
      scene.tweens.add({ targets: s, y: bottom, angle: 144, duration: 700, ease: 'Bounce.easeOut' });
    }
    scene.time.delayedCall(700 + KIDS_LIFE_MS.starsDown, () => {
      scene.time.delayedCall(550, () => playSample('block', { level: 0.5 }));
      stars.forEach(({ s, top, door }) => {
        scene.tweens.add({
          targets: s,
          y: top,
          angle: 0,
          duration: 600,
          ease: 'Back.easeOut',
          onComplete: () => {
            s.destroy();
            // dvířka mezitím mohla úkol znovu otevřít (uklidit znovu): vrať hvězdičku jen zavřeným
            if (door.texture.key === 'wardrobe_door_plain') door.setTexture('wardrobe_door');
            sparkleBurst(scene, s.x, top, 5);
          },
        });
      });
      scene.time.delayedCall(650, () => {
        this.busy = false;
      });
    });
  }
}
