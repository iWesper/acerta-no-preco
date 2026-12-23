import * as THREE from 'three';
import { Lights, paint, type Light } from './materials';
import { dice, melt, part, sheet, turned } from './shapes';

/** How high the top of the pedestal is. */
export const PEDESTAL_TOP = 0.35;

/** The renderer the stage and the little pictures in Personalizar share the settings of. */
export function createRenderer(canvas: HTMLCanvasElement, keep = false): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: keep, powerPreference: 'high-performance' });
  // The studio shader finishes its own colours.
  renderer.toneMapping = THREE.NoToneMapping;
  return renderer;
}

/** The pedestal: a navy drum with gold trims and a pool of light on its top. */
export function buildPedestal(): THREE.Object3D {
  const g = new THREE.Group();
  const gold = paint(0xffbe2a, 0.2, 1);
  const navy = paint(0x0b2380, 0.22, 0.2);
  g.add(part(turned([[1.72, 0], [1.74, 0.04], [1.7, 0.1], [1.6, 0.16], [1.55, 0.26], [1.55, 0.33]], 72, 24), navy));
  // The top, from the lit middle out to the dark edge.
  const rings: [number, number, number][] = [[0, 0.7, 0x4f86ff], [0.7, 1.05, 0x2f62ea], [1.05, 1.3, 0x1c44c0], [1.36, 1.52, 0x0f2c96]];
  for (const [r0, r1, color] of rings) {
    g.add(part(sheet(72, 1, (u, v) => {
      const r = Math.max(0.001, r0 + (r1 - r0) * v);
      return [Math.cos(u * Math.PI * 2) * r, PEDESTAL_TOP, Math.sin(u * Math.PI * 2) * r];
    }), paint(color, 0.16, 0.1)));
  }
  g.add(part(sheet(72, 1, (u, v) => {
    const r = 1.3 + 0.06 * v;
    return [Math.cos(u * Math.PI * 2) * r, PEDESTAL_TOP + 0.002, Math.sin(u * Math.PI * 2) * r];
  }), gold));
  for (const [r, y, thick] of [[1.55, PEDESTAL_TOP, 0.05], [1.75, 0.04, 0.05]]) {
    const ring = part(new THREE.TorusGeometry(r, thick, 10, 96), gold, 0, y, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  return melt(g).group;
}

/** Bulbs round the pedestal, and glints of light that drift up around the prize. */
export function buildSparkle(calm: boolean): Lights {
  const lights: Light[] = [];
  const N = 36;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    lights.push({ position: [Math.cos(a) * 1.66, 0.2, Math.sin(a) * 1.66], color: 0xffd23a, size: 0.26, phase: (i % 6) / 6 });
  }
  const roll = dice(17);
  for (let i = 0; i < (calm ? 0 : 34); i++) {
    const a = roll() * Math.PI * 2;
    const r = 1.1 + roll() * 1.5;
    lights.push({ position: [Math.cos(a) * r, roll() * 3.6, Math.sin(a) * r], color: i % 3 ? 0xffe9a8 : 0x9fdcff, size: 0.16 + roll() * 0.28, phase: roll(), glint: true });
  }
  const sparkle = new Lights(lights);
  sparkle.run.value = calm ? 0 : 0.6;
  return sparkle;
}
