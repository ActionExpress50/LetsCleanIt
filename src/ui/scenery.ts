import Phaser from 'phaser';
import { DESIGN_W } from '../core/validate';
import { OUTDOOR_FRONT_Y, OUTDOOR_TREE, TREE_APPLES } from '../art/backdrops';

/** Hloubky vrstev venku: za stromem se dá schovat (veverka), jablíčka padají do trávy. */
export const OUTDOOR_DEPTH = { back: -10, behindTree: -8, tree: -7, apples: -6, front: -5 } as const;
/** Měřítko jablíčka na stromě (textura `apple` je 60×60). */
const APPLE_SCALE = 0.38;

export interface Outdoor {
  /** Jablíčka na stromě (sprity, ať můžou spadnout). */
  apples: Phaser.GameObjects.Image[];
  appleScale: number;
}

/** Venku: obloha se sluníčkem, jabloň s jablíčky, tráva s plotem a kytičkami. */
export function outdoorBackdrop(scene: Phaser.Scene): Outdoor {
  scene.add.image(0, 0, 'bg_outdoor').setOrigin(0, 0).setDepth(OUTDOOR_DEPTH.back);
  scene.add.image(OUTDOOR_TREE.x, OUTDOOR_TREE.y, 'outdoor_tree').setOrigin(0, 0).setDepth(OUTDOOR_DEPTH.tree);
  const apples = TREE_APPLES.map(([x, y]) =>
    scene.add.image(x, y, 'apple').setOrigin(0.5, 0.57).setScale(APPLE_SCALE).setDepth(OUTDOOR_DEPTH.apples),
  );
  scene.add.image(0, OUTDOOR_FRONT_Y, 'outdoor_front').setOrigin(0, 0).setDepth(OUTDOOR_DEPTH.front);
  return { apples, appleScale: APPLE_SCALE };
}

/** Mraky, které pomalu plují oblohou a za okrajem se vrátí na začátek. [x, y, měřítko] */
export function driftingClouds(scene: Phaser.Scene, clouds: [number, number, number][]): Phaser.GameObjects.Image[] {
  return clouds.map(([x, y, s]) => {
    const c = scene.add.image(x, y, 'cloud').setScale(s).setAlpha(0.95);
    const speed = 9 + s * 8; // px za sekundu, bližší (větší) mraky rychleji
    const margin = 140 * s;
    const run = (from: number) => {
      c.x = from;
      scene.tweens.add({
        targets: c,
        x: DESIGN_W + margin,
        duration: ((DESIGN_W + margin - from) / speed) * 1000,
        onComplete: () => run(-margin),
      });
    };
    run(x);
    return c;
  });
}

export interface Mascot {
  image: Phaser.GameObjects.Image;
  /** Zamává rukou (pár mávnutí), pak zase stojí a mrká. */
  wave: (onDone?: () => void) => void;
}

/** Pomocníček: pohupuje se, mrká a na požádání zamává. */
export function mascotIdle(scene: Phaser.Scene, x: number, y: number): Mascot {
  const m = scene.add.image(x, y, 'mascot').setOrigin(0.5, 0.95);
  let waving = false;
  scene.tweens.add({ targets: m, scaleY: 0.96, scaleX: 1.03, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const blink = () => {
    if (!m.active) return;
    if (!waving) {
      m.setTexture('mascot_blink');
      scene.time.delayedCall(140, () => m.active && !waving && m.setTexture('mascot'));
    }
    scene.time.delayedCall(2200 + Math.random() * 2400, blink);
  };
  scene.time.delayedCall(1500, blink);
  const wave = (onDone?: () => void) => {
    if (waving || !m.active) return onDone?.();
    waving = true;
    const frames = 8;
    for (let i = 0; i <= frames; i++) {
      scene.time.delayedCall(i * 190, () => {
        if (!m.active) return;
        if (i < frames) {
          m.setTexture(i % 2 ? 'mascot_wave2' : 'mascot_wave1');
        } else {
          m.setTexture('mascot');
          waving = false;
          onDone?.();
        }
      });
    }
  };
  return { image: m, wave };
}
