/** Kratší pohyb se nepočítá (px), ať třes ruky nevypadá jako nový tah. */
const MIN_STEP = 8;
/** Po takové pauze (ms) je další pohyb zase nový tah. */
const REST_MS = 250;

/**
 * Pozná, kdy ruka začala nový tah: po pauze nebo když obrátí směr (drhnutí sem a tam).
 * Zvuk tahu pak začne s pohybem a ne podle hodin.
 */
export class HandStrokes {
  private x = 0;
  private y = 0;
  private movedAt = -Infinity;
  /** vyhlazený směr pohybu, ať obrat pozná i přes krátký krok stranou */
  private dirX = 0;
  private dirY = 0;

  /** Další bod pohybu; vrací true na začátku tahu. */
  move(x: number, y: number, now: number): boolean {
    const dx = x - this.x;
    const dy = y - this.y;
    const step = Math.hypot(dx, dy);
    const rested = now - this.movedAt > REST_MS;
    if (!rested && step < MIN_STEP) return false;
    this.x = x;
    this.y = y;
    this.movedAt = now;
    if (rested) {
      this.dirX = this.dirY = 0;
      return true;
    }
    const ux = dx / step;
    const uy = dy / step;
    const turned = ux * this.dirX + uy * this.dirY < -0.2;
    if (turned) {
      this.dirX = ux;
      this.dirY = uy;
    } else {
      this.dirX += (ux - this.dirX) * 0.4;
      this.dirY += (uy - this.dirY) * 0.4;
    }
    return turned;
  }
}
