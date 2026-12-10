import * as THREE from 'three';
import { WHEEL_VALUES } from './game';
import { canvasTexture } from './models';

const N = WHEEL_VALUES.length;
const STEP = (Math.PI * 2) / N;
const R = 3;
const W = 2.4;
const APOTHEM = R * Math.cos(Math.PI / N);
/** Seconds spent pulling the wheel back, how far (radians), and settling at the end. */
const WINDUP = 0.32;
const PULL = 0.2;
const SETTLE = 0.55;

interface Spin {
  start: number;
  from: number;
  omega: number;
  decel: number;
  duration: number;
  onTick: (progress: number) => void;
  done: (value: number) => void;
}

export class Wheel {
  readonly group = new THREE.Group();
  private drum = new THREE.Group();
  private pointers: THREE.Object3D[] = [];
  private angle = 0;
  private spinState: Spin | null = null;
  private lastIndex = 0;
  private flick = 0;

  constructor() {
    const gold = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.3, metalness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0a1f78, roughness: 0.5, metalness: 0.4 });

    const core = new THREE.Mesh(new THREE.CylinderGeometry(APOTHEM * 0.99, APOTHEM * 0.99, W, 60), dark);
    core.rotation.z = Math.PI / 2;
    this.drum.add(core);

    const sliceGeo = new THREE.PlaneGeometry(W, 2 * R * Math.sin(Math.PI / N));
    WHEEL_VALUES.forEach((value, i) => {
      const tex = canvasTexture(640, 250, (ctx) => {
        const top = value === 100;
        ctx.fillStyle = top ? '#e3262e' : i % 2 ? '#1845d0' : '#0b2a8c';
        ctx.fillRect(0, 0, 640, 250);
        ctx.strokeStyle = '#7fb0ff';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, 630, 240);
        ctx.fillStyle = '#ffdd00';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '190px Bungee, Impact, sans-serif';
        ctx.fillText(String(value), 320, 138);
      });
      const pivot = new THREE.Group();
      pivot.rotation.x = -i * STEP;
      const plane = new THREE.Mesh(
        sliceGeo,
        // Mostly self-lit, so the colours stay saturated under the stage lights.
        new THREE.MeshStandardMaterial({
          map: tex,
          color: 0x555555,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.7,
          roughness: 1,
          envMapIntensity: 0.1,
        }));
      plane.position.z = APOTHEM;
      pivot.add(plane);
      this.drum.add(pivot);
    });

    const burst = canvasTexture(512, 512, (ctx) => {
      ctx.translate(256, 256);
      for (let i = 0; i < N; i++) {
        ctx.fillStyle = i % 2 ? '#1845d0' : '#ffdd00';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 256, i * STEP, (i + 1) * STEP);
        ctx.fill();
      }
      ctx.fillStyle = '#071a63';
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      ctx.fill();
    });
    const sideMat = new THREE.MeshStandardMaterial({ map: burst, roughness: 0.5 });
    for (const side of [-1, 1]) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 48), sideMat);
      disc.position.x = side * (W / 2 + 0.01);
      disc.rotation.y = (side * Math.PI) / 2;
      this.drum.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 12, 72), gold);
      rim.position.x = side * (W / 2);
      rim.rotation.y = Math.PI / 2;
      this.drum.add(rim);
    }
    this.group.add(this.drum);

    // Static frame
    const floor = -(R + 1.1);
    for (const side of [-1, 1]) {
      const x = side * (W / 2 + 0.45);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, R + 1.1, 0.7), dark);
      leg.position.set(x, floor / 2, 0);
      this.group.add(leg);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.34, 24), gold);
      hub.rotation.z = Math.PI / 2;
      hub.position.x = x;
      this.group.add(hub);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, APOTHEM), dark);
      arm.position.set(x, 0, APOTHEM / 2 + 0.1);
      this.group.add(arm);
      const pointer = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.55, 4),
        new THREE.MeshStandardMaterial({ color: 0xff2d2d, roughness: 0.3, emissive: 0x7a0000 }),
      );
      pointer.rotation.z = (side * Math.PI) / 2;
      pointer.position.set(side * (W / 2 + 0.22), 0, APOTHEM + 0.1);
      this.group.add(pointer);
      this.pointers.push(pointer);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(W + 2.2, 0.3, 3.4), dark);
    base.position.y = floor;
    this.group.add(base);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(W + 2.3, 0.08, 3.5), gold);
    trim.position.y = floor + 0.16;
    this.group.add(trim);

    this.drum.rotation.x = this.angle;
  }

  get spinning(): boolean {
    return this.spinState !== null;
  }

  /** 0 → 1 while the wheel is spinning, 0 otherwise. */
  progress(now: number): number {
    const s = this.spinState;
    return s ? Math.min(1, Math.max(0, (now - s.start - WINDUP) / s.duration)) : 0;
  }

  private index(): number {
    return ((Math.round(this.angle / STEP) % N) + N) % N;
  }

  value(): number {
    return WHEEL_VALUES[this.index()];
  }

  /**
   * Spins with a strength from 0 to 1 and resolves with the value it lands on.
   * `onTick` gets how far through the spin (0 → 1) each value passes the pointer.
   */
  spin(power: number, onTick: (progress: number) => void): Promise<number> {
    return new Promise((done) => {
      const omega = 5 + 9 * Math.min(1, Math.max(0, power)) + Math.random() * 0.4;
      // The spin proper starts from the pulled-back position.
      const from = this.angle - PULL;
      let travel = (omega * omega) / 3.2;
      // Never rest on the line between two values.
      const u = (from + travel) / STEP;
      const nearest = Math.round(u);
      const off = Math.min(0.3, Math.max(-0.3, u - nearest));
      travel = (nearest + off) * STEP - from;
      this.spinState = {
        start: performance.now() / 1000,
        from,
        omega,
        decel: (omega * omega) / (2 * travel),
        duration: (2 * travel) / omega,
        onTick,
        done,
      };
      this.lastIndex = Math.round(this.angle / STEP);
    });
  }

  update(now: number, dt: number): void {
    const s = this.spinState;
    if (s) {
      const t = now - s.start - WINDUP;
      if (t < 0) {
        // Anticipation: the wheel is drawn back before it is thrown.
        const k = 1 + t / WINDUP;
        this.angle = s.from + PULL * (1 - k * k * (3 - 2 * k));
      } else if (t < s.duration) {
        this.angle = s.from + s.omega * t - (s.decel * t * t) / 2;
        const idx = Math.round(this.angle / STEP);
        if (idx !== this.lastIndex) {
          this.lastIndex = idx;
          this.flick = 1;
          s.onTick(t / s.duration);
        }
      } else {
        // Follow-through: it rocks back off the last peg and comes to rest.
        const rest = s.from + s.omega * s.duration - (s.decel * s.duration * s.duration) / 2;
        const after = t - s.duration;
        this.angle = rest - 0.035 * Math.sin(after * 15) * Math.exp(-after * 7);
        if (after >= SETTLE) {
          this.spinState = null;
          this.angle = rest % (Math.PI * 2);
          s.done(this.value());
        }
      }
    }
    this.flick = Math.max(0, this.flick - dt * 9);
    this.pointers.forEach((p) => (p.rotation.x = this.flick * 0.5));
    this.drum.rotation.x = this.angle;
  }
}
