import Phaser from 'phaser';
import type { ToolDef } from '../data/types';
import { sfx } from '../core/audio';
import { MIN_TOUCH } from '../core/validate';

export interface ToolEvents {
  onActivity(): void;
  /** Nástroj se pohnul: (x, y) = bod, kterým čistí (`origin`). */
  onMove(x: number, y: number): void;
}

/**
 * Nástroj (houbička, prachovka, vysavač): sebrat, pracovat s ním, pustit – vrátí se na místo.
 * Obrázek má origin v bodě, kterým nástroj čistí, takže `img.x/img.y` je přesně to místo.
 * Jméno herního objektu = klíč textury (e2e testy ho tak najdou).
 */
export class ToolView {
  readonly img: Phaser.GameObjects.Image;
  inHand = false;
  private finished = false;
  private readonly scale: number;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly def: ToolDef,
    events: ToolEvents,
    /** jak moc se nástroj při práci kývá (stupně) */
    wobble = 12,
  ) {
    this.scale = def.scale ?? 1;
    const [ox, oy] = def.origin ?? [0.5, 0.5];
    const img = scene.add.image(def.x, def.y, def.sprite).setOrigin(ox, oy).setDepth(30).setScale(this.scale);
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
    this.img = img;

    img.on('dragstart', () => {
      this.inHand = true;
      events.onActivity();
      scene.tweens.killTweensOf(img);
      img.setDepth(100).setScale(this.scale * 1.15);
      sfx.pick();
    });
    img.on('drag', (_p: Phaser.Input.Pointer, x: number, y: number) => {
      img.setPosition(x, y).setAngle(Math.sin(x / 14) * wobble);
      events.onActivity();
      events.onMove(x, y);
    });
    img.on('dragend', () => {
      this.inHand = false;
      // vypnout dotyk až po puštění: uprostřed tažení by Phaser tažení neukončil
      if (this.finished) img.disableInteractive();
      events.onActivity();
      this.returnHome();
    });
  }

  /** "Vezmi mě": nástroj poskočí (dítě ťuklo prstem na špínu bez nástroje). */
  nudge(): void {
    if (this.inHand) return;
    sfx.neutral();
    this.scene.tweens.add({ targets: this.img, y: this.def.y - 18, duration: 160, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
  }

  returnHome(): void {
    this.scene.tweens.add({
      targets: this.img,
      x: this.def.x,
      y: this.def.y,
      angle: 0,
      scale: this.scale,
      duration: 380,
      ease: 'Back.easeOut',
      onComplete: () => this.img.setDepth(30),
    });
  }

  /** Hotovo: nástroj už nejde sebrat. V ruce ho dítě dopustí, pak se vrátí sám. */
  finish(): void {
    this.finished = true;
    if (this.inHand) return;
    this.img.disableInteractive();
    this.returnHome();
  }
}
