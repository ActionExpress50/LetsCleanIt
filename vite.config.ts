/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';
import { resolve } from 'node:path';
import app from './app.config.json' with { type: 'json' };

/**
 * Doplní jméno hry (a kontakt) z app.config.json do HTML stránek: %APP_NAME%, %APP_CONTACT%.
 * Jméno se tak mění na jediném místě.
 */
function appInfoHtml(): Plugin {
  const repo = 'https://github.com/ActionExpress50/LetsCleanIt';
  const contact = app.contactEmail
    ? `<a href="mailto:${app.contactEmail}">${app.contactEmail}</a>`
    : `<a href="${repo}/issues">${repo}/issues</a>`;
  return {
    name: 'app-info-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replaceAll('%APP_NAME%', app.name).replaceAll('%APP_CONTACT%', contact),
    },
  };
}

// BASE_PATH nastavuje CI pro GitHub Pages (např. "/LetsCleanIt/"). Lokálně "/".
const base = process.env.BASE_PATH ?? '/';

export default defineConfig(({ mode }) => ({
  base,
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000, // Phaser je velký, to je v pořádku
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        // zásady ochrany soukromí pro Google Play (na Pages: …/LetsCleanIt/privacy.html)
        privacy: resolve(import.meta.dirname, 'privacy.html'),
      },
    },
  },
  plugins: [
    appInfoHtml(),
    VitePWA({
      // Android aplikace (`--mode android`) má hru přibalenou, service worker nepotřebuje.
      disable: mode === 'android',
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.svg'],
      manifest: {
        name: app.name,
        short_name: app.shortName,
        description: app.description,
        lang: 'cs',
        start_url: base,
        scope: base,
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#fff4dc',
        theme_color: '#ffb347',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Phaser bundle má ~1.5 MB, default limit je 2 MB – pojistka.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,mp3,ogg,json,webmanifest}'],
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
}));
