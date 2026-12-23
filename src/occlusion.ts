/**
 * Shade worked out once, when a model is built, so it costs nothing while the show runs:
 * how hidden each vertex is from the light around it, and the shadow on the pedestal.
 * Plain arrays in and out, no WebGL.
 */

type Visit = (x: number, y: number, z: number) => void;

/** Visits points spread over every triangle, no further than `step` apart. */
function walk(pos: ArrayLike<number>, index: ArrayLike<number>, step: number, visit: Visit): void {
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const [ax, ay, az] = [pos[a], pos[a + 1], pos[a + 2]];
    const [ux, uy, uz] = [pos[b] - ax, pos[b + 1] - ay, pos[b + 2] - az];
    const [vx, vy, vz] = [pos[c] - ax, pos[c + 1] - ay, pos[c + 2] - az];
    const longest = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz));
    const n = Math.max(1, Math.ceil(longest / step));
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n - i; j++) {
        const [u, v] = [i / n, j / n];
        visit(ax + ux * u + vx * v, ay + uy * u + vy * v, az + uz * u + vz * v);
      }
    }
  }
}

/** Directions spread evenly over a sphere. */
const DIRECTIONS = Array.from({ length: 26 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 26;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r] as const;
});

/**
 * How open each vertex is, from 0 (shut in) to 1 (in the open). The model is turned into
 * a coarse grid of filled cells, and each vertex looks around it for filled ones.
 */
export function openness(pos: ArrayLike<number>, normal: ArrayLike<number>, index: ArrayLike<number>, cells = 40): Float32Array {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3], pos[i]);
    hi[i % 3] = Math.max(hi[i % 3], pos[i]);
  }
  const cell = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-6) / cells;
  const n = [0, 1, 2].map((k) => Math.floor((hi[k] - lo[k]) / cell) + 1);
  const grid = new Uint8Array(n[0] * n[1] * n[2]);
  walk(pos, index, cell * 0.8, (x, y, z) => {
    const i = Math.min(n[0] - 1, Math.floor((x - lo[0]) / cell));
    const j = Math.min(n[1] - 1, Math.floor((y - lo[1]) / cell));
    const k = Math.min(n[2] - 1, Math.floor((z - lo[2]) / cell));
    grid[(k * n[1] + j) * n[0] + i] = 1;
  });
  const REACH = 6;
  const out = new Float32Array(pos.length / 3);
  for (let v = 0; v < out.length; v++) {
    const [nx, ny, nz] = [normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]];
    // Start clear of the vertex's own surface.
    const x = (pos[v * 3] - lo[0]) / cell + nx * 2.2;
    const y = (pos[v * 3 + 1] - lo[1]) / cell + ny * 2.2;
    const z = (pos[v * 3 + 2] - lo[2]) / cell + nz * 2.2;
    let total = 0;
    let hidden = 0;
    for (const [dx, dy, dz] of DIRECTIONS) {
      const w = nx * dx + ny * dy + nz * dz;
      if (w < 0.2) continue;
      total += w;
      for (let s = 0.5; s < REACH; s++) {
        const i = Math.floor(x + dx * s);
        const j = Math.floor(y + dy * s);
        const k = Math.floor(z + dz * s);
        if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) break;
        if (grid[(k * n[1] + j) * n[0] + i]) {
          hidden += w * (1 - s / (REACH + 1));
          break;
        }
      }
    }
    out[v] = total ? 1 - 0.75 * (hidden / total) : 1;
  }
  return out;
}

/**
 * The shadow on the ground (y = 0) under a model: an n × n map of how dark each spot is,
 * covering ±extent. Parts close to the ground cast the darkest shade.
 */
export function footprint(pos: ArrayLike<number>, index: ArrayLike<number>, n: number, extent: number): Uint8Array<ArrayBuffer> {
  const low = new Float32Array(n * n).fill(Infinity);
  const cell = (extent * 2) / n;
  walk(pos, index, cell * 0.8, (x, y, z) => {
    const i = Math.floor((x + extent) / cell);
    const j = Math.floor((extent - z) / cell);
    if (i < 0 || j < 0 || i >= n || j >= n) return;
    low[j * n + i] = Math.min(low[j * n + i], Math.max(0, y));
  });
  let dark = low.map((h) => (h === Infinity ? 0 : Math.exp(-h * 1.5)));
  // A few passes of a small blur make a soft edge.
  for (let pass = 0; pass < 3; pass++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      dark = dark.map((_, at) => {
        const [x, y] = [at % n, Math.floor(at / n)];
        let sum = 0;
        for (let k = -2; k <= 2; k++) {
          const [i, j] = [x + dx * k, y + dy * k];
          if (i >= 0 && j >= 0 && i < n && j < n) sum += dark[j * n + i];
        }
        return sum / 5;
      });
    }
  }
  return Uint8Array.from(dark, (d) => Math.round(Math.min(1, d) * 0.8 * 255));
}
