import type { HouseDef } from '../data/types';

/** Uložený postup. Při změně struktury zvyš `version` a doplň migraci v `parseProgress`. */
export interface Progress {
  version: 1;
  completedRooms: string[];
  stickers: string[];
  /** Kolikrát byla místnost dokončena (pro budoucí statistiky / rodičovskou část). */
  plays: Record<string, number>;
  settings: {
    musicVolume: number;
    voiceVolume: number;
    sfxVolume: number;
  };
}

export const STORAGE_KEY = 'pomocnicek.progress.v1';

export function defaultProgress(): Progress {
  return {
    version: 1,
    completedRooms: [],
    stickers: [],
    plays: {},
    settings: { musicVolume: 0.6, voiceVolume: 1, sfxVolume: 0.8 },
  };
}

/** Bezpečné načtení – poškozená nebo cizí data nikdy neshodí hru, jen začne znovu. */
export function parseProgress(raw: string | null): Progress {
  const base = defaultProgress();
  if (!raw) return base;
  try {
    const data = JSON.parse(raw) as Partial<Progress>;
    if (!data || data.version !== 1) return base;
    const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    return {
      version: 1,
      completedRooms: strings(data.completedRooms),
      stickers: strings(data.stickers),
      plays: typeof data.plays === 'object' && data.plays ? { ...data.plays } : {},
      settings: { ...base.settings, ...(data.settings ?? {}) },
    };
  } catch {
    return base;
  }
}

/** Úložiště je injektované kvůli testům (a případně jinému backendu později). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function loadProgress(storage: KeyValueStorage): Progress {
  try {
    return parseProgress(storage.getItem(STORAGE_KEY));
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(storage: KeyValueStorage, progress: Progress): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // plné úložiště / privátní režim – hra jede dál, jen se neuloží
  }
}

/** Je co mazat? (nabídka „začít od začátku“) */
export function hasProgress(progress: Progress): boolean {
  return progress.completedRooms.length > 0 || progress.stickers.length > 0;
}

export function resetProgress(storage: KeyValueStorage): Progress {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  return defaultProgress();
}

/** Čistá funkce: vrátí nový postup po dokončení místnosti. */
export function completeRoom(progress: Progress, roomId: string, stickerId: string): Progress {
  return {
    ...progress,
    completedRooms: progress.completedRooms.includes(roomId)
      ? progress.completedRooms
      : [...progress.completedRooms, roomId],
    stickers: progress.stickers.includes(stickerId) ? progress.stickers : [...progress.stickers, stickerId],
    plays: { ...progress.plays, [roomId]: (progress.plays[roomId] ?? 0) + 1 },
  };
}

export function isUnlocked(house: HouseDef, progress: Progress, roomId: string): boolean {
  const room = house.rooms.find((r) => r.id === roomId);
  if (!room) return false;
  return room.unlockAfter === null || progress.completedRooms.includes(room.unlockAfter);
}
