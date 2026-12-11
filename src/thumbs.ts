import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { PrizeModel } from './config';
import { buildPrize } from './models';

/**
 * Small pictures of the prize models, for Personalizar's "what stands on the
 * pedestal" choice. Drawn once with the same models the stage uses, on a
 * renderer of their own that is thrown away when they are done.
 */
let cache: Promise<Record<PrizeModel, string>> | null = null;

export function modelThumbs(kinds: readonly PrizeModel[]): Promise<Record<PrizeModel, string>> {
  cache ??= new Promise((resolve) => {
    // Let the panel appear first; the pictures fill in a moment later.
    requestAnimationFrame(() => resolve(draw(kinds)));
  });
  return cache;
}

function draw(kinds: readonly PrizeModel[]): Record<PrizeModel, string> {
  const size = 160;
  const canvas = document.createElement('canvas');
  const out = {} as Record<PrizeModel, string>;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    // No WebGL: the choices show their names only.
    return out;
  }
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x10247a, 0.9));
  const key = new THREE.DirectionalLight(0xfff2dd, 2.6);
  key.position.set(4, 7, 8);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  for (const kind of kinds) {
    const model = buildPrize(kind).object;
    const box = new THREE.Box3().setFromObject(model);
    const centre = box.getCenter(new THREE.Vector3());
    const radius = box.getBoundingSphere(new THREE.Sphere()).radius;
    model.position.sub(centre);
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
  }
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
