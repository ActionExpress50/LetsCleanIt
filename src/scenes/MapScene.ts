import Phaser from 'phaser';
import { HOUSE, ROOMS } from '../data/rooms';
import type { HouseRoom } from '../data/types';
import { state } from '../core/state';
import { sfx, speak, unlockAudio } from '../core/audio';
import { bounce, makeSticker } from '../ui/effects';
import { PHRASES } from '../data/voices';
import { DESIGN_W } from '../core/validate';

const CARD_W = 250;
const CARD_H = 200;

/** Mapa domu: karty místností, zámky, hvězdičky za dokončené a album samolepek dole. */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#bfe6ff');

    // dům = velká střecha + tělo, zahrada vpravo
    const g = this.add.graphics();
    g.fillStyle(0x7cc96b).fillRect(0, 640, DESIGN_W, 160);
    g.fillStyle(0xe8574f).lineStyle(8, 0x5b3a29);
    g.fillTriangle(30, 170, 490, 30, 950, 170).strokeTriangle(30, 170, 490, 30, 950, 170);
    g.fillStyle(0xfff4dc).fillRect(50, 170, 880, 470).strokeRect(50, 170, 880, 470);

    const indoor = HOUSE.rooms.filter((r) => r.id !== 'garden');
    const garden = HOUSE.rooms.find((r) => r.id === 'garden');
    indoor.forEach((room, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      this.roomCard(room, 210 + col * (CARD_W + 30), 290 + row * (CARD_H + 30));
    });
    if (garden) this.roomCard(garden, 1110, 450, true);

    this.stickerAlbum();
  }

  private roomCard(room: HouseRoom, x: number, y: number, outdoor = false): void {
    const unlocked = state.isUnlocked(room.id);
    const completed = state.isCompleted(room.id);
    const hasContent = Boolean(ROOMS[room.id]);
    const w = outdoor ? 200 : CARD_W;

    const bg = this.add.graphics();
    bg.fillStyle(unlocked ? (outdoor ? 0xd8f5c4 : 0xffffff) : 0xd5d5d5).fillRoundedRect(-w / 2, -CARD_H / 2, w, CARD_H, 24);
    bg.lineStyle(6, 0x5b3a29).strokeRoundedRect(-w / 2, -CARD_H / 2, w, CARD_H, 24);

    const emoji = this.add.text(0, -20, room.emoji, { fontSize: '84px' }).setOrigin(0.5).setAlpha(unlocked ? 1 : 0.35);
    // Název je pro rodiče – dítě nečte, pozná místnost podle obrázku.
    const label = this.add
      .text(0, 62, room.name, { fontFamily: 'system-ui, sans-serif', fontSize: '26px', color: '#5b3a29' })
      .setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [bg, emoji, label];
    if (!unlocked) parts.push(this.add.image(w / 2 - 34, -CARD_H / 2 + 38, 'lock'));
    if (completed) parts.push(this.add.image(w / 2 - 30, -CARD_H / 2 + 30, 'star').setScale(0.7));
    if (unlocked && !hasContent) parts.push(this.add.text(w / 2 - 34, -CARD_H / 2 + 34, '🚧', { fontSize: '40px' }).setOrigin(0.5));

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
    const startX = DESIGN_W / 2 - ((owned.length - 1) * 90) / 2;
    owned.forEach((s, i) => {
      const x = startX + i * 90;
      if (state.progress.stickers.includes(s.id)) {
        makeSticker(this, x, 730, 76, s);
      } else {
        this.add.graphics().lineStyle(4, 0x5b3a29, 0.35).strokeCircle(x, 730, 36);
      }
    });
  }
}
