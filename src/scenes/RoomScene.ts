import Phaser from 'phaser';
import { ROOMS, HOUSE } from '../data/rooms';
import type { RoomDef } from '../data/types';
import { config } from '../core/config';
import { IdleTracker } from '../core/idle';
import { seededRng, type Rng } from '../core/random';
import { isSpeaking, preloadSamples, preloadVoices, setVolumes, sfx, speak, stopVoice, unlockAudio } from '../core/audio';
import { state } from '../core/state';
import { DESIGN_H, DESIGN_W } from '../core/validate';
import { createTask } from '../tasks/registry';
import type { Task } from '../tasks/Task';
import { TaskBar } from '../ui/TaskBar';
import { HintHand } from '../ui/HintHand';
import { iconButton } from '../ui/Button';
import { LIVE_DECOR } from '../ui/decor';
import { confetti, fadeIn, makeSticker, sparkleBurst } from '../ui/effects';

/** Jak moc se zrychlí čas, když se dokončená místnost potichu "douklízí" (doběhne myčka…). */
const TIDY_SPEED = 50;

/** Tak dlouho po začátku oslavy ťuknutí ještě nevede na mapu (samolepka přiletí, domeček vyskočí). */
const LEAVE_AFTER_MS = 3000;
/** Kdo ťuká dál, tomu se odchod odkládá: na mapu vede až ťuknutí po takhle dlouhé pauze… */
const LEAVE_PAUSE_MS = 700;
/** …nejpozději ale po této době od začátku oslavy, ať se na mapu dostane i ten, kdo ťuká pořád. */
const LEAVE_LATEST_MS = 6000;

/**
 * Jedna místnost = jedna instance této scény s daty z JSONu.
 * Úkoly jdou plnit v libovolném pořadí; po splnění všech přijde oslava a samolepka.
 * Místnost, za kterou už dítě má samolepku, zůstane uklizená; tlačítkem vpravo nahoře
 * se dá rozházet a uklidit znovu.
 */
export class RoomScene extends Phaser.Scene {
  room!: RoomDef;
  tasks: Task[] = [];
  celebrated = false;
  /** Tahle místnost byla poslední neuklizená: na mapě pak čeká velká oslava. */
  private finaleNext = false;
  /** Místnost je poprvé uklizená → na mapě na ni plácne známka. */
  private stampNext = false;
  private homeBtn!: Phaser.GameObjects.Image;
  /** Žárovka vpravo nahoře: ťuknutím si dítě řekne o nápovědu. */
  private hintBtn!: Phaser.GameObjects.Image;
  /** Žárovka se po chvíli nečinnosti začne nabízet (kývat se), sama ale nic neukáže. */
  private hintInvite: Phaser.Tweens.TweenChain | null = null;
  /** Čas (herní smyčky), od kdy ťuknutí kamkoliv při oslavě vede na mapu; null = oslava neběží. */
  private leaveAt: number | null = null;
  private leaveLatest = 0;
  private leaving = false;
  /** Čas (herní smyčky), kdy doběhne poslední závěrečná animace úkolu. */
  private finishAt = 0;
  private bar!: TaskBar;
  private hint!: HintHand;
  private idle!: IdleTracker;
  /** Místnost už je hotová (má samolepku): ukáže se uklizená, bez úvodu a nápověd. */
  tidy = false;
  private tidyEnded = false;
  /** Čeká (každý snímek), až ve skrytu douklizené místnosti doběhnou poslední tweeny. */
  private settlePoll: (() => void) | null = null;

  constructor() {
    super('Room');
  }

  /** `replay` = dokončenou místnost rozházet a uklidit znovu. */
  init(data: { roomId: string; replay?: boolean }): void {
    this.room = ROOMS[data.roomId];
    this.tasks = [];
    this.celebrated = false;
    this.finaleNext = false;
    this.stampNext = false;
    this.finishAt = 0;
    this.leaveAt = null;
    this.leaving = false;
    this.tidy = state.isCompleted(data.roomId) && !data.replay;
    this.tidyEnded = false;
  }

  create(): void {
    const room = this.room;
    const rng: Rng = seededRng(config.seed ?? Date.now());
    preloadSamples();
    preloadVoices([room.intro, room.done, ...room.tasks.map((t) => t.voice)]);

    // Nakreslené pozadí místnosti (`room_<id>`), jinak jen barva zdi a podlahy z dat.
    const backdrop = `room_${room.id}`;
    if (this.textures.exists(backdrop)) {
      this.add.image(0, 0, backdrop).setOrigin(0, 0).setDepth(0);
    } else {
      this.cameras.main.setBackgroundColor(room.background);
      this.add.rectangle(DESIGN_W / 2, 690, DESIGN_W, 220, Phaser.Display.Color.HexStringToColor(room.floor).color).setDepth(0);
    }
    fadeIn(this);
    for (const d of room.decor) {
      // živé dekorace (hodiny, obrázek), jinak jen obrázek
      const live = LIVE_DECOR[d.sprite];
      if (live) live(this, d);
      else this.add.image(d.x, d.y, d.sprite).setDepth(1);
    }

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
    for (const t of this.tasks) {
      t.blockers = this.tasks.filter((b) => t.def.after?.includes(b.def.id));
      t.waits = this.tasks.filter((b) => t.def.finishAfter?.includes(b.def.id));
    }

    this.bar = new TaskBar(this, room.tasks, DESIGN_W / 2, 66, () => this.poke(), (def) =>
      this.tasks.find((t) => t.def === def)?.hintVoice() ?? def.voice,
    );
    this.homeBtn = iconButton(this, 70, 66, 'home', () => this.goHome()).setName('home');
    // Nápověda jen na přání: ťuknutí na žárovku (sama od sebe se neukáže, jen se žárovka nabídne).
    this.hintInvite = null;
    this.hintBtn = iconButton(this, DESIGN_W - 70, 66, 'hint', () => this.showHint()).setName('hint');

    // Každý dotyk kamkoli = dítě je aktivní → schovej nápovědu, restartuj časovač.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      unlockAudio();
      this.poke();
      if (!over.includes(this.homeBtn)) this.tapCelebration(p.worldX, p.worldY);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopVoice();
      this.cancelTidy();
    });
    if (this.tidy) {
      this.hintBtn.setVisible(false).disableInteractive();
      this.restoreTidy();
      return;
    }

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
  }

  /**
   * Dokončená místnost zůstane uklizená. Všechny úkoly se potichu dokončí (forceComplete),
   * čas scény se zrychlí, ať doběhnou závěrečné animace (myčka umyje a otevře se), a teprve
   * pak se místnost ukáže. Funguje pro jakýkoli typ úkolu, který umí forceComplete().
   */
  private restoreTidy(): void {
    this.celebrated = true; // žádná nápověda ani nová oslava
    setVolumes({ ...state.progress.settings, sfxVolume: 0 });
    const cover = this.add
      .rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0xfff8e6)
      .setDepth(1000)
      .setName('tidy-cover');
    this.tweens.timeScale = TIDY_SPEED;
    this.time.timeScale = TIDY_SPEED;
    // třpytky a pára z dokončování běží ve skutečném čase: po odkrytí místnosti je uklidíme
    const before = new Set(this.children.list);
    const end = () => {
      if (this.tidyEnded) return;
      for (const o of [...this.children.list]) {
        if (!before.has(o) && o instanceof Phaser.GameObjects.Particles.ParticleEmitter) o.destroy();
      }
      this.endTidy(cover);
    };
    // pojistka: kdyby některý úkol nikdy neskončil, ukaž místnost i tak (1,2 s ve skutečném čase)
    this.time.delayedCall(60_000, end);
    this.events.once('tidy-settled', end);
    for (const t of this.tasks) t.forceComplete();
  }

  /**
   * Všechny úkoly jsou hotové: počkej na jejich závěrečné animace (ve zrychleném čase)
   * a pak ještě, než doběhnou všechny konečné tweeny (řetězy tweenů postoupí jen o krok
   * za snímek, i když je čas zrychlený).
   */
  private settleTidy(): void {
    if (!this.tasks.every((t) => t.done)) return;
    const wait = Math.max(0, ...this.tasks.map((t) => t.finishMs)) + 800;
    this.time.delayedCall(wait, () => {
      let frames = 0;
      const poll = () => {
        const busy = this.tweens.getTweens().some((t) => !(t as Phaser.Tweens.Tween).isInfinite);
        if (busy && ++frames < 120) return;
        this.stopSettlePoll();
        this.events.emit('tidy-settled');
      };
      this.stopSettlePoll();
      this.settlePoll = poll;
      this.events.on(Phaser.Scenes.Events.UPDATE, poll);
    });
  }

  private stopSettlePoll(): void {
    if (this.settlePoll) this.events.off(Phaser.Scenes.Events.UPDATE, this.settlePoll);
    this.settlePoll = null;
  }

  /**
   * Dítě odešlo dřív, než se uklizená místnost ukázala. Posluchače scény odchod přežijí: starý by při
   * dalším vstupu „odkryl“ už zničený kryt a nový by zůstal přes celou obrazovku (hra vypadá zamrzlá).
   */
  private cancelTidy(): void {
    this.stopSettlePoll();
    this.events.off('tidy-settled');
    if (!this.tidy || this.tidyEnded) return;
    // hodiny scény si zrychlení pamatují i pro další místnost
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;
    setVolumes(state.progress.settings);
  }

  private endTidy(cover: Phaser.GameObjects.Rectangle): void {
    if (this.tidyEnded) return;
    this.tidyEnded = true;
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;
    setVolumes(state.progress.settings);
    this.tweens.add({ targets: cover, alpha: 0, duration: 300, onComplete: () => cover.destroy() });
    // "Ještě jednou!": rozházet a uklidit znovu
    const replay = iconButton(this, DESIGN_W - 70, 66, 'replay', () =>
      this.scene.restart({ roomId: this.room.id, replay: true }),
    ).setName('replay');
    this.tweens.add({ targets: replay, scale: 1.12, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 1500 });
  }

  update(): void {
    if (this.celebrated || this.hint.active || this.hintInvite) return;
    // Dokud hra mluví, dítě poslouchá: nečinnost se počítá až od konce poslední věty.
    if (isSpeaking()) this.idle.poke(this.now());
    else if (this.idle.isIdle(this.now())) this.inviteHint();
  }

  /** Dítě chvíli nic nedělá: žárovka se zavrtí a poskočí (znovu a znovu), ať ví, že může ťuknout. */
  private inviteHint(): void {
    const b = this.hintBtn;
    this.hintInvite = this.tweens.chain({
      targets: b,
      loop: -1,
      tweens: [
        { angle: -14, duration: 120, ease: 'Sine.easeOut' },
        { angle: 14, duration: 240, ease: 'Sine.easeInOut', yoyo: true, repeat: 1 },
        { angle: 0, duration: 120, ease: 'Sine.easeIn' },
        { scale: 1.15, duration: 260, yoyo: true, ease: 'Sine.easeInOut' },
        { angle: 0, duration: 1400 },
      ],
    });
  }

  private stopHintInvite(): void {
    if (!this.hintInvite) return;
    this.hintInvite.stop();
    this.hintInvite = null;
    this.hintBtn.setAngle(0).setScale(1);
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
    this.stopHintInvite();
    if (this.hint.active) this.hint.hide();
  }

  showHint(): void {
    if (this.celebrated) return;
    this.stopHintInvite();
    const task = this.tasks.find((t) => !t.done);
    const h = task?.getHint();
    if (!task || !h) return;
    this.hint.show(h);
    speak(task.hintVoice());
  }

  private onTaskComplete(task: Task): void {
    this.bar.markDone(task.def.id);
    // živé dekorace můžou na hotový úkol reagovat (záchod se po vydrhnutí sám spláchne);
    // druhý argument = obnovení uklizené místnosti (potichu, bez animací)
    this.events.emit('task-done', task.def.id, this.tidy);
    if (this.tidy) {
      this.settleTidy();
      return;
    }
    this.time.delayedCall(250, () => sfx.taskDone());
    // Oslava až doběhnou závěrečné animace (např. myčka domyje).
    this.finishAt = Math.max(this.finishAt, this.now() + task.finishMs);
    if (this.tasks.every((t) => t.done)) {
      this.time.delayedCall(Math.max(900, this.finishAt - this.now() + 400), () => this.celebrate());
    }
  }

  private celebrate(): void {
    if (this.celebrated) return;
    this.celebrated = true;
    this.hint.hide();
    this.stopHintInvite();
    this.tweens.add({ targets: this.hintBtn, scale: 0, duration: 250, ease: 'Back.easeIn' });
    this.hintBtn.disableInteractive();

    const sticker = HOUSE.rooms.find((r) => r.id === this.room.id)!.sticker;
    const houseDone = () => HOUSE.rooms.every((r) => state.isCompleted(r.id));
    const before = houseDone();
    this.stampNext = !state.isCompleted(this.room.id);
    state.completeRoom(this.room.id, sticker.id);
    this.finaleNext = !before && houseDone();

    this.leaveAt = this.now() + LEAVE_AFTER_MS;
    this.leaveLatest = this.now() + LEAVE_LATEST_MS;

    // místnost se "rozzáří"
    const glow = this.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0xffffff, 0).setDepth(250);
    this.tweens.add({ targets: glow, fillAlpha: 0.55, duration: 600, yoyo: true, hold: 300 });
    const c = confetti(this, DESIGN_W);
    this.time.delayedCall(3500, () => c.stop());
    sfx.celebrate();
    speak(this.room.done);

    // paprsky za samolepkou
    const rays = this.add.image(DESIGN_W / 2, DESIGN_H / 2, 'rays').setDepth(310).setScale(0).setAlpha(0.9);
    this.tweens.add({ targets: rays, scale: 1.3, duration: 700, ease: 'Back.easeOut', delay: 300 });
    this.tweens.add({ targets: rays, angle: 360, duration: 16000, repeat: -1 });

    const s = makeSticker(this, DESIGN_W / 2, DESIGN_H / 2, 260, sticker).setDepth(320).setScale(0).setName('sticker');
    this.tweens.add({
      targets: s,
      scale: 1,
      angle: 360,
      duration: 900,
      ease: 'Back.easeOut',
      delay: 400,
      onComplete: () => {
        sparkleBurst(this, s.x, s.y, 24);
        this.tweens.add({ targets: s, scale: 1.06, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      },
    });

    // Pomocníček vyskočí a jásá
    const m = this.add.image(250, DESIGN_H + 140, 'mascot_joy').setDepth(315);
    this.tweens.chain({
      targets: m,
      tweens: [
        { y: DESIGN_H - 150, duration: 600, ease: 'Back.easeOut', delay: 500 },
        { y: DESIGN_H - 190, duration: 320, yoyo: true, repeat: -1, ease: 'Sine.easeOut' },
      ],
    });

    // Po chvíli domeček vlevo nahoře vyskočí nad oslavu a začne pulzovat – cesta zpátky na mapu.
    this.time.delayedCall(2600, () => {
      this.homeBtn.setDepth(330);
      this.tweens.add({ targets: this.homeBtn, scale: 1.25, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  /**
   * Ťuknutí kamkoliv při oslavě vrátí dítě na mapu, domeček tak nemusí hledat. Dokud ještě
   * ťuká ze hry, jen to zajiskří a odchod se o chvilku odloží, ať o samolepku nepřijde.
   */
  private tapCelebration(x: number, y: number): void {
    if (this.leaveAt === null || this.leaving) return;
    sparkleBurst(this, x, y, 8);
    const now = this.now();
    if (now < this.leaveAt) {
      this.leaveAt = Math.min(Math.max(this.leaveAt, now + LEAVE_PAUSE_MS), this.leaveLatest);
      return;
    }
    this.leaving = true;
    sfx.tap();
    this.time.delayedCall(150, () => this.goHome(true));
  }

  /** `tapped` = ťuknutím kamkoliv; mapa pak chvilku nereaguje, ať druhé ťuknutí neotevře místnost. */
  private goHome(tapped = false): void {
    this.scene.start('Map', { finale: this.finaleNext, stamp: this.stampNext ? this.room.id : undefined, tapped });
  }

  /** Ladění a e2e testy: stav úkolů v návrhových souřadnicích. */
  debugInfo(): Record<string, unknown> {
    return {
      room: this.room.id,
      celebrated: this.celebrated,
      tidy: this.tidy,
      tidyReady: this.tidyEnded,
      hintActive: this.hint?.active ?? false,
      hintInvite: Boolean(this.hintInvite),
      tasks: Object.fromEntries(this.tasks.map((t) => [t.def.id, t.describe()])),
    };
  }

  debugCompleteAll(): void {
    for (const t of this.tasks) t.forceComplete();
  }
}
