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
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // The prizes and the wheel are drawn with WebGL. With no GPU, WebGL runs on Chromium's software
    // renderer (SwiftShader) and the page is composited on the CPU, which is much faster on CI runners.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing'] },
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
