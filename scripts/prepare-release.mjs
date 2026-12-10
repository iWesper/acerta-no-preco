#!/usr/bin/env node
/**
 * Step 1 of a release (see CONTRIBUTING.md → Releases).
 *
 *   pnpm release:prepare 1.2.0
 *
 * Sets the version in package.json and moves the Unreleased notes in
 * CHANGELOG.md under a new heading with today's date. Commit the result in a
 * "Release v1.2.0" pull request; once it is merged, run the Release workflow.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { cutRelease, isNewer, parseVersion } from './release.mjs';

const version = process.argv[2]?.replace(/^v/, '');
if (!version) {
  console.error('Usage: pnpm release:prepare <version>   e.g. pnpm release:prepare 1.2.0');
  process.exit(1);
}

try {
  parseVersion(version);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const released = /^## \[(\d+\.\d+\.\d+)\]/m.exec(readFileSync('CHANGELOG.md', 'utf8'))?.[1];
  if (released && !isNewer(version, released)) throw new Error(`${version} is not newer than the last release, ${released}.`);

  const repoUrl = String(pkg.repository?.url ?? pkg.repository).replace(/^git\+/, '').replace(/\.git$/, '');
  const date = new Date().toISOString().slice(0, 10);
  const changelog = cutRelease(readFileSync('CHANGELOG.md', 'utf8'), { version, previous: released, date, repoUrl });

  writeFileSync('CHANGELOG.md', changelog);
  writeFileSync('package.json', `${JSON.stringify({ ...pkg, version }, null, 2)}\n`);
  console.log(`Prepared v${version}. Next: commit, open a "Release v${version}" PR, merge it, then run the Release workflow.`);
} catch (error) {
  console.error(`✗ ${error.message}`);
  process.exit(1);
}
