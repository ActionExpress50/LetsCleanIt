import Phaser from 'phaser';

/**
 * Živá dekorace čeká, až je v místnosti hotový nějaký úkol (`quiet` = obnovení uklizené místnosti).
 * Scéna místnosti je jen jedna a její události přežijí odchod z místnosti, proto se tu posluchač
 * při odchodu vždycky odhlásí. Jinak by při dalším průchodu sáhl na zničené objekty, a chyba uvnitř
 * herní smyčky hru úplně zastaví.
 */
export function onTaskDone(scene: Phaser.Scene, handler: (id: string, quiet: boolean) => void): void {
  scene.events.on('task-done', handler);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off('task-done', handler));
}
