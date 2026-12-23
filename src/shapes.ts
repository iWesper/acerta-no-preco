import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Look } from './materials';
import { openness } from './occlusion';

/** The parts models are put together from, and the step that melts them into a few meshes. */

export type Vec = [number, number, number];

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const looks = new WeakMap<THREE.Mesh, Look>();

/** A part: a shape with a look, at a place. */
export function part(geo: THREE.BufferGeometry, look: Look, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, look.material);
  m.position.set(x, y, z);
  looks.set(m, look);
  return m;
}

/** A box with softened edges, so they catch the light. */
export const box = (w: number, h: number, d: number, r = 0.03, segments = 2): THREE.BufferGeometry =>
  new RoundedBoxGeometry(w, h, d, segments, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

export const ball = (r: number, detail = 20): THREE.BufferGeometry => new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7));

/** A shape turned on a lathe, from [radius, height] points joined by a smooth curve. */
export function turned(points: [number, number][], around = 48, along = 48): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([r, y]) => v3(r, y, 0)), false, 'centripetal');
  return new THREE.LatheGeometry(curve.getPoints(along).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), around);
}

export const tube = (points: THREE.Vector3[], r: number, segments: number, closed = false, sides = 8): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), segments, r, sides, closed);

/** The direction a surface faces at a point, not yet of length 1. */
function normalAt(at: (u: number, v: number) => Vec, u: number, v: number): THREE.Vector3 {
  const e = 1e-3;
  const du = v3(...at(u + e, v)).sub(v3(...at(u - e, v)));
  const dv = v3(...at(u, v + e)).sub(v3(...at(u, v - e)));
  return du.cross(dv);
}

/**
 * A surface from a function of two numbers from 0 to 1. Its front faces the side from
 * which u runs right as v runs up; `flip` turns it round.
 */
export function sheet(nu: number, nv: number, at: (u: number, v: number) => Vec, flip = false, uvAt?: (u: number, v: number) => [number, number]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const sign = flip ? -1 : 1;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const [u, v] = [i / nu, j / nv];
      pos.push(...at(u, v));
      uvs.push(...(uvAt?.(u, v) ?? [u, v]));
      const n = normalAt(at, u, v);
      // Where the surface closes to a point it has no direction of its own: take it from just beside.
      if (n.lengthSq() < 1e-14) n.copy(normalAt(at, u, Math.min(0.97, Math.max(0.03, v))));
      n.multiplyScalar(sign).normalize();
      nor.push(n.x, n.y, n.z);
    }
  }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * w + i;
      if (flip) index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      else index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

/** A ribbon that follows a path, seen from both sides. `across` is the direction of its width. */
export function ribbon(path: (t: number) => THREE.Vector3, across: THREE.Vector3, width: (t: number) => number, n = 28): THREE.BufferGeometry[] {
  const at = (u: number, v: number): Vec => {
    const p = path(u).addScaledVector(across, (v - 0.5) * width(u));
    return [p.x, p.y, p.z];
  };
  return [sheet(n, 2, at), sheet(n, 2, at, true)];
}

/** Repeats a picture over a shape. */
export function tile(geo: THREE.BufferGeometry, u: number, v: number): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  return geo;
}

/** Smooths a shape's gentle bends and keeps its sharp corners. */
export const soft = (geo: THREE.BufferGeometry, crease = 0.7): THREE.BufferGeometry => toCreasedNormals(geo, crease);

/** A flat outline given thickness, with a softened edge. */
export const slab = (shape: THREE.Shape, depth: number, bevel = 0.02, curve = 12): THREE.BufferGeometry =>
  soft(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve }), 0.35);

/** One part's geometry, ready to be joined to others: placed, and carrying its look. */
function placed(mesh: THREE.Mesh, look: Look): THREE.BufferGeometry {
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, src.getAttribute(name).clone());
  const count = g.getAttribute('position').count;
  g.setIndex(src.index ? Array.from(src.index.array) : Array.from({ length: count }, (_, i) => i));
  g.applyMatrix4(mesh.matrixWorld);
  const tint = new Float32Array(count * 3);
  const surface = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    look.color.toArray(tint, i * 3);
    surface.set([look.roughness, look.metalness, look.glow, look.unshaded ? 0 : 1], i * 4);
  }
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  g.setAttribute('surface', new THREE.BufferAttribute(surface, 4));
  return g;
}

export interface Melted {
  group: THREE.Group;
  /** Every triangle of the model, for its shadow. */
  positions: Float32Array;
  index: number[];
}

/**
 * Melts a model into one mesh per material, so a hundred parts are drawn in one go, and
 * works out the shade in its nooks. `fit` can resize the model first, from its bounds.
 */
export function melt(parts: THREE.Object3D, fit?: (box: THREE.Box3) => THREE.Matrix4): Melted {
  parts.updateMatrixWorld(true);
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  parts.traverse((o) => {
    const look = o instanceof THREE.Mesh ? looks.get(o) : undefined;
    if (!look) return;
    const list = byMaterial.get(look.material) ?? [];
    list.push(placed(o as THREE.Mesh, look));
    byMaterial.set(look.material, list);
  });
  const merged = [...byMaterial].map(([material, list]) => [material, mergeGeometries(list)] as const);
  if (fit) {
    const bounds = new THREE.Box3();
    for (const [, g] of merged) bounds.union(new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute));
    const m = fit(bounds);
    for (const [, g] of merged) g.applyMatrix4(m);
  }

  const positions = new Float32Array(merged.reduce((n, [, g]) => n + g.getAttribute('position').array.length, 0));
  const normals = new Float32Array(positions.length);
  const index: number[] = [];
  let at = 0;
  for (const [, g] of merged) {
    positions.set(g.getAttribute('position').array, at);
    normals.set(g.getAttribute('normal').array, at);
    for (const i of g.index!.array) index.push(i + at / 3);
    at += g.getAttribute('position').array.length;
  }
  const open = openness(positions, normals, index);
  let from = 0;
  const group = new THREE.Group();
  for (const [material, g] of merged) {
    const surface = g.getAttribute('surface');
    // Until here the last number says whether the part takes any shade.
    for (let i = 0; i < surface.count; i++) surface.setW(i, surface.getW(i) ? open[from + i] : 1);
    from += surface.count;
    group.add(new THREE.Mesh(g, material));
  }
  return { group, positions, index };
}

/** Numbers that look random but come out the same every time. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
