import Phaser from 'phaser';
import { GARAGE, HOOK_AT, SHELF_TOP, THRESHOLD } from '../art/garage';
import { OUTDOOR_FRONT_Y, OUTDOOR_TREE } from '../art/backdrops';
import { playSample } from '../core/audio';
import { sparkleBurst } from './effects';
import { SPOT_RISE_EVENT } from '../tasks/HoldTask';
import { onTaskDone } from './taskDone';

/**
 * Živé věci v garáži, na ťuknutí:
 *  - vrata se vytáhnou nahoru, venku přeletí ptáček, pak vrata zase sjedou dolů,
 *  - umyté auto zatroubí a blikne světly (zablácené ne, to se myje),
 *  - zvonek na kole zazvoní (rám kola je tady taky, ať je nad prachem na podlaze),
 *  - z krabice v rohu vykoukne myška, mrkne a zase se schová.
 * Rádio je zvlášť (`Radio`). Každý efekt se sám vrátí, ať jde pustit znovu.
 */

/** Jak dlouho efekty trvají (ms). */
export const GARAGE_LIFE_MS = { doorMove: 1300, doorOpen: 3600, horn: 1200, bell: 700, mouseUp: 1800 } as const;

/** Kdy (z celé doby zavírání) se vrata při Bounce.easeOut dotknou země. */
const BOUNCE_HITS = [1 / 2.75, 2 / 2.75, 2.5 / 2.75];

/** Rolovací vrata: za nimi je vidět ven, ťuknutí je vytáhne a po chvilce samy sjedou. */
export class GarageDoor {
  busy = false;
  /** Kolikrát se vrata otevřela (testy). */
  opened = 0;
  private readonly door: Phaser.GameObjects.Image;
  private readonly mask: Phaser.Display.Masks.GeometryMask;

  constructor(private readonly scene: Phaser.Scene) {
    const D = GARAGE.door;
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillRect(D.x, D.y, D.w, D.h);
    this.mask = shape.createGeometryMask();
    // venku: zmenšená zahrada z úvodu (obloha, strom, tráva s plotem)
    const k = D.h / 800;
    const x0 = D.x + D.w / 2 - 640 * k - 40;
    const y0 = D.y;
    const add = (key: string, x: number, y: number, depth: number) =>
      scene.add.image(x0 + x * k, y0 + y * k, key).setOrigin(0, 0).setScale(k).setDepth(depth).setMask(this.mask);
    add('bg_outdoor', 0, 0, 0.1);
    // jabloň u pravého kraje otvoru (koruna je v kresbě useknutá okrajem obrazovky, tady okrajem vrat)
    scene.add
      .image(D.x + D.w - OUTDOOR_TREE.w * k, y0 + OUTDOOR_TREE.y * k, 'outdoor_tree')
      .setOrigin(0, 0)
      .setScale(k)
      .setDepth(0.12)
      .setMask(this.mask);
    add('outdoor_front', 0, OUTDOOR_FRONT_Y, 0.14);
    this.door = scene.add.image(D.x, D.y, 'garage_door').setOrigin(0, 0).setDepth(0.5).setMask(this.mask);
    // polička s plechovkami zasahuje přes rám vrat
    scene.add.image(0, SHELF_TOP, 'g_shelf').setOrigin(0, 0).setDepth(0.7);
    // práh: lišta mezi zdí a podlahou vede přes spodek vrat
    scene.add.image(THRESHOLD.x, THRESHOLD.y, 'g_threshold').setOrigin(0, 0).setDepth(0.8);
    scene.add
      .zone(D.x + D.w / 2, D.y + D.h / 2, D.w, D.h)
      .setDepth(0.6)
      .setInteractive({ useHandCursor: true })
      .setName('garage_door')
      .on('pointerdown', () => this.open());
  }

  open(): void {
    if (this.busy) return;
    this.busy = true;
    this.opened++;
    const { scene, door } = this;
    const D = GARAGE.door;
    const move = GARAGE_LIFE_MS.doorMove;
    playSample('garage_door', { seconds: move / 1000 });
    scene.tweens.add({
      targets: door,
      y: D.y - D.h + 22,
      duration: move,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.bird();
        scene.time.delayedCall(GARAGE_LIFE_MS.doorOpen, () => {
          // vrata spadnou, dopadnou a dvakrát poskočí: časy jsou dotyky země v Bounce.easeOut
          playSample('garage_door', { seconds: (move * BOUNCE_HITS[0]) / 1000 });
          BOUNCE_HITS.forEach((at, i) =>
            scene.time.delayedCall(move * at, () => (i ? playSample('garage_bounce', { level: 1 / i }) : playSample('garage_slam'))),
          );
          scene.tweens.add({
            targets: door,
            y: D.y,
            duration: move,
            ease: 'Bounce.easeOut',
            onComplete: () => (this.busy = false),
          });
        });
      },
    });
  }

  /** Venku přeletí ptáček (jen v otvoru vrat). */
  private bird(): void {
    const { scene } = this;
    const D = GARAGE.door;
    const from = D.x - 40;
    const to = D.x + D.w + 40;
    const y0 = D.y + 110;
    const b = scene.add.image(from, y0, 'bird_fly_up').setFlipX(true).setScale(0.6).setDepth(0.13).setMask(this.mask);
    const flap = scene.time.addEvent({
      delay: 130,
      loop: true,
      callback: () => b.setTexture(b.texture.key === 'bird_fly_up' ? 'bird_fly_down' : 'bird_fly_up'),
    });
    scene.time.delayedCall(500, () => playSample('bird'));
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 3000,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        b.x = from + (to - from) * t;
        b.y = y0 + Math.sin(t * Math.PI * 4) * 14;
      },
      onComplete: () => {
        flap.remove();
        b.destroy();
      },
    });
  }
}

/** Umyté auto: ťuknutí ho rozsvítí a zatroubí. Dokud je zablácené, ťuknutí patří mytí. */
export class CarHorn {
  busy = false;
  /** Kolikrát zatroubilo (testy). */
  honked = 0;
  private readonly lights: Phaser.GameObjects.Image[];
  private readonly zone: Phaser.GameObjects.Zone;

  constructor(private readonly scene: Phaser.Scene) {
    const C = GARAGE.car;
    const left = C.x - C.w / 2;
    const top = C.y - C.h / 2;
    // přední světlo (oko) a zadní světlo, viz kresba auta
    this.lights = [
      [left + 40, top + 118],
      [left + C.w - 22, top + 123],
    ].map(([x, y]) => scene.add.image(x, y, 'car_light').setDepth(16.4).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD));
    this.zone = scene.add.zone(C.x, C.y, C.w - 40, C.h - 40).setDepth(16.5).setName('car_horn');
    this.zone.on('pointerdown', () => this.honk());
    onTaskDone(scene, (id: string) => {
      if (id === 'car') this.zone.setInteractive({ useHandCursor: true });
    });
  }

  honk(): void {
    if (this.busy) return;
    this.busy = true;
    this.honked++;
    const { scene } = this;
    const C = GARAGE.car;
    playSample('horn');
    scene.tweens.add({ targets: this.lights, alpha: 1, duration: 120, yoyo: true, hold: 120, repeat: 2 });
    const h = scene.add.image(C.x - C.w / 2 - 30, C.y - 10, 'honk').setDepth(16.6).setScale(0.6).setAlpha(0);
    scene.tweens.add({
      targets: h,
      alpha: 1,
      scale: 1,
      x: h.x - 16,
      duration: 260,
      yoyo: true,
      repeat: 1,
      onComplete: () => h.destroy(),
    });
    scene.time.delayedCall(GARAGE_LIFE_MS.horn, () => (this.busy = false));
  }
}

/**
 * Kolo u zdi: rám a zvonek (zazvoní a zahoupe se). Pneumatiky jsou splasklé, takže rám stojí
 * o `tireSag` níž; jak pumpička kola nafukuje (úkol pošle `spot-rise`), rám se zvedá a naklání
 * podle toho, které kolo je už nafouknuté.
 */
export class BikeBell {
  busy = false;
  /** Kolikrát zazvonil (testy). */
  rang = 0;
  private readonly bell: Phaser.GameObjects.Image;
  private readonly frame: Phaser.GameObjects.Image;
  private readonly zone: Phaser.GameObjects.Zone;
  /** o kolik px se už zvedlo přední a zadní kolo */
  private readonly lift = { front: 0, back: 0 };
  private readonly pivot: { x: number; y: number };

  constructor(private readonly scene: Phaser.Scene) {
    const B = GARAGE.bell;
    // rám kola je nad prachem na podlaze (zametá se i pod kolem), zvonek na řídítkách
    const T = GARAGE.bikeTex;
    const [front, back] = GARAGE.wheels;
    this.pivot = { x: (front.x + back.x) / 2, y: (front.y + back.y) / 2 };
    this.frame = scene.add
      .image(this.pivot.x, this.pivot.y, 'g_bike')
      .setOrigin((this.pivot.x - T.x) / T.w, (this.pivot.y - T.y) / T.h)
      .setDepth(3.5);
    this.bell = scene.add.image(B.x, B.y + 16, 'g_bell').setOrigin(0.5, 0.85).setDepth(3.6);
    this.zone = scene.add
      .zone(B.x, B.y, 76, 70)
      .setDepth(3.7)
      .setInteractive({ useHandCursor: true })
      .setName('bike_bell')
      .on('pointerdown', () => this.ring());
    const onRise = (task: string, spot: string, lift: number) => {
      if (task !== 'pump' || !(spot in this.lift)) return;
      this.lift[spot as 'front' | 'back'] = lift;
      this.place();
    };
    scene.events.on(SPOT_RISE_EVENT, onRise);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(SPOT_RISE_EVENT, onRise));
    this.place();
  }

  /** Rám jede s koly: střed mezi koly klesne o průměr splasknutí, náklon podle rozdílu. */
  private place(): void {
    const [front, back] = GARAGE.wheels;
    const sag = GARAGE.tireSag;
    const yF = sag - this.lift.front;
    const yB = sag - this.lift.back;
    const rot = Math.atan2(yB - yF, back.x - front.x);
    const { x: px, y: py } = this.pivot;
    const cy = py + (yF + yB) / 2;
    this.frame.setPosition(px, cy).setRotation(rot);
    const B = GARAGE.bell;
    const at = (x: number, y: number) => {
      const dx = x - px;
      const dy = y - py;
      return { x: px + dx * Math.cos(rot) - dy * Math.sin(rot), y: cy + dx * Math.sin(rot) + dy * Math.cos(rot) };
    };
    const b = at(B.x, B.y + 16);
    this.bell.setPosition(b.x, b.y);
    if (!this.busy) this.bell.setAngle(Phaser.Math.RadToDeg(rot));
    const z = at(B.x, B.y);
    this.zone.setPosition(z.x, z.y);
  }

  /** Jak vysoko je teď rám proti nafouknutému kolu (testy). */
  get sagNow(): number {
    return this.frame.y - this.pivot.y;
  }

  ring(): void {
    if (this.busy) return;
    this.busy = true;
    this.rang++;
    const { scene, bell } = this;
    playSample('bell');
    scene.tweens.add({ targets: bell, angle: { from: -18, to: 18 }, duration: 70, yoyo: true, repeat: 4, onComplete: () => bell.setRotation(this.frame.rotation) });
    sparkleBurst(scene, bell.x, bell.y - 30, 6);
    scene.time.delayedCall(GARAGE_LIFE_MS.bell, () => (this.busy = false));
  }
}

/** Krabice v rohu: na ťuknutí z ní vykoukne myška, mrkne, pískne a zase se schová. */
export class MouseBox {
  busy = false;
  /** Kolikrát myška vykoukla (testy). */
  peeked = 0;
  private readonly mouse: Phaser.GameObjects.Image;
  private readonly hidden: number;

  constructor(private readonly scene: Phaser.Scene) {
    const X = GARAGE.box;
    const top = X.y - X.h / 2 - 28;
    scene.add.image(X.x, top, 'g_box').setOrigin(0.5, 0).setDepth(2);
    // myška schovaná za přední stěnou (otvor krabice je 28 px pod vrškem textury)
    this.hidden = top + 28 + 40;
    this.mouse = scene.add.image(X.x + 4, this.hidden, 'g_mouse').setDepth(2.1);
    scene.add.image(X.x, top, 'g_box_front').setOrigin(0.5, 0).setDepth(2.2);
    scene.add
      .zone(X.x, X.y - 10, X.w, X.h + 30)
      .setDepth(2.3)
      .setInteractive({ useHandCursor: true })
      .setName('mouse_box')
      .on('pointerdown', () => this.peek());
  }

  peek(): void {
    if (this.busy) return;
    this.busy = true;
    this.peeked++;
    const { scene, mouse } = this;
    scene.tweens.chain({
      tweens: [
        { targets: mouse, y: this.hidden - 46, duration: 380, ease: 'Back.easeOut', onComplete: () => playSample('mouse') },
        { targets: mouse, angle: { from: -8, to: 8 }, duration: 260, yoyo: true, repeat: 1 },
        {
          targets: mouse,
          angle: 0,
          duration: 200,
          onComplete: () => {
            mouse.setTexture('g_mouse_blink');
            scene.time.delayedCall(180, () => mouse.setTexture('g_mouse'));
          },
        },
        { targets: mouse, y: this.hidden, duration: 300, delay: GARAGE_LIFE_MS.mouseUp - 1300, ease: 'Sine.easeIn' },
      ],
      onComplete: () => (this.busy = false),
    });
  }
}

/** Háček na koště (nad pověšeným koštětem, ať je provlečený poutkem); `x`, `y` = spodek štětin. */
export function addBroomHook(scene: Phaser.Scene, x: number, y: number): void {
  scene.add.image(x + HOOK_AT.dx, y + HOOK_AT.dy, 'broom_hook').setOrigin(0, 0).setDepth(31);
}
