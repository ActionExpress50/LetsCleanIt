import Phaser from 'phaser';
import type { TaskDef, Voice } from '../data/types';
import type { Rng } from '../core/random';

export interface Point {
  x: number;
  y: number;
}

/** Nápověda: ručička ukáže `from` a případně "dotáhne" do `to`. */
export interface Hint {
  from: Point;
  to?: Point;
  /** objekt, který má pulzovat */
  target?: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject;
  /** drhnutí: ručička krouží na místě */
  wiggle?: boolean;
}

export interface TaskEvents {
  /** dítě s úkolem něco dělá (resetuje časovač nápovědy) */
  onActivity(): void;
  onComplete(task: Task): void;
}

/**
 * Společný základ všech typů úkolů. Každý typ (drag, scrub, …) je znovupoužitelná
 * komponenta, konkrétní úkol je jen instance s daty z JSONu.
 */
export abstract class Task<D extends TaskDef = TaskDef> {
  done = false;
  /** Jak dlouho (ms) po splnění ještě běží závěrečná animace úkolu (myčka myje). */
  finishMs = 0;
  /** Úkoly, které musí být hotové dřív (`after` v datech). Nastavuje místnost. */
  blockers: Task[] = [];
  /** Úkoly, na které čeká závěrečná animace (`finishAfter` v datech). Nastavuje místnost. */
  waits: Task[] = [];

  constructor(
    protected readonly scene: Phaser.Scene,
    readonly def: D,
    protected readonly events: TaskEvents,
    protected readonly rng: Rng,
  ) {}

  abstract create(): void;

  /** Co ukázat po nečinnosti. null = není co radit. */
  abstract getHint(): Hint | null;

  /** Co říct s nápovědou: instrukce kroku, který je právě na řadě (u vícekrokových úkolů). */
  hintVoice(): Voice {
    return this.def.voice;
  }

  /**
   * Ladění / testy / obnovení uklizené místnosti: dovést úkol do konečného stavu.
   * Úkol s druhou fází (nádobí z myčky do skříňky) může skončit až po své závěrečné animaci.
   */
  abstract forceComplete(): void;

  /** Ladění / testy: popis interaktivních prvků v návrhových souřadnicích. */
  abstract describe(): Record<string, unknown>;

  /** Ještě se nedá dělat: čeká na jiný úkol (vysavač čeká na uklizené hračky). */
  get blocked(): boolean {
    return this.blockers.some((b) => !b.done);
  }

  /** Závěrečná animace ještě musí počkat na jiný úkol (pračka na prášek). */
  get waiting(): boolean {
    return this.waits.some((b) => !b.done);
  }

  /** Upozorni na to, co ještě zbývá (předměty poskočí). Volá ho úkol, který na tenhle čeká. */
  nudgeLeftovers(): void {}

  protected complete(): void {
    if (this.done) return;
    this.done = true;
    this.events.onComplete(this);
  }
}
