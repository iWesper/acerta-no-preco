import { describe, expect, it } from 'vitest';
import { cutRelease, isNewer, parseVersion, sectionBody } from './release.mjs';

const repoUrl = 'https://github.com/example/game';
const base = `# Changelog

## [Unreleased]

### Added
- Something new.

## [1.0.0] - 2026-01-01

### Added
- First release.

[Unreleased]: ${repoUrl}/compare/v1.0.0...HEAD
[1.0.0]: ${repoUrl}/releases/tag/v1.0.0
`;

describe('versions', () => {
  it('accepts plain semver only', () => {
    expect(parseVersion('1.20.3')).toEqual([1, 20, 3]);
    expect(() => parseVersion('1.2')).toThrow();
    expect(() => parseVersion('01.2.3')).toThrow();
  });
  it('compares numerically, not as text', () => {
    expect(isNewer('1.10.0', '1.9.0')).toBe(true);
    expect(isNewer('1.0.0', '1.0.0')).toBe(false);
    expect(isNewer('0.9.9', '1.0.0')).toBe(false);
  });
});

describe('cutRelease', () => {
  const next = cutRelease(base, { version: '1.1.0', previous: '1.0.0', date: '2026-02-02', repoUrl });

  it('moves the unreleased notes under the new version', () => {
    expect(sectionBody(next, 'Unreleased')).toBe('');
    expect(sectionBody(next, '1.1.0')).toBe('### Added\n- Something new.');
    expect(next).toContain('## [1.1.0] - 2026-02-02');
    expect(sectionBody(next, '1.0.0')).toBe('### Added\n- First release.');
  });
  it('updates the comparison links', () => {
    expect(next).toContain(`[Unreleased]: ${repoUrl}/compare/v1.1.0...HEAD`);
    expect(next).toContain(`[1.1.0]: ${repoUrl}/compare/v1.0.0...v1.1.0`);
    expect(next).toContain(`[1.0.0]: ${repoUrl}/releases/tag/v1.0.0`);
  });
  it('refuses an empty release or a version that already exists', () => {
    expect(() => cutRelease(next, { version: '1.2.0', previous: '1.1.0', date: 'x', repoUrl })).toThrow(/Nothing to release/);
    expect(() => cutRelease(base, { version: '1.0.0', previous: '1.0.0', date: 'x', repoUrl })).toThrow(/already/);
  });
  it('handles the very first release', () => {
    const first = cutRelease('# Changelog\n\n## [Unreleased]\n\n- Hello.\n', { version: '1.0.0', previous: undefined, date: 'd', repoUrl });
    expect(sectionBody(first, '1.0.0')).toBe('- Hello.');
    expect(first).toContain(`[1.0.0]: ${repoUrl}/releases/tag/v1.0.0`);
  });
});
