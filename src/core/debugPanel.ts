import type Phaser from 'phaser';
import { state } from './state';
import { voiceLog, voiceStatus } from './audio';
import type { RoomScene } from '../scenes/RoomScene';

/** HTML panel přes hru (jen s ?debug v URL). Pro rodiče / vývojáře, ne pro dítě. */
export function mountDebugPanel(game: Phaser.Game): void {
  const panel = document.createElement('div');
  panel.id = 'debug-panel';
  const room = () => (game.scene.isActive('Room') ? (game.scene.getScene('Room') as RoomScene) : null);

  const buttons: [string, () => void][] = [
    ['Reset postupu', () => { state.reset(); game.scene.getScenes(true).forEach((s) => s.scene.start('Map')); }],
    ['Odemknout vše', () => { state.unlockAll = !state.unlockAll; if (game.scene.isActive('Map')) game.scene.getScene('Map').scene.restart(); }],
    ['Splnit místnost', () => room()?.debugCompleteAll()],
    ['Nápověda hned', () => room()?.showHint()],
    ['Restart místnosti', () => room()?.scene.restart()],
    ['Mapa', () => game.scene.getScenes(true).forEach((s) => s.scene.start('Map'))],
  ];
  for (const [label, fn] of buttons) {
    const b = document.createElement('button');
    b.textContent = label;
    b.addEventListener('click', fn);
    panel.appendChild(b);
  }
  const info = document.createElement('div');
  info.style.width = '100%';
  info.style.opacity = '0.8';
  panel.appendChild(info);
  const voice = document.createElement('div');
  voice.style.width = '100%';
  voice.style.opacity = '0.8';
  panel.appendChild(voice);
  setInterval(() => {
    const p = state.progress;
    info.textContent = `🔊 ${voiceLog.at(-1) ?? '–'} | hotovo: ${p.completedRooms.join(', ') || '–'}${state.unlockAll ? ' | vše odemčeno' : ''}`;
    voice.textContent = `🎙️ ${voiceStatus()}`;
  }, 500);
  document.body.appendChild(panel);
}
