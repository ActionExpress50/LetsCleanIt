import Phaser from 'phaser';
import type { TaskDef } from '../data/types';
import { speak, sfx } from '../core/audio';
import { bounce, sparkleBurst } from './effects';

const ICON = 104;
const GAP = 28;

interface Slot {
  def: TaskDef;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  star: Phaser.GameObjects.Image;
}

/** Lišta úkolů nahoře. Tap na ikonu = znovu přehraj instrukci. Splněno = hvězdička. */
export class TaskBar {
  private slots: Slot[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    tasks: TaskDef[],
    centerX: number,
    y: number,
    onTap: () => void,
  ) {
    const total = tasks.length * ICON + (tasks.length - 1) * GAP;
    let x = centerX - total / 2 + ICON / 2;

    const panel = scene.add.graphics().setDepth(49);
    panel.fillStyle(0xffffff, 0.55).fillRoundedRect(centerX - total / 2 - 20, y - ICON / 2 - 10, total + 40, ICON + 20, 30);

    for (const def of tasks) {
      const bg = scene.add.graphics();
      this.drawBg(bg, false);
      const icon = scene.add.image(0, 0, def.icon);
      icon.setScale(Math.min(76 / icon.width, 76 / icon.height));
      const star = scene.add.image(ICON / 2 - 14, ICON / 2 - 14, 'star').setScale(0.55).setVisible(false);
      const container = scene.add.container(x, y, [bg, icon, star]).setDepth(50);
      container.setSize(ICON, ICON).setInteractive({ useHandCursor: true });
      container.on('pointerdown', () => {
        onTap();
        sfx.tap();
        bounce(scene, container, 1.12);
        speak(def.voice);
      });
      this.slots.push({ def, container, bg, star });
      x += ICON + GAP;
    }
  }

  private drawBg(g: Phaser.GameObjects.Graphics, done: boolean): void {
    g.clear();
    g.fillStyle(done ? 0xffe27a : 0xffffff).fillCircle(0, 0, ICON / 2);
    g.lineStyle(5, done ? 0xe0a800 : 0x5b3a29).strokeCircle(0, 0, ICON / 2);
  }

  markDone(taskId: string): void {
    const s = this.slots.find((x) => x.def.id === taskId);
    if (!s) return;
    this.drawBg(s.bg, true);
    s.star.setVisible(true).setScale(0);
    this.scene.tweens.add({ targets: s.star, scale: 0.55, duration: 400, ease: 'Back.easeOut' });
    bounce(this.scene, s.container, 1.25);
    sparkleBurst(this.scene, s.container.x, s.container.y, 14);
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
