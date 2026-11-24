import Phaser from 'phaser';

/** Krátký výbuch třpytek – odměna za každou správnou akci. */
export function sparkleBurst(scene: Phaser.Scene, x: number, y: number, count = 10, tint = 0xfff3a0): void {
  const p = scene.add.particles(x, y, 'sparkle', {
    speed: { min: 80, max: 220 },
    lifespan: 600,
    scale: { start: 0.9, end: 0 },
    rotate: { min: 0, max: 360 },
    tint,
    emitting: false,
  });
  p.setDepth(200);
  p.explode(count);
  scene.time.delayedCall(800, () => p.destroy());
}

/** Konfety přes celou obrazovku – závěrečná oslava. */
export function confetti(scene: Phaser.Scene, width: number): Phaser.GameObjects.Particles.ParticleEmitter {
  const p = scene.add.particles(0, -20, 'confetti', {
    x: { min: 0, max: width },
    speedY: { min: 150, max: 320 },
    speedX: { min: -60, max: 60 },
    rotate: { start: 0, end: 720 },
    lifespan: 4200,
    quantity: 3,
    frequency: 40,
    tint: [0xff6b6b, 0xffd93d, 0x6bcb77, 0x4d96ff, 0xc77dff],
  });
  p.setDepth(300);
  return p;
}

/** Jemné "hupsnutí" objektu. */
export function bounce(scene: Phaser.Scene, target: Phaser.GameObjects.GameObject, scale = 1.2): void {
  scene.tweens.add({ targets: target, scale, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
}

/** Kulatá nálepka: barevný kruh s emoji. */
export function makeSticker(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  sticker: { emoji: string; color: string },
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  const r = size / 2;
  g.fillStyle(0xffffff).fillCircle(0, 0, r);
  g.fillStyle(Phaser.Display.Color.HexStringToColor(sticker.color).color).fillCircle(0, 0, r * 0.86);
  g.lineStyle(Math.max(3, size * 0.03), 0x5b3a29).strokeCircle(0, 0, r);
  const t = scene.add.text(0, 0, sticker.emoji, { fontSize: `${Math.round(size * 0.5)}px` }).setOrigin(0.5);
  return scene.add.container(x, y, [g, t]);
}
