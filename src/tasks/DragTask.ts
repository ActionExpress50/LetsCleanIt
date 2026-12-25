import Phaser from 'phaser';
import type { DragItem, DragTaskDef } from '../data/types';
import { playSample, sfx, speak } from '../core/audio';
import { jitter } from '../core/random';
import { MIN_TOUCH } from '../core/validate';
import type { Voice } from '../data/types';
import { Task, type Hint } from './Task';
import { createTarget, type TargetView } from './targets';

interface ItemState {
  def: DragItem;
  img: Phaser.GameObjects.Image;
  /** měkký stín pod předmětem; při tažení se oddálí, ať je vidět, že předmět "letí" */
  shadow: Phaser.GameObjects.Image;
  home: { x: number; y: number };
  /** velikost a natočení v klidu (na lince, na zemi) */
  scale: number;
  angle: number;
  /** vrstva a textura v klidu (ve druhé fázi leží v myčce: talíř stojí v koši) */
  depth: number;
  texture: string;
  placed: boolean;
  dragging: boolean;
  /** zbylý předmět si někdo odnesl (myška snědla mrkvičky, co králíček nechtěl) */
  gone?: boolean;
}


const HIT_PADDING = 20;
/** šířka dotykové plochy nádobí v myčce (stojí natěsno vedle sebe) */
const PACKED_TOUCH = 40;
/** Zvednutí předmětu je slyšet tišeji než jeho dopad. */
const PICK_LEVEL = 0.5;

/**
 * `drag` i `sort`: předměty se přetahují na cíl, kam patří.
 * Špatně položený předmět se jemně vrátí na místo – žádný trest.
 *
 * S `then` má úkol druhou fázi: až cíle doběhnou (myčka domyje a otevře se), předměty s `then`
 * jdou znovu sebrat a uklízí se na cíle druhé fáze (skříňka, šuplík, věšáček).
 */
export class DragTask extends Task<DragTaskDef> {
  private items: ItemState[] = [];
  private targets: TargetView[] = [];
  /** cíle druhé fáze (`then`); do té doby jsou jen kulisa (zavřená skříňka) */
  private thenTargets: TargetView[] = [];
  /** 0 = do myčky, 1 = z myčky do skříňky */
  private phase: 0 | 1 = 0;
  /** forceComplete: druhou fázi dokončit hned, jak začne */
  private forced = false;
  /** všechno je na místě, ale cíle čekají na jiný úkol (`finishAfter`: pračka na prášek) */
  private pending = false;

  /** Cíle, na které se teď dá pokládat. */
  private get active(): TargetView[] {
    return this.phase === 0 ? this.targets : this.thenTargets;
  }

  /** Kam předmět teď patří. */
  private goal(s: ItemState): string {
    return this.phase === 0 ? s.def.target : s.def.then!;
  }

  create(): void {
    const expected: Record<string, number> = {};
    for (const item of this.def.items) expected[item.target] = (expected[item.target] ?? 0) + 1;
    // počítání: na cíl přijde jen `count` předmětů (králíček sní tři mrkvičky)
    if (this.def.count) for (const k of Object.keys(expected)) expected[k] = this.def.count;
    for (const t of this.def.targets) this.targets.push(createTarget(this.scene, t, expected));
    // skříň, do které se uklízí hned (oblečení), se otevře na začátku
    for (const t of this.targets) if (t.def.behavior === 'cupboard') t.open();
    const expectedThen: Record<string, number> = {};
    for (const item of this.def.items) if (item.then) expectedThen[item.then] = (expectedThen[item.then] ?? 0) + 1;
    for (const t of this.def.then?.targets ?? []) this.thenTargets.push(createTarget(this.scene, t, expectedThen));

    for (const item of this.def.items) {
      // na lince jen málo (ať nádobí nepřepadá přes hranu), na zemi víc
      const home = jitter(item.x, item.y, 8, this.rng);
      const scale = item.scale ?? 1;
      const angle = (item.angle ?? 0) + (this.rng() - 0.5) * 12;
      const img = this.scene.add.image(home.x, home.y, item.sprite).setDepth(20).setScale(scale).setAngle(angle);
      // velikost v klidu: cíle podle ní předmět zmenší (krabice) nebo postaví (gauč)
      img.setData('scale', scale);
      // cíl podle id najde místo určené jen pro tenhle předmět (polštář na posteli)
      img.setData('itemId', item.id).setData('sound', item.sound ?? this.def.sound?.place);
      this.makeDraggable(img, scale);
      const shadow = this.scene.add.image(home.x, home.y, 'shadow').setDepth(19);
      const state: ItemState = {
        def: item, img, shadow, home, scale, angle, depth: 20, texture: item.sprite, placed: false, dragging: false,
      };
      this.items.push(state);
      this.bindDrag(state);
    }

    this.scene.events.on(Phaser.Scenes.Events.UPDATE, this.syncShadows, this);
    this.scene.events.on('task-done', this.onOtherDone, this);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.syncShadows, this);
      this.scene.events.off('task-done', this.onOtherDone, this);
    });
  }

  /**
   * Dotyková plocha (v px obrazovky) aspoň MIN_TOUCH + rezerva, i když je předmět malý (vidlička).
   * V myčce stojí nádobí natěsno (vidlička vedle lžíce), tam je plocha užší, ať se dá chytit to,
   * na co dítě ukáže: šířka aspoň `minW`, výška aspoň MIN_TOUCH.
   */
  private makeDraggable(img: Phaser.GameObjects.Image, scale: number, minW = MIN_TOUCH + HIT_PADDING): void {
    const w = Math.max(img.width, minW / scale);
    const h = Math.max(img.height, (minW > MIN_TOUCH ? minW : MIN_TOUCH) / scale);
    // už interaktivní předmět (druhá fáze): setInteractive by jen zapnul starou plochu, změň ji
    if (img.input) {
      (img.input.hitArea as Phaser.Geom.Rectangle).setTo((img.width - w) / 2, (img.height - h) / 2, w, h);
      img.setInteractive();
      return;
    }
    img.setInteractive({
      hitArea: new Phaser.Geom.Rectangle((img.width - w) / 2, (img.height - h) / 2, w, h),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      draggable: true,
      useHandCursor: true,
    });
  }

  /** Stíny sledují předměty (i během animací a pulzování nápovědy). */
  private syncShadows(): void {
    for (const s of this.items) {
      const { img, shadow } = s;
      // uložené nebo ležící v myčce (druhá fáze): stín jen při tažení
      if (s.placed || s.gone || (this.phase === 1 && !s.dragging)) {
        shadow.setVisible(false);
        continue;
      }
      const lift = s.dragging ? 1 : 0;
      // natočený předmět (vidlička na boku) – stín podle skutečné šířky a výšky
      const b = img.getBounds();
      const w = b.width * (lift ? 0.75 : 0.95);
      shadow
        .setVisible(true)
        .setDepth(img.depth - 1)
        .setPosition(img.x + lift * 12, img.y + b.height * 0.42 + lift * 34)
        .setScale(w / shadow.width, (w / shadow.width) * 0.9)
        .setAlpha(lift ? 0.4 : 0.75);
    }
  }

  private bindDrag(s: ItemState): void {
    const { img } = s;
    img.on('dragstart', () => {
      this.events.onActivity();
      this.scene.tweens.killTweensOf(img);
      s.dragging = true;
      // z myčky se zvedá umytý předmět v obvyklé podobě (talíř naplocho, ne na hraně v koši)
      if (this.phase === 1) {
        const clean = `${s.def.sprite}_clean`;
        img.setTexture(this.scene.textures.exists(clean) ? clean : s.def.sprite);
      }
      // prostěradlo se v ruce zmuchlá (po vrácení se zase rozprostře, viz returnHome)
      if (this.phase === 0 && s.def.carrySprite) img.setTexture(s.def.carrySprite);
      const base = (img.getData('scale') as number) ?? s.scale;
      img.setDepth(100).setScale(base * 1.15).setAngle(0);
      const pick = this.def.sound?.pick;
      if (pick === false) {
        // zvedá se potichu (šaty ze země), slyšet je až na místě
      } else if (s.def.sound) playSample(s.def.sound, { level: PICK_LEVEL });
      else if (pick) playSample(pick);
      else sfx.pick();
    });
    img.on('drag', (_p: Phaser.Input.Pointer, x: number, y: number) => {
      img.setPosition(x, y);
      this.events.onActivity();
      const under = this.targetUnder(img.x, img.y);
      for (const t of this.active) t.hover(under === t, under === t ? t.zoneAt(img.x, img.y) : undefined);
      // nad košíkem pod okrajem je ovoce za přední stěnou (je strčené dovnitř)
      img.setDepth(under?.holdDepth(img.x, img.y) ?? 100);
    });
    img.on('dragend', () => {
      s.dragging = false;
      this.events.onActivity();
      const target = this.targetUnder(img.x, img.y);
      const zone = target?.zoneAt(img.x, img.y);
      const ok = target && zone === this.goal(s);
      // postel se stele popořadě: předmět, který ještě nepřišel na řadu, se vrátí a ten správný poskočí
      const next = this.def.type === 'sequence' ? this.nextInSequence() : undefined;
      if (ok && next && this.stepOf(s) > this.stepOf(next)) {
        for (const t of this.active) t.hover(false);
        this.returnHome(s);
        this.hop(next);
        return;
      }
      // Správný cíl si víko / animaci dořeší sám v accept(), ostatní se "uklidní".
      for (const t of this.active) if (!ok || t !== target) t.hover(false);
      if (ok && this.blocked) {
        // ještě to nejde (kachničky do prázdné vany): vrátit a ukázat, co je potřeba dřív
        target.hover(false);
        this.returnHome(s);
        for (const b of this.blockers) if (!b.done) b.nudgeLeftovers();
      } else if (ok) this.place(s, target, zone);
      else this.returnHome(s);
    });
  }

  /** Krok předmětu v `sequence` (předměty se stejným krokem jdou v libovolném pořadí). */
  private stepOf(s: ItemState): number {
    return s.def.step ?? this.items.indexOf(s);
  }

  /** První neuložený předmět z nejnižšího kroku, který ještě není hotový. */
  private nextInSequence(): ItemState | undefined {
    const left = this.items.filter((i) => !i.placed);
    if (!left.length) return undefined;
    const min = Math.min(...left.map((i) => this.stepOf(i)));
    return left.find((i) => this.stepOf(i) === min);
  }

  private targetUnder(x: number, y: number): TargetView | undefined {
    return this.active.find((t) => t.contains(x, y));
  }

  /** Cíl, který obsahuje zónu (nebo je) `id`, a střed toho místa. */
  private spotOf(id: string): { target: TargetView; x: number; y: number } {
    for (const t of this.active) {
      const z = t.def.zones?.find((q) => q.id === id);
      if (z) return { target: t, x: z.x, y: z.y };
      if (t.def.id === id) return { target: t, x: t.def.x, y: t.def.y };
    }
    throw new Error(`neznámý cíl ${id}`);
  }

  private place(s: ItemState, target: TargetView, zone: string): void {
    s.placed = true;
    s.img.disableInteractive();
    const landing = (this.phase === 1 ? this.def.then?.sound : undefined) ?? s.def.sound ?? this.def.sound?.place;
    if (landing) {
      // slyšet je hlavně předmět, „správně“ zazní tišeji po něm
      if (target.landMs) this.scene.time.delayedCall(target.landMs, () => playSample(landing));
      else playSample(landing);
      sfx.correct(0.8, 0.12 + target.landMs / 1000);
    } else sfx.correct();
    // uložený předmět může vypadat jinak (ručník na háčku visí); má pak svou velikost
    const look = this.phase === 0 ? s.def.placedSprite : s.def.thenSprite;
    if (look) s.img.setTexture(look).setAngle(0).setData('fitted', true);
    target.accept(s.img, zone);
    if (!this.allPlaced) return;
    // počítání: co zbylo, zůstane ležet a už se nedá vzít
    for (const i of this.items) if (!i.placed) i.img.disableInteractive();
    if (this.phase === 0 && this.waiting && !this.forced) {
      // prádlo je v pračce, ale ještě chybí prášek: pračka počká
      this.pending = true;
      this.scene.time.delayedCall(500, () => {
        if (!this.pending) return;
        if (this.def.waitVoice) speak(this.def.waitVoice);
        for (const b of this.waits) if (!b.done) b.nudgeLeftovers();
      });
      return;
    }
    this.finishTargets();
  }

  /** Hotový úkol, na který se čekalo (prášek je nasypaný): pračka se pustí. */
  private onOtherDone(): void {
    if (!this.pending || this.waiting) return;
    this.pending = false;
    // šuplík s práškem nejdřív zajede, pak se zavřou dvířka
    this.scene.time.delayedCall(this.forced ? 0 : 600, () => this.finishTargets());
  }

  /** Všechno je na místě: cíle doběhnou (myčka se zavře a umyje), případně začne druhá fáze. */
  private finishTargets(): void {
    // Závěrečná animace cílů (myčka se zavře a pustí, skříňka se zavře) – oslava místnosti na ni počká.
    const finishMs = Math.max(0, ...this.active.map((t) => t.finish()));
    if (this.phase === 0 && this.def.then) {
      // druhá fáze začne, až myčka domyje a otevře se
      this.scene.time.delayedCall(finishMs, () => this.startThen());
      return;
    }
    this.finishMs = finishMs;
    this.complete();
  }

  /** Je všechno na místě? U `count` stačí, když jich je na cíli tolik, kolik se má. */
  private get allPlaced(): boolean {
    const placed = this.items.filter((i) => i.placed).length;
    return this.def.count ? placed >= this.def.count : placed === this.items.length;
  }

  /** Druhá fáze: umyté nádobí jde z myčky sebrat a uklidit (skříňka se otevře, šuplík vysune). */
  private startThen(): void {
    if (this.phase === 1 || this.done) return;
    this.phase = 1;
    for (const t of this.thenTargets) t.open();
    for (const s of this.items) {
      if (!s.def.then) continue;
      const { img } = s;
      s.placed = false;
      s.home = { x: img.x, y: img.y };
      s.scale = img.scale;
      s.angle = img.angle;
      s.depth = img.depth;
      s.texture = img.texture.key;
      this.makeDraggable(img, img.scale, PACKED_TOUCH);
    }
    if (this.forced) {
      this.forceComplete();
      return;
    }
    speak(this.def.then!.voice);
    // umyté nádobí poskočí: "teď nás ukliď"
    this.items.forEach((s, i) => {
      if (s.placed) return;
      this.scene.tweens.add({ targets: s.img, y: s.home.y - 10, duration: 160, yoyo: true, delay: 300 + i * 70, ease: 'Sine.easeOut' });
    });
    this.events.onActivity();
  }

  hintVoice(): Voice {
    if (this.pending && this.def.waitVoice) return this.def.waitVoice;
    return this.phase === 1 && this.def.then ? this.def.then.voice : this.def.voice;
  }

  private returnHome(s: ItemState): void {
    sfx.neutral();
    this.scene.tweens.add({
      targets: s.img,
      x: s.home.x,
      y: s.home.y,
      scale: s.scale,
      angle: s.angle,
      duration: 420,
      ease: 'Back.easeOut',
      onComplete: () => s.img.setDepth(s.depth).setTexture(s.texture),
    });
  }

  /** Předmět poskočí: "teď já". */
  private hop(s: ItemState): void {
    if (s.dragging || this.scene.tweens.isTweening(s.img)) return;
    this.scene.tweens.add({ targets: s.img, y: s.home.y - 24, duration: 170, yoyo: true, repeat: 1, ease: 'Sine.easeOut', delay: 300 });
  }

  nudgeLeftovers(): void {
    for (const s of this.items) {
      if (s.placed || s.dragging || this.scene.tweens.isTweening(s.img)) continue;
      this.scene.tweens.add({ targets: s.img, y: s.home.y - 24, duration: 170, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
    }
  }

  getHint(): Hint | null {
    if (this.done) return null;
    const next = this.items.find((i) => !i.placed);
    if (!next) return null;
    const spot = this.spotOf(this.goal(next));
    return { from: { x: next.img.x, y: next.img.y }, to: { x: spot.x, y: spot.y }, target: next.img };
  }

  forceComplete(): void {
    this.forced = true;
    if (this.pending) {
      this.pending = false;
      this.finishTargets();
    }
    for (const s of this.items) {
      if (s.placed || this.done) continue;
      this.scene.tweens.killTweensOf(s.img);
      const goal = this.goal(s);
      // ve druhé fázi se předmět ukládá v obvyklé podobě (talíř naplocho)
      if (this.phase === 1) {
        const clean = `${s.def.sprite}_clean`;
        s.img.setTexture(this.scene.textures.exists(clean) ? clean : s.def.sprite).setScale(s.def.scale ?? 1);
      }
      this.place(s, this.spotOf(goal).target, goal);
    }
  }

  /**
   * Hotový úkol `count`: zbylé předměty (mrkvičky, které králíček už nesnědl) si někdo odnese.
   * Vrátí jejich obrázky; předměty už nejdou vzít a nemají stín, co s nimi dál, je na volajícím.
   */
  takeLeftovers(): Phaser.GameObjects.Image[] {
    if (!this.done) return [];
    const out: Phaser.GameObjects.Image[] = [];
    for (const s of this.items) {
      if (s.placed || s.gone) continue;
      s.gone = true;
      this.scene.tweens.killTweensOf(s.img);
      s.img.disableInteractive();
      out.push(s.img);
    }
    return out;
  }

  describe(): Record<string, unknown> {
    const spots = (list: TargetView[]) =>
      list.flatMap((t) => [
        { id: t.def.id, x: t.def.x, y: t.def.y },
        ...(t.def.zones ?? []).map((z) => ({ id: z.id, x: z.x, y: z.y })),
      ]);
    return {
      type: this.def.type,
      done: this.done,
      blocked: this.blocked,
      waiting: this.pending,
      phase: this.phase,
      finishMs: this.finishMs,
      count: this.def.count ?? null,
      // cíle, které teď žlutě svítí (předmět je nad nimi)
      outlined: this.active.filter((t) => t.outlined).map((t) => t.def.id),
      items: this.items.map((s) => ({
        id: s.def.id,
        x: s.img.x,
        y: s.img.y,
        target: s.def.target,
        then: s.def.then,
        placed: s.placed,
        gone: !!s.gone,
        visible: s.img.visible,
        texture: s.img.texture.key,
      })),
      // cíle i jejich zóny (koše v myčce), ať testy můžou táhnout podle id
      targets: [...spots(this.targets), ...spots(this.thenTargets)],
    };
  }
}
