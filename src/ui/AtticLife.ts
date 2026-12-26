import Phaser from 'phaser';
import { ATTIC } from '../art/attic';
import { OUTDOOR_TREE } from '../art/backdrops';
import { playSample } from '../core/audio';
import { dustPuff, sparkleBurst } from './effects';

/**
 * Živé věci v podkroví, na ťuknutí:
 *  - kulaté okénko ve vikýři: na parapet venku přiletí ptáček, zazpívá a zase uletí,
 *  - stará postel zapéruje (hop!),
 *  - houpací křeslo se rozhoupe a pomalu se zastaví (až z něj je pryč prostěradlo),
 *  - hrací skříňka na stole: víčko se otevře, tanečnice se točí a hraje písnička.
 * Pavoučci odnesení k okýnku vylezou ven a usadí se v nové pavučince za oknem.
 * Každý efekt se sám vrátí, ať jde pustit znovu.
 */

/** Jak dlouho efekty trvají (ms). */
export const ATTIC_LIFE_MS = { bird: 3800, rock: 2800, bounce: 650, music: 7700, spiders: 2200 } as const;

/** Kam se pavoučci venku usadí (do pavučinky v levém horním rohu okénka), vůči středu okénka. */
const SPIDER_HOME: readonly [number, number][] = [[-30, -34], [-14, -44], [-20, -22]];

/** Kulaté okénko: venku obloha a koruna stromu, přes ně rám s otevřeným křídlem. */
export class AtticWindow {
  busy = false;
  /** Kolikrát přiletěl ptáček (testy). */
  visits = 0;
  /** Pavoučci jsou venku v nové pavučince (testy). */
  spidersOut = false;
  private readonly mask: Phaser.Display.Masks.GeometryMask;
  private readonly web: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y, r } = ATTIC.window;
    const shape = scene.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillCircle(x, y, r + 2);
    this.mask = shape.createGeometryMask();
    // venku: zmenšená krajina z úvodu (obloha, kopce, jabloň), díváme se z výšky
    const k = 0.36;
    const x0 = x - 1010 * k;
    const y0 = y - 400 * k;
    scene.add.image(x0, y0, 'bg_outdoor').setOrigin(0, 0).setScale(k).setDepth(0.1).setMask(this.mask);
    scene.add
      .image(x0 + OUTDOOR_TREE.x * k, y0 + OUTDOOR_TREE.y * k, 'outdoor_tree')
      .setOrigin(0, 0)
      .setScale(k)
      .setDepth(0.11)
      .setMask(this.mask);
    // mráček pomalu pluje přes okénko
    const cloud = scene.add.image(x - r - 40, y - 26, 'cloud').setScale(0.3).setAlpha(0.9).setDepth(0.12).setMask(this.mask);
    scene.tweens.add({ targets: cloud, x: x + r + 40, duration: 16000, repeat: -1, repeatDelay: 3000 });
    this.web = scene.add.image(x - r + 30, y - r + 28, 'a_web_out').setDepth(0.15).setAlpha(0).setMask(this.mask).setName('a_web_out');
    scene.add.image(x, y, 'a_window').setDepth(0.3);
    // prach poletuje v paprsku slunce
    scene.add
      .particles(x - 30, y + 140, 'dustpuff', {
        x: { min: -110, max: 110 },
        y: { min: -90, max: 200 },
        speedX: { min: -6, max: 6 },
        speedY: { min: -8, max: 4 },
        scale: { min: 0.05, max: 0.1 },
        alpha: { start: 0, end: 0.7, ease: 'Sine.easeInOut', yoyo: true } as never,
        lifespan: 4000,
        frequency: 380,
      })
      .setDepth(1.2);
    scene.add
      .zone(x, y, r * 2, r * 2)
      .setDepth(0.6)
      .setInteractive({ useHandCursor: true })
      .setName('a_window')
      .on('pointerdown', () => this.visit());
    const onDone = (id: string, quiet: boolean) => {
      if (id === 'spiders') this.spidersLeave(quiet);
    };
    scene.events.on('task-done', onDone);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off('task-done', onDone));
  }

  /** Na parapet venku přiletí ptáček, zazpívá, poskočí a zase uletí. */
  visit(): void {
    if (this.busy) return;
    this.busy = true;
    this.visits++;
    const { scene } = this;
    const { x, y, r } = ATTIC.window;
    // nožičky stojí na spodním okraji okénka (rám je přes ptáčka, nožičky musí být vidět nad ním)
    const seat = { x: x + 10, y: y + r - 5 };
    const b = scene.add.image(x + r + 40, y - 40, 'bird_fly_up').setScale(0.5).setOrigin(0.5, 0.9).setDepth(0.2).setMask(this.mask);
    const flap = scene.time.addEvent({
      delay: 120,
      loop: true,
      callback: () => b.setTexture(b.texture.key === 'bird_fly_up' ? 'bird_fly_down' : 'bird_fly_up'),
    });
    scene.tweens.chain({
      targets: b,
      tweens: [
        {
          x: seat.x,
          y: seat.y,
          duration: 900,
          ease: 'Sine.easeOut',
          onComplete: () => {
            flap.paused = true;
            b.setTexture('a_bird_sit').setScale(0.5);
            playSample('bird', { level: 0.7 }); // je venku, tak tišeji
          },
        },
        { y: seat.y - 10, duration: 160, yoyo: true, repeat: 2, ease: 'Sine.easeOut', delay: 500 },
        {
          x: x - r - 50,
          y: y - 50,
          delay: 600,
          duration: 1000,
          ease: 'Sine.easeIn',
          onStart: () => {
            flap.paused = false;
            b.setTexture('bird_fly_up');
          },
        },
      ],
      onComplete: () => {
        flap.remove();
        b.destroy();
        this.busy = false;
      },
    });
  }

  /**
   * Pavoučci odnesení k okýnku vylezou ven a usadí se v nové pavučince v rohu za oknem
   * (`quiet` = obnovení uklizeného podkroví: rovnou na místě).
   */
  private spidersLeave(quiet: boolean): void {
    const { scene } = this;
    const { x, y } = ATTIC.window;
    const spiders = scene.children.list.filter(
      (o): o is Phaser.GameObjects.Image => o instanceof Phaser.GameObjects.Image && o.texture.key === 'a_spider',
    );
    this.spidersOut = true;
    const go = () => {
      this.web.setAlpha(1);
      spiders.forEach((s, i) => {
        const [dx, dy] = SPIDER_HOME[i % SPIDER_HOME.length];
        scene.tweens.killTweensOf(s);
        s.setDepth(0.2).setMask(this.mask).setPosition(x + dx, y + dy).setScale(0.26).setAngle(0);
      });
    };
    if (quiet) {
      go();
      return;
    }
    // pavoučci nejdřív venku upředou pavučinku, pak k ní vylezou
    scene.time.delayedCall(500, () => {
      scene.tweens.add({ targets: this.web, alpha: 1, duration: 700 });
      spiders.forEach((s, i) => {
        const [dx, dy] = SPIDER_HOME[i % SPIDER_HOME.length];
        scene.tweens.chain({
          targets: s,
          tweens: [
            { y: s.y - 12, duration: 160, yoyo: true, delay: i * 220, ease: 'Sine.easeOut' },
            {
              x: x + dx,
              y: y + dy,
              scale: 0.26,
              duration: 1100,
              ease: 'Sine.easeInOut',
              onStart: () => s.setDepth(0.2).setMask(this.mask),
            },
          ],
          onComplete: () => sparkleBurst(scene, x + dx, y + dy, 4),
        });
      });
    });
  }
}

/** Stará postel: ťuknutí ji rozpéruje, peřina poskočí a z matrace se trochu zapráší. */
export class AtticBed {
  busy = false;
  /** Kolikrát postel zapérovala (testy). */
  bounces = 0;
  private readonly img: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene, d: { x: number; y: number }) {
    const { w, h } = ATTIC.bed;
    // před prachovkou v koutě (postel je blíž), za košem na prádlo
    this.img = scene.add.image(d.x, d.y + h / 2, 'a_bed').setOrigin(0.5, 1).setDepth(3.6);
    scene.add
      .zone(d.x, d.y + 20, w - 20, h - 60)
      .setDepth(3.7)
      .setInteractive({ useHandCursor: true })
      .setName('a_bed')
      .on('pointerdown', () => this.bounce());
  }

  bounce(): void {
    if (this.busy) return;
    this.busy = true;
    this.bounces++;
    const { scene, img } = this;
    playSample('bed');
    dustPuff(scene, img.x + 20, img.y - 110, 3, 60);
    // co leží na posteli (šála), nadskočí s ní
    const { w, h } = ATTIC.bed;
    const top = img.y - h;
    for (const o of scene.children.list) {
      if (!(o instanceof Phaser.GameObjects.Image) || o.texture.key !== 'a_scarf' || scene.tweens.isTweening(o)) continue;
      if (Math.abs(o.x - img.x) > w / 2 || o.y < top || o.y > img.y) continue;
      scene.tweens.add({ targets: o, y: o.y - 12, duration: 150, delay: 90, yoyo: true, ease: 'Sine.easeOut' });
    }
    scene.tweens.chain({
      targets: img,
      tweens: [
        { scaleY: 0.9, scaleX: 1.03, duration: 110, ease: 'Sine.easeOut' },
        { scaleY: 1.06, scaleX: 0.98, duration: 160, ease: 'Sine.easeOut' },
        { scaleY: 1, scaleX: 1, duration: ATTIC_LIFE_MS.bounce - 270, ease: 'Bounce.easeOut' },
      ],
      onComplete: () => (this.busy = false),
    });
  }
}

/** Houpací křeslo: ťuknutí ho rozhoupe, pomalu se zastaví. Pod prostěradlem se nehoupe. */
export class Rocker {
  busy = false;
  /** Kolikrát se křeslo rozhoupalo (testy). */
  rocks = 0;
  private readonly img: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene, d: { x: number; y: number }) {
    const { w, h } = ATTIC.chair;
    // houpe se dopředu a dozadu na ližinách (spodek zůstává na zemi); smeták opřený v koutě je za ním
    this.img = scene.add.image(d.x, d.y + h / 2 - 8, 'a_armchair').setOrigin(0.5, (h - 8) / h).setDepth(4).setName('a_armchair');
    scene.add
      .zone(d.x, d.y, w - 30, h - 20)
      .setDepth(4.1)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.rock());
  }

  /** Leží na křesle ještě prostěradlo? */
  private get covered(): boolean {
    return this.scene.children.list.some(
      (o) => o instanceof Phaser.GameObjects.Image && o.texture.key === 'a_sheet' && o.visible
        && Math.abs(o.x - this.img.x) < 60 && Math.abs(o.y - (this.img.y - ATTIC.chair.h / 2)) < 80,
    );
  }

  rock(): void {
    if (this.busy || this.covered) return;
    this.busy = true;
    this.rocks++;
    const { scene, img } = this;
    let lastSide = 0;
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ATTIC_LIFE_MS.rock,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        // křeslo je k nám čelem a ližiny vedou dozadu: houpe se dopředu (k nám, trochu se
        // zvětší) a dozadu (od nás), opěradlo se při tom naklání, takže se zkracuje
        const k = Math.sin(t * Math.PI * 6) * (1 - t);
        img.setScale(1 + 0.025 * k, 1 - 0.06 * Math.abs(k));
        const side = Math.sign(Math.cos(t * Math.PI * 6));
        if (side !== lastSide && t < 0.8) playSample('rocking', { level: 1 - 0.6 * t });
        lastSide = side;
      },
      onComplete: () => {
        img.setScale(1);
        this.busy = false;
      },
    });
  }
}

/** Hrací skříňka: víčko se otevře, vyskočí tanečnice, točí se a hraje ukolébavka. */
export class MusicBox {
  busy = false;
  /** Kolikrát hrála (testy). */
  plays = 0;
  private readonly lid: Phaser.GameObjects.Image;
  private readonly dancer: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene, private readonly d: { x: number; y: number }) {
    // nad stolem a jeho prachem (stůl je 15, prach 16)
    const depth = 16.5;
    this.dancer = scene.add.image(d.x, d.y - 38, 'a_dancer').setOrigin(0.5, 1).setScale(1, 0).setDepth(depth - 0.05);
    scene.add.image(d.x, d.y, 'a_musicbox').setOrigin(0.5, 1).setDepth(depth);
    // víčko má pant vlevo
    this.lid = scene.add.image(d.x - 38, d.y - 36, 'a_musicbox_lid').setOrigin(0.04, 0.85).setDepth(depth + 0.1);
    scene.add
      .zone(d.x, d.y - 30, 84, 84)
      .setDepth(depth + 0.2)
      .setInteractive({ useHandCursor: true })
      .setName('a_musicbox')
      .on('pointerdown', () => this.play());
  }

  play(): void {
    if (this.busy) return;
    this.busy = true;
    this.plays++;
    const { scene, lid, dancer, d } = this;
    playSample('music_open');
    scene.tweens.add({ targets: lid, angle: -105, duration: 260, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: dancer, scaleY: 1, duration: 300, delay: 120, ease: 'Back.easeOut' });
    // melodie se prodlužuje po kouscích: když dítě odejde z místnosti, hned ztichne
    const melody = scene.time.addEvent({
      delay: 150,
      startAt: 0,
      loop: true,
      callback: () => playSample('music_box'),
    });
    const spin = scene.tweens.add({ targets: dancer, scaleX: -1, duration: 260, yoyo: true, repeat: -1, delay: 420, ease: 'Sine.easeInOut' });
    const notes = scene.time.addEvent({
      delay: 500,
      repeat: 13,
      callback: () => {
        const n = scene.add.image(d.x + (Math.random() - 0.5) * 30, d.y - 60, 'music_note').setScale(0.45).setDepth(17);
        scene.tweens.add({
          targets: n,
          y: n.y - 70,
          x: n.x + (Math.random() - 0.5) * 50,
          alpha: 0,
          duration: 1400,
          ease: 'Sine.easeOut',
          onComplete: () => n.destroy(),
        });
      },
    });
    scene.time.delayedCall(ATTIC_LIFE_MS.music, () => {
      spin.stop();
      notes.remove();
      melody.remove();
      dancer.setScale(1, 1);
      scene.tweens.add({ targets: dancer, scaleY: 0, duration: 200, ease: 'Sine.easeIn' });
      scene.tweens.add({
        targets: lid,
        angle: 0,
        delay: 150,
        duration: 300,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          playSample('music_close');
          this.busy = false;
        },
      });
    });
  }
}
