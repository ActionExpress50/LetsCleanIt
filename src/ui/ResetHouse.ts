import Phaser from 'phaser';
import { HOUSE } from '../data/rooms';
import { state } from '../core/state';
import { sfx, unlockAudio } from '../core/audio';
import { DESIGN_H, DESIGN_W } from '../core/validate';
import { iconButton } from './Button';
import { makeSticker, sparkleBurst } from './effects';

/** Jak dlouho se musí tlačítko držet, než se dům opravdu vrátí na začátek. */
export const RESET_HOLD_MS = 3000;
/** Chvilku po otevření ťuknutí vedle okénka nic nedělá (dítě často ťukne dvakrát). */
const OPEN_REST_MS = 400;
/** Po zaseknutém snímku se nesmí odpočítat víc než tohle, jinak by stačilo krátké ťuknutí. */
const MAX_STEP_MS = 100;

const DEPTH = 500;
const FONT = 'system-ui, sans-serif';
const PANEL = { x: DESIGN_W / 2, y: DESIGN_H / 2, w: 840, h: 580 };
const HOLD = { x: 355, y: 545, r: 62 };
/** Leží přesně přes velké ▶ na úvodu: kdo ťuká naslepo na ▶, nic nesmaže. */
const KEEP = { x: 750, y: 545, w: 440, h: 130 };

/**
 * Úplně nový začátek: malé tlačítko v rohu úvodu (jen když je co mazat) a okénko s vysvětlením.
 * Hraje to i dítě, které neumí číst, proto ťuknutí nikdy nic nesmaže. Smaže až podržení
 * tlačítka; samolepky přitom jedna po druhé mizí a při puštění se zase vrátí.
 */
export class ResetHouse {
  /** 0–1, jak daleko je podržení (testy). */
  held = 0;
  private button: Phaser.GameObjects.Image | null = null;
  private dialog: Phaser.GameObjects.Container | null = null;
  private stickers: Phaser.GameObjects.Container[] = [];
  private ring!: Phaser.GameObjects.Graphics;
  /** Prst, který drží tlačítko. */
  private finger: Phaser.Input.Pointer | null = null;

  constructor(private scene: Phaser.Scene) {
    if (!state.hasProgress()) return;
    this.button = iconButton(scene, 62, 60, 'reset_house', () => this.open()).setScale(0.85).setName('reset');
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this));
  }

  isOpen(): boolean {
    return this.dialog !== null;
  }

  /** Zavře okénko beze změny. */
  close(): void {
    this.finger = null;
    this.held = 0;
    this.stickers = [];
    this.dialog?.destroy();
    this.dialog = null;
  }

  private open(): void {
    if (this.dialog) return;
    const { scene } = this;
    const openedAt = scene.time.now;

    const dim = scene.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x3a2418, 0.55).setInteractive();
    dim.on('pointerdown', () => {
      if (scene.time.now - openedAt > OPEN_REST_MS) this.close();
    });

    const left = PANEL.x - PANEL.w / 2;
    const top = PANEL.y - PANEL.h / 2;
    const bg = scene.add.graphics();
    bg.fillStyle(0x3a2418, 0.25).fillRoundedRect(left + 5, top + 10, PANEL.w, PANEL.h, 36);
    bg.fillStyle(0xfff8e6).fillRoundedRect(left, top, PANEL.w, PANEL.h, 36);
    bg.lineStyle(7, 0x5b3a29).strokeRoundedRect(left, top, PANEL.w, PANEL.h, 36);
    // plocha okénka spolkne ťuknutí, aby se nezavřelo
    const body = scene.add.zone(PANEL.x, PANEL.y, PANEL.w, PANEL.h).setInteractive();

    const text = (x: number, y: number, s: string, size: number, color = '#5b3a29') =>
      scene.add
        .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, align: 'center', lineSpacing: 6 })
        .setOrigin(0.5);

    const owned = HOUSE.rooms.map((r) => r.sticker).filter((s) => state.progress.stickers.includes(s.id));
    const gap = 90;
    this.stickers = owned.map((s, i) => makeSticker(scene, PANEL.x + (i - (owned.length - 1) / 2) * gap, 268, 78, s));

    // bezpečná volba: velká a zelená
    const keep = scene.add.graphics();
    const kx = KEEP.x - KEEP.w / 2;
    const ky = KEEP.y - KEEP.h / 2;
    keep.fillStyle(0x5b3a29, 0.25).fillRoundedRect(kx + 3, ky + 8, KEEP.w, KEEP.h, 44);
    keep.fillStyle(0x7cc96b).fillRoundedRect(kx, ky, KEEP.w, KEEP.h, 44);
    keep.fillStyle(0xffffff, 0.25).fillRoundedRect(kx + 24, ky + 12, KEEP.w - 48, 20, 10);
    keep.lineStyle(6, 0x5b3a29).strokeRoundedRect(kx, ky, KEEP.w, KEEP.h, 44);
    const keepArea = scene.add.zone(KEEP.x, KEEP.y, KEEP.w, KEEP.h).setInteractive({ useHandCursor: true });
    keepArea.on('pointerdown', () => {
      unlockAudio();
      sfx.tap();
      this.close();
    });

    // smazání: jen podržením
    this.ring = scene.add.graphics();
    const hold = scene.add.image(HOLD.x, HOLD.y, 'reset_house').setScale(1.1).setInteractive({ useHandCursor: true });
    hold.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.finger) return;
      unlockAudio();
      sfx.tap();
      this.finger = p;
    });

    this.dialog = scene.add
      .container(0, 0, [
        dim,
        bg,
        body,
        text(PANEL.x, 172, 'Začít hrát úplně od začátku?', 46),
        ...this.stickers,
        text(PANEL.x, 372, 'Celý dům bude zase neuklizený.\nVšechny známky a samolepky zmizí.', 30),
        keep,
        text(KEEP.x, KEEP.y, 'Nechat, jak to je', 42, '#ffffff').setStroke('#3f7d33', 8),
        keepArea,
        this.ring,
        hold,
        text(HOLD.x, HOLD.y + 101, 'Smazat:\npodržet 3 vteřiny', 22),
      ])
      .setDepth(DEPTH);
    this.show();
  }

  private update(_time: number, delta: number): void {
    if (!this.dialog || !this.finger) return;
    const p = this.finger;
    const holding = p.isDown && Phaser.Math.Distance.Between(p.worldX, p.worldY, HOLD.x, HOLD.y) <= HOLD.r;
    if (!holding) {
      this.finger = null;
      this.held = 0;
    } else {
      this.held = Math.min(1, this.held + Math.min(delta, MAX_STEP_MS) / RESET_HOLD_MS);
    }
    this.show();
    if (this.held >= 1) this.reset();
  }

  /** Prstenec kolem tlačítka a mizející samolepky podle `held`. */
  private show(): void {
    // střed kulaté plochy je v textuře o 4 px výš než střed obrázku
    const y = HOLD.y - 4;
    this.ring.clear();
    this.ring.lineStyle(12, 0x5b3a29, 0.18).strokeCircle(HOLD.x, y, HOLD.r);
    if (this.held > 0) {
      this.ring.lineStyle(12, 0xe8574f).beginPath();
      this.ring.arc(HOLD.x, y, HOLD.r, -Math.PI / 2, -Math.PI / 2 + this.held * Math.PI * 2);
      this.ring.strokePath();
    }
    const n = this.stickers.length;
    this.stickers.forEach((s, i) => {
      // odzadu, poslední zmizí přesně na konci
      const gone = Phaser.Math.Clamp(this.held * n - (n - 1 - i), 0, 1);
      s.setScale(1 - gone * 0.6).setAlpha(1 - gone);
    });
  }

  private reset(): void {
    state.reset();
    this.close();
    this.button?.destroy();
    this.button = null;
    sfx.taskDone();
    sparkleBurst(this.scene, DESIGN_W / 2, DESIGN_H / 2 + 140, 26);
  }
}
