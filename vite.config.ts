import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  // Relative base so the build works from any sub-path (e.g. GitHub Pages).
  base: './',
  // The version shown on the title screen, so bug reports can say which one they saw.
  define: { __APP_VERSION__: JSON.stringify(version) },
  // Unit tests only; the end-to-end tests in e2e/ run with Playwright.
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'] },
});
