/**
 * Asset guard. Every image, sound, video, font or 3D model committed to the
 * repository must be listed in ASSETS.md with where it came from and its
 * licence. This keeps third-party material (TV logos, show audio, product
 * photos) from slipping into a public repo by accident.
 */

export const BINARY = /\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|mp3|wav|ogg|oga|m4a|aac|flac|mp4|webm|mov|woff2?|ttf|otf|glb|gltf|fbx|obj)$/i;

/** Paths listed in ASSETS.md: the first cell of each table row, in backticks. */
export function listedAssets(manifest) {
  const listed = new Set();
  for (const line of manifest.split('\n')) {
    const match = /^\|\s*`([^`]+)`\s*\|/.exec(line);
    if (match) listed.add(match[1]);
  }
  return listed;
}

/** Returns a list of human-readable problems; empty means everything is accounted for. */
export function checkAssets(trackedFiles, manifest) {
  const problems = [];
  const listed = listedAssets(manifest);
  const tracked = new Set(trackedFiles);

  for (const file of trackedFiles) {
    if (file.startsWith('public/local/') && file !== 'public/local/README.md') {
      problems.push(`${file}: public/local/ is for your own event's files and must never be committed.`);
    } else if (BINARY.test(file) && !listed.has(file)) {
      problems.push(`${file}: not listed in ASSETS.md. Add a row saying where it came from and its licence.`);
    }
  }
  for (const file of listed) {
    if (!tracked.has(file)) problems.push(`ASSETS.md lists ${file}, but that file is not in the repository.`);
  }
  return problems;
}
