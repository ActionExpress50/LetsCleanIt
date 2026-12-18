/**
 * Utírání na víc tahů (prach, vysávání). Místo, přes které nástroj jednou přejede, nezmizí hned:
 * špína jen zesvětlá a je potřeba přejet ho `passes`-krát. Počítá se ujetá dráha nástroje,
 * takže držet nástroj na místě nepomůže, je potřeba s ním jezdit sem a tam.
 *
 * Bez `passes` (nebo 1): co nástroj přejede, je hned čisté (i mezi body rychlého tahu).
 */
export interface WipeStamp {
  x: number;
  y: number;
  /** o kolik se buňky pod stopou vydrhnou (pro CoverageGrid.paint) */
  amount: number;
  /** jak silně se vrstva špíny v tomhle bodě smaže (průhlednost gumy) */
  alpha: number;
}

/**
 * Kolik špíny zůstane vidět uprostřed stopy po `passes` přejetích (zbytek zmizí po splnění).
 * Schválně dost: špína má mizet postupně, ať dítě vidí, že je potřeba přejet ještě jednou,
 * a nevypadá čistě dřív, než se úkol opravdu splní.
 */
const LEFT_AFTER_PASSES = 0.3;
/** Delší pauza = nový tah (nástroj byl puštěn a znovu sebrán), nespojovat s minulým bodem. */
const NEW_STROKE_MS = 220;

export class WipeStroke {
  private last: { x: number; y: number; t: number } | null = null;

  /**
   * @param measureRadius poloměr, kterým se měří čistota (CoverageGrid)
   * @param eraseRadius poloměr gumy, kterou se maže obrázek špíny
   */
  constructor(
    private readonly measureRadius: number,
    private readonly eraseRadius: number,
    readonly passes = 1,
  ) {}

  /** Nástroj se posunul na (x, y) v čase `t` (ms). Vrátí body, kde se má drhnout. */
  move(x: number, y: number, t: number): WipeStamp[] {
    const prev = this.last;
    this.last = { x, y, t };
    if (this.passes <= 1) {
      // na jeden tah: čisté je hned, co nástroj přejede, i mezi body rychlého tahu (dlouhé koště)
      const here = { x, y, amount: 1, alpha: 1 };
      if (!prev || t - prev.t > NEW_STROKE_MS) return [here];
      const d = Math.hypot(x - prev.x, y - prev.y);
      if (d < this.measureRadius / 2 || d > this.eraseRadius * 8) return [here];
      const n = Math.ceil(d / (this.measureRadius / 2));
      const out: WipeStamp[] = [];
      for (let i = 1; i <= n; i++) out.push({ x: prev.x + ((x - prev.x) * i) / n, y: prev.y + ((y - prev.y) * i) / n, amount: 1, alpha: 1 });
      return out;
    }
    if (!prev || t - prev.t > NEW_STROKE_MS) return [];
    const d = Math.hypot(x - prev.x, y - prev.y);
    // skok přes půl obrazovky = nový tah, ne čára přes všechno
    if (d < 0.5 || d > this.eraseRadius * 8) return [];
    const n = Math.ceil(d / (this.measureRadius / 2));
    const step = d / n;
    const amount = step / (2 * this.measureRadius * this.passes);
    const alpha = 1 - Math.pow(LEFT_AFTER_PASSES, step / (2 * this.eraseRadius * this.passes));
    const out: WipeStamp[] = [];
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      out.push({ x: prev.x + (x - prev.x) * k, y: prev.y + (y - prev.y) * k, amount, alpha });
    }
    return out;
  }
}
