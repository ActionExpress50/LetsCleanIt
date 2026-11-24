/**
 * Datový model hry. Místnosti a úkoly jsou čistá data (JSON),
 * aby šlo přidávat obsah bez změn kódu a později je převzít i do Godotu.
 *
 * Souřadnice jsou v "návrhovém" rozlišení 1280×800 (tablet na šířku)
 * a označují STŘED objektu.
 */

export const TASK_TYPES = ['drag', 'sort', 'scrub', 'cover', 'hold', 'sequence', 'count'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** Co hra řekne. `text` se čte syntézou řeči (TTS), dokud neexistuje nahrávka `file`. */
export interface Voice {
  text: string;
  file?: string;
}

export interface Placed {
  /** Klíč textury – zatím generovaná placeholder grafika, později PNG se stejným jménem. */
  sprite: string;
  x: number;
  y: number;
}

export interface DropTarget extends Placed {
  id: string;
  /** Velikost "přistávací" plochy pro předměty. */
  w: number;
  h: number;
}

export interface DragItem extends Placed {
  id: string;
  /** id cílového místa, kam předmět patří */
  target: string;
}

interface TaskBase {
  id: string;
  type: TaskType;
  /** Klíč textury pro ikonu v liště úkolů. */
  icon: string;
  voice: Voice;
}

/** `drag` = jeden cíl, `sort` = více cílů podle vlastnosti. Obojí řeší stejná komponenta. */
export interface DragTaskDef extends TaskBase {
  type: 'drag' | 'sort';
  targets: DropTarget[];
  items: DragItem[];
}

export interface ScrubTaskDef extends TaskBase {
  type: 'scrub';
  object: Placed & { w: number; h: number };
  /** Kolik špíny (0–1) musí zmizet, aby byl úkol splněný. */
  threshold: number;
  brushRadius?: number;
  /** Počet fleků špíny. */
  dirtSpots?: number;
}

/** Typy, které ještě nemají implementaci – data už je ale mohou popsat. */
export interface PlannedTaskDef extends TaskBase {
  type: 'cover' | 'hold' | 'sequence' | 'count';
  [key: string]: unknown;
}

export type TaskDef = DragTaskDef | ScrubTaskDef | PlannedTaskDef;

export interface RoomDef {
  id: string;
  name: string;
  /** Barva stěny / pozadí (hex). Později obrázek. */
  background: string;
  floor: string;
  intro: Voice;
  done: Voice;
  /** Statické dekorace na pozadí (linka, sporák…). */
  decor: Placed[];
  tasks: TaskDef[];
  /** id samolepky, kterou dítě dostane za dokončení */
  reward: string;
}

export interface Sticker {
  id: string;
  emoji: string;
  color: string;
}

export interface HouseRoom {
  id: string;
  name: string;
  emoji: string;
  /** Místnost se odemkne po dokončení této místnosti (null = hned). */
  unlockAfter: string | null;
  sticker: Sticker;
}

export interface HouseDef {
  rooms: HouseRoom[];
}
