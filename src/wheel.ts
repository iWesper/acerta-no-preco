import * as THREE from 'three';
import { WHEEL_VALUES } from './game';
import { canvasOf, faces, Lights, paint, STUDIO, type Light } from './materials';
import { ball, box, melt, part, turned } from './shapes';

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

/** Every number on one sheet, white on black: four across, five down. */
const [COLS, ROWS] = [4, 5];
function numbers(): HTMLCanvasElement {
  // The shape of a slice, so the numbers aren't stretched.
  const [w, h] = [448, 175];
  return canvasOf(w * COLS, h * ROWS, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w * COLS, h * ROWS);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '140px Bungee, Impact, sans-serif';
    WHEEL_VALUES.forEach((value, i) => ctx.fillText(String(value), ((i % COLS) + 0.5) * w, (Math.floor(i / COLS) + 0.55) * h, w - 24));
  }, true);
}

/** Marquee bulbs on each rim. */
const BULBS = 40;
/** Seconds the winning number and the bulbs flash for once the wheel stops. */
const FLASH = 2.4;

export class Wheel {
  readonly group = new THREE.Group();
  private drum = new THREE.Group();
  private pointers = new THREE.Group();
  private lights: Lights;
  private angle = 0;
  private spinState: Spin | null = null;
  private lastIndex = 0;
  private flick = 0;
  /** When the wheel last came to rest, for the flash. */
  private landed = -Infinity;

  constructor(private calm: { matches: boolean }) {
    const gold = paint(0xffbe2a, 0.22, 1);
    const navy = paint(0x0b2380, 0.3, 0.2);
    const drum = new THREE.Group();

    const core = part(new THREE.CylinderGeometry(APOTHEM * 0.985, APOTHEM * 0.985, W, 60), navy);
    core.rotation.z = Math.PI / 2;
    drum.add(core);

    // The numbered slices.
    const chord = 2 * R * Math.sin(Math.PI / N);
    const sheet = faces(numbers());
    WHEEL_VALUES.forEach((value, i) => {
      const slice = new THREE.PlaneGeometry(W, chord);
      const uv = slice.getAttribute('uv');
      const [cu, cv] = [i % COLS, ROWS - 1 - Math.floor(i / COLS)];
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (cu + 0.01 + uv.getX(k) * 0.98) / COLS, (cv + 0.01 + uv.getY(k) * 0.98) / ROWS);
      // Its place on the wheel travels where the roughness would, so the shader can light one up.
      const look = { ...sheet, color: new THREE.Color(value === 100 ? 0xe3101c : i % 2 ? 0x1a4ff0 : 0x0a2aa8), roughness: i };
      const pivot = new THREE.Group();
      pivot.rotation.x = -i * STEP;
      pivot.add(part(slice, look, 0, 0, APOTHEM));
      // A gold bar over the seam to the next slice, with a peg at each end for the pointers.
      const seam = new THREE.Group();
      seam.rotation.x = -STEP / 2;
      seam.add(part(box(W, 0.05, 0.05, 0.015, 1), gold, 0, 0, R - 0.005));
      for (const side of [-1, 1]) {
        const peg = part(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10), gold, side * (W / 2 + 0.02), 0, R + 0.08);
        peg.rotation.x = Math.PI / 2;
        seam.add(peg, part(ball(0.06, 10), gold, side * (W / 2 + 0.02), 0, R + 0.19));
      }
      pivot.add(seam);
      drum.add(pivot);
    });

    // The sides: a sunburst of wedges round a hub, and a gold rim.
    const wedge = [paint(0x1a4ff0, 0.35), paint(0xffce1a, 0.35)];
    for (const side of [-1, 1]) {
      const face = new THREE.Group();
      face.rotation.y = (side * Math.PI) / 2;
      face.position.x = side * (W / 2 + 0.01);
      for (let i = 0; i < N; i++) face.add(part(new THREE.RingGeometry(0.75, R - 0.04, 5, 3, i * STEP, STEP), wedge[i % 2]));
      face.add(part(turned([[0.0, 0.2], [0.45, 0.19], [0.7, 0.12], [0.8, 0.02], [0.8, 0]], 40, 20).rotateX(Math.PI / 2), navy));
      face.add(part(new THREE.TorusGeometry(0.8, 0.05, 8, 48), gold), part(new THREE.TorusGeometry(R - 0.02, 0.1, 12, 80), gold));
      drum.add(face);
    }
    this.drum.add(melt(drum).group);

    // The bulbs sit on the rims, in step with each other.
    const bulbs: Light[] = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < BULBS; i++) {
        const a = (i / BULBS) * Math.PI * 2;
        bulbs.push({ position: [side * (W / 2 + 0.13), Math.sin(a) * (R - 0.02), Math.cos(a) * (R - 0.02)], color: 0xffd23a, size: 0.42, phase: (i % 4) / 4 });
      }
    }
    this.lights = new Lights(bulbs);
    this.drum.add(this.lights.points);

    // The frame it turns in.
    const still = new THREE.Group();
    const floor = -(R + 1.1);
    for (const side of [-1, 1]) {
      const x = side * (W / 2 + 0.45);
      // Two legs that meet at the hub.
      for (const lean of [-1, 1]) {
        const leg = part(box(0.26, R + 1.25, 0.34, 0.06, 2), navy, x, floor / 2, lean * 0.62);
        leg.rotation.x = lean * -0.3;
        still.add(leg);
      }
      const hub = part(turned([[0.0, 0.26], [0.2, 0.25], [0.36, 0.16], [0.4, 0], [0.4, -0.16]], 32, 20), gold, x, 0, 0);
      hub.rotation.z = -side * Math.PI / 2;
      still.add(hub);
      still.add(part(box(0.14, 0.14, APOTHEM, 0.04, 2), gold, x, 0, APOTHEM / 2 + 0.1));
    }
    still.add(part(box(W + 1.9, 0.12, 2.9, 0.05, 2), gold, 0, floor + 0.02, 0));
    still.add(part(box(W + 1.7, 0.24, 2.7, 0.08, 3), navy, 0, floor + 0.06, 0));

    // Both pointers flick over the pegs together.
    const red = paint(0xff1f2c, 0.2);
    const tips = new THREE.Group();
    for (const side of [-1, 1]) {
      const tip = part(new THREE.ConeGeometry(0.2, 0.58, 24), red, side * (W / 2 + 0.3), 0, 0);
      tip.rotation.z = (side * Math.PI) / 2;
      tips.add(tip, part(ball(0.12, 16), gold, side * (W / 2 + 0.6), 0, 0));
    }
    this.pointers.position.z = APOTHEM + 0.14;
    this.pointers.add(melt(tips).group);

    this.group.add(this.drum, melt(still).group, this.pointers);
    this.drum.rotation.x = this.angle;
  }

  /** The height of the picture, in pixels: the bulbs are sized by it. */
  resize(pixels: number): void {
    this.lights.resize(pixels);
  }

  /** Whether anything on the wheel is still moving, and so needs drawing again. */
  lively(now: number): boolean {
    return this.spinning || this.flick > 0 || now - this.landed < FLASH + 0.1;
  }

  /** Puts out the number lit by the last spin. */
  unlight(): void {
    this.landed = -Infinity;
    STUDIO.uPick.value = -1;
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
      this.unlight();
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
          this.landed = now;
          STUDIO.uPick.value = this.index();
          s.done(this.value());
        }
      }
    }
    this.flick = Math.max(0, this.flick - dt * 9);
    this.pointers.rotation.x = this.flick * 0.5;
    this.drum.rotation.x = this.angle;

    // The light runs round the bulbs while the wheel spins; the number it lands on glows
    // up with a few slow beats, then stays lit. With reduced motion it simply lights up.
    const since = now - this.landed;
    const beat = !this.calm.matches && since < FLASH ? 0.5 - 0.5 * Math.cos((since / FLASH) * Math.PI * 7) : 1;
    STUDIO.uPulse.value = 0.15 + 0.85 * beat;
    this.lights.time.value = now % 1000;
    this.lights.run.value = this.spinState && !this.calm.matches ? 1 : 0;
    this.lights.boost.value = since < FLASH ? 0.7 + 0.6 * beat : 1;
  }
}
