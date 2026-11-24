import { describe, expect, it } from 'vitest';
import {
  completeRoom,
  defaultProgress,
  isUnlocked,
  loadProgress,
  parseProgress,
  saveProgress,
  STORAGE_KEY,
  type KeyValueStorage,
} from '../../src/core/progress';
import { HOUSE } from '../../src/data/rooms';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('progress', () => {
  it('začíná prázdný', () => {
    expect(loadProgress(memoryStorage())).toEqual(defaultProgress());
  });

  it('přežije uložení a znovunačtení (zavření aplikace)', () => {
    const s = memoryStorage();
    saveProgress(s, completeRoom(defaultProgress(), 'kitchen', 'sticker_kitchen'));
    const loaded = loadProgress(s);
    expect(loaded.completedRooms).toEqual(['kitchen']);
    expect(loaded.stickers).toEqual(['sticker_kitchen']);
    expect(loaded.plays.kitchen).toBe(1);
  });

  it('opakované dokončení nepřidá duplicitní samolepku, ale počítá hraní', () => {
    let p = completeRoom(defaultProgress(), 'kitchen', 'sticker_kitchen');
    p = completeRoom(p, 'kitchen', 'sticker_kitchen');
    expect(p.stickers).toEqual(['sticker_kitchen']);
    expect(p.plays.kitchen).toBe(2);
  });

  it('poškozená data nespadnou, jen začnou znovu', () => {
    expect(parseProgress('{nesmysl')).toEqual(defaultProgress());
    expect(parseProgress(JSON.stringify({ version: 99 }))).toEqual(defaultProgress());
    expect(parseProgress(JSON.stringify({ version: 1, stickers: [1, 'a'] })).stickers).toEqual(['a']);
  });

  it('nefunkční úložiště nespadne', () => {
    const broken: KeyValueStorage = {
      getItem: () => { throw new Error('x'); },
      setItem: () => { throw new Error('x'); },
      removeItem: () => { throw new Error('x'); },
    };
    expect(loadProgress(broken)).toEqual(defaultProgress());
    expect(() => saveProgress(broken, defaultProgress())).not.toThrow();
  });

  it('odemykání: kuchyň hned, obývák až po kuchyni', () => {
    const p = defaultProgress();
    expect(isUnlocked(HOUSE, p, 'kitchen')).toBe(true);
    expect(isUnlocked(HOUSE, p, 'livingroom')).toBe(false);
    expect(isUnlocked(HOUSE, completeRoom(p, 'kitchen', 'sticker_kitchen'), 'livingroom')).toBe(true);
    expect(isUnlocked(HOUSE, p, 'neexistuje')).toBe(false);
  });

  it('ukládá pod stabilním klíčem', () => {
    const s = memoryStorage();
    saveProgress(s, defaultProgress());
    expect([...s.data.keys()]).toEqual([STORAGE_KEY]);
  });
});
