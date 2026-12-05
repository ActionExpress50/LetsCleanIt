import Phaser from 'phaser';
import { ROOMS, HOUSE } from '../data/rooms';
import type { RoomDef } from '../data/types';
import { config } from '../core/config';
import { IdleTracker } from '../core/idle';
import { seededRng, type Rng } from '../core/random';
import { isSpeaking, preloadVoices, sfx, speak, stopVoice, unlockAudio } from '../core/audio';
import { state } from '../core/state';
import { DESIGN_H, DESIGN_W } from '../core/validate';
import { createTask } from '../tasks/registry';
import type { Task } from '../tasks/Task';
import { TaskBar } from '../ui/TaskBar';
import { HintHand } from '../ui/HintHand';
import { iconButton } from '../ui/Button';
import { confetti, makeSticker } from '../ui/effects';

/**
 * Jedna místnost = jedna instance této scény s daty z JSONu.
 * Úkoly jdou plnit v libovolném pořadí; po splnění všech přijde oslava a samolepka.
 */
export class RoomScene extends Phaser.Scene {
  room!: RoomDef;
  tasks: Task[] = [];
  celebrated = false;
  private bar!: TaskBar;
  private hint!: HintHand;
  private idle!: IdleTracker;

  constructor() {
    super('Room');
  }

  init(data: { roomId: string }): void {
    this.room = ROOMS[data.roomId];
    this.tasks = [];
    this.celebrated = false;
  }

  create(): void {
    const room = this.room;
    const rng: Rng = seededRng(config.seed ?? Date.now());
    preloadVoices([room.intro, room.done, ...room.tasks.map((t) => t.voice)]);

    this.cameras.main.setBackgroundColor(room.background);
    this.add.rectangle(DESIGN_W / 2, 690, DESIGN_W, 220, Phaser.Display.Color.HexStringToColor(room.floor).color).setDepth(0);
    for (const d of room.decor) this.add.image(d.x, d.y, d.sprite).setDepth(1);

    this.idle = new IdleTracker(config.hintDelayMs, this.now());
    this.hint = new HintHand(this);

    const events = {
      onActivity: () => this.poke(),
      onComplete: (task: Task) => this.onTaskComplete(task),
    };
    for (const def of room.tasks) {
      const task = createTask(this, def, events, rng);
      task.create();
      this.tasks.push(task);
    }

    this.bar = new TaskBar(this, room.tasks, DESIGN_W / 2, 66, () => this.poke());
    iconButton(this, 70, 66, 'home', () => this.goHome()).setName('home');

    // Každý dotyk kamkoli = dítě je aktivní → schovej nápovědu, restartuj časovač.
    this.input.on('pointerdown', () => {
      unlockAudio();
      this.poke();
    });

    // Úvod: věta místnosti, pak postupně všechny úkoly (ikona "hupsne", když se o ní mluví).
    speak(room.intro);
    // Časovač nápovědy běží až od poslední řečené věty, ať nápověda neskočí do úvodu.
    for (const t of room.tasks) {
      speak(t.voice, {
        queue: true,
        onStart: () => {
          this.bar.highlight(t.id);
          this.idle.poke(this.now());
        },
      });
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => stopVoice());
  }

  update(): void {
    if (this.celebrated || this.hint.active) return;
    // Dokud hra mluví, dítě poslouchá: nečinnost se počítá až od konce poslední věty.
    if (isSpeaking()) this.idle.poke(this.now());
    else if (this.idle.isIdle(this.now())) this.showHint();
  }

  /**
   * Čas pro časovač nápovědy. Pozor: hodiny scény (`this.time.now`) stojí až do prvního snímku
   * místnosti na čase startu hry, takže v `create()` jsou při prvním vstupu pozadu. Nápověda pak
   * skočila hned a přerušila úvodní věty. Čas herní smyčky je správně vždy.
   */
  private now(): number {
    return this.game.loop.time;
  }

  private poke(): void {
    this.idle.poke(this.now());
    if (this.hint.active) this.hint.hide();
  }

  showHint(): void {
    const task = this.tasks.find((t) => !t.done);
    const h = task?.getHint();
    if (!task || !h) return;
    this.hint.show(h);
    speak(task.def.voice);
  }

  private onTaskComplete(task: Task): void {
    this.bar.markDone(task.def.id);
    this.time.delayedCall(250, () => sfx.taskDone());
    if (this.tasks.every((t) => t.done)) this.time.delayedCall(900, () => this.celebrate());
  }

  private celebrate(): void {
    if (this.celebrated) return;
    this.celebrated = true;
    this.hint.hide();

    const sticker = HOUSE.rooms.find((r) => r.id === this.room.id)!.sticker;
    state.completeRoom(this.room.id, sticker.id);

    // místnost se "rozzáří"
    const glow = this.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0xffffff, 0).setDepth(250);
    this.tweens.add({ targets: glow, fillAlpha: 0.55, duration: 600, yoyo: true, hold: 300 });
    const c = confetti(this, DESIGN_W);
    this.time.delayedCall(3500, () => c.stop());
    sfx.celebrate();
    speak(this.room.done);

    const s = makeSticker(this, DESIGN_W / 2, DESIGN_H / 2, 260, sticker).setDepth(320).setScale(0).setName('sticker');
    this.tweens.add({ targets: s, scale: 1, angle: 360, duration: 900, ease: 'Back.easeOut', delay: 400 });

    // Po chvíli velký domeček zpátky na mapu.
    this.time.delayedCall(2600, () => {
      const home = iconButton(this, DESIGN_W / 2, DESIGN_H / 2 + 230, 'home', () => this.goHome())
        .setDepth(330)
        .setScale(1.4)
        .setName('home-big');
      this.tweens.add({ targets: home, scale: 1.55, duration: 600, yoyo: true, repeat: -1 });
    });
  }

  private goHome(): void {
    this.scene.start('Map');
  }

  /** Ladění a e2e testy: stav úkolů v návrhových souřadnicích. */
  debugInfo(): Record<string, unknown> {
    return {
      room: this.room.id,
      celebrated: this.celebrated,
      hintActive: this.hint?.active ?? false,
      tasks: Object.fromEntries(this.tasks.map((t) => [t.def.id, t.describe()])),
    };
  }

  debugCompleteAll(): void {
    for (const t of this.tasks) t.forceComplete();
  }
}
