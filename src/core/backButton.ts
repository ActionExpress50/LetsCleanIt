import type Phaser from 'phaser';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

/** Co udělá systémové tlačítko / gesto Zpět na Androidu. */
export type BackAction = 'exit' | 'closeFinale' | 'ignore';

/**
 * Rozhodnutí podle toho, kde hra právě je:
 * - v místnosti nic (dítě Zpět snadno spustí tahem od okraje při přetahování věcí a nechceme ho vyhodit),
 * - na mapě s otevřenou oslavou oslavu zavře,
 * - na úvodu a na mapě hru zavře, jak je na Androidu zvykem (postup je uložený).
 */
export function backAction(activeScenes: readonly string[], finaleOpen: boolean): BackAction {
  if (activeScenes.includes('Room')) return 'ignore';
  if (activeScenes.includes('Map')) return finaleOpen ? 'closeFinale' : 'exit';
  if (activeScenes.includes('Title')) return 'exit';
  return 'ignore';
}

/** Scéna mapy, jak ji vidí obsluha Zpět (aby tu nebyl import celé MapScene). */
interface MapLike {
  isFinaleOpen(): boolean;
  closeFinale(): void;
}

/** Jen v Android aplikaci: Zpět se řídí podle `backAction`. Na webu nedělá nic. */
export function setupBackButton(game: Phaser.Game): void {
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener('backButton', () => {
    const active = game.scene.getScenes(true);
    const map = active.find((s) => s.scene.key === 'Map') as unknown as MapLike | undefined;
    const action = backAction(
      active.map((s) => s.scene.key),
      map?.isFinaleOpen() ?? false,
    );
    if (action === 'exit') void App.exitApp();
    else if (action === 'closeFinale') map?.closeFinale();
  });
}
