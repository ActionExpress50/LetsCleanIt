import Phaser from 'phaser';
import type { ToolDef } from '../data/types';
import { playSample, sfx } from '../core/audio';
import { MIN_TOUCH } from '../core/validate';
import { sparkleBurst } from '../ui/effects';

export interface ToolEvents {
  onActivity(): void;
  /**
   * Nástroj se pohnul: (x, y) = bod, kterým čistí (`origin`). `swingBack` = nástroj držený
   * za rukojeť se sám dohoupává zpátky (prst stojí), dítě jím nemáchá.
   */
  onMove(x: number, y: number, swingBack?: boolean): void;
}

/** Jak dlouho trvá obrátit se (vysavač se otočí po směru jízdy). */
const TURN_MS = 220;
/** Nejvíc o kolik stupňů se nástroj při jízdě nakloní. */
const MAX_LEAN = 11;
/** Nejvíc o kolik stupňů se koště při zametání nakloní. */
const MAX_SWEEP_LEAN = 26;
/** Nejvíc o kolik stupňů se máchne nástrojem drženým za rukojeť (prachovka). */
const MAX_GRIP_LEAN = 16;

/**
 * Nástroj (houbička, prachovka, vysavač): sebrat, pracovat s ním, pustit – vrátí se na místo.
 * Obrázek má origin v bodě, kterým nástroj čistí, takže `img.x/img.y` je přesně to místo.
 * Jméno herního objektu = klíč textury (e2e testy ho tak najdou).
 *
 * Po splnění úkolu se nástroj s `stow` uklidí tam, kam patří (vysavač do nabíječky,
 * prachovka do skříňky), a už nejde sebrat.
 */
export class ToolView {
  readonly img: Phaser.GameObjects.Image;
  inHand = false;
  private finished = false;
  /** úkol je hotový a nástroj už jde (nebo došel) na své místo; tah prstem se ignoruje */
  private leaving = false;
  /** nástroj je uklizený na svém místě */
  stowed = false;
  private readonly scale: number;
  /** k = zvětšení v ruce, f = kam se dívá (1 doprava, -1 doleva; mezi tím se otáčí) */
  private readonly pose: { k: number; f: number };
  private readonly restFace: number;
  private facing: number;
  private lastX = 0;
  private lean = 0;
  /** právě běžící otočka */
  private turnTween: Phaser.Tweens.Tween | null = null;
  /** po zastavení prstu se nástroj držený za rukojeť zase narovná */
  private relax: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly def: ToolDef,
    events: ToolEvents,
    /** jak moc se nástroj při práci kývá (stupně) */
    wobble = 12,
  ) {
    this.scale = def.scale ?? 1;
    this.restFace = def.face ?? 1;
    this.facing = this.restFace;
    this.pose = { k: 1, f: this.restFace };
    const [ox, oy] = def.origin ?? [0.5, 0.5];
    const img = scene.add.image(def.x, def.y, def.sprite).setOrigin(ox, oy).setDepth(def.depth ?? 30).setAngle(def.angle ?? 0);
    this.img = img;
    this.applyPose();
    // dotyková plocha aspoň MIN_TOUCH (v px obrazovky), ať se nástroj dá chytit i malým prstem
    const w = Math.max(img.width, (MIN_TOUCH + 4) / this.scale);
    const h = Math.max(img.height, (MIN_TOUCH + 4) / this.scale);
    img.setInteractive({
      hitArea: new Phaser.Geom.Rectangle((img.width - w) / 2, (img.height - h) / 2, w, h),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      draggable: true,
      useHandCursor: true,
    });
    img.setName(def.sprite);

    img.on('dragstart', () => {
      if (this.leaving) return;
      this.inHand = true;
      events.onActivity();
      scene.tweens.killTweensOf([img, this.pose]);
      this.pose.k = 1.15;
      this.lastX = img.x;
      this.lean = 0;
      img.setDepth(100);
      this.applyPose();
      sfx.pick();
    });
    img.on('drag', (_p: Phaser.Input.Pointer, x: number, y: number) => {
      if (this.leaving) return;
      if (def.turn) {
        const dx = x - this.lastX;
        this.lastX = x;
        if (Math.abs(dx) > 1.5) {
          const want = dx > 0 ? 1 : -1;
          if (want !== this.facing) this.turnTo(want);
        }
        // nakloní se do jízdy a pomalu se zase narovná
        this.lean = Phaser.Math.Linear(this.lean, Phaser.Math.Clamp(dx * 1.1, -MAX_LEAN, MAX_LEAN), 0.3);
        img.setPosition(x, y).setAngle(this.lean);
      } else if (def.sweep && def.grip) {
        // prachovka: ruka drží rukojeť, peří vede a máchá se do strany po směru tahu
        scene.tweens.killTweensOf(this);
        const dx = x - this.lastX;
        this.lastX = x;
        this.lean = Phaser.Math.Linear(this.lean, Phaser.Math.Clamp(dx * 1.8, -MAX_GRIP_LEAN, MAX_GRIP_LEAN), 0.3);
        const p = this.swing(x, y);
        events.onActivity();
        events.onMove(p.x, p.y);
        this.relaxLater(x, y, events);
        return;
      } else if (def.sweep) {
        // koště: štětiny vedou, násada se táhne za nimi (nakloní se proti směru tahu)
        const dx = x - this.lastX;
        this.lastX = x;
        this.lean = Phaser.Math.Linear(this.lean, Phaser.Math.Clamp(-dx * 2.4, -MAX_SWEEP_LEAN, MAX_SWEEP_LEAN), 0.25);
        img.setPosition(x, y).setAngle(this.lean);
      } else {
        img.setPosition(x, y).setAngle(Math.sin(x / 14) * wobble);
      }
      events.onActivity();
      events.onMove(x, y);
    });
    img.on('dragend', () => {
      this.relax?.remove();
      this.relax = null;
      scene.tweens.killTweensOf(this);
      if (this.leaving) {
        // vypnout dotyk až po puštění: uprostřed tažení by Phaser tažení neukončil
        img.disableInteractive();
        return;
      }
      this.inHand = false;
      if (this.finished) img.disableInteractive();
      events.onActivity();
      this.returnHome();
    });
  }

  /**
   * Nástroj držený za rukojeť (`grip`): (x, y) je kde by bylo peří bez máchnutí; natočí se
   * o `lean` kolem bodu rukojeti, takže se nejvíc hýbe peří. Vrátí, kde peří je.
   */
  private swing(x: number, y: number): { x: number; y: number } {
    const img = this.img;
    const [ox, oy] = this.def.origin ?? [0.5, 0.5];
    const [gx, gy] = this.def.grip!;
    const vx = (gx - ox) * img.width * this.scale * this.pose.k * this.pose.f;
    const vy = (gy - oy) * img.height * this.scale * this.pose.k;
    const a = Phaser.Math.DegToRad(this.lean);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p = { x: x + vx - (vx * c - vy * s), y: y + vy - (vx * s + vy * c) };
    img.setPosition(p.x, p.y).setAngle(this.lean);
    return p;
  }

  /** Když se prst zastaví, peří se dohoupe zpátky nad ruku. */
  private relaxLater(x: number, y: number, events: ToolEvents): void {
    this.relax?.remove();
    this.relax = this.scene.time.delayedCall(90, () => {
      this.relax = null;
      if (!this.inHand || this.leaving) return;
      this.scene.tweens.add({
        targets: this,
        lean: 0,
        duration: 260,
        ease: 'Back.easeOut',
        onUpdate: () => {
          if (!this.inHand || this.leaving) return;
          const p = this.swing(x, y);
          events.onMove(p.x, p.y, true);
        },
      });
    });
  }

  private applyPose(): void {
    this.img.setScale(this.scale * this.pose.k * this.pose.f, this.scale * this.pose.k);
  }

  /**
   * Obrátí se na druhou stranu. S `turnSprite` (vysavač) se otočí "doopravdy": z profilu se
   * zúží, na chvilku se podívá na nás (obrázek zepředu) a rozšíří se do druhého profilu.
   * Bez něj se obrázek jen protočí přes úzký bok.
   */
  private turnTo(face: number, duration = TURN_MS, onDone?: () => void): void {
    const from = this.facing;
    this.facing = face;
    this.turnTween?.stop();
    const front = this.def.turnSprite;
    if (!front) {
      this.turnTween = this.scene.tweens.add({
        targets: this.pose,
        f: face,
        duration,
        ease: 'Sine.easeInOut',
        onUpdate: () => this.applyPose(),
        onComplete: () => onDone?.(),
      });
      return;
    }
    const base = this.def.sprite;
    const t = { v: 0 };
    this.turnTween = this.scene.tweens.add({
      targets: t,
      v: 1,
      duration: Math.round(duration * 1.4),
      onUpdate: () => {
        let tex = base;
        let f: number;
        if (t.v < 1 / 3) f = from * (1 - 1.2 * t.v);
        else if (t.v < 2 / 3) {
          tex = front;
          f = 0.86 + 0.14 * Math.sin((t.v - 1 / 3) * 3 * Math.PI);
        } else f = face * (0.6 + 1.2 * (t.v - 2 / 3));
        if (this.img.texture.key !== tex) this.img.setTexture(tex);
        this.pose.f = f;
        this.applyPose();
      },
      onComplete: () => {
        this.img.setTexture(base);
        this.pose.f = face;
        this.applyPose();
        this.turnTween = null;
        onDone?.();
      },
    });
  }

  /** "Vezmi mě": nástroj poskočí (dítě ťuklo prstem na špínu bez nástroje). */
  nudge(): void {
    if (this.inHand || this.leaving) return;
    sfx.neutral();
    this.scene.tweens.add({ targets: this.img, y: this.def.y - 18, duration: 160, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
  }

  returnHome(): void {
    this.scene.tweens.add({
      targets: this.img,
      x: this.def.x,
      y: this.def.y,
      angle: this.def.angle ?? 0,
      duration: 380,
      ease: 'Back.easeOut',
      onComplete: () => this.img.setDepth(this.def.depth ?? 30),
    });
    this.scene.tweens.add({ targets: this.pose, k: 1, duration: 380, ease: 'Sine.easeOut', onUpdate: () => this.applyPose() });
    if (this.facing !== this.restFace) this.turnTo(this.restFace, 280);
  }

  /**
   * Hotovo: nástroj už nejde sebrat. V ruce ho dítě dopustí, pak se vrátí sám.
   * Nástroj s `stow` vyklouzne z ruky hned a jde na své místo.
   * Vrací, jak dlouho (ms) bude nástroj ještě v pohybu.
   */
  finish(): number {
    this.finished = true;
    if (this.def.stow) return this.stowAway();
    if (this.inHand) return 0;
    this.img.disableInteractive();
    this.returnHome();
    return 400;
  }

  /** Nástroj dojde (dojede, doletí) na místo, kam patří, a tam se uklidí. */
  private stowAway(): number {
    const s = this.def.stow!;
    const { scene, img } = this;
    // tah prstem už nástroj nepohne; dotyk se vypne, až dítě pustí (nebo hned, když ho nedrží)
    this.leaving = true;
    if (!this.inHand) img.disableInteractive();
    this.inHand = false;
    scene.tweens.killTweensOf([img, this.pose, this]);
    this.relax?.remove();
    this.relax = null;
    // rozpracovaná otočka se dokončí hned (ať nezůstane obrázek zepředu)
    this.turnTween?.stop();
    this.turnTween = null;
    img.setTexture(this.def.sprite);
    this.pose.f = this.facing;
    this.applyPose();
    img.setDepth(100);
    const dist = Phaser.Math.Distance.Between(img.x, img.y, s.x, s.y);
    const travel = Math.round(Phaser.Math.Clamp(dist * 1.3, 450, 1300));
    // na cestu se otočí po směru jízdy, na místě tam, kam se tam dívá
    if (this.def.turn && Math.abs(s.x - img.x) > 4) this.turnTo(s.x < img.x ? -1 : 1);
    scene.tweens.add({ targets: this.pose, k: s.scale ?? 1, duration: travel, ease: 'Sine.easeInOut', onUpdate: () => this.applyPose() });
    scene.tweens.add({
      targets: img,
      x: s.x,
      y: s.y,
      angle: s.angle ?? 0,
      duration: travel,
      ease: 'Sine.easeInOut',
      onComplete: () => (s.into ? this.slideIn() : this.settle()),
    });
    return travel + (s.into ? 1100 : 500);
  }

  /** Na místě (nabíječka): otočí se, vymění obrázek (usne) a zajiskří. */
  private settle(): void {
    const s = this.def.stow!;
    const { img } = this;
    img.setDepth(s.depth ?? 30);
    const face = s.face ?? this.restFace;
    const rest = () => {
      if (s.sprite) img.setTexture(s.sprite);
      this.stowed = true;
      sfx.correct();
      sparkleBurst(this.scene, img.x, img.y - img.displayHeight * 0.5, 10);
    };
    if (face !== this.facing) this.turnTo(face, 260, rest);
    else rest();
  }

  /** Do skříňky: dvířka se otevřou, nástroj zajede dovnitř a dvířka se zavřou. */
  private slideIn(): void {
    const s = this.def.stow!;
    const into = s.into!;
    const { scene, img } = this;
    const door = scene.add.image(into.x, into.y, into.sprite).setDepth(7).setAlpha(0).setName(`${this.def.sprite}_door`);
    img.setDepth(8);
    playSample('cupboard_open', { level: 0.6 });
    scene.tweens.chain({
      tweens: [
        { targets: door, alpha: 1, duration: 160 },
        {
          targets: this.pose,
          k: (s.scale ?? 1) * 0.7,
          duration: 380,
          ease: 'Sine.easeIn',
          onUpdate: () => this.applyPose(),
        },
        { targets: img, alpha: 0, duration: 160 },
        {
          targets: door,
          alpha: 0,
          duration: 160,
          delay: 120,
          onStart: () => playSample('cupboard_close', { level: 0.6 }),
          onComplete: () => {
            door.destroy();
            img.setVisible(false);
            this.stowed = true;
          },
        },
      ],
    });
  }
}
