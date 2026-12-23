import * as THREE from 'three';
import type { Prize } from './config';
import { Lights, STUDIO } from './materials';
import { buildPhoto, buildPrize, type Model } from './models';
import { Quality } from './quality';
import { SETTINGS } from './settings';
import { buildPedestal, buildSparkle, createRenderer, PEDESTAL_TOP } from './studio';
import { Wheel } from './wheel';

type Mode = 'none' | 'prize' | 'wheel';
type Shown = Pick<Prize, 'model' | 'photo'>;

/** Eases out past the target and settles back (overshoot). */
const backOut = (x: number): number => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);

/** With reduced motion the prize appears without the pop and the turntable barely moves. */
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/** How long the wheel takes to rise into place, and the band of light to cross the prize. */
const RISE = 0.9;
const SWEEP = 1.2;

/** Runs a job when the page has a moment to spare. */
const whenIdle = (job: () => void): void => {
  if (window.requestIdleCallback) window.requestIdleCallback(job, { timeout: 400 });
  else setTimeout(job, 30);
};

/** The 3D set: a turntable that presents the prizes, and the big wheel. */
export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private showcase = new THREE.Group();
  private turntable = new THREE.Group();
  private holder = new THREE.Group();
  /** The prize's shadow: turns with it, but stays on the pedestal. */
  private ground = new THREE.Group();
  private sparkle: Lights | null = null;
  private bigWheel: Wheel | null = null;
  /** Built prizes, by what they look like (model and photo), so an edited prize is rebuilt. */
  private prizes = new Map<string, Model>();
  /** Photos that could not be loaded; their prizes fall back to their model. */
  private brokenPhotos = new Set<string>();
  /** Work done ahead of time, a piece at a time, so nothing has to be built as the curtain opens. */
  private jobs: (() => void)[] = [];
  private working = false;
  private mode: Mode = 'none';
  /** The prize on the turntable: its look, and the prize itself. */
  private shown: { key: string; prize: Shown } | null = null;
  private entered = 0;
  private wheelEntered = 0;
  private swept = -Infinity;
  private last = performance.now() / 1000;
  /** A stage where nothing moves is drawn once, then left alone until something changes. */
  private drawn = false;
  /** Behind the closed curtain there is nothing to see, so nothing is drawn. */
  private covered = false;
  private quality = new Quality(Math.min(window.devicePixelRatio, 2));
  /** Whether the last frame was drawn too, so the time between them says how fast drawing is. */
  private rolling = false;
  private width = 1;
  private height = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = createRenderer(canvas);
    this.renderer.setPixelRatio(this.quality.ratio);
    this.turntable.add(this.holder, this.ground);
    this.ground.position.y = PEDESTAL_TOP + 0.006;
    this.showcase.add(this.turntable);
    this.showcase.visible = false;
    this.scene.add(this.showcase);

    // The stage can be narrower than the window (Personalizar sits beside it), so it follows its own size.
    new ResizeObserver(() => this.resize()).observe(canvas);
    // If the graphics card had to start over, a stage at rest needs drawing again.
    canvas.addEventListener('webglcontextrestored', () => (this.drawn = false));
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /** The wheel, built the first time it's needed. */
  get wheel(): Wheel {
    if (!this.bigWheel) {
      this.bigWheel = new Wheel(calm);
      this.bigWheel.group.visible = this.mode === 'wheel';
      this.scene.add(this.bigWheel.group);
      this.fitLights();
    }
    return this.bigWheel;
  }

  /** The pedestal and its lights, built the first time a prize is needed. */
  private furnish(): void {
    if (this.sparkle) return;
    this.sparkle = buildSparkle(calm.matches);
    this.showcase.add(buildPedestal(), this.sparkle.points);
    this.fitLights();
  }

  /** Gets one of the game's prizes ready before its turn, so the curtain opens without a hitch. */
  prepare(idx: number): void {
    const prize = SETTINGS.prizes[idx];
    if (!prize || this.prizes.has(this.keyOf(prize))) return;
    this.later(() => this.furnish());
    this.later(() => {
      const model = this.prize(prize);
      this.warmUp(model.object, model.shadow, this.showcase);
    });
  }

  /** The same for the wheel. */
  prepareWheel(): void {
    if (this.bigWheel) return;
    this.later(() => this.warmUp(this.wheel.group));
  }

  /** Sends textures, shaders and shapes to the graphics card, a piece at a time. */
  private warmUp(...objects: THREE.Object3D[]): void {
    const seen = new Set<THREE.Material>();
    for (const object of objects) {
      object.traverse((o) => {
        const material = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (!material || seen.has(material)) return;
        seen.add(material);
        if (material instanceof THREE.ShaderMaterial) {
          for (const uniform of Object.values(material.uniforms)) {
            if (uniform.value instanceof THREE.Texture) this.later(() => this.renderer.initTexture(uniform.value as THREE.Texture));
          }
        }
        // Drawing it for real, too small to see, is the only thing that makes every driver finish.
        this.later(() => this.rehearse(o));
      });
    }
  }

  /** Draws one part into a single pixel, then puts back what the stage was showing. */
  private rehearse(part: THREE.Object3D): void {
    let onShow = false;
    for (let o: THREE.Object3D | null = part; o?.visible; o = o.parent) onShow = o === this.scene;
    if (onShow) return;
    const scene = new THREE.Scene();
    const copy = part.clone(false);
    copy.frustumCulled = false;
    scene.add(copy);
    this.renderer.setViewport(0, 0, 1, 1);
    this.renderer.render(scene, this.camera);
    this.renderer.setViewport(0, 0, this.width, this.height);
    if (this.mode === 'none') this.renderer.clear();
    else this.draw(performance.now() / 1000, 0);
  }

  private later(job: () => void): void {
    this.jobs.push(job);
    if (this.working) return;
    this.working = true;
    const next = () => {
      this.jobs.shift()?.();
      if (this.jobs.length) whenIdle(next);
      else this.working = false;
    };
    whenIdle(next);
  }

  /** Shows one of the game's prizes on the turntable (with an entrance), or hides it with null. */
  showPrize(idx: number | null): void {
    this.present(idx === null ? null : SETTINGS.prizes[idx]);
  }

  /**
   * Shows any prize, played or still being written (Personalizar shows the one being
   * edited). The same prize stays put; a new look makes its entrance.
   */
  present(prize: Shown | null): void {
    if (!prize) {
      if (this.mode === 'prize') this.setMode('none');
      return;
    }
    const key = this.keyOf(prize);
    if (this.mode === 'prize' && this.shown?.key === key) return;
    this.furnish();
    this.setMode('prize');
    this.shown = { key, prize };
    this.place();
    this.turntable.rotation.y = 0;
    this.replayEntrance();
  }

  /** Stands the prize on show, and its shadow, on the turntable. */
  private place(): void {
    const model = this.prize(this.shown!.prize);
    this.holder.clear().add(model.object);
    this.ground.clear().add(model.shadow);
  }

  /** Plays the prize's spin-in again (used as the curtain opens). */
  replayEntrance(): void {
    this.entered = performance.now() / 1000;
    this.swept = this.entered + 0.9;
  }

  /** Runs a band of light over the prize, for the moment its price is revealed. */
  shine(): void {
    this.swept = performance.now() / 1000;
  }

  /** The curtain covers the stage: the drawing stops until it opens. */
  cover(covered: boolean): void {
    this.covered = covered;
    this.drawn = false;
  }

  showWheel(): void {
    if (this.mode !== 'wheel') this.wheelEntered = performance.now() / 1000;
    this.setMode('wheel');
  }

  hide(): void {
    this.setMode('none');
  }

  private setMode(mode: Mode): void {
    if (mode === 'wheel') void this.wheel;
    this.mode = mode;
    this.drawn = false;
    this.showcase.visible = mode === 'prize';
    if (this.bigWheel) this.bigWheel.group.visible = mode === 'wheel';
  }

  /** A photo that failed to load counts as no photo. */
  private keyOf({ model, photo }: Shown): string {
    return photo && !this.brokenPhotos.has(photo) ? `photo:${photo}` : `model:${model}`;
  }

  private prize(prize: Shown): Model {
    const key = this.keyOf(prize);
    let model = this.prizes.get(key);
    if (!model) {
      const { photo } = prize;
      model = key.startsWith('photo:') && photo ? buildPhoto(photo, () => this.photoFailed(photo)) : buildPrize(prize.model);
      this.prizes.set(key, model);
    }
    return model;
  }

  /** A photo that can't be read: show the prize's model instead, straight away if it's on stage. */
  private photoFailed(photo: string): void {
    this.brokenPhotos.add(photo);
    this.prizes.delete(`photo:${photo}`);
    if (this.mode === 'prize' && this.shown?.prize.photo === photo) {
      this.shown.key = this.keyOf(this.shown.prize);
      this.place();
    }
  }

  private resize(): void {
    const canvas = this.renderer.domElement;
    this.width = canvas.clientWidth || window.innerWidth;
    this.height = canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.quality.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.fitLights();
    this.drawn = false;
  }

  private fitLights(): void {
    const pixels = this.height * this.quality.ratio;
    this.sparkle?.resize(pixels);
    this.bigWheel?.resize(pixels);
  }

  /** Whether the picture would come out the same as the last one. */
  private still(now: number): boolean {
    if (this.mode === 'none' || this.covered) return true;
    return this.mode === 'wheel' && now - this.wheelEntered > RISE + 0.1 && !this.wheel.lively(now);
  }

  private frame(): void {
    const now = performance.now() / 1000;
    const ms = (now - this.last) * 1000;
    this.last = now;
    // Nothing moves (the title screen, most of Personalizar, the wheel waiting for its spin):
    // draw it once and stop, so an idle stage costs nothing and the page around it stays responsive.
    if (this.still(now)) {
      this.rolling = false;
      if (this.drawn) return;
      this.drawn = true;
    } else {
      this.drawn = false;
      if (this.rolling && this.quality.sample(ms)) this.resize();
      this.rolling = true;
    }
    this.draw(now, Math.min(0.05, ms / 1000));
  }

  private draw(now: number, dt: number): void {
    const { width: w, height: h } = this;
    const aspect = w / h;
    const portrait = aspect < 1;
    // On tall screens the view widens so the subject still fits side to side.
    const fov = (base: number, halfWidth: number, distance: number) =>
      THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(Math.tan(THREE.MathUtils.degToRad(base / 2)), halfWidth / distance / aspect)));

    // The band of light starts below the prize and leaves over its top.
    const sweep = (now - this.swept) / SWEEP;
    STUDIO.uSweep.value = !calm.matches && this.mode === 'prize' && sweep > 0 && sweep < 1 ? -2 + sweep * 8 : -99;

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
      this.holder.position.y = PEDESTAL_TOP + (model.floats ? 0.25 + Math.sin(now * 1.4) * (calm.matches ? 0.02 : 0.07) : 0);
      this.ground.scale.set(grow, 1, grow);
      this.sparkle!.time.value = now % 1000;
      model.update?.(now);
      this.camera.fov = fov(30, 2.3, 11.5);
      this.camera.position.set(Math.sin(now * 0.3) * 0.5, 2.9, 11.5);
      this.camera.lookAt(0, 2.05, 0);
      // Lift the prize so the contestants' panels fit underneath.
      this.camera.setViewOffset(w, h, 0, h * (portrait ? 0.14 : 0.025), w, h);
    } else if (this.mode === 'wheel') {
      this.wheel.update(now, dt);
      // The wheel rises into place and overshoots a touch before settling.
      const rise = calm.matches ? 1 : backOut(Math.min(1, (now - this.wheelEntered) / RISE));
      this.wheel.group.position.y = (rise - 1) * 7;
      // Swing around the wheel while it spins, settling at the front as it stops.
      const p = this.wheel.progress(now);
      const az = 0.95 * Math.sin(2 * Math.PI * Math.pow(p, 0.75)) * (1 - p);
      const el = 0.1 + 0.22 * Math.sin(Math.PI * p);
      const r = 17 + 2 * Math.sin(Math.PI * p);
      this.camera.fov = fov(32, 3.8, 17);
      this.camera.position.set(r * Math.sin(az) * Math.cos(el), r * Math.sin(el) - 0.6, r * Math.cos(az) * Math.cos(el));
      this.camera.lookAt(0, -0.6, 0);
      // Leave room for the scoreboard: beside the wheel, or below it on a phone.
      if (portrait) this.camera.setViewOffset(w, h, 0, h * 0.16, w, h);
      else this.camera.setViewOffset(w, h, w * 0.14, -h * 0.04, w, h);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
