import Phaser from 'phaser';
import type { DropTarget, DropZone } from '../data/types';
import { playSample, sfx } from '../core/audio';
import { BIN_HINGE, BIN_SCALE } from '../art/objects';
import { CUPBOARD_FRAME, DW_DOOR } from '../art/kitchen';
import { BOX_RIM } from '../art/livingroom';
import { CHEST_HINGE, CHEST_LID_HINGE } from '../art/attic';
import { WASHER_DRUM } from '../art/laundry';
import { RABBIT_MOUTH } from '../art/garden';
import { CRAYON_ZIP, HANGER_HOOK } from '../art/kidsroom';
import { bubbles, dustPuff, sparkleBurst, steam } from '../ui/effects';
import { OUTLINE_DEPTH, ShapeOutline, outlineRect } from '../ui/outline';

type Img = Phaser.GameObjects.Image;

/**
 * Cíl, kam se táhnou předměty (myčka, koš, police). Podle `behavior` v datech
 * se liší tím, jak předmět "uloží" a co se stane, když je úkol hotový.
 */
export abstract class TargetView {
  /** Za jak dlouho po puštění předmět dopadne (ms): tehdy je slyšet. */
  readonly landMs: number = 0;

  constructor(
    protected readonly scene: Phaser.Scene,
    readonly def: DropTarget,
  ) {}

  /** Je bod nad cílem? (puštěný předmět sem "spadne") */
  contains(x: number, y: number): boolean {
    const { x: tx, y: ty, w, h } = this.def;
    return Math.abs(x - tx) <= w / 2 && Math.abs(y - ty) <= h / 2;
  }

  /** Kam přesně uvnitř cíle předmět míří: id zóny, nebo id celého cíle. */
  zoneAt(_x: number, _y: number): string {
    return this.def.id;
  }

  /**
   * Předmět je (není) nad cílem; `zone` = nad kterou zónou. Každý cíl se přitom žlutě ohraničí
   * (`outline`, nebo jen zóna), ať dítě všude vidí, kam předmět pustí.
   */
  abstract hover(on: boolean, zone?: string): void;

  /** Svítí teď ohraničení cíle (nebo jeho zóny)? */
  abstract get outlined(): boolean;

  /**
   * Vrstva, ve které má být předmět v ruce, když je nad cílem v bodě `x`, `y` (null = nad vším).
   * Ovoce strčené do košíku pod okraj je za přední stěnou, jako by už bylo uvnitř.
   */
  holdDepth(_x: number, _y: number): number | null {
    return null;
  }

  /** Předmět sem patří: přesuň ho na místo (do zóny `zone`). Dotyk už je vypnutý. */
  abstract accept(img: Img, zone: string): void;

  /** Do cíle se teď bude uklízet (druhá fáze úkolu): skříňka otevře dvířka, šuplík se vysune. */
  open(): void {}

  /** Všechno je uložené. Vrací, kolik ms ještě poběží závěrečná animace (oslava místnosti počká). */
  finish(): number {
    return 0;
  }
}

/** Předměty zůstanou vidět na cíli, srovnané vedle sebe. */
export class OpenTarget extends TargetView {
  protected img: Img;
  protected placed: Img[] = [];
  /** uložené předměty, které už dosedly (ohraničení obtáhne i je) */
  private readonly resting: Img[] = [];
  protected readonly outline: ShapeOutline;
  /** kolik míst bez jména (`slots` bez `item`) už je obsazených */
  private freeUsed = 0;

  constructor(scene: Phaser.Scene, def: DropTarget) {
    super(scene, def);
    this.img = scene.add.image(def.x, def.y, def.sprite).setDepth(5);
    this.outline = new ShapeOutline(scene, () => [this.img, ...this.resting]);
  }

  get outlined(): boolean {
    return this.outline.visible;
  }

  hover(on: boolean, _zone?: string): void {
    if (on) this.outline.show();
    else this.outline.hide();
    // velký cíl (gauč) se nafoukne méně, ať "neuskočí"
    // postel se nenafukuje (zploštila by se), ohraničení stačí
    if (this.layered) return;
    this.img.setScale(on ? 1 + Math.min(0.05, 12 / this.def.w) : 1);
  }

  /**
   * Cíl s místy pro konkrétní předměty (postel): uložené věci leží přesně na kresbě cíle
   * (prostěradlo na matraci), takže se cíl nenafukuje ani nemačká (vypadal by placatě),
   * jen poskočí i s nimi.
   */
  private get layered(): boolean {
    return Boolean(this.def.slots?.some((q) => q.item));
  }

  /** Uložené věci, které už dosedly: kde jsou v klidu. */
  private readonly settled: { img: Img; y: number }[] = [];

  /** Posune cíl i uložené věci o `dy` nahoru/dolů (poskočení). */
  private groupLift(dy: number): void {
    this.img.y = this.def.y + dy;
    for (const p of this.settled) p.img.y = p.y + dy;
  }

  /**
   * Pozice "uvnitř" cíle: místa z dat (`slots`, polštáře na gauči) popořadě,
   * jinak se předměty skládají vedle sebe, ať je vidět, že tam jsou.
   */
  protected slot(img: Img, _zone: string): { x: number; y: number; scale: number; angle?: number; depth?: number; float?: boolean } {
    const id = img.getData('itemId') as string | undefined;
    // místo určené přímo pro tenhle předmět, jinak další volné místo bez jména
    const own = id ? this.def.slots?.find((q) => q.item === id) : undefined;
    const fixed = own ?? this.def.slots?.filter((q) => !q.item)[this.freeUsed];
    if (!own && fixed) this.freeUsed++;
    if (fixed) {
      const scale = fixed.scale ?? (img.getData('scale') as number) ?? 1;
      return { x: fixed.x, y: fixed.y, scale, angle: fixed.angle, depth: fixed.depth, float: fixed.float };
    }
    const i = this.placed.length;
    const col = i % 3;
    const row = Math.floor(i / 3) % 2;
    const { x, y, w, h } = this.def;
    return { x: x - w / 3 + (col * w) / 3, y: y + h * 0.05 + row * h * 0.28, scale: 0.6 };
  }

  accept(img: Img, zone: string): void {
    this.hover(false);
    const slot = this.slot(img, zone);
    this.placed.push(img);
    this.scene.tweens.add({
      targets: img,
      x: slot.x,
      y: slot.y,
      scale: slot.scale,
      angle: slot.angle ?? 0,
      duration: 250,
      ease: 'Back.easeOut',
      onComplete: () => {
        img.setDepth(slot.depth ?? 10);
        this.resting.push(img);
        if (this.layered) this.settled.push({ img, y: slot.y });
        // kachnička na vodě se pohupuje
        if (slot.float) {
          this.scene.tweens.add({
            targets: img,
            y: slot.y - 5,
            angle: (slot.angle ?? 0) + 6,
            duration: 900 + Math.random() * 300,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      },
    });
    if (this.layered) {
      const k = { dy: 0 };
      this.scene.tweens.add({
        targets: k,
        dy: -6,
        duration: 120,
        yoyo: true,
        ease: 'Sine.easeOut',
        onUpdate: () => this.groupLift(k.dy),
        onComplete: () => this.groupLift(0),
      });
    } else this.scene.tweens.add({ targets: this.img, scaleX: 1.04, scaleY: 0.98, duration: 110, yoyo: true });
    sparkleBurst(this.scene, slot.x, slot.y, 10);
  }
}

/**
 * Cíl s přesnými místy uvnitř (zóny): koše v myčce, police ve skříňce, přihrádky v šuplíku.
 * Každý předmět patří do své zóny. Zóna pod předmětem se při tažení rozsvítí.
 */
export class ZonedTarget extends OpenTarget {
  /** Kolik předmětů patří do které zóny (rozestupy). */
  protected readonly expected: Record<string, number>;
  private readonly inZone: Record<string, number> = {};
  private readonly glow: Phaser.GameObjects.Graphics;
  private glowZone: string | undefined;
  /** Předmět v zóně stojí na jejím spodku (police), jinak uprostřed (koš myčky). */
  protected standOnBottom = false;

  constructor(scene: Phaser.Scene, def: DropTarget, expected: Record<string, number>) {
    super(scene, def);
    this.expected = expected;
    this.glow = scene.add.graphics().setDepth(OUTLINE_DEPTH);
  }

  protected get zones(): DropZone[] {
    return this.def.zones ?? [];
  }

  /** Chytá předměty i kousek kolem (dítě se nemusí trefit do pixelu). */
  contains(x: number, y: number): boolean {
    const { x: tx, y: ty, w, h } = this.def;
    return Math.abs(x - tx) <= w / 2 + 20 && Math.abs(y - ty) <= h / 2 + 40;
  }

  /** Zóna pod bodem, jinak ta nejbližší. */
  zoneAt(x: number, y: number): string {
    if (!this.zones.length) return this.def.id;
    const inside = this.zones.find((z) => Math.abs(x - z.x) <= z.w / 2 && Math.abs(y - z.y) <= z.h / 2);
    if (inside) return inside.id;
    const dist = (z: DropZone) =>
      Math.hypot(Math.max(0, Math.abs(x - z.x) - z.w / 2), Math.max(0, Math.abs(y - z.y) - z.h / 2));
    return [...this.zones].sort((a, b) => dist(a) - dist(b))[0].id;
  }

  get outlined(): boolean {
    return this.glowZone !== undefined;
  }

  /** Ohraničí se jen zóna, nad kterou předmět je – dítě vidí, kam ho pouští. */
  hover(on: boolean, zone?: string): void {
    const z = on ? this.zones.find((q) => q.id === zone) : undefined;
    if (z?.id === this.glowZone) return;
    this.glowZone = z?.id;
    if (z) outlineRect(this.glow, z);
    else this.glow.clear();
  }

  /**
   * Předměty v zóně stojí vedle sebe (talíře na hraně v hrotících, příbory v košíčku),
   * nebo se skládají na sebe (`stack`: talíře na polici).
   */
  protected slot(img: Img, zone: string): { x: number; y: number; scale: number; depth?: number } {
    const z = this.zones.find((q) => q.id === zone);
    if (!z) return { x: this.def.x, y: this.def.y, scale: 0.6 };
    const i = this.inZone[zone] ?? 0;
    this.inZone[zone] = i + 1;
    if (z.stack) {
      const base = (img.getData('scale') as number) ?? 1;
      const scale = Math.min(base, (z.w * 0.9) / img.width);
      const h = img.height * scale;
      // každý další leží navrchu
      return { x: z.x, y: z.y + z.h / 2 - h / 2 - i * h * 0.2, scale, depth: 10 + i * 0.01 };
    }
    const n = Math.max(1, this.expected[zone] ?? 1);
    // talíř v koši stojí na hraně (vlastní textura `<jméno>_rack`)
    const rack = `${img.texture.key}_rack`;
    const swap = this.scene.textures.exists(rack);
    if (swap) img.setTexture(rack);
    const fitted = Boolean(img.getData('fitted'));
    const fit = Math.min(1, (z.h * 0.95) / img.height, ((z.w / n) * (fitted ? 1.15 : 1.6)) / img.width);
    const scale = swap || fitted ? fit : Math.min(0.6, fit);
    // ramínko visí háčkem na tyči (horní hrana zóny = tyč)
    const y = z.hang
      ? z.y - z.h / 2 + (img.height * scale) / 2 - HANGER_HOOK * scale
      : this.standOnBottom ? z.y + z.h / 2 - (img.height * scale) / 2 : z.y + 4;
    return { x: z.x - z.w / 2 + (z.w * (i + 0.5)) / n, y, scale };
  }
}

/**
 * Myčka, pračka…: dvířka jsou sklopená a uvnitř jsou koše (zóny). Každý předmět patří
 * do své zóny (talíře dolů, hrnky nahoru, příbory do košíčku). Po uložení všeho se
 * dvířka zavřou, spotřebič chvíli běží, cinkne a dvířka se zase otevřou – uvnitř je
 * všechno čisté.
 */
export class ApplianceTarget extends ZonedTarget {
  static readonly RUN_MS = 2600;
  /** Prodleva mezi cinknutím a otevřením dvířek. */
  static readonly OPEN_DELAY_MS = 450;
  static readonly OPEN_MS = 380;
  private readonly flap: Img | null;

  constructor(scene: Phaser.Scene, def: DropTarget, expected: Record<string, number>) {
    super(scene, def, expected);
    const flapKey = `${def.sprite}_flap`;
    this.flap = scene.textures.exists(flapKey)
      ? scene.add.image(def.x, def.y + this.img.height / 2 - 2, flapKey).setOrigin(0.5, 0).setDepth(5)
      : null;
  }

  finish(): number {
    this.hover(false);
    const doorKey = `${this.def.sprite}_door`;
    if (!this.scene.textures.exists(doorKey)) return 0;
    const { scene, flap } = this;
    const { x, y } = this.def;
    const bottom = y + this.img.height / 2;
    const top = y - this.img.height / 2;
    const left = x - this.img.width / 2;
    // Dvířka se zvednou zespodu (sklopená → zavřená), sklopená část zároveň zmizí.
    const door = scene.add.image(x, bottom, doorKey).setOrigin(0.5, 1).setDepth(12).setScale(1, 0);
    const led = scene.add.image(left + DW_DOOR.led.x, top + DW_DOOR.led.y, 'led', 'run').setDepth(13).setAlpha(0);
    // proužek na displeji: plní se, jak se myje (myčka nemá okénko jako pračka)
    const dp = DW_DOOR.display;
    const bar = scene.add
      .image(left + dp.x + (dp.w - 80) / 2, top + dp.y + dp.h / 2, 'dw_progress')
      .setOrigin(0, 0.5)
      .setDepth(13)
      .setScale(0, 1)
      .setAlpha(0);
    const parts = [this.img, door, led, bar];
    const closeAt = 450; // ať poslední talíř stihne dosednout
    const runAt = closeAt + 420;

    scene.time.delayedCall(closeAt, () => {
      playSample('dw_close');
      if (flap) scene.tweens.add({ targets: flap, scaleY: 0, duration: 300, ease: 'Cubic.easeIn' });
      scene.tweens.add({
        targets: door,
        scaleY: 1,
        duration: 380,
        ease: 'Bounce.easeOut',
        // nádobí zmizí, jakmile ho dvířka přejedou
        onUpdate: () => {
          const doorTop = door.y - door.displayHeight;
          for (const p of this.placed) if (p.y > doorTop) p.setVisible(false);
        },
        onComplete: () => this.placed.forEach((p) => p.setVisible(false)),
      });
    });

    scene.time.delayedCall(runAt, () => {
      playSample('dw_run', { seconds: ApplianceTarget.RUN_MS / 1000 });
      led.setAlpha(1);
      scene.tweens.add({ targets: led, alpha: 0.25, duration: 260, yoyo: true, repeat: -1 });
      bar.setAlpha(1);
      scene.tweens.add({ targets: bar, scaleX: 1, duration: ApplianceTarget.RUN_MS, ease: 'Linear' });
      // chvění
      scene.tweens.add({ targets: parts, x: '+=2', duration: 60, yoyo: true, repeat: Math.floor(ApplianceTarget.RUN_MS / 120) - 1 });
      // bublinky ze škvíry nad dvířky
      const timer = scene.time.addEvent({
        delay: 140,
        repeat: Math.floor(ApplianceTarget.RUN_MS / 140) - 1,
        callback: () => bubbles(scene, x + (Math.random() - 0.5) * 200, top + 4, 3, 16),
      });
      scene.time.delayedCall(ApplianceTarget.RUN_MS, () => {
        timer.remove();
        scene.tweens.killTweensOf(led);
        led.setAlpha(1).setFrame('done');
        scene.tweens.add({ targets: bar, alpha: 0.6, duration: 260, yoyo: true, repeat: 1 });
        sfx.ding();
        sparkleBurst(scene, x, y, 22);
        scene.tweens.add({ targets: door, scaleY: 1.03, scaleX: 1.02, duration: 140, yoyo: true });
      });
    });

    // Po umytí se dvířka sklopí, vyvalí se pára a ukáže se čisté nádobí.
    const openAt = runAt + ApplianceTarget.RUN_MS + ApplianceTarget.OPEN_DELAY_MS;
    scene.time.delayedCall(openAt, () => {
      playSample('dw_open');
      scene.tweens.add({ targets: [led, bar], alpha: 0, duration: 120 });
      if (flap) scene.tweens.add({ targets: flap, scaleY: 1, duration: ApplianceTarget.OPEN_MS, ease: 'Cubic.easeOut' });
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
          led.destroy();
          bar.destroy();
          steam(scene, x, top + 20);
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
 * Skříňka na zdi s policemi (zóny). Na začátku je zavřená, dvířka (`<sprite>_door`) se otevřou,
 * až se do ní dá uklízet (umyté nádobí z myčky), a po uložení všeho se zase zavřou.
 * Vrstvy: vnitřek s policemi `<sprite>` (5) < nádobí (10) < dvířka (12).
 * Otevřené dvířko je vidět zevnitř (`<sprite>_door_in`), zúžené, jako by bylo natočené k nám.
 */
export class CupboardTarget extends ZonedTarget {
  static readonly OPEN_MS = 420;
  /** šířka otevřeného (natočeného) dvířka jako zlomek zavřeného */
  static readonly AJAR = 0.3;
  private readonly doors: { img: Img; side: -1 | 1 }[] = [];
  private isOpen = false;

  constructor(scene: Phaser.Scene, def: DropTarget, expected: Record<string, number>) {
    super(scene, def, expected);
    this.standOnBottom = true;
    const key = `${def.sprite}_door`;
    if (!scene.textures.exists(key)) return;
    const w = this.img.width;
    for (const side of [-1, 1] as const) {
      // pant je na vnějším okraji, kousek od kraje skříňky (rám kolem dvířek zůstane vidět)
      const hinge = def.x + side * (w / 2 - CUPBOARD_FRAME);
      const img = scene.add
        .image(hinge, def.y, key)
        .setOrigin(side < 0 ? 0 : 1, 0.5)
        .setFlipX(side > 0)
        .setDepth(12);
      this.doors.push({ img, side });
    }
  }

  /** Skříňka chytá i kousek kolem, jen ne přes dvířka natočená do stran. */
  contains(x: number, y: number): boolean {
    const { x: tx, y: ty, w, h } = this.def;
    return Math.abs(x - tx) <= w / 2 + 10 && Math.abs(y - ty) <= h / 2 + 30;
  }

  private swing(open: boolean): void {
    if (open === this.isOpen) return;
    this.isOpen = open;
    const { scene } = this;
    const half = CupboardTarget.OPEN_MS / 2;
    for (const { img, side } of this.doors) {
      scene.tweens.killTweensOf(img);
      // dvířko se "otočí" kolem pantu: zúží se na čáru, přehodí stranu a zase se rozšíří
      scene.tweens.chain({
        targets: img,
        tweens: [
          { scaleX: 0, duration: half, ease: 'Sine.easeIn' },
          {
            scaleX: open ? CupboardTarget.AJAR : 1,
            duration: half,
            ease: 'Sine.easeOut',
            onStart: () => {
              const inner = `${this.def.sprite}_door_in`;
              img.setTexture(open && scene.textures.exists(inner) ? inner : `${this.def.sprite}_door`);
              // otevřené dvířko trčí ven ze skříňky (origin na druhé straně pantu)
              const outward = open ? side < 0 : side > 0;
              img.setOrigin(outward ? 1 : 0, 0.5);
            },
          },
        ],
      });
    }
    if (open) playSample('cupboard_open');
    else scene.time.delayedCall(CupboardTarget.OPEN_MS * 0.8, () => playSample('cupboard_close'));
  }

  open(): void {
    this.swing(true);
    sparkleBurst(this.scene, this.def.x, this.def.y, 12);
  }

  finish(): number {
    this.hover(false);
    // ať poslední talíř stihne dosednout
    this.scene.time.delayedCall(450, () => this.swing(false));
    return 450 + CupboardTarget.OPEN_MS + 200;
  }
}

/**
 * Šuplík s přihrádkami (zóny), vidět zepředu a trochu shora, když je vysunutý. Zavřený je vidět jen čelo
 * (`<sprite>`, zarovnané s horní hranou cíle). Vysune se, až se do něj dá uklízet:
 * čelo sjede pod cíl a odkryje vnitřek (`<sprite>_inside`). Po uložení všeho se zasune.
 */
export class DrawerTarget extends ZonedTarget {
  static readonly SLIDE_MS = 380;
  static readonly OPEN_SCALE = 1.04;
  private readonly tray: Img;
  private readonly closedY: number;
  private readonly openY: number;

  constructor(scene: Phaser.Scene, def: DropTarget, expected: Record<string, number>) {
    super(scene, def, expected);
    const top = def.y - def.h / 2;
    this.closedY = top + this.img.height / 2;
    this.openY = def.y + def.h / 2 + this.img.height / 2 - 6;
    this.img.setY(this.closedY).setDepth(12);
    this.tray = scene.add.image(def.x, top, `${def.sprite}_inside`).setOrigin(0.5, 0).setDepth(4).setScale(1, 0);
  }

  contains(x: number, y: number): boolean {
    const { x: tx, y: ty, w, h } = this.def;
    return Math.abs(x - tx) <= w / 2 + 20 && y >= ty - h / 2 - 40 && y <= ty + h / 2 + 30;
  }

  open(): void {
    const { scene } = this;
    playSample('drawer_open');
    // vysunuté čelo je blíž k nám, takže je o kousek větší
    scene.tweens.add({ targets: this.img, y: this.openY, scale: DrawerTarget.OPEN_SCALE, duration: DrawerTarget.SLIDE_MS, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: this.tray, scaleY: 1, duration: DrawerTarget.SLIDE_MS, ease: 'Back.easeOut' });
    sparkleBurst(scene, this.def.x, this.def.y, 10);
  }

  finish(): number {
    this.hover(false);
    const { scene } = this;
    scene.time.delayedCall(450, () => {
      playSample('drawer_close'); // zajíždí a na konci dorazí
      scene.tweens.add({
        targets: this.img,
        y: this.closedY,
        scale: 1,
        duration: DrawerTarget.SLIDE_MS,
        ease: 'Cubic.easeIn',
        // příbory zmizí, jakmile je čelo přejede
        onUpdate: () => {
          const top = this.img.y - this.img.height / 2;
          for (const p of this.placed) if (p.y > top) p.setVisible(false);
        },
        onComplete: () => this.placed.forEach((p) => p.setVisible(false)),
      });
      scene.tweens.add({ targets: this.tray, scaleY: 0, duration: DrawerTarget.SLIDE_MS, ease: 'Cubic.easeIn' });
    });
    return 450 + DrawerTarget.SLIDE_MS + 200;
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
  private lidOpen = false;
  /** Předmět je právě nad košem (tažením). */
  private hovered = false;
  /** Kolik předmětů právě padá dovnitř – do té doby víko zůstane otevřené. */
  private falling = 0;
  static readonly OPEN_ANGLE = -38;
  /** předmět poskočí nad otvor (HOP_MS) a propadne na dno (FALL_MS) */
  static readonly HOP_MS = 200;
  static readonly FALL_MS = 230;
  override readonly landMs = LidTarget.HOP_MS + LidTarget.FALL_MS;
  private readonly outline: ShapeOutline;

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
    this.outline = new ShapeOutline(scene, () => [this.inside, this.body, this.lid], 60);
  }

  private setOpen(open: boolean): void {
    if (open === this.lidOpen) return;
    this.lidOpen = open;
    this.scene.tweens.killTweensOf(this.lid);
    if (open) {
      playSample('lid_open');
      this.scene.tweens.add({ targets: this.lid, angle: LidTarget.OPEN_ANGLE, duration: 160, ease: 'Back.easeOut' });
    } else {
      this.scene.tweens.add({
        targets: this.lid,
        angle: 0,
        duration: 260,
        ease: 'Bounce.easeOut',
      });
      // víko klapne při prvním dopadu (Bounce.easeOut se dotkne v 1/2.75 délky)
      this.scene.time.delayedCall(260 / 2.75, () => this.lidOpen || playSample('lid_close'));
    }
  }

  get outlined(): boolean {
    return this.outline.visible;
  }

  hover(on: boolean): void {
    this.hovered = on;
    if (on) this.outline.show();
    else this.outline.hide();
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

  accept(img: Img, _zone: string): void {
    const { scene } = this;
    // předmět už je zvednutý (×1.15), padá v poměru ke své velikosti
    const base = img.scale / 1.15;
    this.hovered = false;
    this.outline.hide();
    this.falling++;
    this.setOpen(true);
    // předmět poskočí nad otvor a propadne dovnitř (za přední stěnu koše)
    const top = this.def.y - this.body.height / 2;
    img.setDepth(5);
    scene.tweens.chain({
      targets: img,
      tweens: [
        { x: this.def.x, y: top - 10, scale: base * 0.75, angle: 0, duration: LidTarget.HOP_MS, ease: 'Sine.easeOut' },
        {
          y: top + 90 * BIN_SCALE,
          scale: base * 0.6,
          angle: (Math.random() - 0.5) * 40,
          duration: LidTarget.FALL_MS,
          ease: 'Quad.easeIn',
        },
      ],
      onComplete: () => {
        img.setVisible(false);
        sparkleBurst(scene, this.def.x, top + 30 * BIN_SCALE, 10);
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

/**
 * Otevřená krabice na hračky. Vrstvy: zadní stěna a dno `<sprite>_inside` (4) < hračka (5)
 * < přední stěna `<sprite>` (6). Hračka zapadne dovnitř a kouká horní půlkou, ať dítě vidí,
 * co v krabici už je. `BOX_RIM` = kde je horní hrana přední stěny (zlomek výšky textury).
 */
export class BoxTarget extends TargetView {
  static readonly CLOSE_MS = 420;
  /** hračka vyskočí nad okraj (180 ms) a zapadne dovnitř (200 ms) */
  override readonly landMs = 380;
  /** Truhla: čekání, věci zapadnou, víko se nakloní, dopadne, dosedne (ms). */
  static readonly CHEST_MS = { wait: 250, sink: 260, tilt: 300, fall: 170, settle: 340 } as const;
  private front: Img;
  private back: Img;
  /** penál na zip: zapnutý pás přes otvor (`<sprite>_lid`) a jezdec zipu (`<sprite>_zip`) */
  private lid: Img | null = null;
  private zip: Img | null = null;
  /** truhla: otevřené víko stojí za ní (`<sprite>_lidopen`), zavřené (`<sprite>_lid`) sklapne nakonec */
  private lidOpen: Img | null = null;
  private chestLid: Img | null = null;
  private readonly inside: Img[] = [];
  /** předměty, které už v krabici dosedly */
  private readonly settled: Img[] = [];
  /** kolik pastelek už dosedlo (víko sklapne až po poslední) */
  private landed = 0;
  private closing = false;
  private count = 0;
  private hovered = false;
  private hoverTween: Phaser.Tweens.Tween | null = null;
  private readonly outline: ShapeOutline;
  private readonly expected: number;

  constructor(scene: Phaser.Scene, def: DropTarget, expected: Record<string, number>) {
    super(scene, def);
    this.back = scene.add.image(def.x, def.y, `${def.sprite}_inside`).setDepth(4);
    this.front = scene.add.image(def.x, def.y, def.sprite).setDepth(6);
    // i s otevřeným víkem truhly a hračkami, které z krabice koukají
    this.outline = new ShapeOutline(scene, () => [this.lidOpen, this.back, ...this.settled, this.front]);
    this.expected = Math.max(1, expected[def.id] ?? 1);
    if (scene.textures.exists(`${def.sprite}_lid`) && scene.textures.exists(`${def.sprite}_zip`)) {
      const { left, rim } = this.edges();
      this.lid = scene.add.image(left, rim + CRAYON_ZIP.bandTop, `${def.sprite}_lid`).setOrigin(0, 0).setDepth(7);
      this.lid.setCrop(0, 0, 0, this.lid.height);
      this.zip = scene.add.image(this.zipX(0), rim - 4, `${def.sprite}_zip`).setOrigin(0.5, 0.25).setDepth(7.1);
    } else if (scene.textures.exists(`${def.sprite}_lid`) && scene.textures.exists(`${def.sprite}_lidopen`)) {
      const top = def.y - this.front.height / 2;
      this.lidOpen = scene.add.image(def.x, top + CHEST_HINGE, `${def.sprite}_lidopen`).setOrigin(0.5, 1).setDepth(3.9);
      // zavřené víko dopadne od pantu (zadní hrana vrchu víka) dopředu na přední stěnu
      this.chestLid = scene.add
        .image(def.x, top + CHEST_LID_HINGE, `${def.sprite}_lid`)
        .setOrigin(0.5, CHEST_LID_HINGE / this.front.height)
        .setDepth(7)
        .setVisible(false);
    }
  }

  /** Levý kraj a horní hrana přední stěny krabičky. */
  private edges(): { left: number; rim: number } {
    const top = this.def.y - this.front.height / 2;
    return { left: this.def.x - this.front.width / 2, rim: top + this.front.height * BOX_RIM };
  }

  /** Kde je jezdec zipu (0 = rozepnuto vlevo, 1 = zapnuto vpravo). */
  private zipX(t: number): number {
    const { left } = this.edges();
    return left + 14 + (this.front.width - 28) * t;
  }

  /** Penál na zip: pastelky zapadnou dovnitř a zip se zapne. */
  finish(): number {
    if (this.lidOpen && this.chestLid) {
      this.closing = true;
      this.tryClose();
      const T = BoxTarget.CHEST_MS;
      return T.wait + T.sink + T.tilt + T.fall + T.settle + 300;
    }
    if (!this.lid || !this.zip) return 0;
    this.closing = true;
    this.tryClose();
    return 380 + 250 + 700 + 300;
  }

  /**
   * Truhla: věci zapadnou dovnitř a víko se zavře jako opravdové. Otevřené víko se kolem pantu
   * nakloní dopředu (zkracuje se a tmavne, vnitřní strana se od nás odvrací), pak se ukáže vrch
   * víka, který dopadne z pantu dopředu na přední stěnu, bouchne, jednou maličko odskočí
   * a z mezery na stranách vyfoukne prach.
   */
  private closeChest(): void {
    const { scene } = this;
    const lidOpen = this.lidOpen!;
    const lid = this.chestLid!;
    this.closing = false;
    const rim = this.rimY();
    const { x } = this.def;
    const w = this.front.width;
    const T = BoxTarget.CHEST_MS;
    scene.time.delayedCall(T.wait, () => {
      for (const img of this.inside) {
        scene.tweens.add({
          targets: img,
          y: rim + 20,
          scale: img.scale * 0.7,
          alpha: 0,
          duration: T.sink,
          ease: 'Sine.easeIn',
          onComplete: () => img.setVisible(false),
        });
      }
      const shade = { t: 0 };
      scene.tweens.add({
        targets: shade,
        t: 1,
        delay: T.sink,
        duration: T.tilt,
        ease: 'Sine.easeIn',
        onStart: () => sfx.creak(),
        onUpdate: () => {
          // vnitřní strana víka se odklání: zkracuje se k pantu a tmavne
          lidOpen.setScale(1, 1 - shade.t);
          const c = Math.round(255 - 90 * shade.t);
          lidOpen.setTint(Phaser.Display.Color.GetColor(c, c, c));
        },
        onComplete: () => {
          lidOpen.setVisible(false).clearTint();
          // vrch víka padá od pantu dopředu (zrychluje)
          lid.setVisible(true).setScale(1, 0.05).setTint(0xc8c8c8);
          scene.tweens.add({
            targets: lid,
            scaleY: 1,
            duration: T.fall,
            ease: 'Quad.easeIn',
            onUpdate: (tw) => {
              const c = Math.round(200 + 55 * tw.progress);
              lid.setTint(Phaser.Display.Color.GetColor(c, c, c));
            },
            onComplete: () => {
              lid.clearTint();
              sfx.lidClose();
              // bouchnutí: truhla se přikrčí, víko jednou maličko odskočí a dosedne
              scene.tweens.chain({
                targets: lid,
                tweens: [
                  { scaleY: 0.9, duration: 90, ease: 'Sine.easeOut' },
                  { scaleY: 1, duration: 120, ease: 'Sine.easeIn' },
                  { scaleY: 0.97, duration: 60, ease: 'Sine.easeOut' },
                  { scaleY: 1, duration: 60, ease: 'Sine.easeIn' },
                ],
              });
              scene.tweens.add({
                targets: [this.front, lid],
                scaleX: 1.04,
                duration: 70,
                yoyo: true,
                ease: 'Sine.easeOut',
              });
              dustPuff(scene, x - w / 2 + 6, rim, 4, 40);
              dustPuff(scene, x + w / 2 - 6, rim, 4, 40);
              scene.time.delayedCall(T.settle, () => {
                sparkleBurst(scene, x, rim, 14);
                this.hop();
              });
            },
          });
        },
      });
    });
  }

  /**
   * Zip se zapne, až poslední pastelka dosedne. (Řetěz tweenů postoupí jen o krok za snímek,
   * ve zrychleném čase uklizené místnosti by jinak pastelky vyskočily zpátky nad zip.)
   */
  private tryClose(): void {
    if (this.closing && this.lidOpen && this.landed >= this.inside.length) {
      this.closeChest();
      return;
    }
    const { scene, lid, zip } = this;
    if (!this.closing || !lid || !zip || this.landed < this.inside.length) return;
    this.closing = false;
    const bottom = this.def.y + this.front.height / 2 - 8;
    const { left, rim } = this.edges();
    scene.time.delayedCall(250, () => {
      // pastelky se schovají celé do penálu (zmenší se, ať nekoukají zespodu ani nad zip)
      for (const img of this.inside) {
        const s = Math.min(img.scale * 0.8, (bottom - rim - 4) / img.height);
        scene.tweens.add({ targets: img, y: bottom - (img.height * s) / 2, scale: s, angle: 0, duration: 220, ease: 'Sine.easeIn' });
      }
      const t = { p: 0 };
      scene.tweens.add({
        targets: t,
        p: 1,
        delay: 200,
        duration: 600,
        ease: 'Sine.easeInOut',
        onStart: () => playSample('zip'),
        onUpdate: () => {
          zip.x = this.zipX(t.p);
          lid.setCrop(0, 0, zip.x - left, lid.height);
        },
        onComplete: () => {
          lid.setCrop();
          sfx.pop();
          sparkleBurst(scene, this.def.x, rim, 12);
          this.hop();
        },
      });
    });
  }

  /** Horní okraj přední stěny (kam předměty zapadají). */
  private rimY(): number {
    return this.def.y - this.front.height / 2 + this.front.height * BOX_RIM;
  }

  /** Košík s `peek`: ovoce strčené pod okraj je za přední stěnou (už je uvnitř). */
  holdDepth(_x: number, y: number): number | null {
    return this.def.peek !== undefined && y > this.rimY() ? 5.5 : null;
  }

  /** Krabice chytá i kousek nad sebou: hračka se do ní pouští shora. */
  contains(x: number, y: number): boolean {
    const { x: tx, y: ty, w, h } = this.def;
    return Math.abs(x - tx) <= w / 2 + 10 && y >= ty - h / 2 - 50 && y <= ty + h / 2 + 10;
  }

  get outlined(): boolean {
    return this.outline.visible;
  }

  hover(on: boolean): void {
    if (on === this.hovered) return;
    this.hovered = on;
    if (on) this.outline.show();
    else this.outline.hide();
    const s = on ? 1.06 : 1;
    // jen vlastní tween velikosti, ať se nezastaví poskočení krabice
    this.hoverTween?.stop();
    this.hoverTween = this.scene.tweens.add({ targets: [this.front, this.back], scale: s, duration: 120, ease: 'Sine.easeOut' });
  }

  private hop(): void {
    const y = this.def.y;
    this.scene.tweens.add({ targets: [this.front, this.back], y: { from: y, to: y - 8 }, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
    // zip poskočí s penálem
    const { rim } = this.edges();
    const top = y - this.front.height / 2;
    for (const [l, base] of [
      [this.lid, rim + CRAYON_ZIP.bandTop],
      [this.zip, rim - 4],
      [this.lidOpen, top + CHEST_HINGE],
      [this.chestLid, top + CHEST_LID_HINGE],
    ] as const) {
      if (l) this.scene.tweens.add({ targets: l, y: { from: base, to: base - 8 }, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
    }
  }

  accept(img: Img, _zone: string): void {
    this.hover(false);
    const { scene } = this;
    const i = this.count++;
    const n = this.expected;
    const w = this.front.width;
    const rim = this.def.y - this.front.height / 2 + this.front.height * BOX_RIM;
    // hračky vedle sebe přes šířku otvoru, každá zmenšená tak, aby se vešla
    const base = (img.getData('scale') as number) ?? 1;
    const fit = Math.min(base * 0.85, ((w * 0.8) / n / img.width) * 1.25);
    const x = this.def.x - w * 0.4 + (w * 0.8 * (i + 0.5)) / n;
    // nad okraj kouká asi dvě třetiny hračky (ovoce v košíku jen vršky, viz `peek`)
    const y = rim - img.height * fit * ((this.def.peek ?? 0.68) - 0.5);
    const angle = (i % 2 ? 1 : -1) * (6 + Math.random() * 6);
    img.setDepth(5);
    this.inside.push(img);
    // předmět s vlastním zvukem je slyšet, až dopadne (viz landMs)
    const fall = () => {
      if (!img.getData('sound')) sfx.drop();
    };
    // ovoce puštěné už uvnitř košíku (pod okrajem) jen dosedne, nevyskakuje nad okraj
    const inside = this.def.peek !== undefined && img.y > rim;
    scene.tweens.chain({
      targets: img,
      tweens: inside
        ? [{ x, y, scale: fit, angle, duration: 260, ease: 'Sine.easeOut', onStart: fall }]
        : [
            { x, y: rim - img.height * fit * 0.6, scale: fit, angle, duration: 180, ease: 'Sine.easeOut' },
            { y, duration: 200, ease: 'Quad.easeIn', onStart: fall },
          ],
      onComplete: () => {
        sparkleBurst(scene, x, rim, 10);
        this.hop();
        this.landed++;
        this.settled.push(img);
        this.tryClose();
      },
    });
  }
}

/**
 * Pračka s kulatým okénkem. Dvířka jsou na začátku otevřená (odklopená doleva), prádlo zapadne
 * do bubnu. Po naplnění se dvířka zavřou, za sklem se točí barevný vír (`<sprite>_swirl`),
 * pračka se třese a bublá, cinkne, dvířka se otevřou a prádlo je čisté (`<jméno>_clean`).
 * Vrstvy: pračka (5) < prádlo v bubnu (6) < vír (6.5) < dvířka (7).
 */
export class WasherTarget extends TargetView {
  static readonly RUN_MS = 2800;
  /** prádlo je slyšet, až dopadne do bubnu */
  override readonly landMs = 200;
  /** jak moc jsou otevřená dvířka vidět (natočená k nám, zrcadlově doleva) */
  static readonly AJAR = -0.4;
  private readonly img: Img;
  private readonly door: Img;
  private readonly swirl: Img;
  private edge: Img | null = null;
  /** jak moc jsou dvířka zavřená (1 = zavřená, AJAR = pootevřená); dvířka se nastaví každý snímek */
  private readonly hinge = { k: WasherTarget.AJAR };
  /** zvětšení pračky při najetí prádlem (dvířka se zvětší s ní) */
  private zoom = 1;
  /** kde je pant dvířek vůči středu pračky */
  private readonly doorDx: number;
  private readonly doorDy: number;
  private readonly placed: Img[] = [];
  private readonly cx: number;
  private readonly cy: number;
  private readonly outline: ShapeOutline;

  constructor(scene: Phaser.Scene, def: DropTarget) {
    super(scene, def);
    this.img = scene.add.image(def.x, def.y, def.sprite).setDepth(5);
    this.cx = def.x + WASHER_DRUM.dx;
    this.cy = def.y + WASHER_DRUM.dy;
    this.swirl = scene.add.image(this.cx, this.cy, `${def.sprite}_swirl`).setDepth(6.5).setAlpha(0);
    // pant vlevo od okénka
    this.door = scene.add
      .image(this.cx - WASHER_DRUM.door / 2, this.cy, `${def.sprite}_door`)
      .setOrigin(0, 0.5)
      .setDepth(7)
      .setScale(WasherTarget.AJAR, 1);
    this.doorDx = this.door.x - def.x;
    this.doorDy = this.door.y - def.y;
    // tloušťka dvířek: hrana vykoukne za pootevřenými (a otáčejícími se) dvířky
    const edgeKey = `${def.sprite}_door_edge`;
    if (scene.textures.exists(edgeKey)) {
      this.edge = scene.add.image(this.door.x, this.door.y, edgeKey).setOrigin(0, 0.5).setDepth(6.9);
    }
    // těsně nad dvířky (7), za košem na prádlo, který stojí před pračkou (8)
    this.outline = new ShapeOutline(scene, () => [this.img, this.edge, this.door], 20, 7.5);
    this.syncDoor();
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.syncDoor, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.syncDoor, this));
  }

  /**
   * Dvířka (a jejich hrana) drží s pračkou: jdou s ní, když se při praní třese, i když se
   * při najetí prádlem zvětší. Hrany je vidět víc, čím víc jsou dvířka natočená.
   */
  private syncDoor(): void {
    const z = this.zoom;
    const k = this.hinge.k;
    const x = this.img.x + this.doorDx * z;
    const y = this.img.y + this.doorDy * z;
    this.door.setPosition(x, y).setScale(k * z, z);
    if (!this.edge) return;
    const dir = k > 0 ? 1 : -1;
    this.edge.setPosition(x, y).setScale((k + dir * 0.1 * (1 - Math.abs(k))) * z, z);
  }

  contains(x: number, y: number): boolean {
    const { x: tx, y: ty, w, h } = this.def;
    return Math.abs(x - tx) <= w / 2 + 20 && Math.abs(y - ty) <= h / 2 + 30;
  }

  get outlined(): boolean {
    return this.outline.visible;
  }

  hover(on: boolean): void {
    if (on) this.outline.show();
    else this.outline.hide();
    this.zoom = on ? 1.03 : 1;
    this.img.setScale(this.zoom);
    this.syncDoor();
  }

  accept(img: Img, _zone: string): void {
    this.hover(false);
    const { scene } = this;
    const i = this.placed.length;
    this.placed.push(img);
    const r = WASHER_DRUM.r;
    const fit = (r * 1.25) / Math.max(img.width, img.height);
    const a = i * 2.2;
    const x = this.cx + Math.cos(a) * r * 0.3;
    const y = this.cy + Math.sin(a) * r * 0.25;
    img.setDepth(6);
    scene.tweens.add({
      targets: img,
      x,
      y,
      scale: fit,
      angle: (Math.random() - 0.5) * 60,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => sparkleBurst(scene, x, y, 8),
    });
  }

  private swing(open: boolean): Phaser.Tweens.TweenChain {
    const half = 190;
    return this.scene.tweens.chain({
      targets: this.hinge,
      tweens: [
        { k: 0, duration: half, ease: 'Sine.easeIn' },
        { k: open ? WasherTarget.AJAR : 1, duration: half, ease: 'Sine.easeOut' },
      ],
    });
  }

  finish(): number {
    this.hover(false);
    const { scene } = this;
    const closeAt = 450;
    const runAt = closeAt + 500;
    const openAt = runAt + WasherTarget.RUN_MS + 400;
    scene.time.delayedCall(closeAt, () => {
      this.swing(false);
      scene.time.delayedCall(260, () => {
        playSample('washer_close');
        this.placed.forEach((p) => p.setVisible(false));
        this.swirl.setAlpha(1);
      });
    });
    scene.time.delayedCall(runAt, () => {
      playSample('washer_run', { seconds: WasherTarget.RUN_MS / 1000 });
      scene.tweens.add({ targets: this.swirl, angle: 360 * 4, duration: WasherTarget.RUN_MS, ease: 'Sine.easeInOut' });
      scene.tweens.add({
        targets: [this.img, this.swirl],
        x: '+=3',
        duration: 55,
        yoyo: true,
        repeat: Math.floor(WasherTarget.RUN_MS / 110) - 1,
      });
      const timer = scene.time.addEvent({
        delay: 160,
        repeat: Math.floor(WasherTarget.RUN_MS / 160) - 1,
        callback: () => bubbles(scene, this.cx + (Math.random() - 0.5) * WASHER_DRUM.r, this.cy + WASHER_DRUM.r * 0.3, 2, 14),
      });
      scene.time.delayedCall(WasherTarget.RUN_MS, () => {
        timer.remove();
        sfx.ding();
        sparkleBurst(scene, this.def.x, this.def.y - this.def.h / 3, 18);
      });
    });
    scene.time.delayedCall(openAt, () => {
      this.swing(true);
      playSample('washer_open');
      scene.tweens.add({ targets: this.swirl, alpha: 0, duration: 200 });
      for (const p of this.placed) {
        const clean = `${p.texture.key}_clean`;
        if (scene.textures.exists(clean)) p.setTexture(clean);
        p.setVisible(true);
        sparkleBurst(scene, p.x, p.y, 5, 'white');
      }
      steam(scene, this.cx, this.cy - WASHER_DRUM.r);
    });
    return openAt + 600;
  }
}

/**
 * Zvířátko, které se krmí (králíček). Předmět mu doletí do pusy a zmizí, zvířátko chroupe
 * (`<sprite>_munch`) a nad hlavou se rozsvítí další puntík. Puntíků je tolik, kolik toho má sníst.
 * Na konci zvířátko radostí poskočí a pošle srdíčka.
 */
export class EatTarget extends TargetView {
  private readonly img: Img;
  private readonly dots: Img[] = [];
  private eaten = 0;
  private hovered = false;
  private readonly outline: ShapeOutline;

  constructor(scene: Phaser.Scene, def: DropTarget, expected: Record<string, number>) {
    super(scene, def);
    this.img = scene.add.image(def.x, def.y, def.sprite).setDepth(5);
    this.outline = new ShapeOutline(scene, () => [this.img]);
    const n = Math.max(1, expected[def.id] ?? 1);
    const gap = 44;
    // cedulka s puntíky: kolik toho zvířátko sní
    const pw = n * gap + 16;
    const py = def.y - def.h / 2 - 26;
    scene.add
      .graphics()
      .setDepth(5.9)
      .fillStyle(0x5b3a29, 0.25)
      .fillRoundedRect(def.x - pw / 2 + 3, py - 26 + 5, pw, 52, 26)
      .fillStyle(0xfff4dc, 1)
      .fillRoundedRect(def.x - pw / 2, py - 26, pw, 52, 26)
      .lineStyle(4, 0x5b3a29, 1)
      .strokeRoundedRect(def.x - pw / 2, py - 26, pw, 52, 26);
    for (let i = 0; i < n; i++) {
      const x = def.x - ((n - 1) * gap) / 2 + i * gap;
      this.dots.push(scene.add.image(x, def.y - def.h / 2 - 26, 'count_dot').setDepth(6));
    }
    // na ťuknutí zvířátko poskočí a zahýbe se (samo se vrátí)
    this.img.setName(def.id).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.poke());
  }

  /** Kolikrát zvířátko na ťuknutí poskočilo (testy). */
  hops = 0;
  private hopping = false;

  /** Ťuknutí: radostně poskočí (s předmětem v ruce ne, to se krmí). */
  poke(): void {
    if (this.hopping || this.hovered) return;
    this.hopping = true;
    this.hops++;
    const { scene } = this;
    const y = this.def.y;
    this.img.setTexture(`${this.def.sprite}_munch`);
    scene.tweens.add({ targets: this.img, scaleX: 1.08, scaleY: 0.9, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
    scene.tweens.add({
      targets: this.img,
      y: y - 44,
      delay: 120,
      duration: 240,
      yoyo: true,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.img.setY(y);
        playSample('plush');
        sparkleBurst(scene, this.def.x, y + this.def.h / 2 - 10, 5, 'white');
        scene.time.delayedCall(250, () => {
          if (!this.hovered) this.img.setTexture(this.def.sprite);
          this.hopping = false;
        });
      },
    });
  }

  /** Zvířátko chytá předmět i kousek kolem (dítě nemusí trefit pusu). */
  contains(x: number, y: number): boolean {
    const { x: tx, y: ty, w, h } = this.def;
    return Math.abs(x - tx) <= w / 2 + 20 && Math.abs(y - ty) <= h / 2 + 30;
  }

  get outlined(): boolean {
    return this.outline.visible;
  }

  hover(on: boolean): void {
    if (on === this.hovered) return;
    this.hovered = on;
    if (on) this.outline.show();
    else this.outline.hide();
    // nad zvířátkem s jídlem: otevře pusu (těší se)
    this.img.setTexture(on ? `${this.def.sprite}_munch` : this.def.sprite);
  }

  accept(img: Img, _zone: string): void {
    this.hover(false);
    const { scene } = this;
    const mouth = { x: this.def.x + RABBIT_MOUTH.dx, y: this.def.y + RABBIT_MOUTH.dy };
    const dot = this.dots[this.eaten];
    this.eaten++;
    img.setDepth(6);
    scene.tweens.add({
      targets: img,
      x: mouth.x,
      y: mouth.y,
      scale: ((img.getData('scale') as number) ?? 1) * 0.35,
      angle: 0,
      alpha: 0.2,
      duration: 320,
      ease: 'Quad.easeIn',
      onComplete: () => {
        img.setVisible(false).setAlpha(1);
        playSample('crunch');
        this.img.setTexture(`${this.def.sprite}_munch`);
        scene.tweens.add({ targets: this.img, scaleY: 0.94, scaleX: 1.04, duration: 90, yoyo: true, repeat: 2 });
        scene.time.delayedCall(560, () => !this.hovered && this.img.setTexture(this.def.sprite));
        if (dot) {
          dot.setTexture('count_dot_full');
          scene.tweens.add({ targets: dot, scale: 1.4, duration: 160, yoyo: true, ease: 'Back.easeOut' });
          sparkleBurst(scene, dot.x, dot.y, 8);
        }
      },
    });
  }

  finish(): number {
    const { scene } = this;
    scene.time.delayedCall(700, () => {
      const y = this.def.y;
      scene.tweens.add({ targets: this.img, y: y - 36, duration: 220, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
      sfx.correct();
      sparkleBurst(scene, this.def.x, this.def.y - this.def.h / 2, 20);
    });
    return 1300;
  }
}

/** `expected`: kolik předmětů patří do které zóny (pro rozestupy v koši). */
export function createTarget(scene: Phaser.Scene, def: DropTarget, expected: Record<string, number> = {}): TargetView {
  switch (def.behavior) {
    case 'lid':
      if (scene.textures.exists(`${def.sprite}_lid`)) return new LidTarget(scene, def);
      return new OpenTarget(scene, def);
    case 'appliance':
      return new ApplianceTarget(scene, def, expected);
    case 'box':
      if (scene.textures.exists(`${def.sprite}_inside`)) return new BoxTarget(scene, def, expected);
      return new OpenTarget(scene, def);
    case 'cupboard':
      return new CupboardTarget(scene, def, expected);
    case 'washer':
      return new WasherTarget(scene, def);
    case 'eat':
      return new EatTarget(scene, def, expected);
    case 'drawer':
      if (scene.textures.exists(`${def.sprite}_inside`)) return new DrawerTarget(scene, def, expected);
      return new ZonedTarget(scene, def, expected);
    default:
      return new OpenTarget(scene, def);
  }
}
