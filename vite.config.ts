import { readFileSync } from 'node:fs';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  // Relative base so the build works from any sub-path (e.g. GitHub Pages).
  base: './',
  // The version shown on the title screen, so bug reports can say which one they saw.
  define: { __APP_VERSION__: JSON.stringify(version) },
  // Unit tests only; the end-to-end tests in e2e/ run with Playwright.
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'] },
  plugins: [
    VitePWA({
      // Never swap versions in the middle of a show: an update waits for a click on the title screen.
      registerType: 'prompt',
      manifest: {
        name: 'Acerta no Preço!',
        short_name: 'Acerta no Preço!',
        description: 'Um concurso de adivinhar preços para projetar no palco.',
        lang: 'pt-PT',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#030a33',
        theme_color: '#0c2a9c',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The whole game, plus any logo, sounds or prize photos in public/local/ on a local build.
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,ico,woff2,woff,mp3,ogg,wav,m4a}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
});
