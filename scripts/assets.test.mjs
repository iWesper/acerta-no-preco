import { describe, expect, it } from 'vitest';
import { checkAssets } from './assets.mjs';

const manifest = '| File | Source | Licence |\n|---|---|---|\n| `public/icon.svg` | Drawn for this project | MIT |\n';

describe('checkAssets', () => {
  it('passes when every asset is listed', () => {
    expect(checkAssets(['src/main.ts', 'public/icon.svg'], manifest)).toEqual([]);
  });
  it('flags an unlisted image or sound', () => {
    expect(checkAssets(['public/icon.svg', 'public/sfx/intro.mp3'], manifest)[0]).toMatch(/intro\.mp3: not listed/);
  });
  it('flags anything committed under public/local/ except its README', () => {
    const problems = checkAssets(['public/icon.svg', 'public/local/README.md', 'public/local/notes.txt'], manifest);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/must never be committed/);
  });
  it('flags a listed file that no longer exists', () => {
    expect(checkAssets([], manifest)[0]).toMatch(/not in the repository/);
  });
});
