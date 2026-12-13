import Phaser from 'phaser';
import type { TaskDef, Voice } from '../data/types';
import { speak, sfx } from '../core/audio';
import { bounce, sparkleBurst } from './effects';

const ICON = 104;
const GAP = 28;

interface Slot {
  def: TaskDef;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  star: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Image;
}

/** Ikona úkolu, který ještě čeká na jiný (vysavač na uklizené hračky), je vybledlá. */
const WAITING_ALPHA = 0.4;

/** Lišta úkolů nahoře. Tap na ikonu = znovu přehraj instrukci (aktuálního kroku). Splněno = hvězdička. */
export class TaskBar {
  private slots: Slot[] = [];
  private readonly done = new Set<string>();

  constructor(
    private readonly scene: Phaser.Scene,
    tasks: TaskDef[],
    centerX: number,
    y: number,
    onTap: () => void,
    /** instrukce kroku, který je u úkolu právě na řadě (jinak úvodní věta úkolu) */
    voiceOf: (def: TaskDef) => Voice = (def) => def.voice,
  ) {
    const total = tasks.length * ICON + (tasks.length - 1) * GAP;
    let x = centerX - total / 2 + ICON / 2;

    // polštářek pod ikonami: měkký stín, světlá plocha, jemný obrys
    const panel = scene.add.graphics().setDepth(49);
    const px = centerX - total / 2 - 22;
    const py = y - ICON / 2 - 12;
    const pw = total + 44;
    const ph = ICON + 24;
    panel.fillStyle(0x5b3a29, 0.14).fillRoundedRect(px + 3, py + 7, pw, ph, 34);
    panel.fillStyle(0xfffaf0, 0.88).fillRoundedRect(px, py, pw, ph, 34);
    panel.lineStyle(4, 0x5b3a29, 0.35).strokeRoundedRect(px, py, pw, ph, 34);

    for (const def of tasks) {
      const bg = scene.add.graphics();
      this.drawBg(bg, false);
      const icon = scene.add.image(0, 0, def.icon);
      icon.setScale(Math.min(76 / icon.width, 76 / icon.height));
      if (def.after?.length) icon.setAlpha(WAITING_ALPHA);
      const star = scene.add.image(ICON / 2 - 12, ICON / 2 - 12, 'star').setScale(0.55).setVisible(false);
      const container = scene.add.container(x, y, [bg, icon, star]).setDepth(50);
      container.setSize(ICON, ICON).setInteractive({ useHandCursor: true });
      container.on('pointerdown', () => {
        onTap();
        sfx.tap();
        bounce(scene, container, 1.12);
        speak(voiceOf(def));
      });
      this.slots.push({ def, container, bg, star, icon });
      x += ICON + GAP;
    }
  }

  private drawBg(g: Phaser.GameObjects.Graphics, done: boolean): void {
    const r = ICON / 2;
    g.clear();
    // "knoflík": tmavší spodek, světlá plocha, odlesk
    g.fillStyle(done ? 0xd99a00 : 0xc9b8a6).fillCircle(0, 5, r);
    g.fillStyle(done ? 0xffe27a : 0xffffff).fillCircle(0, 0, r);
    g.fillStyle(0xffffff, done ? 0.45 : 0.9).fillEllipse(-r * 0.3, -r * 0.55, r * 0.8, r * 0.3);
    g.lineStyle(5, done ? 0xb07d00 : 0x5b3a29).strokeCircle(0, 0, r);
  }

  markDone(taskId: string): void {
    const s = this.slots.find((x) => x.def.id === taskId);
    if (!s) return;
    this.done.add(taskId);
    s.icon.setAlpha(1);
    this.drawBg(s.bg, true);
    s.star.setVisible(true).setScale(0);
    this.scene.tweens.add({ targets: s.star, scale: 0.55, duration: 400, ease: 'Back.easeOut' });
    bounce(this.scene, s.container, 1.25);
    sparkleBurst(this.scene, s.container.x, s.container.y, 16);
    // úkoly, které na tenhle čekaly, se rozsvítí
    for (const o of this.slots) {
      if (o.icon.alpha === 1 || !o.def.after?.every((a) => this.done.has(a))) continue;
      this.scene.tweens.add({ targets: o.icon, alpha: 1, duration: 400, delay: 350 });
      this.scene.time.delayedCall(350, () => bounce(this.scene, o.container, 1.2));
    }
  }

  /** Při úvodním představení úkolů postupně "hupsne" každá ikona. */
  highlight(taskId: string): void {
    const s = this.slots.find((x) => x.def.id === taskId);
    if (s) bounce(this.scene, s.container, 1.2);
  }

  positionOf(taskId: string): { x: number; y: number } | null {
    const s = this.slots.find((x) => x.def.id === taskId);
    return s ? { x: s.container.x, y: s.container.y } : null;
  }
}
