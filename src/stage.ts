import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Prize } from './config';
import { SETTINGS } from './settings';
import { buildPhoto, buildPrize, type Model } from './models';
import { Wheel } from './wheel';

type Mode = 'none' | 'prize' | 'wheel';

/** Eases out past the target and settles back (overshoot). */
const backOut = (x: number): number => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);

const PEDESTAL_TOP = 0.35;

/** With reduced motion the prize appears without the pop and the turntable barely moves. */
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/** The 3D set: a turntable that presents the prizes, and the big wheel. */
export class Stage {
  readonly wheel = new Wheel();
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private showcase = new THREE.Group();
  private turntable = new THREE.Group();
  private holder = new THREE.Group();
  /** Built prizes, by what they look like (model and photo), so an edited prize is rebuilt. */
  private prizes = new Map<string, Model>();
  /** Photos that could not be loaded; their prizes fall back to their model. */
  private brokenPhotos = new Set<string>();
  private mode: Mode = 'none';
  /** The prize on the turntable: its look, and the prize itself. */
  private shown: { key: string; prize: Pick<Prize, 'model' | 'photo'> } | null = null;
  private entered = 0;
  private wheelEntered = 0;
  private last = performance.now() / 1000;
  /** An empty stage is drawn once, then left alone until something changes. */
  private blankDrawn = false;
  private width = 1;
  private height = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x10247a, 0.7));
    const key = new THREE.DirectionalLight(0xfff2dd, 2.6);
    key.position.set(4, 7, 8);
    this.scene.add(key);
    const magenta = new THREE.PointLight(0xffd23f, 70);
    magenta.position.set(-6, 3, 2);
    this.scene.add(magenta);
    const cyan = new THREE.PointLight(0x3dc8ff, 90);
    cyan.position.set(6, 2, 2);
    this.scene.add(cyan);

    const gold = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.3, metalness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0a1f78, roughness: 0.4, metalness: 0.5 });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, PEDESTAL_TOP, 64), dark);
    pedestal.position.y = PEDESTAL_TOP / 2;
    this.turntable.add(pedestal);
    for (const [r, y] of [[1.55, PEDESTAL_TOP], [1.75, 0.02]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 10, 80), gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      this.turntable.add(ring);
    }
    this.turntable.add(this.holder);
    this.showcase.add(this.turntable);
    this.scene.add(this.showcase, this.wheel.group);
    this.showcase.visible = false;
    this.wheel.group.visible = false;

    // The stage can be narrower than the window (Personalizar sits beside it), so it follows its own size.
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /** Shows one of the game's prizes on the turntable (with an entrance), or hides it with null. */
  showPrize(idx: number | null): void {
    this.present(idx === null ? null : SETTINGS.prizes[idx]);
  }

  /**
   * Shows any prize, played or still being written (Personalizar shows the one being
   * edited). The same prize stays put; a new look makes its entrance.
   */
  present(prize: Pick<Prize, 'model' | 'photo'> | null): void {
    if (!prize) {
      if (this.mode === 'prize') this.setMode('none');
      return;
    }
    const key = this.keyOf(prize);
    if (this.mode === 'prize' && this.shown?.key === key) return;
    this.setMode('prize');
    this.shown = { key, prize };
    this.holder.clear();
    this.holder.add(this.prize(prize).object);
    this.turntable.rotation.y = 0;
    this.entered = performance.now() / 1000;
  }

  /** Plays the prize's spin-in again (used as the curtain opens). */
  replayEntrance(): void {
    this.entered = performance.now() / 1000;
  }

  showWheel(): void {
    if (this.mode !== 'wheel') this.wheelEntered = performance.now() / 1000;
    this.setMode('wheel');
  }

  hide(): void {
    this.setMode('none');
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    this.blankDrawn = false;
    this.showcase.visible = mode === 'prize';
    this.wheel.group.visible = mode === 'wheel';
  }

  /** A photo that failed to load counts as no photo. */
  private keyOf({ model, photo }: Pick<Prize, 'model' | 'photo'>): string {
    return photo && !this.brokenPhotos.has(photo) ? `photo:${photo}` : `model:${model}`;
  }

  private prize(prize: Pick<Prize, 'model' | 'photo'>): Model {
    const key = this.keyOf(prize);
    let model = this.prizes.get(key);
    if (!model) {
      const { photo } = prize;
      model = key.startsWith('photo:') && photo ? buildPhoto(photo, () => this.photoFailed(photo)) : buildPrize(prize.model);
      this.prizes.set(key, model);
      if (model.fixedSize) return model;
      // Normalise every prize to the same footprint on the turntable.
      const obj = model.object;
      const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
      obj.scale.setScalar(Math.min(3.2 / size.y, 3.3 / Math.max(size.x, size.z)) * (model.scale ?? 1));
      const box = new THREE.Box3().setFromObject(obj);
      const centre = box.getCenter(new THREE.Vector3());
      obj.position.set(-centre.x, -box.min.y, -centre.z);
    }
    return model;
  }

  /** A photo that can't be read: show the prize's model instead, straight away if it's on stage. */
  private photoFailed(photo: string): void {
    this.brokenPhotos.add(photo);
    this.prizes.delete(`photo:${photo}`);
    if (this.mode === 'prize' && this.shown?.prize.photo === photo) {
      this.shown.key = this.keyOf(this.shown.prize);
      this.holder.clear();
      this.holder.add(this.prize(this.shown.prize).object);
    }
  }

  private resize(): void {
    const canvas = this.renderer.domElement;
    this.width = canvas.clientWidth || window.innerWidth;
    this.height = canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.blankDrawn = false;
  }

  private frame(): void {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - this.last);
    this.last = now;
    // Nothing on stage (the title screen, most of Personalizar): clear it once and stop
    // drawing, so an idle stage costs nothing and the page around it stays responsive.
    if (this.mode === 'none') {
      if (this.blankDrawn) return;
      this.blankDrawn = true;
    }
    const { width: w, height: h } = this;
    const aspect = w / h;
    const portrait = aspect < 1;
    // On tall screens the view widens so the subject still fits side to side.
    const fov = (base: number, halfWidth: number, distance: number) =>
      THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(Math.tan(THREE.MathUtils.degToRad(base / 2)), halfWidth / distance / aspect)));

    if (this.mode === 'prize') {
      const model = this.prize(this.shown!.prize);
      // Entrance: grows past full size and settles, stretching tall on the way
      // up and squashing wide as it lands, while the turntable spins down.
      const t = calm.matches ? 1 : Math.min(1, (now - this.entered) / 1.5);
      const grow = Math.max(0.001, backOut(Math.min(1, t / 0.55)));
      const wobble = Math.sin(t * Math.PI * 3) * Math.pow(1 - t, 2) * 0.16;
      this.holder.scale.set(grow * (1 - wobble / 2), grow * (1 + wobble), grow * (1 - wobble / 2));
      if (model.facesFront) {
        // A flat prize spins in, then sways gently so its front stays to the audience.
        const spinIn = Math.pow(1 - t, 3) * Math.PI * 4;
        this.turntable.rotation.y = spinIn + Math.sin(now * 0.6) * (calm.matches ? 0.08 : 0.32);
      } else {
        this.turntable.rotation.y += dt * (calm.matches ? 0.15 : 0.55 + Math.pow(1 - t, 3) * 10);
      }
      this.holder.position.y = PEDESTAL_TOP + (model.floats ? 0.25 + Math.sin(now * 1.4) * 0.07 : 0);
      model.update?.(now);
      this.camera.fov = fov(30, 2.3, 11.5);
      this.camera.position.set(Math.sin(now * 0.3) * 0.5, 2.9, 11.5);
      this.camera.lookAt(0, 2.05, 0);
      // Lift the prize so the contestants' panels fit underneath.
      this.camera.setViewOffset(w, h, 0, h * (portrait ? 0.14 : 0.025), w, h);
    } else if (this.mode === 'wheel') {
      this.wheel.update(now, dt);
      // The wheel rises into place and overshoots a touch before settling.
      const rise = backOut(Math.min(1, (now - this.wheelEntered) / 0.9));
      this.wheel.group.position.y = (rise - 1) * 7;
      // Swing around the wheel while it spins, settling at the front as it stops.
      const p = this.wheel.progress(now);
      const az = 0.95 * Math.sin(2 * Math.PI * Math.pow(p, 0.75)) * (1 - p);
      const el = 0.1 + 0.22 * Math.sin(Math.PI * p);
      const r = 15.5 + 1.5 * Math.sin(Math.PI * p);
      this.camera.fov = fov(32, 3.8, 15.5);
      this.camera.position.set(r * Math.sin(az) * Math.cos(el), r * Math.sin(el) - 0.4, r * Math.cos(az) * Math.cos(el));
      this.camera.lookAt(0, -0.4, 0);
      // Leave room for the scoreboard: beside the wheel, or below it on a phone.
      if (portrait) this.camera.setViewOffset(w, h, 0, h * 0.16, w, h);
      else this.camera.setViewOffset(w, h, w * 0.14, -h * 0.04, w, h);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
