import type { HouseDef, RoomDef, TaskDef } from '../data/types';
import { TASK_TYPES } from '../data/types';

/** Minimální velikost dotykové plochy v návrhových px (zadání: ~80 px). */
export const MIN_TOUCH = 80;
export const DESIGN_W = 1280;
export const DESIGN_H = 800;

/**
 * Kontrola dat místnosti. Vrací seznam problémů (prázdný = OK).
 * Běží v unit testech, takže chybu v JSONu odhalí CI dřív než dítě.
 */
export function validateRoom(room: RoomDef): string[] {
  const errors: string[] = [];
  const where = (t: TaskDef) => `${room.id}/${t.id}`;
  const ids = new Set<string>();

  if (room.tasks.length < 1 || room.tasks.length > 6) {
    errors.push(`${room.id}: místnost má mít 1–6 úkolů, má ${room.tasks.length}`);
  }

  for (const task of room.tasks) {
    if (ids.has(task.id)) errors.push(`${where(task)}: duplicitní id úkolu`);
    ids.add(task.id);
    if (!TASK_TYPES.includes(task.type)) errors.push(`${where(task)}: neznámý typ ${task.type}`);
    if (!task.voice?.text) errors.push(`${where(task)}: chybí hlasová instrukce`);
    // čekat jde jen na úkol, který je v liště dřív (nápověda jde popořadě a nesmí se zaseknout)
    for (const a of task.after ?? []) {
      if (!ids.has(a) || a === task.id) errors.push(`${where(task)}: after míří na ${a}, který není mezi předchozími úkoly`);
    }

    const inside = (x: number, y: number, what: string) => {
      if (x < 0 || x > DESIGN_W || y < 0 || y > DESIGN_H) {
        errors.push(`${where(task)}: ${what} je mimo obrazovku (${x}, ${y})`);
      }
    };

    if (task.type === 'drag' || task.type === 'sort') {
      // předmět může mířit na cíl, nebo na zónu uvnitř cíle (koš v myčce)
      const targetIds = new Set(task.targets.flatMap((t) => (t.zones?.length ? t.zones.map((z) => z.id) : [t.id])));
      if (task.targets.length === 0) errors.push(`${where(task)}: chybí cíl`);
      if (task.type === 'sort' && task.targets.length < 2) {
        errors.push(`${where(task)}: sort potřebuje aspoň 2 cíle`);
      }
      for (const t of task.targets) {
        inside(t.x, t.y, `cíl ${t.id}`);
        if (t.w < MIN_TOUCH || t.h < MIN_TOUCH) errors.push(`${where(task)}: cíl ${t.id} je menší než ${MIN_TOUCH} px`);
        for (const z of t.zones ?? []) {
          const inTarget = Math.abs(z.x - t.x) <= t.w / 2 && Math.abs(z.y - t.y) <= t.h / 2;
          if (!inTarget) errors.push(`${where(task)}: zóna ${z.id} leží mimo cíl ${t.id}`);
        }
        if (t.behavior !== undefined && !['open', 'lid', 'appliance', 'box'].includes(t.behavior)) {
          errors.push(`${where(task)}: cíl ${t.id} má neznámé chování ${t.behavior}`);
        }
        if (t.slots) {
          const into = task.items.filter((i) => i.target === t.id).length;
          if (t.slots.length < into) errors.push(`${where(task)}: cíl ${t.id} má ${t.slots.length} míst pro ${into} předmětů`);
          for (const s of t.slots) {
            if (Math.abs(s.x - t.x) > t.w / 2 || Math.abs(s.y - t.y) > t.h / 2) {
              errors.push(`${where(task)}: místo (${s.x}, ${s.y}) leží mimo cíl ${t.id}`);
            }
          }
        }
      }
      const usedTargets = new Set<string>();
      for (const item of task.items) {
        inside(item.x, item.y, `předmět ${item.id}`);
        if (!targetIds.has(item.target)) errors.push(`${where(task)}: předmět ${item.id} míří na neexistující cíl ${item.target}`);
        usedTargets.add(item.target);
      }
      for (const id of targetIds) {
        if (!usedTargets.has(id)) errors.push(`${where(task)}: do cíle ${id} nepatří žádný předmět`);
      }
      if (task.items.length < 1) errors.push(`${where(task)}: chybí předměty`);
    }

    if (task.type === 'scrub' || task.type === 'cover') {
      inside(task.object.x, task.object.y, 'objekt');
      if (task.threshold <= 0 || task.threshold > 1) errors.push(`${where(task)}: threshold musí být v (0, 1]`);
      if (task.object.w < MIN_TOUCH || task.object.h < MIN_TOUCH) errors.push(`${where(task)}: objekt je menší než ${MIN_TOUCH} px`);
      if (task.passes !== undefined && (!Number.isInteger(task.passes) || task.passes < 1 || task.passes > 5)) {
        errors.push(`${where(task)}: passes musí být celé číslo 1–5`);
      }
      if (task.tool) {
        inside(task.tool.x, task.tool.y, 'nástroj');
        const [ox, oy] = task.tool.origin ?? [0.5, 0.5];
        if (ox < 0 || ox > 1 || oy < 0 || oy > 1) errors.push(`${where(task)}: origin nástroje musí být v [0, 1]`);
      }
    }
    if (task.type === 'flatten') {
      inside(task.flap.x, task.flap.y, 'přehyb');
      inside(task.flap.x + task.pull, task.flap.y, 'konec tahu');
      if (task.pull < MIN_TOUCH) errors.push(`${where(task)}: tah na narovnání je kratší než ${MIN_TOUCH} px`);
    }
    if (task.type === 'cover' && !task.tool) errors.push(`${where(task)}: cover potřebuje nástroj`);
  }
  return errors;
}

export function validateHouse(house: HouseDef, rooms: Record<string, RoomDef>): string[] {
  const errors: string[] = [];
  const ids = new Set(house.rooms.map((r) => r.id));
  if (!house.rooms.some((r) => r.unlockAfter === null)) errors.push('dům: žádná místnost není odemčená od začátku');
  for (const r of house.rooms) {
    if (r.unlockAfter !== null && !ids.has(r.unlockAfter)) errors.push(`dům: ${r.id} čeká na neexistující ${r.unlockAfter}`);
    const room = rooms[r.id];
    if (room && room.reward !== r.sticker.id) errors.push(`dům: odměna ${room.reward} nesedí se samolepkou ${r.sticker.id}`);
  }
  for (const id of Object.keys(rooms)) {
    if (!ids.has(id)) errors.push(`dům: místnost ${id} má data, ale není na mapě`);
  }
  return errors;
}
