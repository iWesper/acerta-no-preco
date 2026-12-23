import * as THREE from 'three';
import type { PrizeModel } from './config';
import { buildPrize } from './models';
import { createRenderer } from './studio';

/**
 * Small pictures of the prize models, for Personalizar's "what stands on the
 * pedestal" choice. Drawn once with the same models the stage uses, on a
 * renderer of their own that is thrown away when they are done.
 */
let cache: Promise<Record<PrizeModel, string>> | null = null;

/** Lets the page catch up: the panel appears first, and typing never waits for a picture. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 16));

export function modelThumbs(kinds: readonly PrizeModel[]): Promise<Record<PrizeModel, string>> {
  cache ??= draw(kinds);
  return cache;
}

async function draw(kinds: readonly PrizeModel[]): Promise<Record<PrizeModel, string>> {
  await breathe();
  const size = 160;
  const canvas = document.createElement('canvas');
  const out = {} as Record<PrizeModel, string>;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = createRenderer(canvas, true);
  } catch {
    // No WebGL: the choices show their names only.
    return out;
  }
  renderer.setSize(size, size, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  for (const kind of kinds) {
    const model = buildPrize(kind).object;
    const box = new THREE.Box3().setFromObject(model);
    const radius = box.getBoundingSphere(new THREE.Sphere()).radius;
    model.position.sub(box.getCenter(new THREE.Vector3()));
    // A three-quarter view, so round things don't read as flat circles.
    const turn = new THREE.Group().add(model);
    turn.rotation.y = -0.5;
    scene.add(turn);
    const distance = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.05;
    camera.position.set(0, radius * 0.35, distance);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    out[kind] = canvas.toDataURL('image/png');
    scene.remove(turn);
    await breathe();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
