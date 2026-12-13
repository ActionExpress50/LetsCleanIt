import Phaser from 'phaser';
import { HOUSE, ROOMS } from '../data/rooms';
import type { HouseRoom } from '../data/types';
import { state } from '../core/state';
import { sfx, speak, unlockAudio } from '../core/audio';
import { bounce, emojiText, fadeIn, makeSticker } from '../ui/effects';
import { driftingClouds } from '../ui/scenery';
import { playFinale } from '../ui/Finale';
import { PHRASES } from '../data/voices';
import { DESIGN_W } from '../core/validate';

const CARD_W = 250;
const CARD_H = 200;

/** Mapa domu: karty místností, zámky, hvězdičky za dokončené a album samolepek dole. */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  /** Kolikrát se ukázala velká oslava (testy). */
  finales = 0;

  create(data?: { finale?: boolean }): void {
    this.finales = 0;
    this.finaleOpen = false;
    this.add.image(0, 0, 'bg_outdoor').setOrigin(0, 0);
    driftingClouds(this, [
      [1000, 260, 0.55],
      [300, 40, 0.45],
    ]);
    // kouř z komína
    this.add.particles(764, 46, 'cloud', {
      speedY: { min: -40, max: -25 },
      speedX: { min: 6, max: 18 },
      scale: { start: 0.08, end: 0.3 },
      alpha: { start: 0.8, end: 0 },
      lifespan: 3000,
      frequency: 700,
    });
    // dům: střecha, tělo, komín (karty místností jsou "okna")
    this.add.image(20, 20, 'house').setOrigin(0, 0);
    fadeIn(this);

    const indoor = HOUSE.rooms.filter((r) => r.id !== 'garden');
    const garden = HOUSE.rooms.find((r) => r.id === 'garden');
    indoor.forEach((room, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      this.roomCard(room, 210 + col * (CARD_W + 30), 290 + row * (CARD_H + 30));
    });
    if (garden) this.roomCard(garden, 1110, 450, true);

    this.stickerAlbum();

    // Celý dům je uklizený: pohár vedle alba oslavu kdykoli pustí znovu.
    if (HOUSE.rooms.every((r) => state.isCompleted(r.id))) {
      const cup = this.add.image(1195, 715, 'trophy').setScale(0.36).setName('trophy-button');
      cup.setInteractive({ useHandCursor: true });
      cup.on('pointerdown', () => {
        unlockAudio();
        this.finale();
      });
      this.tweens.add({ targets: cup, scale: 0.4, angle: { from: -4, to: 4 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // právě se uklidila poslední místnost
      if (data?.finale) this.time.delayedCall(500, () => this.finale());
    }
  }

  private finaleOpen = false;

  private finale(): void {
    if (this.finaleOpen) return;
    this.finaleOpen = true;
    this.finales++;
    playFinale(this, () => {
      this.finaleOpen = false;
    });
  }

  private roomCard(room: HouseRoom, x: number, y: number, outdoor = false): void {
    const unlocked = state.isUnlocked(room.id);
    const completed = state.isCompleted(room.id);
    const hasContent = Boolean(ROOMS[room.id]);
    const w = outdoor ? 200 : CARD_W;

    const bg = this.add.graphics();
    const x0 = -w / 2;
    const y0 = -CARD_H / 2;
    const inner = unlocked
      ? Phaser.Display.Color.HexStringToColor(room.sticker.color).color
      : 0xcfc8be;
    bg.fillStyle(0x5b3a29, 0.2).fillRoundedRect(x0 + 4, y0 + 8, w, CARD_H, 24);
    bg.fillStyle(unlocked ? 0xffffff : 0xe9e4dc).fillRoundedRect(x0, y0, w, CARD_H, 24);
    // "okno" s barvou místnosti
    bg.fillStyle(inner).fillRoundedRect(x0 + 12, y0 + 12, w - 24, 124, 16);
    bg.fillStyle(0xffffff, 0.35).fillEllipse(x0 + w * 0.32, y0 + 38, w * 0.4, 26);
    bg.lineStyle(3, 0x5b3a29, 0.35).strokeRoundedRect(x0 + 12, y0 + 12, w - 24, 124, 16);
    bg.lineStyle(6, completed ? 0xe0a800 : 0x5b3a29).strokeRoundedRect(x0, y0, w, CARD_H, 24);

    const emoji = emojiText(this, 0, -26, room.emoji, 80).setAlpha(unlocked ? 1 : 0.3);
    // Název je pro rodiče – dítě nečte, pozná místnost podle obrázku.
    const label = this.add
      .text(0, 68, room.name, { fontFamily: 'system-ui, sans-serif', fontSize: '26px', fontStyle: 'bold', color: '#5b3a29' })
      .setOrigin(0.5)
      .setAlpha(unlocked ? 1 : 0.6);
    const parts: Phaser.GameObjects.GameObject[] = [bg, emoji, label];
    if (!unlocked) parts.push(this.add.image(w / 2 - 34, -CARD_H / 2 + 38, 'lock'));
    if (completed) parts.push(this.add.image(w / 2 - 30, -CARD_H / 2 + 30, 'star').setScale(0.7));
    if (unlocked && !hasContent) parts.push(emojiText(this, w / 2 - 34, -CARD_H / 2 + 34, '🚧', 40));

    const card = this.add.container(x, y, parts).setSize(w, CARD_H).setName(`room-${room.id}`);
    card.setInteractive({ useHandCursor: true });
    card.on('pointerdown', () => {
      unlockAudio();
      if (!unlocked) {
        sfx.locked();
        this.tweens.add({ targets: card, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => card.setAngle(0) });
        return;
      }
      if (!hasContent) {
        sfx.locked();
        bounce(this, card, 1.05);
        speak(PHRASES.underConstruction);
        return;
      }
      sfx.tap();
      bounce(this, card, 1.08);
      this.time.delayedCall(180, () => this.scene.start('Room', { roomId: room.id }));
    });

    // Odemčenou, ještě nehranou místnost lehce rozhoupeme – "pojď sem".
    if (unlocked && hasContent && !completed) {
      this.tweens.add({ targets: card, scale: 1.04, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private stickerAlbum(): void {
    const owned = HOUSE.rooms.map((r) => r.sticker);
    const gap = 90;
    const startX = DESIGN_W / 2 - ((owned.length - 1) * gap) / 2;
    const y = 730;
    // dřevěná polička na samolepky
    const bw = owned.length * gap + 30;
    const board = this.add.graphics();
    board.fillStyle(0x5b3a29, 0.2).fillRoundedRect(DESIGN_W / 2 - bw / 2 + 4, y - 50 + 7, bw, 100, 22);
    board.fillStyle(0xd9a066).fillRoundedRect(DESIGN_W / 2 - bw / 2, y - 50, bw, 100, 22);
    board.fillStyle(0xffffff, 0.2).fillRoundedRect(DESIGN_W / 2 - bw / 2 + 10, y - 44, bw - 20, 12, 6);
    board.lineStyle(5, 0x5b3a29).strokeRoundedRect(DESIGN_W / 2 - bw / 2, y - 50, bw, 100, 22);
    owned.forEach((s, i) => {
      const x = startX + i * gap;
      if (state.progress.stickers.includes(s.id)) {
        makeSticker(this, x, y, 76, s);
      } else {
        board.fillStyle(0x5b3a29, 0.15).fillCircle(x, y, 36);
        board.lineStyle(4, 0xfff4dc, 0.9);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          board.beginPath();
          board.arc(x, y, 34, a, a + Math.PI / 12);
          board.strokePath();
        }
      }
    });
  }
}
