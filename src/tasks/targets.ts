import Phaser from 'phaser';
import type { DropTarget } from '../data/types';
import { sfx } from '../core/audio';
import { BIN_HINGE } from '../art/objects';
import { bubbles, sparkleBurst, steam } from '../ui/effects';

type Img = Phaser.GameObjects.Image;

/**
 * Cíl, kam se táhnou předměty (myčka, koš, police). Podle `behavior` v datech
 * se liší tím, jak předmět "uloží" a co se stane, když je úkol hotový.
 */
export abstract class TargetView {
  constructor(
    protected readonly scene: Phaser.Scene,
    readonly def: DropTarget,
  ) {}

  /** Předmět je (není) nad cílem. */
  abstract hover(on: boolean): void;

  /** Předmět sem patří: přesuň ho na místo. Dotyk už je vypnutý. */
  abstract accept(img: Img): void;

  /** Všechno je uložené. Vrací, kolik ms ještě poběží závěrečná animace (oslava místnosti počká). */
  finish(): number {
    return 0;
  }
}

/** Předměty zůstanou vidět na cíli, srovnané vedle sebe. */
export class OpenTarget extends TargetView {
  protected img: Img;
  protected placed: Img[] = [];

  constructor(scene: Phaser.Scene, def: DropTarget) {
    super(scene, def);
    this.img = scene.add.image(def.x, def.y, def.sprite).setDepth(5);
  }

  hover(on: boolean): void {
    this.img.setScale(on ? 1.05 : 1);
  }

  /** Pozice "uvnitř" cíle – předměty se skládají vedle sebe, ať je vidět, že tam jsou. */
  private slot(): { x: number; y: number } {
    const i = this.placed.length;
    const col = i % 3;
    const row = Math.floor(i / 3) % 2;
    const { x, y, w, h } = this.def;
    return { x: x - w / 3 + (col * w) / 3, y: y + h * 0.05 + row * h * 0.28 };
  }

  accept(img: Img): void {
    this.img.setScale(1);
    const slot = this.slot();
    this.placed.push(img);
    this.scene.tweens.add({
      targets: img,
      x: slot.x,
      y: slot.y,
      scale: 0.6,
      angle: 0,
      duration: 250,
      ease: 'Back.easeOut',
      onComplete: () => img.setDepth(10),
    });
    this.scene.tweens.add({ targets: this.img, scaleX: 1.06, scaleY: 0.96, duration: 110, yoyo: true });
    sparkleBurst(this.scene, slot.x, slot.y, 10);
  }
}

/**
 * Myčka, pračka…: po uložení všeho se zavřou dvířka, spotřebič chvíli běží,
 * cinkne a dvířka se zase otevřou – uvnitř je všechno čisté.
 */
export class ApplianceTarget extends OpenTarget {
  static readonly RUN_MS = 2600;
  /** Prodleva mezi cinknutím a otevřením dvířek. */
  static readonly OPEN_DELAY_MS = 450;
  static readonly OPEN_MS = 380;

  finish(): number {
    const doorKey = `${this.def.sprite}_door`;
    if (!this.scene.textures.exists(doorKey)) return 0;
    const { scene } = this;
    const { x, y } = this.def;
    // Dvířka zakryjí vnitřek (od y-70 do y+114 v návrhových souřadnicích myčky 250×260).
    const door = scene.add.image(x, y + 114, doorKey).setOrigin(0.5, 1).setDepth(12).setScale(1, 0);
    const led = scene.add.image(x + 83, y - 98, 'led', 'run').setDepth(13).setAlpha(0);
    // vodní vír v kolečku na dvířkách (střed znaku: 104 px od horního okraje dvířek)
    const swirl = scene.add.image(x, y + 114 - 184 + 104, 'swirl').setDepth(13).setAlpha(0).setScale(0.9);
    const parts = [this.img, door, led, swirl];
    const closeAt = 450; // ať poslední talíř stihne dosednout
    const runAt = closeAt + 420;

    scene.time.delayedCall(closeAt, () => {
      sfx.doorClose();
      scene.tweens.add({
        targets: door,
        scaleY: 1,
        duration: 380,
        ease: 'Bounce.easeOut',
        // nádobí zmizí, jakmile ho dvířka přejedou (jinak by talíře koukaly ze stran)
        onUpdate: () => {
          const doorTop = door.y - door.displayHeight;
          for (const p of this.placed) if (p.y > doorTop) p.setVisible(false);
        },
        onComplete: () => this.placed.forEach((p) => p.setVisible(false)),
      });
    });

    scene.time.delayedCall(runAt, () => {
      sfx.wash(ApplianceTarget.RUN_MS / 1000);
      led.setAlpha(1);
      scene.tweens.add({ targets: led, alpha: 0.25, duration: 260, yoyo: true, repeat: -1 });
      scene.tweens.add({ targets: swirl, alpha: 1, duration: 200 });
      scene.tweens.add({ targets: swirl, angle: 360 * 3, duration: ApplianceTarget.RUN_MS, ease: 'Sine.easeInOut' });
      // chvění
      scene.tweens.add({ targets: parts, x: '+=2', duration: 60, yoyo: true, repeat: Math.floor(ApplianceTarget.RUN_MS / 120) - 1 });
      // bublinky ze škvír kolem dvířek
      const timer = scene.time.addEvent({
        delay: 140,
        repeat: Math.floor(ApplianceTarget.RUN_MS / 140) - 1,
        callback: () => {
          const top = Math.random() < 0.65;
          bubbles(scene, x + (Math.random() - 0.5) * 200, top ? y - 70 : y + 112, 3, 16);
        },
      });
      scene.time.delayedCall(ApplianceTarget.RUN_MS, () => {
        timer.remove();
        scene.tweens.killTweensOf(led);
        led.setAlpha(1).setFrame('done');
        scene.tweens.add({ targets: swirl, alpha: 0, duration: 300 });
        sfx.ding();
        sparkleBurst(scene, x, y, 22);
        scene.tweens.add({ targets: door, scaleY: 1.04, scaleX: 1.03, duration: 140, yoyo: true });
      });
    });

    // Po umytí se dvířka sklopí, vyvalí se pára a ukáže se čisté nádobí.
    const openAt = runAt + ApplianceTarget.RUN_MS + ApplianceTarget.OPEN_DELAY_MS;
    scene.time.delayedCall(openAt, () => {
      scene.tweens.add({
        targets: door,
        scaleY: 0,
        scaleX: 1,
        duration: ApplianceTarget.OPEN_MS,
        ease: 'Cubic.easeIn',
        onUpdate: () => {
          const doorTop = door.y - door.displayHeight;
          for (const p of this.placed) if (!p.visible && p.y < doorTop) this.reveal(p);
        },
        onComplete: () => {
          this.placed.forEach((p) => p.visible || this.reveal(p));
          door.destroy();
          sfx.doorOpen();
          steam(scene, x, y - 60);
        },
      });
    });
    return openAt + ApplianceTarget.OPEN_MS + 500;
  }

  /** Nádobí se ukáže umyté (textura `<jméno>_clean`, když existuje) a zatřpytí se. */
  private reveal(p: Img): void {
    const clean = `${p.texture.key}_clean`;
    if (this.scene.textures.exists(clean)) p.setTexture(clean);
    p.setVisible(true);
    this.scene.tweens.add({ targets: p, scale: p.scale * 1.12, duration: 160, yoyo: true, ease: 'Sine.easeOut' });
    sparkleBurst(this.scene, p.x, p.y, 5, 'white');
  }
}

/**
 * Koš s víkem. Vrstvy: otvor (4) < padající předmět (5) < nádoba (6) < víko (7),
 * takže předmět propadne dovnitř a zmizí.
 */
export class LidTarget extends TargetView {
  private inside: Img;
  private body: Img;
  private lid: Img;
  private open = false;
  /** Předmět je právě nad košem (tažením). */
  private hovered = false;
  /** Kolik předmětů právě padá dovnitř – do té doby víko zůstane otevřené. */
  private falling = 0;
  static readonly OPEN_ANGLE = -38;

  constructor(scene: Phaser.Scene, def: DropTarget) {
    super(scene, def);
    const { x, y, sprite } = def;
    this.inside = scene.add.image(x, y, `${sprite}_inside`).setDepth(4);
    this.body = scene.add.image(x, y, sprite).setDepth(6);
    const w = this.body.width;
    const h = this.body.height;
    this.lid = scene.add
      .image(x - w / 2 + BIN_HINGE.x, y - h / 2 + BIN_HINGE.y, `${sprite}_lid`)
      .setOrigin(BIN_HINGE.x / w, BIN_HINGE.y / h)
      .setDepth(7);
  }

  private setOpen(open: boolean): void {
    if (open === this.open) return;
    this.open = open;
    this.scene.tweens.killTweensOf(this.lid);
    if (open) {
      sfx.lidOpen();
      this.scene.tweens.add({ targets: this.lid, angle: LidTarget.OPEN_ANGLE, duration: 160, ease: 'Back.easeOut' });
    } else {
      this.scene.tweens.add({
        targets: this.lid,
        angle: 0,
        duration: 260,
        ease: 'Bounce.easeOut',
        onComplete: () => sfx.lidClose(),
      });
    }
  }

  hover(on: boolean): void {
    this.hovered = on;
    // Víko se zavře, až všechno, co padá, je uvnitř.
    if (on) this.setOpen(true);
    else if (this.falling === 0) this.setOpen(false);
  }

  /** Koš poskočí (z pevné výšky, ať se rychle po sobě vhozené předměty nesčítají). */
  private hop(): void {
    for (const part of [this.inside, this.body, this.lid]) {
      const base = part === this.lid ? this.def.y - this.body.height / 2 + BIN_HINGE.y : this.def.y;
      this.scene.tweens.add({ targets: part, y: { from: base, to: base - 8 }, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
    }
  }

  accept(img: Img): void {
    const { scene } = this;
    this.hovered = false;
    this.falling++;
    this.setOpen(true);
    // předmět poskočí nad otvor a propadne dovnitř (za přední stěnu koše)
    const top = this.def.y - this.body.height / 2;
    img.setDepth(5);
    scene.tweens.chain({
      targets: img,
      tweens: [
        { x: this.def.x, y: top - 10, scale: 0.75, angle: 0, duration: 200, ease: 'Sine.easeOut' },
        {
          y: top + 90,
          scale: 0.6,
          angle: (Math.random() - 0.5) * 40,
          duration: 230,
          ease: 'Quad.easeIn',
          onStart: () => sfx.drop(),
        },
      ],
      onComplete: () => {
        img.setVisible(false);
        sparkleBurst(scene, this.def.x, top + 30, 10);
        // koš poskočí a víko klapne
        this.hop();
        this.falling--;
        scene.time.delayedCall(140, () => {
          if (this.falling === 0 && !this.hovered) this.setOpen(false);
        });
      },
    });
  }
}

export function createTarget(scene: Phaser.Scene, def: DropTarget): TargetView {
  switch (def.behavior) {
    case 'lid':
      if (scene.textures.exists(`${def.sprite}_lid`)) return new LidTarget(scene, def);
      return new OpenTarget(scene, def);
    case 'appliance':
      return new ApplianceTarget(scene, def);
    default:
      return new OpenTarget(scene, def);
  }
}
