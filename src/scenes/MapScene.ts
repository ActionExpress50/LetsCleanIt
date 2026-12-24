import Phaser from 'phaser';
import { HOUSE, ROOMS } from '../data/rooms';
import type { HouseRoom } from '../data/types';
import { state } from '../core/state';
import { preloadSamples, sfx, speak, unlockAudio } from '../core/audio';
import { bounce, emojiText, fadeIn, makeSticker, sparkleBurst } from '../ui/effects';
import { driftingClouds, outdoorBackdrop } from '../ui/scenery';
import { playFinale } from '../ui/Finale';
import { PHRASES } from '../data/voices';
import { DESIGN_W } from '../core/validate';

const CARD_W = 250;
const CARD_H = 200;
const STAMP_SCALE = 0.78;
/** Po návratu ťuknutím kamkoliv mapa chvilku nereaguje (dítě často ťukne dvakrát). */
const TAP_REST_MS = 800;

/** Mapa domu: karty místností, zámky, známky za dokončené, podkroví a album samolepek dole. */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  /** Kolikrát se ukázala velká oslava (testy). */
  finales = 0;
  /** Místnost, na kterou právě plácla nová známka (testy). */
  stamped: string | null = null;
  /** Místnost uklizená poprvé – její známka přiletí s animací. */
  private stampRoom: string | null = null;

  create(data?: { finale?: boolean; stamp?: string; tapped?: boolean }): void {
    this.finales = 0;
    this.finaleOpen = false;
    this.closeFinaleFn = null;
    this.stamped = null;
    this.stampRoom = data?.stamp ?? null;
    this.input.enabled = !data?.tapped;
    if (data?.tapped) this.time.delayedCall(TAP_REST_MS, () => (this.input.enabled = true));
    outdoorBackdrop(this);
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
    // zvuky už odsud: první místnost je pak má načtené, i skříň, která se při vstupu otevře
    preloadSamples();

    // podkroví sedí ve střeše, zahrada vedle domu, ostatní místnosti jsou okna v mřížce
    const indoor = HOUSE.rooms.filter((r) => r.id !== 'garden' && r.id !== 'attic');
    const garden = HOUSE.rooms.find((r) => r.id === 'garden');
    const attic = HOUSE.rooms.find((r) => r.id === 'attic');
    indoor.forEach((room, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      // horní řada kousek pod střechou, ať se karty nedotýkají jejího okraje
      this.roomCard(room, 210 + col * (CARD_W + 30), 306 + row * (CARD_H + 22));
    });
    if (garden) this.roomCard(garden, 1110, 450, true);
    if (attic) this.atticCard(attic);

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
      // (až dopadne známka zahrady)
      if (data?.finale) this.time.delayedCall(this.stampRoom ? 1500 : 500, () => this.finale());
    }
  }

  private finaleOpen = false;
  private closeFinaleFn: (() => void) | null = null;

  private finale(): void {
    if (this.finaleOpen) return;
    this.finaleOpen = true;
    this.finales++;
    this.closeFinaleFn = playFinale(this, () => {
      this.finaleOpen = false;
      this.closeFinaleFn = null;
    });
  }

  /** Běží právě velká oslava? (tlačítko Zpět na Androidu ji zavře) */
  isFinaleOpen(): boolean {
    return this.finaleOpen;
  }

  /** Zavře velkou oslavu, stejně jako ťuknutí na fajfku. */
  closeFinale(): void {
    this.closeFinaleFn?.();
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
    let stamp: Phaser.GameObjects.Image | null = null;
    if (completed) {
      // známka za uklizenou místnost, nalepená nakřivo přes pravý horní roh
      stamp = this.add.image(w / 2 - 24, -CARD_H / 2 + 34, 'stamp').setScale(STAMP_SCALE).setAngle(10).setName('stamp');
      parts.push(stamp);
    }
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

    if (stamp && room.id === this.stampRoom) this.stampLanding(card, stamp, room.id, STAMP_SCALE);

    // Odemčenou, ještě nehranou místnost lehce rozhoupeme – "pojď sem".
    if (unlocked && hasContent && !completed) {
      this.tweens.add({ targets: card, scale: 1.04, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /** Právě uklizená místnost: známka přiletí zvětšená a plácne na kartu. */
  private stampLanding(card: Phaser.GameObjects.Container, stamp: Phaser.GameObjects.Image, roomId: string, scale: number): void {
    stamp.setScale(scale * 2.6).setAlpha(0).setAngle(-14);
    this.tweens.add({
      targets: stamp,
      scale,
      alpha: 1,
      angle: 10,
      delay: 450,
      duration: 340,
      ease: 'Quad.easeIn',
      onComplete: () => {
        sfx.stamp();
        this.stamped = roomId;
        bounce(this, card, 1.06);
        sparkleBurst(this, card.x + stamp.x, card.y + stamp.y, 12);
      },
    });
  }

  /**
   * Podkroví: karta ve tvaru štítu sedí ve střeše místo kulatého okénka. Odemkne se po zahradě
   * (poslední místnost), jinak funguje jako ostatní karty: zámek, známka, ťuknutím dovnitř.
   */
  private atticCard(room: HouseRoom): void {
    const unlocked = state.isUnlocked(room.id);
    const completed = state.isCompleted(room.id);
    const hasContent = Boolean(ROOMS[room.id]);
    const bg = this.add.image(0, 0, unlocked ? 'attic_card_open' : 'attic_card');
    const parts: Phaser.GameObjects.GameObject[] = [bg];
    if (completed) {
      // zlatý okraj jako u ostatních uklizených místností
      const pts = [[12, 136], [12, 72], [120, 12], [228, 72], [228, 136]].map(([x, y]) => new Phaser.Math.Vector2(x - 120, y - 75));
      parts.push(this.add.graphics().lineStyle(6, 0xe0a800).strokePoints(pts, true, true));
    }
    parts.push(emojiText(this, 0, -6, room.emoji, 44).setAlpha(unlocked ? 1 : 0.35));
    parts.push(
      this.add
        .text(0, 43, room.name, { fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#5b3a29' })
        .setOrigin(0.5)
        .setAlpha(unlocked ? 1 : 0.6),
    );
    if (!unlocked) parts.push(this.add.image(84, 4, 'lock').setScale(0.62));
    const ATTIC_STAMP = 0.56;
    let stamp: Phaser.GameObjects.Image | null = null;
    if (completed) {
      stamp = this.add.image(80, 6, 'stamp').setScale(ATTIC_STAMP).setAngle(10).setName('stamp');
      parts.push(stamp);
    }
    // velikost a výška: nahoře i dole stejně daleko od okraje střechy
    const card = this.add.container(490, 108, parts).setSize(220, 130).setScale(1.08).setName(`room-${room.id}`);
    card.setInteractive({ useHandCursor: true });
    card.on('pointerdown', () => {
      unlockAudio();
      if (!unlocked || !hasContent) {
        sfx.locked();
        this.tweens.add({ targets: card, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => card.setAngle(0) });
        if (unlocked) speak(PHRASES.underConstruction);
        return;
      }
      sfx.tap();
      bounce(this, card, 1.14);
      this.time.delayedCall(180, () => this.scene.start('Room', { roomId: room.id }));
    });
    if (stamp && room.id === this.stampRoom) this.stampLanding(card, stamp, room.id, ATTIC_STAMP);
    if (unlocked && hasContent && !completed) {
      this.tweens.add({ targets: card, scale: 1.12, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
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
