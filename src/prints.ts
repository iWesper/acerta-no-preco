import { print, type Look } from './materials';
import { dice } from './shapes';

/** The printed and woven surfaces, all drawn in code. */

type Ctx = CanvasRenderingContext2D;

/** Fills everything with one colour. */
export function flood(ctx: Ctx, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

/** Fine fibres, for paper: short strokes a little lighter or darker than what's under them. */
export function fibres(ctx: Ctx, w: number, h: number, n: number, light: string, dark: string): void {
  const roll = dice(11);
  ctx.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    const [x, y, a] = [roll() * w, roll() * h, roll() * Math.PI];
    ctx.strokeStyle = i % 2 ? light : dark;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    ctx.stroke();
  }
}

export function star(ctx: Ctx, x: number, y: number, r: number, points = 5, inner = 0.45): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const k = i % 2 ? r * inner : r;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath();
  ctx.fill();
}

let willow: Look | undefined;

/** Woven willow: strands that pass over and under upright stakes. */
export function wicker(): Look {
  const N = 256;
  const [cols, rows] = [4, 8];
  const strands = (paint: (x: number, y: number, w: number, h: number, i: number) => void) => {
    const [w, h] = [N / cols, N / rows];
    for (let row = 0; row < rows; row++) {
      for (let col = (row % 2) - 1; col <= cols; col += 2) paint(col * w, row * h, w, h, (row * 7 + ((col + cols) % cols) * 3) % 5);
    }
  };
  willow ??= print({
    w: N,
    h: N,
    roughness: 0.62,
    depth: 1.5,
    color: (ctx) => {
      flood(ctx, N, N, '#5b3413');
      // The stakes, seen between the strands.
      ctx.fillStyle = '#a06a30';
      for (let i = 0; i < cols; i++) ctx.fillRect((i + 0.5) * (N / cols) - 9, 0, 18, N);
      strands((x, y, w, h, i) => {
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        const [light, mid] = [['#e8bd7c', '#c08642'], ['#ddab66', '#b67a38'], ['#f0c98c', '#c9914d'], ['#d5a05a', '#a96f31'], ['#e4b473', '#bb7f3c']][i];
        g.addColorStop(0, mid);
        g.addColorStop(0.35, light);
        g.addColorStop(1, '#7c4c1d');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w * 0.78, h * 0.47, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(90, 50, 15, 0.35)';
        for (const k of [-0.18, 0.1]) {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h * (0.5 + k), w * 0.6, h * 0.2, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
      });
    },
    height: (ctx) => {
      ctx.fillStyle = '#444';
      for (let i = 0; i < cols; i++) ctx.fillRect((i + 0.5) * (N / cols) - 9, 0, 18, N);
      strands((x, y, w, h) => {
        for (let k = 8; k > 0; k--) {
          ctx.fillStyle = `hsl(0 0% ${100 - k * 9}%)`;
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, w * 0.78 * (k / 8), h * 0.47 * Math.sqrt(k / 8), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    },
  });
  return willow;
}

/** Red and white gingham with a visible weave. */
export function gingham(): Look {
  const N = 128;
  return print({
    w: N,
    h: N,
    roughness: 0.85,
    depth: 0.5,
    color: (ctx) => {
      flood(ctx, N, N, '#fbf6ee');
      ctx.fillStyle = 'rgba(200, 16, 32, 0.6)';
      for (let i = 0; i < 2; i++) {
        ctx.fillRect(i * 64, 0, 32, N);
        ctx.fillRect(0, i * 64, N, 32);
      }
    },
    height: (ctx) => {
      for (let y = 0; y < N; y += 4) {
        for (let x = 0; x < N; x += 4) {
          ctx.fillStyle = (x + y) % 8 ? '#999' : '#666';
          ctx.fillRect(x, y, 3, 3);
        }
      }
    },
  });
}

/** Red wrapping paper with gold foil stars. */
export function wrapping(): Look {
  const N = 512;
  const stars = (ctx: Ctx, color: string) => {
    ctx.fillStyle = color;
    const cell = N / 4;
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const [x, y] = [(i + 0.5) * cell, (j + 0.5) * cell];
        if ((i + j) % 2) star(ctx, x, y, 30);
        else star(ctx, x, y, 21, 4, 0.28);
        for (const [dx, dy] of [[0.5, 0], [0, 0.5]]) {
          ctx.beginPath();
          ctx.arc(x + dx * cell, y + dy * cell, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  };
  return print({
    w: N,
    h: N,
    roughness: 0.42,
    foil: 0.24,
    depth: 0.5,
    detailScale: 0.5,
    color: (ctx) => {
      flood(ctx, N, N, '#b80d1c');
      ctx.fillStyle = 'rgba(120, 0, 14, 0.35)';
      for (let i = 0; i < 8; i++) ctx.fillRect(i * 64, 0, 32, N);
      stars(ctx, '#ffc93a');
    },
    height: (ctx) => {
      flood(ctx, N, N, '#555');
      stars(ctx, '#aaa');
    },
    metal: (ctx) => stars(ctx, '#fff'),
  });
}
