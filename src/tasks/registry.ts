import Phaser from 'phaser';
import type { TaskDef } from '../data/types';
import type { Rng } from '../core/random';
import { DragTask } from './DragTask';
import { ScrubTask } from './ScrubTask';
import { CoverTask } from './CoverTask';
import { FlattenTask } from './FlattenTask';
import { WashTask } from './WashTask';
import { HoldTask } from './HoldTask';
import type { Task, TaskEvents } from './Task';

/** Továrna: typ úkolu z JSONu → komponenta. Nový typ = nová třída + řádek tady. */
export function createTask(scene: Phaser.Scene, def: TaskDef, events: TaskEvents, rng: Rng): Task {
  switch (def.type) {
    case 'drag':
    case 'sort':
    case 'sequence':
    case 'count':
      return new DragTask(scene, def, events, rng);
    case 'scrub':
      return new ScrubTask(scene, def, events, rng);
    case 'wash':
      return new WashTask(scene, def, events, rng);
    case 'cover':
      return new CoverTask(scene, def, events, rng);
    case 'flatten':
      return new FlattenTask(scene, def, events, rng);
    case 'hold':
      return new HoldTask(scene, def, events, rng);
    default:
      throw new Error(`Typ úkolu "${(def as { type: string }).type}" zatím není implementovaný (viz docs/ROADMAP.md).`);
  }
}
