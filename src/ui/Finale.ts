import Phaser from 'phaser';
import { HOUSE } from '../data/rooms';
import { PHRASES } from '../data/voices';
import { sfx, speak, unlockAudio } from '../core/audio';
import { DESIGN_H, DESIGN_W } from '../core/validate';
import { HILL_Y, SPARK_COLORS } from '../art/finale';
import { confetti, makeSticker, sparkleBurst } from './effects';

/** Slavnostní fanfára (vlastní jednoduchá melodie, Hz; 0 = pauza). */
const FANFARE = [523, 523, 523, 659, 0, 587, 659, 784, 0, 784, 880, 784, 659, 784, 1046];
/** Každá samolepka zazvoní jiným tónem (stupnice C dur), ať jde na duze zahrát písnička. */
const STICKER_NOTES = [523, 587, 659, 698, 784, 880, 988, 1046];

/** Stav oslavy pro testy (`scene.data.get('finale')`). */
export interface FinaleInfo {
  /** kolik raketek už bouchlo */
  fireworks: number;
  /** na co se kolikrát ťuklo (jméno objektu → počet) */
  taps: Record<string, number>;
  /** ukázalo se tlačítko „hotovo“ */
  closable: boolean;
  closed: boolean;
}

type Dance = 'hop' | 'sway' | 'spin' | 'trot';
interface Friend {
  key: string;
  x: number;
  scale: number;
  dance: Dance;
  /** druhá textura (mrknutí, krok koníka) */
  alt?: string;
  sound: () => void;
}

/** Kamarádi z domu, kteří přijdou na oslavu a tancují na kopečku (zleva doprava). */
const FRIENDS: Friend[] = [
  { key: 'cat_party', alt: 'cat_party_blink', x: 300, scale: 1, dance: 'sway', sound: () => sfx.meow() },
  { key: 'bunny', x: 420, scale: 1, dance: 'hop', sound: () => sfx.pop() },
  { key: 'hedgehog', x: 528, scale: 0.9, dance: 'spin', sound: () => sfx.pop() },
  { key: 'g_mouse', x: 752, scale: 1.1, dance: 'hop', sound: () => sfx.squeak() },
  { key: 'duck_yellow', x: 856, scale: 1, dance: 'sway', sound: () => sfx.squeak() },
  { key: 'rabbit', x: 985, scale: 0.6, dance: 'hop', sound: () => sfx.pop() },
  { key: 'pony', alt: 'pony_run', x: 1150, scale: 0.72, dance: 'trot', sound: () => sfx.tune([784, 988, 784], 0.1) },
];
/** Na tomhle řádku stojí kamarádi (spodní okraj textury). */
const FEET_Y = HILL_Y + 108;

/**
 * Velká závěrečná oslava, když je uklizený celý dům i zahrada. Setmí se do noční oblohy
 * s měsícem a hvězdičkami, samolepky vyletí ze svých místností na mapě a sednou si na duhu,
 * zespodu vyjede zlatý pohár, na kopeček přiběhnou kamarádi z domu a tancují s Pomocníčkem,
 * bouchají ohňostroje, prší konfety a zahraje fanfára.
 *
 * Na všechno jde ťukat: kam se ťukne na obloze, tam vyletí raketka; samolepky hrají tóny,
 * pohár se zatočí, kamarádi poskočí. Proto se oslava nezavírá ťuknutím kamkoliv, ale
 * zelenou fajfkou vpravo nahoře, která se ukáže po chvilce.
 * Vrací funkci, která oslavu zavře (pro testy).
 */
export function playFinale(scene: Phaser.Scene, onClose?: () => void): () => void {
  const D = 400;
  const cx = DESIGN_W / 2;
  const info: FinaleInfo = { fireworks: 0, taps: {}, closable: false, closed: false };
  scene.data.set('finale', info);
  const tapped = (name: string): void => {
    info.taps[name] = (info.taps[name] ?? 0) + 1;
  };

  const parts: Phaser.GameObjects.GameObject[] = [];
  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    parts.push(o);
    return o;
  };
  const timers: Phaser.Time.TimerEvent[] = [];
  const later = (ms: number, fn: () => void): void => {
    timers.push(scene.time.delayedCall(ms, fn));
  };
  let closing = false;

  // ---------- noční obloha ----------
  const sky = add(scene.add.image(0, 0, 'finale_sky').setOrigin(0).setDepth(D).setAlpha(0).setName('finale-sky'));
  sky.setInteractive();
  // stmívá se pomalu, ať je vidět, jak samolepky vyletí ze svých místností na mapě
  scene.tweens.add({ targets: sky, alpha: 1, duration: 1700, delay: 200, ease: 'Sine.easeIn' });
  sky.on('pointerdown', (p: Phaser.Input.Pointer) => {
    if (closing) return;
    unlockAudio();
    tapped('finale-sky');
    rocket(p.worldX, Math.min(p.worldY, HILL_Y - 60));
  });

  for (let i = 0; i < 18; i++) {
    const tw = add(
      scene.add
        .image(40 + Math.random() * (DESIGN_W - 80), 20 + Math.random() * (HILL_Y - 140), 'finale_twinkle')
        .setDepth(D + 0.5)
        .setScale(0.5 + Math.random() * 0.6)
        .setAlpha(0),
    );
    scene.tweens.add({
      targets: tw,
      alpha: { from: 0.15, to: 1 },
      scale: tw.scale * 1.25,
      duration: 700 + Math.random() * 900,
      delay: 600 + Math.random() * 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  const moon = add(scene.add.image(105, -90, 'finale_moon').setDepth(D + 0.5).setName('finale-moon'));
  scene.tweens.add({ targets: moon, y: 100, duration: 1200, delay: 400, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: moon, angle: { from: -6, to: 6 }, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  moon.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
    tapped('finale-moon');
    sfx.ding();
    sparkleBurst(scene, moon.x, moon.y, 14, 'white');
    scene.tweens.add({ targets: moon, scale: 1.2, duration: 180, yoyo: true, ease: 'Sine.easeOut' });
  });

  // ---------- duha a pohár ----------
  // střed oblouků duhy na obrazovce (textura 900×470, oblouky kolem [450, 440])
  const RAINBOW_K = 1.15;
  const arcY = 560;
  const rainbow = add(
    scene.add.image(cx, arcY + (470 - 440) * RAINBOW_K, 'rainbow').setOrigin(0.5, 1).setDepth(D + 1).setScale(0.2).setAlpha(0),
  );
  scene.tweens.add({ targets: rainbow, scale: RAINBOW_K, alpha: 1, duration: 900, delay: 300, ease: 'Back.easeOut' });

  const cupY = 395;
  const rays = add(scene.add.image(cx, cupY - 20, 'rays').setDepth(D + 2).setScale(0).setAlpha(0.8));
  scene.tweens.add({ targets: rays, scale: 0.95, duration: 700, delay: 900, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });

  const cupImg = scene.add.image(0, 0, 'trophy');
  const cup = add(scene.add.container(cx, DESIGN_H + 200, [cupImg]).setDepth(D + 3).setName('trophy'));
  cup.setSize(240, 300).setInteractive({ useHandCursor: true });
  scene.tweens.add({
    targets: cup,
    y: cupY,
    duration: 900,
    delay: 900,
    ease: 'Back.easeOut',
    onComplete: () => {
      sparkleBurst(scene, cup.x, cup.y - 60, 30);
      scene.tweens.add({ targets: cupImg, scale: 1.05, angle: { from: -3, to: 3 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    },
  });
  let cupSpinning = false;
  cup.on('pointerdown', () => {
    tapped('trophy');
    if (cupSpinning) return;
    cupSpinning = true;
    sfx.celebrate();
    sparkleBurst(scene, cup.x, cup.y - 40, 24);
    scene.tweens.add({
      targets: cup,
      angle: 360,
      y: cupY - 40,
      duration: 700,
      ease: 'Back.easeInOut',
      onComplete: () => {
        cup.setAngle(0);
        scene.tweens.add({ targets: cup, y: cupY, duration: 300, ease: 'Bounce.easeOut', onComplete: () => (cupSpinning = false) });
      },
    });
  });

  // ---------- samolepky vyletí ze svých místností a sednou si na duhu ----------
  const rooms = HOUSE.rooms;
  const R = 345 * RAINBOW_K; // prostřední pruh duhy
  const margin = 0.36;
  rooms.forEach((room, i) => {
    const a = Math.PI + margin + (i / Math.max(1, rooms.length - 1)) * (Math.PI - 2 * margin);
    const tx = cx + Math.cos(a) * R;
    const ty = arcY + Math.sin(a) * R;
    const card = scene.children.getByName(`room-${room.id}`) as Phaser.GameObjects.Container | null;
    const fromX = card?.x ?? cx;
    const fromY = card?.y ?? DESIGN_H + 80;
    const s = add(makeSticker(scene, fromX, fromY, 96, room.sticker).setDepth(D + 4).setScale(0.5).setName(`finale-sticker-${room.id}`));
    s.setSize(96, 96);
    let ready = false;
    const delay = 150 + i * 140;
    // vyletí obloukem nahoru a dopadne na své místo na duze
    const path = { t: 0 };
    const midX = (fromX + tx) / 2;
    const midY = Math.min(fromY, ty) - 160;
    scene.tweens.add({
      targets: path,
      t: 1,
      duration: 900,
      delay,
      ease: 'Sine.easeInOut',
      onStart: () => {
        sfx.pop();
        sparkleBurst(scene, fromX, fromY, 8);
      },
      onUpdate: () => {
        const t = path.t;
        const u = 1 - t;
        s.setPosition(u * u * fromX + 2 * u * t * midX + t * t * tx, u * u * fromY + 2 * u * t * midY + t * t * ty);
        s.setScale(0.5 + 0.5 * t).setAngle(360 * t);
      },
      onComplete: () => {
        s.setAngle(0);
        ready = true;
        sparkleBurst(scene, tx, ty, 10);
        sfx.tune([STICKER_NOTES[i % STICKER_NOTES.length]], 0.2);
        scene.tweens.add({ targets: s, y: ty - 8, duration: 520 + i * 40, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      },
    });
    s.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      tapped(`finale-sticker-${room.id}`);
      if (!ready) return;
      sfx.tune([STICKER_NOTES[i % STICKER_NOTES.length]], 0.25);
      sparkleBurst(scene, s.x, s.y, 8);
      scene.tweens.add({ targets: s, scale: 1.3, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: s, angle: { from: -14, to: 14 }, duration: 90, yoyo: true, repeat: 1, onComplete: () => s.setAngle(0) });
    });
  });

  // ---------- kamarádi přijdou na kopeček a tancují ----------
  FRIENDS.forEach((f, i) => {
    const img = scene.add.image(0, 0, f.key).setOrigin(0.5, 1).setScale(f.scale);
    const fromLeft = f.x < cx;
    const startX = fromLeft ? -120 : DESIGN_W + 120;
    if (!fromLeft) img.setFlipX(f.key === 'pony' ? true : img.flipX);
    const box = add(scene.add.container(startX, FEET_Y, [img]).setDepth(D + 5).setName(`finale-friend-${f.key}`));
    box.setSize(img.displayWidth, img.displayHeight);
    // dotyková plocha (kontejner má počátek u nohou)
    box.setInteractive(new Phaser.Geom.Rectangle(0, -img.displayHeight / 2, img.displayWidth, img.displayHeight), Phaser.Geom.Rectangle.Contains);
    box.input!.cursor = 'pointer';
    const delay = 1700 + i * 260;
    // přicupitá poskakováním
    scene.tweens.add({
      targets: box,
      x: f.x,
      duration: 1100,
      delay,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (f.key === 'pony') img.setFlipX(false);
        dance(img, f, i);
      },
    });
    scene.tweens.add({ targets: img, y: -26, duration: 140, delay, yoyo: true, repeat: 3, ease: 'Sine.easeOut' });
    let jumping = false;
    box.on('pointerdown', () => {
      tapped(`finale-friend-${f.key}`);
      if (jumping) return;
      jumping = true;
      f.sound();
      sparkleBurst(scene, box.x, box.y - img.displayHeight * 0.7, 10);
      scene.tweens.add({
        targets: box,
        y: FEET_Y - 90,
        duration: 260,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => {
          box.y = FEET_Y;
          jumping = false;
        },
      });
      scene.tweens.add({ targets: box, angle: fromLeft ? -360 : 360, duration: 520, onComplete: () => box.setAngle(0) });
    });
  });

  function dance(img: Phaser.GameObjects.Image, f: Friend, i: number): void {
    const base = f.scale;
    switch (f.dance) {
      case 'hop':
        scene.tweens.add({ targets: img, y: -34, duration: 260 + i * 15, yoyo: true, repeat: -1, ease: 'Quad.easeOut', repeatDelay: 120 });
        scene.tweens.add({ targets: img, scaleY: base * 0.9, scaleX: base * 1.08, duration: 90, yoyo: true, repeat: -1, repeatDelay: 560 + i * 30 });
        break;
      case 'sway':
        scene.tweens.add({ targets: img, angle: { from: -9, to: 9 }, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        break;
      case 'spin':
        scene.tweens.add({ targets: img, scaleX: -base, duration: 380, yoyo: true, repeat: -1, repeatDelay: 500, hold: 500, ease: 'Sine.easeInOut' });
        scene.tweens.add({ targets: img, y: -16, duration: 220, yoyo: true, repeat: -1, repeatDelay: 300, ease: 'Quad.easeOut' });
        break;
      case 'trot':
        scene.tweens.add({ targets: img, y: -10, duration: 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        break;
    }
    if (f.alt) {
      const alt = f.alt;
      timers.push(
        scene.time.addEvent({
          delay: f.dance === 'trot' ? 200 : 2600,
          loop: true,
          callback: () => {
            if (f.dance === 'trot') img.setTexture(img.texture.key === f.key ? alt : f.key);
            else {
              img.setTexture(alt);
              scene.time.delayedCall(160, () => img.active && img.setTexture(f.key));
            }
          },
        }),
      );
    }
  }

  // Pomocníček jásá vlevo dole
  const mascotImg = scene.add.image(0, 0, 'mascot_joy').setOrigin(0.5, 1).setScale(0.85);
  const mascot = add(scene.add.container(140, DESIGN_H + 260, [mascotImg]).setDepth(D + 5).setName('finale-mascot'));
  mascot.setInteractive(new Phaser.Geom.Rectangle(-80, -190, 160, 190), Phaser.Geom.Rectangle.Contains);
  scene.tweens.add({ targets: mascot, y: FEET_Y + 6, duration: 600, delay: 1200, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: mascotImg, y: -45, duration: 320, delay: 1900, yoyo: true, repeat: -1, ease: 'Sine.easeOut' });
  let flipping = false;
  mascot.on('pointerdown', () => {
    tapped('finale-mascot');
    if (flipping) return;
    flipping = true;
    sfx.celebrate();
    sparkleBurst(scene, mascot.x, mascot.y - 120, 16);
    scene.tweens.add({ targets: mascot, angle: 360, duration: 600, ease: 'Sine.easeInOut', onComplete: () => {
      mascot.setAngle(0);
      flipping = false;
    } });
  });

  // ptáček poletuje nad kopečkem sem a tam
  const bird = add(scene.add.image(-60, 300, 'bird_fly_up').setDepth(D + 6).setName('finale-bird'));
  bird.setInteractive({ useHandCursor: true });
  const flight = { t: 0 };
  scene.tweens.add({
    targets: flight,
    t: 1,
    duration: 9000,
    delay: 2600,
    repeat: -1,
    onUpdate: () => {
      // osmička přes celou obrazovku
      const a = flight.t * Math.PI * 2;
      const nx = cx + Math.sin(a) * 560;
      const ny = 470 + Math.sin(2 * a) * 70;
      bird.setFlipX(Math.cos(a) > 0);
      bird.setPosition(nx, ny);
    },
  });
  timers.push(scene.time.addEvent({ delay: 150, loop: true, callback: () => bird.setTexture(bird.texture.key === 'bird_fly_up' ? 'bird_fly_down' : 'bird_fly_up') }));
  bird.on('pointerdown', () => {
    tapped('finale-bird');
    sfx.chirp();
    sparkleBurst(scene, bird.x, bird.y, 8, 'blue');
  });

  // ---------- ohňostroje ----------
  let flying = 0;
  function rocket(x: number, y: number): void {
    if (closing || flying >= 6) return;
    flying++;
    const color = SPARK_COLORS[Math.floor(Math.random() * (SPARK_COLORS.length - 1))];
    const r = scene.add.image(x + (Math.random() - 0.5) * 60, DESIGN_H + 10, 'fw_spark', 'w').setDepth(D + 3.5).setScale(0.8);
    const trail = scene.add.particles(0, 0, 'fw_spark', {
      frame: [color, 'w'],
      follow: r,
      lifespan: 380,
      speedY: { min: 20, max: 60 },
      speedX: { min: -15, max: 15 },
      scale: { start: 0.6, end: 0 },
      frequency: 30,
    });
    trail.setDepth(D + 3.5);
    sfx.rocket();
    scene.tweens.add({
      targets: r,
      x,
      y,
      duration: 520 + Math.random() * 120,
      ease: 'Quad.easeOut',
      onComplete: () => {
        flying--;
        info.fireworks++;
        r.destroy();
        trail.stop();
        scene.time.delayedCall(400, () => trail.destroy());
        sfx.boom();
        const burst = scene.add.particles(x, y, 'fw_spark', {
          frame: [color, color, color, 'w'],
          speed: { min: 110, max: 290 },
          gravityY: 140,
          lifespan: { min: 800, max: 1200 },
          scale: { start: 1.2, end: 0 },
          alpha: { start: 1, end: 0.2 },
          emitting: false,
        });
        burst.setDepth(D + 3.5);
        burst.explode(40);
        scene.time.delayedCall(1400, () => burst.destroy());
      },
    });
  }

  const c = confetti(scene, DESIGN_W).setDepth(D + 7);
  parts.push(c);
  later(6000, () => c.stop());
  // zezačátku hodně raketek, pak už jen občas (a kdykoli na ťuknutí)
  for (let i = 0; i < 10; i++) later(1300 + i * 450, () => rocket(140 + Math.random() * (DESIGN_W - 280), 70 + Math.random() * 230));
  const autoFire = (): void => {
    if (closing) return;
    rocket(140 + Math.random() * (DESIGN_W - 280), 70 + Math.random() * 230);
    later(1800 + Math.random() * 1600, autoFire);
  };
  later(6500, autoFire);

  sfx.celebrate();
  later(700, () => sfx.tune(FANFARE, 0.16));
  later(2200, () => speak(PHRASES.houseDone));

  // ---------- zavření ----------
  const ok = add(scene.add.image(DESIGN_W - 72, 70, 'finale_ok').setDepth(D + 8).setScale(0).setName('finale-ok'));
  later(3500, () => {
    if (closing) return;
    info.closable = true;
    scene.tweens.add({ targets: ok, scale: 1, duration: 400, ease: 'Back.easeOut' });
    ok.setInteractive({ useHandCursor: true }).once('pointerdown', () => {
      sfx.tap();
      close();
    });
  });

  const close = (): void => {
    if (closing) return;
    closing = true;
    for (const t of timers) t.remove();
    c.stop();
    // zastavit tance, blikání a poletování, ať se nepřetahují s mizením
    scene.tweens.killTweensOf(flight);
    for (const p of parts) {
      scene.tweens.killTweensOf(p);
      if (p instanceof Phaser.GameObjects.Container) scene.tweens.killTweensOf(p.list);
    }
    scene.tweens.add({
      targets: parts.filter((p) => p !== c),
      alpha: 0,
      duration: 450,
      onComplete: () => {
        for (const p of parts) p.destroy();
        info.closed = true;
        onClose?.();
      },
    });
  };
  return close;
}
