import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { MapScene } from './scenes/MapScene';
import { RoomScene } from './scenes/RoomScene';
import { DESIGN_H, DESIGN_W } from './core/validate';
import { config } from './core/config';
import { mountDebugPanel } from './core/debugPanel';
import { state } from './core/state';
import { sampleStats, voiceLog, voiceStats } from './core/audio';
import { setupBackButton } from './core/backButton';
import { keepFitted } from './core/fitScreen';

const RENDERERS = { canvas: Phaser.CANVAS, webgl: Phaser.WEBGL, auto: Phaser.AUTO } as const;

const game = new Phaser.Game({
  // Proč canvas a ne WebGL: viz RendererChoice v core/config.ts.
  type: RENDERERS[config.renderer],
  parent: 'game',
  backgroundColor: '#fff4dc',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: DESIGN_W,
    height: DESIGN_H,
  },
  input: { activePointers: 2 },
  render: { antialias: true },
  scene: [BootScene, TitleScene, MapScene, RoomScene],
});

// Otočení tabletu a změna velikosti okna: hra se vždy vejde celá (viz core/fitScreen.ts).
keepFitted(game, document.getElementById('game')!);

if (config.debug) mountDebugPanel(game);

// Android: Zpět na úvodu / mapě hru zavře, v místnosti nic neudělá (viz core/backButton.ts).
setupBackButton(game);

// Háček pro e2e testy a ladění z konzole prohlížeče.
declare global {
  interface Window {
    __pomocnicek?: { game: Phaser.Game; state: typeof state; voiceLog: string[]; voiceStats: typeof voiceStats; sampleStats: typeof sampleStats };
  }
}
window.__pomocnicek = { game, state, voiceLog, voiceStats, sampleStats };

// Offline režim: service worker se zaregistruje a sám se aktualizuje.
if (import.meta.env.PROD) registerSW({ immediate: true });
