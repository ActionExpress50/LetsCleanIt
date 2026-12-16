import Phaser from 'phaser';

/**
 * Barvy třpytek. Canvas renderer (výchozí, viz core/config.ts) neumí obarvit texturu tintem,
 * proto má textura `sparkle` i `confetti` barevné výřezy a vybírá se mezi nimi.
 */
export type SparkleColor = 'gold' | 'white' | 'blue';
const SPARKLE_FRAMES: Record<SparkleColor, string[]> = {
  gold: ['g', 'g', 'w'],
  white: ['w'],
  blue: ['b', 'w'],
};

/** Krátký výbuch třpytek – odměna za každou správnou akci. */
export function sparkleBurst(scene: Phaser.Scene, x: number, y: number, count = 10, color: SparkleColor = 'gold'): void {
  const p = scene.add.particles(x, y, 'sparkle', {
    frame: SPARKLE_FRAMES[color],
    speed: { min: 80, max: 240 },
    lifespan: 650,
    scale: { start: 1.1, end: 0 },
    rotate: { min: 0, max: 360 },
    emitting: false,
  });
  p.setDepth(200);
  p.explode(count);
  scene.time.delayedCall(900, () => p.destroy());
}

/** Mýdlové bublinky (drhnutí, umytí). */
export function bubbles(scene: Phaser.Scene, x: number, y: number, count = 3, spread = 20): void {
  const p = scene.add.particles(x, y, 'bubble', {
    x: { min: -spread, max: spread },
    y: { min: -spread / 2, max: spread / 2 },
    speedY: { min: -110, max: -40 },
    speedX: { min: -30, max: 30 },
    lifespan: { min: 600, max: 1100 },
    scale: { start: 0.35, end: 0.8 },
    alpha: { start: 0.95, end: 0 },
    emitting: false,
  });
  p.setDepth(95);
  p.explode(count);
  scene.time.delayedCall(1200, () => p.destroy());
}

/** Kapky modrého gelu: padají z (`x`, `y`) dolů do výšky `toY` a tam se rozplácnou. */
export function gelDrops(scene: Phaser.Scene, x: number, y: number, toY: number, count = 2): void {
  for (let i = 0; i < count; i++) {
    const d = scene.add
      .ellipse(x + (Math.random() - 0.5) * 8, y, 9, 12, 0x3d8fe6)
      .setStrokeStyle(2, 0x1f5fa8)
      .setDepth(95);
    scene.tweens.add({
      targets: d,
      y: Math.max(y + 20, toY + (Math.random() - 0.5) * 14),
      duration: 260 + Math.random() * 120,
      delay: i * 90,
      ease: 'Quad.easeIn',
      onComplete: () => scene.tweens.add({ targets: d, scaleX: 1.8, scaleY: 0.4, alpha: 0, duration: 220, onComplete: () => d.destroy() }),
    });
  }
}

/** Obláček prachu (utírání prachovkou, vysávání). */
export function dustPuff(scene: Phaser.Scene, x: number, y: number, count = 3, spread = 20): void {
  const p = scene.add.particles(x, y, 'dustpuff', {
    x: { min: -spread, max: spread },
    y: { min: -spread / 2, max: spread / 2 },
    speedY: { min: -60, max: -15 },
    speedX: { min: -50, max: 50 },
    lifespan: { min: 500, max: 900 },
    scale: { start: 0.4, end: 1 },
    alpha: { start: 0.8, end: 0 },
    rotate: { min: 0, max: 360 },
    emitting: false,
  });
  p.setDepth(95);
  p.explode(count);
  scene.time.delayedCall(1000, () => p.destroy());
}

/** Malý obláček páry (žehlička). */
export function puff(scene: Phaser.Scene, x: number, y: number): void {
  const p = scene.add.particles(x, y, 'cloud', {
    x: { min: -14, max: 14 },
    speedY: { min: -70, max: -30 },
    speedX: { min: -15, max: 15 },
    scale: { start: 0.06, end: 0.2 },
    alpha: { start: 0.8, end: 0 },
    lifespan: { min: 500, max: 800 },
    emitting: false,
  });
  p.setDepth(96);
  p.explode(2);
  scene.time.delayedCall(900, () => p.destroy());
}

/** Obláček páry (otevřená myčka, horká voda). */
export function steam(scene: Phaser.Scene, x: number, y: number, count = 8): void {
  const p = scene.add.particles(x, y, 'cloud', {
    x: { min: -80, max: 80 },
    speedY: { min: -90, max: -40 },
    speedX: { min: -25, max: 25 },
    scale: { start: 0.12, end: 0.4 },
    alpha: { start: 0.75, end: 0 },
    lifespan: { min: 900, max: 1400 },
    emitting: false,
  });
  p.setDepth(96);
  p.explode(count);
  scene.time.delayedCall(1500, () => p.destroy());
}

const CONFETTI_FRAMES = Array.from({ length: 15 }, (_, i) => `c${i}`);

/** Konfety přes celou obrazovku – závěrečná oslava. */
export function confetti(scene: Phaser.Scene, width: number): Phaser.GameObjects.Particles.ParticleEmitter {
  const p = scene.add.particles(0, -20, 'confetti', {
    frame: CONFETTI_FRAMES,
    x: { min: 0, max: width },
    speedY: { min: 150, max: 320 },
    speedX: { min: -70, max: 70 },
    rotate: { start: 0, end: 720 },
    scale: { min: 0.9, max: 1.4 },
    lifespan: 4200,
    quantity: 2,
    frequency: 45,
  });
  p.setDepth(300);
  return p;
}

/** Jemné "hupsnutí" objektu. */
export function bounce(scene: Phaser.Scene, target: Phaser.GameObjects.GameObject, scale = 1.2): void {
  scene.tweens.add({ targets: target, scale, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
}

/** Měkké prolnutí při vstupu do scény. */
export function fadeIn(scene: Phaser.Scene, ms = 280): void {
  scene.cameras.main.fadeIn(ms, 255, 248, 230);
}

/**
 * Emoji jako text. Phaser měří výšku podle písmen, ne podle barevných emoji,
 * takže bez odsazení se emoji nahoře/dole ořízne (useknutá pánev na nálepce).
 */
export function emojiText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  emoji: string,
  px: number,
): Phaser.GameObjects.Text {
  const pad = Math.ceil(px * 0.25);
  return scene.add
    .text(x, y, emoji, { fontSize: `${px}px`, padding: { x: pad, y: pad } })
    .setOrigin(0.5);
}

/** Kulatá nálepka: bílý okraj, barevný kruh s emoji, lesk a stín. */
export function makeSticker(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  sticker: { emoji: string; color: string },
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  const r = size / 2;
  const color = Phaser.Display.Color.HexStringToColor(sticker.color).color;
  g.fillStyle(0x5b3a29, 0.18).fillCircle(size * 0.03, size * 0.05, r);
  g.fillStyle(0xffffff).fillCircle(0, 0, r);
  g.fillStyle(color).fillCircle(0, 0, r * 0.84);
  g.fillStyle(0xffffff, 0.3).fillEllipse(-r * 0.25, -r * 0.45, r * 0.9, r * 0.35);
  g.lineStyle(Math.max(3, size * 0.03), 0x5b3a29).strokeCircle(0, 0, r);
  const t = emojiText(scene, 0, size * 0.02, sticker.emoji, Math.round(size * 0.5));
  return scene.add.container(x, y, [g, t]);
}
