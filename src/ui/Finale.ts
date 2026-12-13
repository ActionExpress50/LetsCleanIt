import Phaser from 'phaser';
import { HOUSE } from '../data/rooms';
import { PHRASES } from '../data/voices';
import { sfx, speak } from '../core/audio';
import { DESIGN_H, DESIGN_W } from '../core/validate';
import { confetti, makeSticker, sparkleBurst } from './effects';

/** Slavnostní fanfára (vlastní jednoduchá melodie, Hz; 0 = pauza). */
const FANFARE = [523, 523, 523, 659, 0, 587, 659, 784, 0, 784, 880, 784, 659, 784, 1046];

/**
 * Velká závěrečná oslava, když je uklizený celý dům i zahrada: setmí se, vyjede duha,
 * zespodu vystoupá zlatý pohár, kolem něj přiletí všechny samolepky, bouchají ohňostroje,
 * prší konfety, zahraje fanfára a Pomocníček jásá. Po chvíli ji ťuknutí zavře.
 * Vrací funkci, která oslavu zavře (pro testy a tlačítko).
 */
export function playFinale(scene: Phaser.Scene, onClose?: () => void): () => void {
  const D = 400;
  const cx = DESIGN_W / 2;
  const cy = DESIGN_H / 2 + 20;
  const parts: Phaser.GameObjects.GameObject[] = [];
  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    parts.push(o);
    return o;
  };

  const dim = add(scene.add.rectangle(cx, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x1d1640, 0).setDepth(D).setInteractive());
  scene.tweens.add({ targets: dim, fillAlpha: 0.6, duration: 500 });

  const rainbow = add(scene.add.image(cx, cy + 40, 'rainbow').setOrigin(0.5, 0.94).setDepth(D + 1).setScale(0.2).setAlpha(0));
  scene.tweens.add({ targets: rainbow, scale: 1.15, alpha: 1, duration: 900, delay: 300, ease: 'Back.easeOut' });

  const rays = add(scene.add.image(cx, cy - 30, 'rays').setDepth(D + 2).setScale(0).setAlpha(0.85));
  scene.tweens.add({ targets: rays, scale: 1.1, duration: 700, delay: 700, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });

  const trophy = add(scene.add.image(cx, DESIGN_H + 200, 'trophy').setDepth(D + 3).setName('trophy'));
  scene.tweens.add({
    targets: trophy,
    y: cy - 30,
    duration: 900,
    delay: 700,
    ease: 'Back.easeOut',
    onComplete: () => {
      sparkleBurst(scene, trophy.x, trophy.y - 60, 30);
      scene.tweens.add({ targets: trophy, scale: 1.05, angle: { from: -3, to: 3 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    },
  });

  // samolepky ze všech místností přiletí do oblouku kolem poháru
  const stickers = HOUSE.rooms.map((r) => r.sticker);
  stickers.forEach((st, i) => {
    const a = Math.PI + (i / (stickers.length - 1)) * Math.PI;
    const tx = cx + Math.cos(a) * 400;
    const ty = cy - 20 + Math.sin(a) * 250 + 40;
    const s = add(makeSticker(scene, cx, DESIGN_H + 80, 96, st).setDepth(D + 4).setScale(0.3));
    scene.tweens.add({
      targets: s,
      x: tx,
      y: ty,
      scale: 1,
      angle: 360,
      duration: 650,
      delay: 1500 + i * 220,
      ease: 'Back.easeOut',
      onStart: () => sfx.pop(),
      onComplete: () => {
        sparkleBurst(scene, tx, ty, 10);
        scene.tweens.add({ targets: s, y: ty - 8, duration: 500 + i * 30, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      },
    });
  });

  const mascot = add(scene.add.image(150, DESIGN_H + 140, 'mascot_joy').setDepth(D + 5));
  scene.tweens.chain({
    targets: mascot,
    tweens: [
      { y: DESIGN_H - 130, duration: 600, ease: 'Back.easeOut', delay: 1200 },
      { y: DESIGN_H - 175, duration: 320, yoyo: true, repeat: -1, ease: 'Sine.easeOut' },
    ],
  });

  const c = confetti(scene, DESIGN_W).setDepth(D + 6);
  parts.push(c);
  // ohňostroje
  const fireworks = scene.time.addEvent({
    delay: 380,
    repeat: 24,
    startAt: 0,
    callback: () => {
      const x = 120 + Math.random() * (DESIGN_W - 240);
      const y = 70 + Math.random() * 220;
      sparkleBurst(scene, x, y, 16, Math.random() < 0.5 ? 'gold' : 'blue');
      if (Math.random() < 0.4) sfx.pop();
    },
  });
  scene.time.delayedCall(6000, () => c.stop());

  sfx.celebrate();
  scene.time.delayedCall(700, () => sfx.tune(FANFARE, 0.16));
  scene.time.delayedCall(2200, () => speak(PHRASES.houseDone));

  let closing = false;
  const close = (): void => {
    if (closing) return;
    closing = true;
    fireworks.remove();
    c.stop();
    scene.tweens.add({
      targets: parts.filter((p) => p !== c),
      alpha: 0,
      duration: 400,
      onComplete: () => {
        for (const p of parts) p.destroy();
        onClose?.();
      },
    });
  };
  // zavřít jde až po chvíli, ať se oslava nepřeťukne hned
  scene.time.delayedCall(3500, () => dim.once('pointerdown', close));
  return close;
}
