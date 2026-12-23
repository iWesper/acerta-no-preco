interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  angle: number;
  /** Turning over as it falls: how far, and how fast. */
  flip: number;
  tumble: number;
  color: number;
}

/** Each colour, and the lighter one the foil flashes as it turns to the light. */
const COLORS = [
  ['#ffd23f', '#fff6cf'], ['#ff3d6e', '#ffc2d2'], ['#3dc8ff', '#d8f4ff'], ['#7cff6b', '#e4ffdf'], ['#ffffff', '#ffffff'], ['#ff8a3d', '#ffe0c8'],
];

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

export class Confetti {
  private ctx: CanvasRenderingContext2D;
  private pieces: Piece[] = [];
  private running = false;
  private last = 0;
  private scale = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** With reduced motion there is no confetti: the winner's panel says it all. */
  burst(count = 220): void {
    if (calm.matches) return;
    const { innerWidth: w, innerHeight: h } = window;
    // Sharp on a high-resolution screen, without drawing more than twice the pixels.
    this.scale = Math.min(window.devicePixelRatio, 1.5);
    this.canvas.width = w * this.scale;
    this.canvas.height = h * this.scale;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      this.pieces.push({
        x: fromLeft ? 0 : w,
        y: h * 0.75,
        vx: (fromLeft ? 1 : -1) * (300 + Math.random() * 900),
        vy: -(500 + Math.random() * 900),
        size: 8 + Math.random() * 10,
        spin: (Math.random() - 0.5) * 8,
        angle: Math.random() * 6,
        flip: Math.random() * 6,
        tumble: 5 + Math.random() * 9,
        color: i % COLORS.length,
      });
    }
    if (!this.running) {
      this.running = true;
      this.last = performance.now();
      requestAnimationFrame(this.frame);
    }
  }

  private frame = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const { ctx, canvas, scale } = this;
    const floor = canvas.height / scale + 40;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.pieces = this.pieces.filter((p) => p.y < floor);
    for (const p of this.pieces) {
      p.vy += 1100 * dt;
      p.vx *= 1 - 0.9 * dt;
      // Paper catches the air: it never falls faster than this.
      if (p.vy > 420) p.vy = 420;
      p.x += (p.vx + Math.sin(p.flip) * 40) * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      p.flip += p.tumble * dt;
      const c = Math.cos(p.angle) * scale;
      const s = Math.sin(p.angle) * scale;
      const turned = Math.cos(p.flip);
      ctx.setTransform(c, s, -s * turned, c * turned, p.x * scale, p.y * scale);
      ctx.fillStyle = COLORS[p.color][Math.abs(turned) > 0.9 ? 1 : 0];
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.5);
    }
    if (this.pieces.length) requestAnimationFrame(this.frame);
    else this.running = false;
  };
}
