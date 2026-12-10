#!/usr/bin/env node
/**
 * Used by the Release workflow. Checks that package.json and CHANGELOG.md agree
 * on the version being released, then prints the version and writes its notes.
 *
 *   node scripts/release-notes.mjs <notes-file>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseVersion, sectionBody } from './release.mjs';

const { version, homepage } = JSON.parse(readFileSync('package.json', 'utf8'));
parseVersion(version);
const notes = sectionBody(readFileSync('CHANGELOG.md', 'utf8'), version);

if (!notes) {
  console.error(`✗ CHANGELOG.md has no notes for ${version}. Run "pnpm release:prepare ${version}" in a PR first.`);
  process.exit(1);
}
const play = homepage ? `\n\n---\n\n▶ **[Play it now](${homepage})**, or download this release and run it yourself (see the README).` : '';
writeFileSync(process.argv[2] ?? 'release-notes.md', `${notes}${play}\n`);
console.log(version);
