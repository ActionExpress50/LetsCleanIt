import { SAMPLES } from '../data/sfx';
import type { DragItem, DropTarget, HouseDef, RoomDef, TaskDef, ToolDef } from '../data/types';
import { TARGET_BEHAVIORS, TASK_TYPES, isDragTask } from '../data/types';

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

  // víc než 7 ikon se do lišty úkolů mezi domeček a žárovku nevejde
  if (room.tasks.length < 1 || room.tasks.length > 7) {
    errors.push(`${room.id}: místnost má mít 1–7 úkolů, má ${room.tasks.length}`);
  }

  for (const task of room.tasks) {
    if (ids.has(task.id)) errors.push(`${where(task)}: duplicitní id úkolu`);
    ids.add(task.id);
    if (!TASK_TYPES.includes(task.type)) errors.push(`${where(task)}: neznámý typ ${task.type}`);
    if (!task.voice?.text) errors.push(`${where(task)}: chybí hlasová instrukce`);
    for (const s of Object.values(task.sound ?? {})) if (s !== false && !(s in SAMPLES)) errors.push(`${where(task)}: neznámý zvuk ${s}`);
    for (const i of 'items' in task ? task.items : []) {
      if (i.sound !== undefined && !(i.sound in SAMPLES)) errors.push(`${where(task)}: předmět ${i.id} má neznámý zvuk ${i.sound}`);
    }
    const landings = [
      'then' in task ? task.then?.sound : undefined,
      ...(task.type === 'cover' ? [task.putAway?.sound, ...(task.props ?? []).map((p) => p.putAway?.sound)] : []),
    ];
    for (const s of landings) if (s !== undefined && !(s in SAMPLES)) errors.push(`${where(task)}: neznámý zvuk ${s}`);
    // čekat jde jen na úkol, který je v liště dřív (nápověda jde popořadě a nesmí se zaseknout)
    for (const a of task.after ?? []) {
      if (!ids.has(a) || a === task.id) errors.push(`${where(task)}: after míří na ${a}, který není mezi předchozími úkoly`);
    }

    for (const a of task.finishAfter ?? []) {
      if (a === task.id || !room.tasks.some((t) => t.id === a)) errors.push(`${where(task)}: finishAfter míří na ${a}, který v místnosti není`);
    }

    const inside = (x: number, y: number, what: string) => {
      if (x < 0 || x > DESIGN_W || y < 0 || y > DESIGN_H) {
        errors.push(`${where(task)}: ${what} je mimo obrazovku (${x}, ${y})`);
      }
    };

    /** Cíle a předměty, které na ně míří (`goal` = id cíle nebo zóny pro danou fázi). */
    const checkTargets = (targets: DropTarget[], items: DragItem[], goal: (i: DragItem) => string | undefined) => {
      // předmět může mířit na cíl, nebo na zónu uvnitř cíle (koš v myčce)
      const targetIds = new Set(targets.flatMap((t) => (t.zones?.length ? t.zones.map((z) => z.id) : [t.id])));
      for (const t of targets) {
        inside(t.x, t.y, `cíl ${t.id}`);
        if (t.w < MIN_TOUCH || t.h < MIN_TOUCH) errors.push(`${where(task)}: cíl ${t.id} je menší než ${MIN_TOUCH} px`);
        for (const z of t.zones ?? []) {
          const inTarget = Math.abs(z.x - t.x) <= t.w / 2 && Math.abs(z.y - t.y) <= t.h / 2;
          if (!inTarget) errors.push(`${where(task)}: zóna ${z.id} leží mimo cíl ${t.id}`);
        }
        if (t.behavior !== undefined && !TARGET_BEHAVIORS.includes(t.behavior)) {
          errors.push(`${where(task)}: cíl ${t.id} má neznámé chování ${t.behavior}`);
        }
        if (t.slots) {
          const into = items.filter((i) => goal(i) === t.id).length;
          if (t.slots.length < into) errors.push(`${where(task)}: cíl ${t.id} má ${t.slots.length} míst pro ${into} předmětů`);
          for (const s of t.slots) {
            if (Math.abs(s.x - t.x) > t.w / 2 || Math.abs(s.y - t.y) > t.h / 2) {
              errors.push(`${where(task)}: místo (${s.x}, ${s.y}) leží mimo cíl ${t.id}`);
            }
            if (s.item !== undefined && !items.some((i) => i.id === s.item && goal(i) === t.id)) {
              errors.push(`${where(task)}: místo pro ${s.item} na cíli ${t.id}, ale takový předmět sem nepatří`);
            }
          }
        }
      }
      const usedTargets = new Set<string>();
      for (const item of items) {
        const g = goal(item);
        if (g === undefined) continue;
        if (!targetIds.has(g)) errors.push(`${where(task)}: předmět ${item.id} míří na neexistující cíl ${g}`);
        usedTargets.add(g);
      }
      for (const id of targetIds) {
        if (!usedTargets.has(id)) errors.push(`${where(task)}: do cíle ${id} nepatří žádný předmět`);
      }
    };

    const checkTool = (tool: ToolDef, what: string) => {
      inside(tool.x, tool.y, what);
      const [ox, oy] = tool.origin ?? [0.5, 0.5];
      if (ox < 0 || ox > 1 || oy < 0 || oy > 1) errors.push(`${where(task)}: origin nástroje musí být v [0, 1]`);
    };

    if (isDragTask(task)) {
      if (task.targets.length === 0) errors.push(`${where(task)}: chybí cíl`);
      if (task.type === 'sort' && task.targets.length < 2) {
        errors.push(`${where(task)}: sort potřebuje aspoň 2 cíle`);
      }
      for (const item of task.items) inside(item.x, item.y, `předmět ${item.id}`);
      checkTargets(task.targets, task.items, (i) => i.target);
      if (task.items.length < 1) errors.push(`${where(task)}: chybí předměty`);
      if (task.type === 'sequence' && task.items.length < 2) errors.push(`${where(task)}: sequence potřebuje aspoň 2 kroky`);
      if (task.type !== 'sequence' && task.items.some((i) => i.step !== undefined)) {
        errors.push(`${where(task)}: step patří jen k úkolu typu sequence`);
      }
      if (task.type === 'count') {
        if (!(task.count && task.count >= 1 && task.count < task.items.length)) {
          errors.push(`${where(task)}: count potřebuje počet menší, než kolik je předmětů (ať je co počítat)`);
        }
        if (task.targets.length !== 1) errors.push(`${where(task)}: count má mít právě jeden cíl`);
      } else if (task.count !== undefined) errors.push(`${where(task)}: count patří jen k úkolu typu count`);
      // druhá fáze: z myčky do skříňky
      if (task.then) {
        if (!task.then.voice?.text) errors.push(`${where(task)}: druhá fáze nemá hlasovou instrukci`);
        if (!task.items.some((i) => i.then)) errors.push(`${where(task)}: do druhé fáze nejde žádný předmět`);
        checkTargets(task.then.targets, task.items, (i) => i.then);
      } else {
        for (const i of task.items) if (i.then) errors.push(`${where(task)}: předmět ${i.id} má then, ale úkol nemá druhou fázi`);
      }
    }

    if (task.type === 'scrub' || task.type === 'cover' || task.type === 'wash') {
      inside(task.object.x, task.object.y, 'objekt');
      if (task.threshold <= 0 || task.threshold > 1) errors.push(`${where(task)}: threshold musí být v (0, 1]`);
      if (task.object.w < MIN_TOUCH || task.object.h < MIN_TOUCH) errors.push(`${where(task)}: objekt je menší než ${MIN_TOUCH} px`);
      if (task.passes !== undefined && (!Number.isInteger(task.passes) || task.passes < 1 || task.passes > 5)) {
        errors.push(`${where(task)}: passes musí být celé číslo 1–5`);
      }
      if (task.tool) checkTool(task.tool, 'nástroj');
    }
    if (task.type === 'wash') {
      if (!task.tool) errors.push(`${where(task)}: wash potřebuje houbičku`);
      const { rinse, dry, store } = task;
      for (const [step, v] of [['rinse', rinse], ['dry', dry], ['store', store]] as const) {
        if (!v?.voice?.text) errors.push(`${where(task)}: krok ${step} nemá hlasovou instrukci`);
      }
      if (rinse) {
        inside(rinse.sink.x, rinse.sink.y, 'dřez');
        inside(rinse.spout.x, rinse.spout.y, 'kohoutek');
        if (rinse.sink.w < MIN_TOUCH || rinse.sink.h < MIN_TOUCH) errors.push(`${where(task)}: dřez je menší než ${MIN_TOUCH} px`);
        if (rinse.spout.y >= rinse.sink.y) errors.push(`${where(task)}: kohoutek má být nad dřezem`);
      }
      if (dry?.tool) checkTool(dry.tool, 'utěrka');
      if (store?.target) {
        const t = store.target;
        inside(t.x, t.y, `cíl ${t.id}`);
        if (t.w < MIN_TOUCH || t.h < MIN_TOUCH) errors.push(`${where(task)}: cíl ${t.id} je menší než ${MIN_TOUCH} px`);
        const slot = t.slots?.[0];
        if (!slot) errors.push(`${where(task)}: háček ${t.id} nemá místo (slots)`);
        else if (Math.abs(slot.x - t.x) > t.w / 2 || Math.abs(slot.y - t.y) > t.h / 2) {
          errors.push(`${where(task)}: místo (${slot.x}, ${slot.y}) leží mimo cíl ${t.id}`);
        }
      }
    }
    if (task.type === 'flatten') {
      inside(task.flap.x, task.flap.y, 'přehyb');
      inside(task.flap.x + task.pull, task.flap.y, 'konec tahu');
      if (task.pull < MIN_TOUCH) errors.push(`${where(task)}: tah na narovnání je kratší než ${MIN_TOUCH} px`);
    }
    if (task.type === 'cover' && !task.tool) errors.push(`${where(task)}: cover potřebuje nástroj`);
    if (task.type === 'hold') {
      if (!(task.ms >= 500 && task.ms <= 15_000)) errors.push(`${where(task)}: ms musí být 500–15000`);
      if (!task.spots?.length) errors.push(`${where(task)}: hold potřebuje aspoň jedno místo (spots)`);
      if (Boolean(task.control) === Boolean(task.tool)) errors.push(`${where(task)}: hold má mít buď control, nebo tool`);
      for (const s of task.spots ?? []) {
        inside(s.x, s.y, `místo ${s.id}`);
        if (s.fill !== 'level' && s.fill !== 'fade' && s.fill !== 'clear' && s.fill !== 'grow') errors.push(`${where(task)}: místo ${s.id} má neznámé plnění ${s.fill}`);
        if (s.fill === 'fade' && !s.done) errors.push(`${where(task)}: místo ${s.id} (fade) potřebuje done`);
        if (s.fill === 'grow' && (!s.done || !s.grow)) errors.push(`${where(task)}: místo ${s.id} (grow) potřebuje done a grow`);
        if (task.tool && (s.w < MIN_TOUCH || s.h < MIN_TOUCH)) errors.push(`${where(task)}: místo ${s.id} je menší než ${MIN_TOUCH} px`);
        if (s.from !== undefined && !(s.from > 0 && s.from <= 1)) errors.push(`${where(task)}: from místa ${s.id} musí být v (0, 1]`);
      }
      if (task.control) {
        inside(task.control.x, task.control.y, 'ovládání');
        if (task.control.w < MIN_TOUCH || task.control.h < MIN_TOUCH) errors.push(`${where(task)}: ovládání je menší než ${MIN_TOUCH} px`);
      }
      if (task.tool) checkTool(task.tool, 'nástroj');
      if (task.stream) inside(task.stream.x, task.stream.y, 'proud vody');
      if (task.hose) {
        if (!task.tool) errors.push(`${where(task)}: hadice potřebuje nástroj (tool)`);
        inside(task.hose.x, task.hose.y, 'naviják hadice');
      }
      if (task.hoseSwitch) {
        if (!task.control) errors.push(`${where(task)}: hadička (hoseSwitch) potřebuje ovládání (control)`);
        if (task.spots.some((s) => !s.valve)) errors.push(`${where(task)}: hadička (hoseSwitch) potřebuje ventilek (valve) u každého místa`);
        inside(task.hoseSwitch.x, task.hoseSwitch.y, 'hadička pumpičky');
      }
      if (task.rub && !task.tool) errors.push(`${where(task)}: ometání (rub) potřebuje nástroj (tool)`);
      if (task.pour === 'spray' && !task.tool) errors.push(`${where(task)}: stříkání (pour spray) potřebuje nástroj (tool)`);
      for (const s of task.spots) {
        if (!s.rideOn) continue;
        const [tid, sid] = s.rideOn.split('.');
        const src = room.tasks.find((t) => t.id === tid);
        const ok = src?.type === 'hold' && src.spots.some((q) => q.id === sid && q.rise);
        if (!ok) errors.push(`${where(task)}: místo ${s.id} jede s ${s.rideOn}, ale takové místo s rise v místnosti není`);
      }
    }
    if ((task.type === 'cover' || task.type === 'scrub') && task.appearAfter) {
      const a = task.appearAfter;
      if (a === task.id || !room.tasks.some((t) => t.id === a)) errors.push(`${where(task)}: appearAfter míří na ${a}, který v místnosti není`);
    }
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
