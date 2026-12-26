import Phaser from 'phaser';
import type { HoldSpot, HoldTaskDef } from '../data/types';
import { playSample, sfx } from '../core/audio';
import { HandStrokes } from '../core/handStrokes';
import { MIN_TOUCH } from '../core/validate';
import { Task, type Hint } from './Task';
import { ToolView } from './tool';
import { bubbles, dustPuff, gelDrops, sparkleBurst } from '../ui/effects';

interface SpotState {
  def: HoldSpot;
  /** obrázek prázdného místa (vana bez vody je jen pozadí, tam je to sama voda) */
  img: Phaser.GameObjects.Image;
  /** `fade`: co se postupně objevuje (rozkvetlá kytka) */
  over: Phaser.GameObjects.Image | null;
  /** 0 = prázdné, 1 = plné */
  progress: number;
  done: boolean;
  /** o kolik je místo teď níž, než má v datech (`rise`: splasklé kolo; `rideOn`: záporné = zvedlo se) */
  dy: number;
  /** co se pod místem objevuje (mokrá hlína pod kytkou) */
  soak: Phaser.GameObjects.Image | null;
}

/** Scéna dostane `spot-rise` (id úkolu, id místa, o kolik px se už zvedlo), když se místo s `rise` zvedá. */
export const SPOT_RISE_EVENT = 'spot-rise';

/** O kolik stupňů hubice hadice v ruce míří dolů. */
const SPRAY_TILT = 24;
/** Jak často se při držení přehraje zvuk vody / pumpy a vyletí kapky (ms). */
const FX_EVERY = 180;

/**
 * `hold`: podrž prst, něco se plní. Dvě podoby:
 *  - s ovládáním (`control`): prst drží kohoutek (pumpičku) a všechna místa se plní spolu
 *    (vana se napouští, kolo nafukuje). Kohoutek se otočí, píst pumpičky jezdí.
 *  - s nástrojem (`tool`): dítě nese konev nad místo (kytku) a drží ji tam; plní se jen to místo,
 *    nad kterým nástroj je.
 * Puštění nic nezkazí: co se naplnilo, zůstane. Hotové místo se zatřpytí (pěna ve vaně, kytka rozkvete).
 */
export class HoldTask extends Task<HoldTaskDef> {
  private spots: SpotState[] = [];
  private control: Phaser.GameObjects.Image | null = null;
  private part: Phaser.GameObjects.Image | null = null;
  /** další pohyblivé kusy ovládání (kohouty baterie) a kam se otáčí */
  private parts: { img: Phaser.GameObjects.Image; dir: number }[] = [];
  private partTween: Phaser.Tweens.Tween | null = null;
  private stream: Phaser.GameObjects.Image | null = null;
  private tool: ToolView | null = null;
  /** prst drží ovládání */
  private holding = false;
  /** kde je teď bod nástroje (konev): nad kterým místem se lije */
  private toolAt: { x: number; y: number } | null = null;
  private lastFx = 0;
  /** kdy naposled z konve kápla voda */
  private lastDrip = 0;
  /** hadice od navijáku k hubici */
  private hose: Phaser.GameObjects.Graphics | null = null;
  /** proud vody z hubice hadice (`pour: 'spray'`) a cákance, kam dopadá */
  private jet: Phaser.GameObjects.Image | null = null;
  private spray: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private lastSpray = 0;
  /** hadička pumpičky (`hoseSwitch`): koncovka, kreslená hadička a na kterém místě je nasazená */
  private clip: Phaser.GameObjects.Image | null = null;
  private clipHose: Phaser.GameObjects.Graphics | null = null;
  private connected: SpotState | null = null;
  private clipDragging = false;
  /** ručička budíku na pumpičce (tlak stoupá, jak se kolo nafukuje) */
  private needle: Phaser.GameObjects.Image | null = null;
  /** ometání (`rub`): kdy se nástroj naposledy pohnul */
  private lastRub = -Infinity;
  private readonly hand = new HandStrokes();
  /** kdy naposledy zaznělo „ještě ne“ (úkol čeká na jiný) */
  private lastRefuse = -Infinity;

  create(): void {
    const { def, scene } = this;
    for (const s of def.spots) {
      const depth = s.depth ?? 14;
      const img = scene.add.image(s.x, s.y, s.sprite).setDepth(depth).setScale(s.from ?? 1).setName(s.id);
      const over = s.fill !== 'level' && s.fill !== 'grow' && s.done
        ? scene.add.image(s.x, s.y, s.done).setDepth(depth + 0.1).setAlpha(0).setScale(s.from ?? 1).setName(`${s.id}_done`)
        : null;
      const soak = s.soak
        ? scene.add.image(s.x, s.y + s.soak.dy, s.soak.sprite).setDepth(depth - 0.2).setAlpha(0).setName(`${s.id}_soak`)
        : null;
      const st: SpotState = { def: s, img, over, progress: 0, done: false, dy: s.rise ?? 0, soak };
      this.spots.push(st);
      this.render(st);
    }
    if (def.spots.some((s) => s.rideOn)) {
      const ride = (task: string, spot: string, lift: number) => {
        for (const st of this.spots) if (st.def.rideOn === `${task}.${spot}`) this.moveSpot(st, -lift);
      };
      scene.events.on(SPOT_RISE_EVENT, ride);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(SPOT_RISE_EVENT, ride));
    }

    if (def.stream) {
      this.stream = scene.add.image(def.stream.x, def.stream.y, def.stream.sprite).setOrigin(0.5, 0).setDepth(5.5).setVisible(false);
    }

    if (def.control) this.createControl();
    if (def.tool) {
      this.tool = new ToolView(scene, def.tool, {
        onActivity: () => this.events.onActivity(),
        onMove: (x, y, swingBack) => {
          const prev = this.toolAt;
          // peří, které se samo dohoupe nad ruku, neometá (dítě musí máchat)
          if (!swingBack && prev && Math.hypot(x - prev.x, y - prev.y) > 1.5) this.lastRub = this.scene.time.now;
          this.toolAt = { x, y };
        },
      }, 6);
      this.tool.img.on('dragend', () => {
        this.toolAt = null;
      });
      // prstem na kytku: nic se nezalije, konev poskočí ("vezmi mě")
      for (const s of this.spots) {
        s.img.setInteractive();
        s.img.on('pointerdown', () => {
          if (this.done || this.tool?.inHand) return;
          this.events.onActivity();
          this.tool?.nudge();
        });
      }
    }

    if (def.hose && this.tool) {
      this.hose = scene.add.graphics();
      this.drawHose();
    }
    if (def.pour === 'spray' && this.tool) {
      // proud je nakreslený ústím vpravo (origin), letí doleva jako hubice
      this.jet = scene.add.image(0, 0, 'water_jet').setOrigin(1, 0.375).setDepth(99).setVisible(false);
      this.spray = scene.add
        .particles(0, 0, 'raindrop', {
          speed: { min: 120, max: 240 },
          angle: { min: 200, max: 340 },
          gravityY: 700,
          lifespan: { min: 300, max: 500 },
          scale: { start: 0.8, end: 0.4 },
          alpha: { start: 1, end: 0.3 },
          emitting: false,
        })
        .setDepth(99);
    }
    if (def.hoseSwitch) this.createClip();

    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this);
    });
  }

  /** Kohoutek / pumpička: drží se prstem, puštění kdekoli = konec držení. */
  private createControl(): void {
    const c = this.def.control!;
    const { scene } = this;
    const img = scene.add.image(c.x, c.y, c.sprite).setDepth(22).setName(c.sprite);
    const w = Math.max(c.w, MIN_TOUCH);
    const h = Math.max(c.h, MIN_TOUCH);
    img.setInteractive({
      hitArea: new Phaser.Geom.Rectangle((img.width - w) / 2, (img.height - h) / 2, w, h),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    this.control = img;
    // píst pumpičky zajíždí do válce: je pod tělem pumpičky (vidět je jen rukojeť nad válcem)
    if (c.part) this.part = scene.add.image(c.x, c.y, c.part).setDepth(c.anim === 'pump' ? 21.9 : 23);
    for (const p of c.parts ?? []) {
      this.parts.push({ img: scene.add.image(c.x + p.dx, c.y + p.dy, p.sprite).setDepth(23).setName(p.sprite), dir: p.dir ?? 1 });
    }
    if (c.gauge) {
      const g = c.gauge;
      this.needle = scene.add.image(c.x + g.dx, c.y + g.dy, g.sprite).setOrigin(0.5, 0.85).setDepth(23.5).setAngle(g.from);
    }
    img.on('pointerdown', () => this.press());
    scene.input.on('pointerup', () => this.release());
    scene.input.on('gameout', () => this.release());
  }

  private press(): void {
    if (this.done || this.holding) return;
    this.events.onActivity();
    if (this.blocked) {
      sfx.neutral();
      for (const b of this.blockers) if (!b.done) b.nudgeLeftovers();
      return;
    }
    if (this.needsSwitch()) {
      sfx.neutral();
      this.nudgeClip();
      return;
    }
    this.holding = true;
    sfx.pick();
    this.stream?.setVisible(true).setScale(0.6, 0.2);
    if (this.stream) this.scene.tweens.add({ targets: this.stream, scaleX: 1, scaleY: 1, duration: 160 });
    this.animatePart(true);
  }

  private release(): void {
    if (!this.holding) return;
    this.holding = false;
    this.events.onActivity();
    this.stopStream();
    this.animatePart(false);
  }

  private stopStream(): void {
    const s = this.stream;
    if (!s?.visible) return;
    this.scene.tweens.killTweensOf(s);
    this.scene.tweens.add({ targets: s, scaleX: 0.4, alpha: 0, duration: 160, onComplete: () => s.setVisible(false).setAlpha(1) });
  }

  /** Kohoutek se otočí, píst pumpičky jezdí nahoru a dolů. */
  private animatePart(on: boolean): void {
    if (this.parts.length) {
      for (const { img, dir } of this.parts) {
        this.scene.tweens.killTweensOf(img);
        this.scene.tweens.add({ targets: img, angle: on ? 90 * dir : 0, duration: 180, ease: 'Back.easeOut' });
      }
      return;
    }
    const part = this.part ?? this.control;
    if (!part) return;
    this.partTween?.stop();
    this.partTween = null;
    const c = this.def.control!;
    if (c.anim === 'pump') {
      part.setY(c.y);
      if (on) this.partTween = this.scene.tweens.add({ targets: part, y: c.y + 34, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return;
    }
    this.partTween = this.scene.tweens.add({ targets: part, angle: on ? 90 : 0, duration: 180, ease: 'Back.easeOut' });
  }

  /** Hadice: prověšená křivka od navijáku k přípojce na hubici (sleduje nástroj i když se vrací). */
  private drawHose(): void {
    const h = this.def.hose!;
    const img = this.tool!.img;
    const a = Phaser.Math.DegToRad(img.angle);
    const k = Math.abs(img.scaleX);
    // zrcadlená hubice (face -1): přípojka je na druhé straně
    const lx = h.dx * Math.sign(img.scaleX);
    const ex = img.x + (lx * Math.cos(a) - h.dy * Math.sin(a)) * k;
    const ey = img.y + (lx * Math.sin(a) + h.dy * Math.cos(a)) * k;
    const sag = Math.max(ey, h.y) + 60 + Math.abs(ex - h.x) * 0.15;
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(h.x, h.y),
      new Phaser.Math.Vector2((h.x + ex) / 2, sag),
      new Phaser.Math.Vector2(ex, ey),
    );
    const pts = curve.getPoints(28);
    this.hose!.clear().setDepth(img.depth - 0.5);
    this.hose!.lineStyle(16, 0x5b3a29, 1).strokePoints(pts);
    this.hose!.lineStyle(10, 0x4caf50, 1).strokePoints(pts);
    this.hose!.lineStyle(3, 0x9be29a, 0.8).strokePoints(pts.map((p) => new Phaser.Math.Vector2(p.x - 2, p.y - 3)));
  }

  private tick(_time: number, delta: number): void {
    if (this.hose) this.drawHose();
    if (this.clipHose) this.drawClipHose();
    if (this.needle) this.updateGauge();
    if (this.jet) {
      if (this.tool?.inHand && !this.done) {
        // hubice v ruce míří šikmo dolů, proud dopadá kousek před ní
        this.tool.img.setAngle(-SPRAY_TILT * Math.sign(this.tool.img.scaleX));
        this.sprayWater();
      } else this.jet.setVisible(false);
    }
    if (this.done) return;
    // pojistka při zrychleném čase a sekání: jeden snímek naplní nejvýš 1/10
    const step = Math.min(delta, 100) / this.def.ms;
    if (this.holding) {
      for (const s of this.spots) {
        // s hadičkou se nafukuje jen kolo, na kterém hadička je
        if (!s.done && (!this.clip || s === this.connected)) this.fill(s, step, s.def.x, s.def.y - s.def.h / 2);
      }
      return;
    }
    if (this.jet) {
      // hadice: bláto smývá konec proudu vody, ne hubice
      if (!this.tool?.inHand) return;
      const end = this.jetEnd();
      const s = this.spots.find((q) => !q.done && Math.abs(end.x - q.def.x) <= q.def.w / 2 + 10 && Math.abs(end.y - q.def.y) <= q.def.h / 2 + 10);
      if (s) this.fill(s, step, end.x, end.y);
      return;
    }
    if (this.tool?.inHand && this.toolAt) {
      const { x, y } = this.toolAt;
      const s = this.spots.find((q) => !q.done && this.under(q, x, y));
      if (s && this.blocked) {
        // ještě to nejde (pavučiny, dokud v nich jsou pavoučci): ukáže se, co je dřív
        this.refuse();
        return;
      }
      if (this.def.rub) {
        // ometá se jen pohybem: držet prachovku nad pavučinou nestačí
        if (s && this.scene.time.now - this.lastRub < 160) this.fill(s, step, x, y);
        return;
      }
      // konev se nad kytkou nakloní, jinde se vrátí rovně
      // (zrcadlená hubice míří doprava: nakloní se na druhou stranu)
      this.tool.img.setAngle(s ? -28 * Math.sign(this.tool.img.scaleX) : 0);
      if (s) {
        this.fill(s, step, x, y);
        if (!this.def.pour || this.def.pour === 'water') this.drizzle(s, x, y);
      }
    }
  }

  /** Z hubice konve prší kapky dolů na kytku až do hlíny (kde se objevuje mokrá hlína). */
  private drizzle(s: SpotState, x: number, y: number): void {
    const now = this.scene.time.now;
    if (now - this.lastDrip < 50) return;
    this.lastDrip = now;
    const { scene } = this;
    const ground = s.def.y + s.dy + (s.def.soak?.dy ?? s.def.h / 2);
    for (let i = 0; i < 2; i++) {
      const sx = x + (Math.random() - 0.5) * 16;
      const d = scene.add.image(sx, y + 4, 'raindrop').setDepth(s.img.depth + 0.5).setScale(0.55 + Math.random() * 0.3).setAlpha(0.9);
      const fall = Math.max(20, ground - y);
      scene.tweens.add({
        targets: d,
        x: sx + (Math.random() - 0.5) * 30,
        y: ground + (Math.random() - 0.5) * 8,
        duration: 140 + Math.sqrt(fall) * 18,
        delay: i * 25,
        ease: 'Quad.easeIn',
        onComplete: () => scene.tweens.add({ targets: d, scaleX: 1.4, scaleY: 0.25, alpha: 0, duration: 160, onComplete: () => d.destroy() }),
      });
    }
  }

  /**
   * Budík pumpičky ukazuje tlak v kole, na kterém je hadička (bez hadičky v tom, co se zrovna
   * nafukuje): splasklé kolo = nula, nafouknuté = plno. Při pumpování ručička trochu poskakuje.
   */
  private updateGauge(): void {
    const g = this.def.control!.gauge!;
    const s = this.connected ?? this.spots.find((q) => !q.done) ?? this.spots[this.spots.length - 1];
    const jitter = this.holding ? Math.sin(this.scene.time.now / 60) * 4 : 0;
    const want = g.from + (g.to - g.from) * s.progress + jitter;
    this.needle!.setAngle(Phaser.Math.Linear(this.needle!.angle, want, 0.2));
  }

  /** Z hubice stříká voda ve směru, kam hubice míří (ústí = bod nástroje). */
  private sprayWater(): void {
    const img = this.tool!.img;
    const jet = this.jet!;
    const now = this.scene.time.now;
    // proud se mihotá (délka a tloušťka), ať vypadá jako tekoucí voda
    const flick = Math.sin(now / 40) * 0.05;
    // proud je nakreslený doleva; u zrcadlené hubice (míří doprava) se zrcadlí taky
    const side = Math.sign(img.scaleX) || 1;
    jet
      .setVisible(true)
      .setPosition(img.x, img.y)
      .setAngle(img.angle)
      .setScale((1 + flick) * side, 1 - flick * 2);
    if (now - this.lastSpray < 70) return;
    this.lastSpray = now;
    // kde proud končí: tam cáká voda
    const end = this.jetEnd();
    this.spray!.emitParticleAt(end.x, end.y, 3);
    // hadice zní, dokud stříká, i mimo bláto
    if (this.def.sound?.work) {
      playSample(this.def.sound.work);
      return;
    }
    if (now - this.lastFx > FX_EVERY * 2) {
      this.lastFx = now;
      sfx.pour();
    }
  }

  /** Posun konce proudu od ústí hubice (nakloněné hubice v ruce). */
  private jetOffset(side: number, angle: number): { dx: number; dy: number } {
    const a = Phaser.Math.DegToRad(angle);
    const len = this.jet!.width * 0.92 * side;
    return { dx: -Math.cos(a) * len, dy: -Math.sin(a) * len };
  }

  /** Kam dopadá proud vody (konec proudu). */
  private jetEnd(): { x: number; y: number } {
    const img = this.tool!.img;
    const { dx, dy } = this.jetOffset(Math.sign(img.scaleX) || 1, img.angle);
    return { x: img.x + dx, y: img.y + dy };
  }

  /** Posun konce proudu, když dítě hubici drží (pro nápovědu a testy). */
  private heldJetOffset(): { dx: number; dy: number } {
    const side = (this.def.tool!.face ?? 1) < 0 ? -1 : 1;
    return this.jetOffset(side, -SPRAY_TILT * side);
  }

  // ---------- hadička pumpičky (přendává se z kola na kolo) ----------

  private valveAt(s: SpotState): { x: number; y: number } {
    const v = s.def.valve ?? { dx: 0, dy: 0 };
    return { x: s.def.x + v.dx, y: s.def.y + s.dy + v.dy };
  }

  private createClip(): void {
    const { scene } = this;
    const hs = this.def.hoseSwitch!;
    this.connected = this.spots[0];
    const at = this.valveAt(this.connected);
    const depth = Math.max(...this.spots.map((s) => s.img.depth)) + 0.5;
    this.clipHose = scene.add.graphics().setDepth(depth - 0.1);
    const clip = scene.add.image(at.x, at.y, hs.sprite).setDepth(depth).setName(hs.sprite);
    this.clip = clip;
    const size = Math.max(clip.width, clip.height, MIN_TOUCH + 10);
    clip.setInteractive({
      hitArea: new Phaser.Geom.Rectangle((clip.width - size) / 2, (clip.height - size) / 2, size, size),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      draggable: true,
      useHandCursor: true,
    });
    clip.on('dragstart', () => {
      if (this.done) return;
      this.clipDragging = true;
      this.release();
      scene.tweens.killTweensOf(clip);
      clip.setScale(1.2);
      sfx.pick();
      this.events.onActivity();
    });
    clip.on('drag', (_p: Phaser.Input.Pointer, x: number, y: number) => {
      if (!this.clipDragging) return;
      clip.setPosition(x, y);
      this.events.onActivity();
    });
    clip.on('dragend', () => {
      if (!this.clipDragging) return;
      this.clipDragging = false;
      clip.setScale(1);
      // nasadí se na nejbližší ventilek (stačí trefit kolo), jinak se vrátí, odkud byla
      const near = this.spots
        .map((s) => ({ s, d: Phaser.Math.Distance.Between(clip.x, clip.y, this.valveAt(s).x, this.valveAt(s).y) }))
        .filter(({ s, d }) => d < Math.max(s.def.w, s.def.h) * 0.6)
        .sort((a, b) => a.d - b.d)[0];
      const moved = near && near.s !== this.connected;
      if (near) this.connected = near.s;
      const to = this.valveAt(this.connected!);
      scene.tweens.add({ targets: clip, x: to.x, y: to.y, duration: 200, ease: 'Back.easeOut' });
      if (moved) {
        if (this.def.sound?.clip) playSample(this.def.sound.clip);
        else sfx.lidClose();
        sparkleBurst(scene, to.x, to.y, 6);
      }
      this.events.onActivity();
    });
  }

  /** Hadička: prověšená od pumpičky ke koncovce (sleduje ji i při tažení). */
  private drawClipHose(): void {
    const hs = this.def.hoseSwitch!;
    const clip = this.clip!;
    const sag = Math.max(clip.y, hs.y) + 40 + Math.abs(clip.x - hs.x) * 0.12;
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(hs.x, hs.y),
      new Phaser.Math.Vector2((hs.x + clip.x) / 2, sag),
      new Phaser.Math.Vector2(clip.x, clip.y),
    );
    const pts = curve.getPoints(24);
    this.clipHose!.clear();
    this.clipHose!.lineStyle(10, 0x5b3a29, 1).strokePoints(pts);
    this.clipHose!.lineStyle(5, 0x3d4450, 1).strokePoints(pts);
  }

  /** Kolo s hadičkou je nafouknuté a jiné ještě ne: koncovka poskočí ("přendej mě"). */
  private nudgeClip(): void {
    const clip = this.clip;
    if (!clip || this.clipDragging || this.scene.tweens.isTweening(clip)) return;
    const at = this.valveAt(this.connected!);
    this.scene.tweens.add({ targets: clip, y: at.y - 16, duration: 150, yoyo: true, repeat: 2, ease: 'Sine.easeOut' });
  }

  private needsSwitch(): boolean {
    return !!this.clip && !!this.connected?.done && this.spots.some((s) => !s.done);
  }

  /** Úkol čeká na jiný: „hm“ a poskočí to, co je na řadě dřív (nejvýš jednou za chvíli). */
  private refuse(): void {
    const now = this.scene.time.now;
    if (now - this.lastRefuse < 1200) return;
    this.lastRefuse = now;
    sfx.neutral();
    for (const b of this.blockers) if (!b.done) b.nudgeLeftovers();
  }

  /** Je bod nástroje nad místem (kytkou)? Kousek kolem se počítá taky. */
  private under(s: SpotState, x: number, y: number): boolean {
    const { x: sx, w, h } = s.def;
    const sy = s.def.y + s.dy;
    // prachovka musí být přímo na pavučině (konev lije shora, ta může být i nad kytkou)
    if (this.def.rub) return Math.abs(x - sx) <= w / 2 + 10 && Math.abs(y - sy) <= h / 2 + 10;
    return Math.abs(x - sx) <= w / 2 + 20 && y >= sy - h / 2 - 110 && y <= sy + h / 2;
  }

  private fill(s: SpotState, step: number, fx: number, fy: number): void {
    s.progress = Math.min(1, s.progress + step);
    this.render(s);
    this.events.onActivity();
    const now = this.scene.time.now;
    const work = this.def.sound?.work;
    // ometání zní s každým tahem ruky, ostatní (voda, pumpička) podle hodin
    if (work && this.def.rub) playSample(work, { turn: this.hand.move(fx, fy, now) });
    if (now - this.lastFx > FX_EVERY) {
      this.lastFx = now;
      if (work && !this.def.rub) playSample(work);
      if (this.def.control?.anim === 'pump') {
        if (!work) sfx.pump();
      } else if (this.def.rub) {
        if (!work) sfx.sweep();
        dustPuff(this.scene, fx, fy, 2, 16);
        this.fluff(fx, fy);
      } else {
        if (!work) sfx.pour();
        if (this.def.pour === 'powder') {
          // prášek se sype z krabice do šuplíku
          sparkleBurst(this.scene, fx, fy + 10, 3, 'blue');
        } else if (this.def.pour === 'gel') {
          // modrý gel kape z hubice lahve do záchodu
          gelDrops(this.scene, fx, fy, s.def.y);
        } else if (s.def.fill === 'level' || !this.tool) {
          // vana: bublinky na hladině (konev: kapky padají z hubice, viz drizzle)
          const top = s.def.fill === 'level' ? this.levelY(s) : fy;
          bubbles(this.scene, s.def.fill === 'level' ? s.def.x + (Math.random() - 0.5) * s.def.w * 0.6 : fx, top, 2, 14);
        }
      }
    }
    if (s.progress >= 1) this.spotDone(s);
  }

  /** Z ometané pavučiny se snese chuchvalec prachu až na zem. */
  private fluff(x: number, y: number): void {
    const { scene } = this;
    const f = scene.add.image(x + (Math.random() - 0.5) * 30, y, 'dustpuff').setDepth(94).setScale(0.35).setAlpha(0.8);
    const floor = Math.max(y + 60, 640 + Math.random() * 110);
    scene.tweens.add({
      targets: f,
      y: floor,
      x: f.x + (Math.random() - 0.5) * 80,
      angle: (Math.random() - 0.5) * 180,
      duration: 900 + (floor - y) * 2,
      ease: 'Sine.easeIn',
      onComplete: () => scene.tweens.add({ targets: f, alpha: 0, duration: 300, onComplete: () => f.destroy() }),
    });
  }

  /** Výška hladiny (vana). */
  private levelY(s: SpotState): number {
    const h = s.img.height;
    return s.def.y + h / 2 - h * s.progress;
  }

  /** Posune místo (kolo se při nafukování zvedá, bláto na kole jede s ním). */
  private moveSpot(s: SpotState, dy: number): void {
    if (dy === s.dy) return;
    s.dy = dy;
    s.img.setY(s.def.y + dy);
    s.over?.setY(s.def.y + dy);
    if (s.def.rise) this.scene.events.emit(SPOT_RISE_EVENT, this.def.id, s.def.id, s.def.rise - dy);
    const clip = this.clip;
    if (clip && this.connected === s && !this.clipDragging && !this.scene.tweens.isTweening(clip)) {
      clip.setY(this.valveAt(s).y);
    }
  }

  private render(s: SpotState): void {
    const p = s.progress;
    s.soak?.setAlpha(Math.min(1, p * 1.5));
    if (s.def.rise) this.moveSpot(s, s.def.rise * (1 - p));
    if (s.def.fill === 'level') {
      // hladina stoupá zdola: vidět je jen spodní část obrázku vody
      const h = s.img.height;
      const visible = Math.round(h * p);
      s.img.setCrop(0, h - visible, s.img.width, visible).setVisible(visible > 0);
      return;
    }
    if (s.def.fill === 'clear') {
      s.img.setAlpha(1 - p);
      s.over?.setAlpha(p);
      return;
    }
    if (s.def.fill === 'grow') {
      // kytka roste: mezikroky od svadlé po rozkvetlou
      const n = s.def.grow ?? 0;
      const k = Math.min(n + 1, Math.floor(p * (n + 1)));
      const key = k === 0 ? s.def.sprite : k > n ? s.def.done! : `${s.def.done}_grow${k}`;
      if (s.img.texture.key !== key) s.img.setTexture(key);
      s.img.setScale((s.def.from ?? 1) + (1 - (s.def.from ?? 1)) * p);
      return;
    }
    const scale = (s.def.from ?? 1) + (1 - (s.def.from ?? 1)) * p;
    s.img.setScale(scale);
    s.over?.setScale(scale).setAlpha(p);
  }

  private spotDone(s: SpotState, quiet = false): void {
    if (s.done) return;
    s.done = true;
    s.progress = 1;
    this.render(s);
    if (s.def.fill === 'level' && s.def.done) s.img.setTexture(s.def.done).setCrop();
    if (s.def.fill === 'clear') s.img.setVisible(false);
    if (s.def.fill === 'grow') s.img.setTexture(s.def.done!);
    if (s.over) {
      s.img.setVisible(false);
      s.over.setAlpha(1);
    }
    const target = s.over ?? s.img;
    if (!quiet) {
      sfx.correct();
      sparkleBurst(this.scene, s.def.x, s.def.y - s.def.h * 0.2, 14);
      this.scene.tweens.add({ targets: target, scaleX: target.scaleX * 1.08, scaleY: target.scaleY * 1.08, duration: 200, yoyo: true, ease: 'Sine.easeInOut' });
      if (s.def.fill === 'level') bubbles(this.scene, s.def.x, this.levelY(s), 12, s.def.w * 0.4);
    }
    if (s.def.close) this.closeSpot(s, quiet);
    if (this.spots.every((q) => q.done)) this.finish(quiet);
    else if (!quiet && this.needsSwitch()) {
      // první kolo je nafouknuté: pumpička se zastaví a hadička ukáže, že se má přendat
      this.release();
      this.scene.time.delayedCall(500, () => this.nudgeClip());
    }
  }

  /** Šuplík s práškem zajede do pračky (pračka má zavřený šuplík nakreslený). */
  private closeSpot(s: SpotState, quiet: boolean): void {
    const imgs = [s.img, s.over].filter((i): i is Phaser.GameObjects.Image => !!i);
    if (quiet) {
      for (const i of imgs) i.setVisible(false);
      return;
    }
    this.scene.time.delayedCall(700, () => {
      if (this.def.sound?.place) playSample(this.def.sound.place);
      else sfx.lidClose();
      for (const i of imgs) {
        this.scene.tweens.killTweensOf(i);
        this.scene.tweens.add({
          targets: i,
          scaleX: 0.86,
          scaleY: 0.7,
          y: s.def.y + 4,
          alpha: 0,
          duration: 260,
          ease: 'Quad.easeIn',
          onComplete: () => i.setVisible(false),
        });
      }
    });
  }

  private finish(quiet = false): void {
    if (this.done) return;
    this.holding = false;
    this.stopStream();
    if (this.def.control) {
      this.animatePart(false);
      this.control?.disableInteractive();
    }
    // nástroj s `stow` (konev) se sám vrátí na místo a oslava místnosti na něj počká
    const toolMs = this.tool?.finish() ?? 0;
    if (this.def.tool?.stow) this.finishMs = Math.max(this.finishMs, toolMs);
    if (quiet) this.tool?.img.setAngle(0);
    this.clip?.disableInteractive();
    this.jet?.setVisible(false);
    this.complete();
  }

  nudgeLeftovers(): void {
    const obj = this.control ?? this.tool?.img;
    if (!obj || this.scene.tweens.isTweening(obj)) return;
    // scaleX a scaleY zvlášť: zrcadlená hubice hadice má scaleX záporné (`scale` by byl 0 a zmizela by)
    this.scene.tweens.add({ targets: obj, scaleX: obj.scaleX * 1.15, scaleY: obj.scaleY * 1.15, duration: 170, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
  }

  getHint(): Hint | null {
    if (this.done) return null;
    if (this.needsSwitch()) {
      const next = this.spots.find((s) => !s.done)!;
      return { from: { x: this.clip!.x, y: this.clip!.y }, to: this.valveAt(next), target: this.clip! };
    }
    if (this.control) return { from: { x: this.def.control!.x, y: this.def.control!.y }, target: this.control };
    const next = this.spots.find((s) => !s.done);
    if (!next || !this.tool) return null;
    if (this.jet) {
      // hubici je potřeba držet tak, aby proud dopadal na bláto
      const o = this.heldJetOffset();
      return { from: { x: this.tool.img.x, y: this.tool.img.y }, to: { x: next.def.x - o.dx, y: next.def.y - o.dy }, target: this.tool.img };
    }
    // prachovka přímo na pavučinu, konev kousek nad kytku
    const to = this.def.rub ? { x: next.def.x, y: next.def.y } : { x: next.def.x, y: next.def.y - next.def.h / 2 - 30 };
    return { from: { x: this.tool.img.x, y: this.tool.img.y }, to, target: this.tool.img };
  }

  forceComplete(): void {
    for (const s of this.spots) this.spotDone(s, true);
    this.finish(true);
  }

  describe(): Record<string, unknown> {
    const c = this.def.control;
    const t = this.def.tool;
    return {
      type: 'hold',
      done: this.done,
      blocked: this.blocked,
      holding: this.holding,
      ms: this.def.ms,
      control: c ? { x: c.x, y: c.y } : null,
      tool: t ? { x: t.x, y: t.y } : null,
      spots: this.spots.map((s) => ({ id: s.def.id, x: s.def.x, y: s.def.y + s.dy, w: s.def.w, h: s.def.h, progress: s.progress, done: s.done, valve: this.valveAt(s) })),
      clip: this.clip ? { x: this.clip.x, y: this.clip.y, on: this.connected?.def.id ?? null } : null,
      gauge: this.needle ? this.needle.angle : null,
      jet: this.jet ? this.heldJetOffset() : null,
    };
  }
}
