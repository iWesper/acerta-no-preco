interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  angle: number;
  color: string;
}

const COLORS = ['#ffd23f', '#ff3d6e', '#3dc8ff', '#7cff6b', '#ffffff', '#ff8a3d'];

export class Confetti {
  private ctx: CanvasRenderingContext2D;
  private pieces: Piece[] = [];
  private running = false;
  private last = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  burst(count = 220): void {
    const { innerWidth: w, innerHeight: h } = window;
    this.canvas.width = w;
    this.canvas.height = h;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      this.pieces.push({
        x: fromLeft ? 0 : w,
        y: h * 0.75,
        vx: (fromLeft ? 1 : -1) * (300 + Math.random() * 900),
        vy: -(500 + Math.random() * 900),
        size: 8 + Math.random() * 10,
        spin: (Math.random() - 0.5) * 12,
        angle: Math.random() * 6,
        color: COLORS[i % COLORS.length],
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
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.pieces = this.pieces.filter((p) => p.y < canvas.height + 40);
    for (const p of this.pieces) {
      p.vy += 1100 * dt;
      p.vx *= 1 - 0.9 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (this.pieces.length) requestAnimationFrame(this.frame);
    else this.running = false;
  };
}
