import type { CapacitorConfig } from '@capacitor/cli';
import app from './app.config.json' with { type: 'json' };

// Android aplikace: hra se přibalí z dist/ (build `npm run build:android`), běží úplně offline.
const config: CapacitorConfig = {
  appId: app.appId,
  appName: app.name,
  webDir: 'dist',
  backgroundColor: '#fff4dc',
  android: {
    // ladění přes chrome://inspect jen v debug buildu
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    // Hra je na celou obrazovku: lišta nahoře i dole se schová (vytáhne se tahem od okraje).
    // Bezpečnou plochu (výřez pro kameru, lišty v rozděleném okně) hlídá Capacitor: novému WebView ji předá
    // jako env(safe-area-inset-*) (viz index.html), starší WebView (do verze 139) odsadí sám.
    SystemBars: { hidden: true, insetsHandling: 'native', initialViewportFitValueHint: 'cover' },
  },
};

export default config;
