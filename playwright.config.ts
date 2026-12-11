import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const CI = Boolean(process.env.CI);

/**
 * End-to-end tests against the production build, the same files Vercel serves.
 * Locally: `pnpm test:e2e` builds first. In CI the build step has already run.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  // On CI the 3D stage is drawn in software. Two pages drawing at once left each one waiting
  // up to 15 s for a frame, so tests failed on timing alone; one at a time is steadier.
  workers: CI ? 1 : undefined,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The game follows the browser's language; the tests are written against the Portuguese text.
    locale: 'pt-PT',
    // A first visit opens the setup guide; the game tests start as a returning visitor.
    storageState: { cookies: [], origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: 'acerta-no-preco:welcomed', value: '1' }] }] },
    // The offline cache is tested on its own (e2e/offline.spec.ts); elsewhere it would only slow tests down.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // The prizes and the wheel are drawn with WebGL; headless Chromium needs its software renderer.
    // (Compositing on the CPU instead, as the bingo does, crashed the phone run on CI runners.)
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
    { name: 'reduced-motion', grep: /@core/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' } },
    { name: 'phone', grep: /@core/, use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `${CI ? '' : 'pnpm build && '}pnpm exec vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !CI,
  },
});
