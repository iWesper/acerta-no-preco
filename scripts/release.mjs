/**
 * Pure helpers behind `pnpm release:prepare` and the Release workflow.
 * The changelog follows https://keepachangelog.com/en/1.1.0/.
 */

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function parseVersion(version) {
  const match = SEMVER.exec(version);
  if (!match) throw new Error(`"${version}" is not a version like 1.2.3.`);
  return match.slice(1).map(Number);
}

export function isNewer(next, current) {
  const a = parseVersion(next);
  const b = parseVersion(current);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** Lines of the changelog section for one version ("Unreleased" or "1.2.3"), without its heading. */
export function sectionBody(changelog, version) {
  const lines = changelog.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (start === -1) return null;
  let end = lines.findIndex((l, i) => i > start && (l.startsWith('## ') || /^\[[^\]]+\]: /.test(l)));
  if (end === -1) end = lines.length;
  return lines.slice(start + 1, end).join('\n').trim();
}

/**
 * Moves everything under "Unreleased" into a new version section and fixes the
 * comparison links at the bottom. Throws if there is nothing to release.
 */
export function cutRelease(changelog, { version, previous, date, repoUrl }) {
  if (sectionBody(changelog, version) !== null) throw new Error(`CHANGELOG.md already has a ${version} section.`);
  const unreleased = sectionBody(changelog, 'Unreleased');
  if (unreleased === null) throw new Error('CHANGELOG.md has no "## [Unreleased]" section.');
  if (!/^- /m.test(unreleased)) throw new Error('Nothing to release: the Unreleased section has no entries.');

  let out = changelog.replace(/^## \[Unreleased\][^\n]*\n[\s\S]*?(?=^## |^\[[^\]]+\]: |(?![\s\S]))/m,
    `## [Unreleased]\n\n## [${version}] - ${date}\n\n${unreleased}\n\n`);

  const links = [
    `[Unreleased]: ${repoUrl}/compare/v${version}...HEAD`,
    previous
      ? `[${version}]: ${repoUrl}/compare/v${previous}...v${version}`
      : `[${version}]: ${repoUrl}/releases/tag/v${version}`,
  ];
  out = out.replace(/^\[Unreleased\]: .*$/m, links.join('\n'));
  if (!out.includes(links[0])) out = `${out.trimEnd()}\n\n${links.join('\n')}\n`;
  return out;
}
