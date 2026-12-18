/**
 * Mřížka pro měření "kolik už je umyto / vysáto".
 * Používá ji `scrub` (špína na pánvi) a `cover` (vysávání koberce, později hrabání).
 * Souřadnice jsou lokální v px vůči levému hornímu rohu plochy.
 */
export class CoverageGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly dirty: Uint8Array;
  private readonly clean: Uint8Array;
  /** Jak moc už je buňka vydrhnutá (0–1). Buňka je čistá, až dosáhne 1. */
  private readonly wear: Float32Array;
  private dirtyCount = 0;
  private cleanCount = 0;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly cellSize = 8,
  ) {
    this.cols = Math.ceil(width / cellSize);
    this.rows = Math.ceil(height / cellSize);
    this.dirty = new Uint8Array(this.cols * this.rows);
    this.clean = new Uint8Array(this.cols * this.rows);
    this.wear = new Float32Array(this.cols * this.rows);
  }

  /** Označí buňky v kruhu jako špinavé (= je potřeba je vyčistit). */
  markDirty(cx: number, cy: number, r: number): void {
    this.forCells(cx, cy, r, (i) => {
      if (!this.dirty[i]) {
        this.dirty[i] = 1;
        this.dirtyCount++;
      }
    });
  }

  /** Celá plocha je "špinavá" – pro `cover` (vysát celý koberec). */
  markAllDirty(): void {
    this.dirty.fill(1);
    this.dirtyCount = this.dirty.length;
  }

  /** Celá elipsa je "špinavá" – koberec (buňky, jejichž střed leží v elipse). */
  markEllipseDirty(cx: number, cy: number, rx: number, ry: number): void {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const dx = ((col + 0.5) * this.cellSize - cx) / rx;
        const dy = ((row + 0.5) * this.cellSize - cy) / ry;
        const i = row * this.cols + col;
        if (dx * dx + dy * dy <= 1 && !this.dirty[i]) {
          this.dirty[i] = 1;
          this.dirtyCount++;
        }
      }
    }
  }

  /** Obdélník je "špinavý" – pruh podlahy (buňky, jejichž střed leží v obdélníku). */
  markRectDirty(x0: number, y0: number, x1: number, y1: number): void {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const x = (col + 0.5) * this.cellSize;
        const y = (row + 0.5) * this.cellSize;
        const i = row * this.cols + col;
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && !this.dirty[i]) {
          this.dirty[i] = 1;
          this.dirtyCount++;
        }
      }
    }
  }

  /**
   * Vydrhne buňky v kruhu o `amount` (1 = hned čisté). Menší `amount` = místo se musí
   * přejet víckrát (zaschlý prach). Vrací aktuální podíl vyčištěného (0–1).
   */
  paint(cx: number, cy: number, r: number, amount = 1): number {
    this.forCells(cx, cy, r, (i) => {
      if (!this.dirty[i] || this.clean[i]) return;
      this.wear[i] += amount;
      if (this.wear[i] >= 0.999) {
        this.clean[i] = 1;
        this.cleanCount++;
      }
    });
    return this.ratio();
  }

  ratio(): number {
    return this.dirtyCount === 0 ? 1 : this.cleanCount / this.dirtyCount;
  }

  /** Střed nějaké ještě špinavé buňky – pro nápovědu "tady ještě drhni". */
  findDirtySpot(): { x: number; y: number } | null {
    for (let i = 0; i < this.dirty.length; i++) {
      if (this.dirty[i] && !this.clean[i]) {
        const col = i % this.cols;
        const row = Math.floor(i / this.cols);
        return { x: (col + 0.5) * this.cellSize, y: (row + 0.5) * this.cellSize };
      }
    }
    return null;
  }

  private forCells(cx: number, cy: number, r: number, fn: (index: number) => void): void {
    const s = this.cellSize;
    const c0 = Math.max(0, Math.floor((cx - r) / s));
    const c1 = Math.min(this.cols - 1, Math.floor((cx + r) / s));
    const r0 = Math.max(0, Math.floor((cy - r) / s));
    const r1 = Math.min(this.rows - 1, Math.floor((cy + r) / s));
    const r2 = r * r;
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const dx = (col + 0.5) * s - cx;
        const dy = (row + 0.5) * s - cy;
        if (dx * dx + dy * dy <= r2) fn(row * this.cols + col);
      }
    }
  }
}
