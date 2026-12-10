#!/usr/bin/env node
// Usage: pnpm check:assets   (see ASSETS.md and scripts/assets.mjs)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { checkAssets } from './assets.mjs';

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const problems = checkAssets(files, readFileSync('ASSETS.md', 'utf8'));

if (problems.length) {
  console.error(`Asset check failed:\n${problems.map((p) => `  ✗ ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('Asset check passed: every committed asset is listed in ASSETS.md.');
