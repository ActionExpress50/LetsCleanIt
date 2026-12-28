import { HOUSE } from '../data/rooms';
import { setVolumes } from './audio';
import { completeRoom, hasProgress, isUnlocked, loadProgress, resetProgress, saveProgress, type Progress } from './progress';

/** Jediné místo, které drží postup v paměti a ukládá ho do localStorage. */
class GameState {
  progress: Progress = loadProgress(localStorage);
  /** Ladicí přepínač: všechno odemčeno (neukládá se). */
  unlockAll = false;

  constructor() {
    setVolumes(this.progress.settings);
  }

  isUnlocked(roomId: string): boolean {
    return this.unlockAll || isUnlocked(HOUSE, this.progress, roomId);
  }

  isCompleted(roomId: string): boolean {
    return this.progress.completedRooms.includes(roomId);
  }

  completeRoom(roomId: string, stickerId: string): void {
    this.progress = completeRoom(this.progress, roomId, stickerId);
    saveProgress(localStorage, this.progress);
  }

  hasProgress(): boolean {
    return hasProgress(this.progress);
  }

  reset(): void {
    this.progress = resetProgress(localStorage);
    setVolumes(this.progress.settings);
  }
}

export const state = new GameState();
