/** Hlídá nečinnost dítěte, aby se po ~10 s ukázala nápověda. */
export class IdleTracker {
  private last: number;

  constructor(
    public delayMs: number,
    now: number,
  ) {
    this.last = now;
  }

  poke(now: number): void {
    this.last = now;
  }

  isIdle(now: number): boolean {
    return now - this.last >= this.delayMs;
  }
}
