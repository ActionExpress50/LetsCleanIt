import Phaser from 'phaser';
import { BATH_CACTUS, BATH_WINDOW, BATHROOM, SHAMPOO_BASE, SHAMPOOS } from '../art/bathroom';
import { playSample, sfx } from '../core/audio';
import { bubbles, sparkleBurst } from './effects';
import { AutoBack } from './LivingRoomLife';

/**
 * Živé věci v koupelně, na ťuknutí:
 *  - okno se otevře a dovnitř přiletí ptáček, proletí koupelnou a zase vyletí,
 *  - kaktus na parapetu zalije mráček, kaktus se protáhne, usměje a vykvete,
 *  - umyvadlo se napustí a samo se zase vypustí,
 *  - lahvička šamponu spadne do vany a na okraji se objeví nová.
 * Každý efekt se po chvilce sám vrátí (pravidlo pro všechny místnosti), ať jde pustit znovu.
 */

/** Jak dlouho efekt vydrží, než se sám vrátí (ms). */
export const BATH_LIFE_MS = { window: 5200, cactus: 4500, sink: 2600 } as const;

/** Okno nad vanou: obě křídla se otevřou, přiletí ptáček, proletí kolem a vyletí, okno se zavře. */
export class BathWindow {
  open = false;
  /** Kolikrát se otevřelo (testy). */
  opened = 0;
  private readonly sashes: Phaser.GameObjects.Image[];

  constructor(private readonly scene: Phaser.Scene) {
    const { x, y, w, h } = BATH_WINDOW;
    // pant je u rámu: levé křídlo se otáčí kolem levého kraje skla, pravé kolem pravého
    const inset = 7 / (w / 2);
    const left = scene.add.image(x + 7, y, 'sash_left').setOrigin(inset, 0).setDepth(1.2);
    const right = scene.add.image(x + w - 7, y, 'sash_right').setOrigin(1 - inset, 0).setDepth(1.2);
    this.sashes = [left, right];
    scene.add
      .zone(x + w / 2, y + h / 2, w + 20, h + 20)
      .setDepth(1.25)
      .setInteractive({ useHandCursor: true })
      .setName('bath_window')
      .on('pointerdown', () => this.openUp());
  }

  openUp(): void {
    if (this.open) return;
    this.open = true;
    this.opened++;
    const { scene } = this;
    playSample('window_open');
    scene.tweens.add({ targets: this.sashes, scaleX: 0.22, duration: 520, ease: 'Sine.easeInOut' });
    scene.time.delayedCall(500, () => this.bird());
    scene.time.delayedCall(BATH_LIFE_MS.window, () => {
      playSample('window_close');
      scene.tweens.add({
        targets: this.sashes,
        scaleX: 1,
        duration: 480,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          this.open = false;
        },
      });
    });
  }

  /** Ptáček vletí oknem, udělá kolečko po koupelně a vyletí zpátky ven. */
  private bird(): void {
    const { scene } = this;
    const { x, y, w, h } = BATH_WINDOW;
    const sx = x + w / 2;
    const sy = y + h / 2;
    const b = scene.add.image(sx, sy, 'bird_fly_up').setScale(0.2).setDepth(1.1);
    const flap = scene.time.addEvent({
      delay: 140,
      loop: true,
      callback: () => b.setTexture(b.texture.key === 'bird_fly_up' ? 'bird_fly_down' : 'bird_fly_up'),
    });
    playSample('wings');
    playSample('bird');
    const path = new Phaser.Curves.Spline([
      sx, sy,
      sx + 80, sy - 40,
      560, 200,
      820, 160,
      900, 260,
      700, 330,
      480, 260,
      sx + 30, sy - 10,
      sx, sy,
    ]);
    const t = { p: 0 };
    let lastX = sx;
    scene.tweens.add({
      targets: t,
      p: 1,
      duration: 4000,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const pt = path.getPoint(t.p);
        b.setPosition(pt.x, pt.y);
        // uvnitř je ptáček velký a před vším, u okna malý a za rámem (je venku)
        const near = Math.min(t.p, 1 - t.p);
        b.setScale(Phaser.Math.Clamp(0.2 + near * 4, 0.2, 0.8));
        b.setDepth(near > 0.06 ? 40 : 1.1);
        if (Math.abs(pt.x - lastX) > 0.5) b.setFlipX(pt.x < lastX);
        lastX = pt.x;
      },
      onComplete: () => {
        flap.remove();
        b.destroy();
      },
    });
    scene.time.delayedCall(1900, () => playSample('bird'));
    scene.time.delayedCall(3200, () => playSample('wings'));
  }
}

/** Kaktus na parapetu: přiletí mráček a zalije ho, kaktus se protáhne, usměje a vykvete. */
export class BathCactus {
  watered = false;
  private readonly plant: Phaser.GameObjects.Image;
  private readonly flower: Phaser.GameObjects.Image;
  private readonly cloud: Phaser.GameObjects.Image;
  private readonly rain: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly back: AutoBack;

  constructor(private readonly scene: Phaser.Scene) {
    this.back = new AutoBack(scene);
    const { x, y, h } = BATH_CACTUS;
    // pata květináče je 4 px nad spodkem textury
    this.plant = scene.add.image(x, y + 4, 'bath_cactus').setOrigin(0.5, 1).setDepth(1.3);
    this.flower = scene.add.image(x, y - h + 16, 'cactus_flower').setDepth(1.32).setScale(0);
    this.cloud = scene.add.image(x, y - h - 18, 'cloud_rain').setScale(0.36).setDepth(1.36).setAlpha(0);
    this.rain = scene.add
      .particles(x, y - h - 8, 'raindrop', {
        x: { min: -30, max: 30 },
        speedY: { min: 160, max: 200 },
        lifespan: 380,
        frequency: 60,
        scale: { min: 0.55, max: 0.75 },
        alpha: { start: 0.95, end: 0.3 },
        emitting: false,
      })
      .setDepth(1.34);
    scene.add
      .zone(x, y - h / 2, 64, h - 6)
      .setDepth(1.4)
      .setInteractive({ useHandCursor: true })
      .setName('bath_cactus')
      .on('pointerdown', () => this.tap());
  }

  tap(): void {
    const { scene, plant, flower, cloud } = this;
    this.watered = !this.watered;
    scene.tweens.killTweensOf([plant, flower, cloud]);
    if (this.watered) {
      this.back.start(BATH_LIFE_MS.cactus, () => this.watered && this.tap());
      sfx.tap();
      cloud.setX(plant.x - 50);
      scene.tweens.add({ targets: cloud, alpha: 1, x: plant.x, duration: 400, ease: 'Sine.easeOut' });
      scene.time.delayedCall(350, () => {
        if (!this.watered) return;
        this.rain.start();
        playSample('rain', { seconds: 1.35 });
      });
      scene.time.delayedCall(1700, () => {
        this.rain.stop();
        if (!this.watered) return;
        scene.tweens.add({ targets: cloud, alpha: 0, x: plant.x + 50, duration: 500 });
        plant.setTexture('bath_cactus_happy');
        sfx.correct();
        scene.tweens.add({ targets: plant, scaleY: 1.16, scaleX: 0.94, duration: 260, ease: 'Back.easeOut' });
        flower.setY(plant.y - plant.height * 1.16 + 16);
        scene.tweens.add({ targets: flower, scale: 1, angle: { from: -90, to: 0 }, duration: 380, delay: 150, ease: 'Back.easeOut' });
        scene.time.delayedCall(300, () => sparkleBurst(scene, flower.x, flower.y, 6));
      });
    } else {
      this.back.cancel();
      this.rain.stop();
      plant.setTexture('bath_cactus');
      scene.tweens.add({ targets: cloud, alpha: 0, duration: 250 });
      scene.tweens.add({ targets: flower, scale: 0, duration: 240, ease: 'Back.easeIn' });
      scene.tweens.add({ targets: plant, scaleY: 1, scaleX: 1, duration: 300, ease: 'Sine.easeInOut' });
    }
  }
}

/** Umyvadlo: ťuknutí na kohoutek ho napustí (teče voda), pak se voda samo vypustí s vírem. */
export class SinkTap {
  busy = false;
  /** Kolikrát se napustilo (testy). */
  filled = 0;
  private readonly water: Phaser.GameObjects.Image;
  private readonly stream: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    const B = BATHROOM.sinkBasin;
    const S = BATHROOM.sinkSpout;
    // nad umyvadlem i pastou (15, 16), pod nástroji
    this.water = scene.add.image(B.x, B.y, 'sink_water').setDepth(16.5).setScale(0.2, 0.2).setAlpha(0);
    this.stream = scene.add.image(S.x, S.y, 'bath_stream').setOrigin(0.5, 0).setDepth(16.6).setScale(0.7, 0.6).setVisible(false);
    // kohoutek a kohouty umyvadla (nad pastou, ať ťuknutí nechytí umyvadlo)
    scene.add
      .zone(BATHROOM.sink.x, BATHROOM.sink.y - BATHROOM.sink.h / 2 + 32, 110, 64)
      .setDepth(17)
      .setInteractive({ useHandCursor: true })
      .setName('sink_tap')
      .on('pointerdown', () => this.fill());
  }

  fill(): void {
    if (this.busy) return;
    this.busy = true;
    this.filled++;
    const { scene, water, stream } = this;
    const B = BATHROOM.sinkBasin;
    sfx.tap();
    stream.setVisible(true).setAlpha(1).setScale(0.4, 0.1);
    scene.tweens.add({ targets: stream, scaleX: 0.7, scaleY: 0.6, duration: 160 });
    playSample('tap', { seconds: 1.3 });
    water.setAngle(0).setPosition(B.x, B.y);
    scene.tweens.add({ targets: water, alpha: 1, scaleX: 1, scaleY: 1, duration: 1300, ease: 'Sine.easeOut' });
    scene.time.delayedCall(1300, () => {
      scene.tweens.add({ targets: stream, alpha: 0, scaleX: 0.3, duration: 160, onComplete: () => stream.setVisible(false) });
      bubbles(scene, B.x, B.y - 6, 5, 50);
    });
    // samo se vypustí: hladina klesá do výpusti a zakroutí se
    scene.time.delayedCall(1300 + BATH_LIFE_MS.sink, () => {
      playSample('drain');
      scene.tweens.add({
        targets: water,
        scaleX: 0.15,
        scaleY: 0.15,
        alpha: 0,
        y: B.y + 6,
        duration: 1100,
        ease: 'Sine.easeIn',
        onComplete: () => {
          this.busy = false;
        },
      });
      bubbles(scene, B.x, B.y + 4, 4, 14);
    });
  }
}

/** Šampony na okraji vany: ťuknutá lahvička spadne do vany (žbluňk) a na okraji se objeví nová. */
export class Shampoos {
  /** Kolikrát už nějaká spadla (testy). */
  dropped = 0;
  private readonly busy = new Set<string>();

  constructor(private readonly scene: Phaser.Scene) {
    for (const s of SHAMPOOS) {
      // před zadním okrajem vany (5), za kohoutkem
      const img = scene.add.image(s.x, SHAMPOO_BASE, s.id).setOrigin(0.5, 1).setDepth(5.2).setName(s.id);
      img.setInteractive({
        hitArea: new Phaser.Geom.Rectangle(-8, -10, img.width + 16, img.height + 14),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      });
      img.on('pointerdown', () => this.drop(img, s.id));
    }
  }

  private drop(img: Phaser.GameObjects.Image, id: string): void {
    if (this.busy.has(id)) return;
    this.busy.add(id);
    this.dropped++;
    const { scene } = this;
    const home = { x: img.x, y: img.y };
    const water = scene.children.getByName('tub') as Phaser.GameObjects.Image | null;
    const full = Boolean(water?.visible);
    const landY = BATHROOM.tub.y - BATHROOM.tub.h / 2 + 62;
    sfx.pick();
    scene.tweens.chain({
      targets: img,
      tweens: [
        // zakymácí se a převrhne dopředu do vany
        { angle: -14, duration: 110, ease: 'Sine.easeOut' },
        { angle: 8, duration: 110, ease: 'Sine.easeInOut' },
        {
          angle: -100,
          x: home.x - 46,
          y: home.y - 18,
          duration: 260,
          ease: 'Sine.easeOut',
        },
        {
          y: landY + 30,
          x: home.x - 70,
          duration: 300,
          ease: 'Quad.easeIn',
          // za přední stěnu jde, až je pod zadním okrajem (jinak by přes ni byl vidět okraj)
          onUpdate: () => {
            if (img.depth > 5 && img.y > landY + 8) img.setDepth(4.5);
          },
          onComplete: () => {
            if (full) {
              playSample('plop');
              bubbles(scene, img.x, landY, 10, 40);
              sparkleBurst(scene, img.x, landY, 5, 'blue');
            } else playSample('toy');
          },
        },
        // potopí se / zmizí ve vaně
        { y: landY + 60, alpha: 0, duration: 500, delay: 300, ease: 'Sine.easeIn' },
      ],
      onComplete: () => {
        // nová lahvička vyskočí na svém místě
        img.setPosition(home.x, home.y).setAngle(0).setAlpha(1).setDepth(5.2).setScale(0);
        scene.tweens.add({
          targets: img,
          scale: 1,
          duration: 360,
          delay: 250,
          ease: 'Back.easeOut',
          onStart: () => sfx.pop(),
          onComplete: () => {
            sparkleBurst(scene, home.x, home.y - img.height / 2, 5);
            this.busy.delete(id);
          },
        });
      },
    });
  }
}

/** Stojánek na štětku: vnitřek za štětkou (30), přední stěna před ní (31). */
export function addBrushHolder(scene: Phaser.Scene, x: number, y: number): void {
  scene.add.image(x, y, 'brush_holder_inside').setDepth(29);
  scene.add.image(x, y, 'brush_holder').setDepth(31);
}
