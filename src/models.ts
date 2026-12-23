import * as THREE from 'three';
import type { PrizeModel } from './config';
import { paint, print, shadowMesh, STUDIO, type Look } from './materials';
import { footprint } from './occlusion';
import { fibres, flood, gingham, star, wicker, wrapping } from './prints';
import { ball, box, dice, melt, part, ribbon, sheet, slab, soft, tile, tube, turned, v3, type Vec } from './shapes';

export interface Model {
  /** At its size on the pedestal, standing on y = 0. */
  object: THREE.Object3D;
  /** The shadow it casts on the pedestal, which stays there when the prize floats. */
  shadow: THREE.Object3D;
  /** Hangs in the air above the pedestal instead of sitting on it. */
  floats?: boolean;
  /** Flat, with a front: sways to face the audience instead of turning all the way round. */
  facesFront?: boolean;
  update?(time: number): void;
}

/** The parts of a model, before they are melted together. */
interface Kit {
  parts: THREE.Group;
  floats?: boolean;
  facesFront?: boolean;
  /** Shown smaller than the standard fit (a solid box fills more of the frame). */
  scale?: number;
  update?(time: number): void;
}

const { cos, sin, PI } = Math;
const TAU = PI * 2;

const GOLD = paint(0xffbe2a, 0.22, 1);
const SNOW = paint(0xffffff, 0.8);

// ---------------------------------------------------------------- balloon

/** A chain of alternating links between two points. */
function chain(g: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, look: Look): void {
  const dir = to.clone().sub(from);
  const len = dir.length();
  dir.normalize();
  const geo = new THREE.TorusGeometry(0.034, 0.01, 5, 10);
  const align = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir);
  const quarter = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), PI / 2);
  const n = Math.max(2, Math.round(len / 0.052));
  for (let i = 0; i <= n; i++) {
    const link = part(geo, look);
    link.position.copy(from).addScaledVector(dir, (len * i) / n);
    link.quaternion.copy(align);
    if (i % 2) link.quaternion.multiply(quarter);
    link.scale.y = 1.25;
    g.add(link);
  }
}

function buildBalloon(): Kit {
  const g = new THREE.Group();

  // Twelve gores of silk, each puffed out between its seams.
  const curve = new THREE.CatmullRomCurve3(
    ([[0.4, 0], [0.5, 0.25], [0.74, 0.8], [0.93, 1.35], [1.0, 1.8], [0.93, 2.15], [0.72, 2.42], [0.4, 2.58], [0.02, 2.63]] as const).map(([r, y]) => v3(r, y, 0)),
  );
  const GORES = 12;
  const silk = [paint(0xd0101c, 0.2), paint(0xfaf3ea, 0.2)];
  for (let k = 0; k < GORES; k++) {
    const gore = sheet(8, 30, (u, v) => {
      const p = curve.getPoint(Math.min(1, Math.max(0, v)));
      const a = ((k + u) / GORES) * TAU;
      const r = p.x * (1 + 0.055 * sin(Math.min(1, Math.max(0, u)) * PI) * sin(Math.min(1, v * 1.02) * PI));
      return [-cos(a) * r, p.y, sin(a) * r];
    });
    g.add(part(gore, silk[k % 2]));
  }
  // The seams, a thin gold cord each.
  for (let k = 0; k < GORES; k++) {
    const a = (k / GORES) * TAU;
    const cord = Array.from({ length: 14 }, (_, i) => curve.getPoint(i / 13)).map((p) => v3(-cos(a) * p.x, p.y, sin(a) * p.x));
    g.add(part(tube(cord, 0.009, 24, false, 4), GOLD));
  }
  g.add(part(ball(0.06, 12), GOLD, 0, 2.65, 0));

  const brass = paint(0xd99a2b, 0.28, 1);
  g.add(part(turned([[0.36, -0.1], [0.44, -0.1], [0.45, -0.03], [0.44, 0.04], [0.38, 0.04]], 40, 16), brass));

  const iron = paint(0x34343c, 0.35, 0.9);
  const top = -1.22;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4;
    chain(g, v3(cos(a) * 0.4, -0.08, sin(a) * 0.4), v3(cos(a) * 0.44, top, sin(a) * 0.44), iron);
  }
  chain(g, v3(0, 2.7, 0), v3(0, 2.95, 0), iron);

  g.add(part(tile(turned([[0.02, -0.47], [0.34, -0.47], [0.38, -0.44], [0.44, -0.2], [0.46, 0]], 32, 14), 6, 1.6), wicker(), 0, top, 0));
  // Snow heaped along the rim.
  const roll = dice(5);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const lump = part(ball(0.075 + roll() * 0.03, 10), SNOW, cos(a) * 0.45, top + roll() * 0.015, sin(a) * 0.45);
    lump.scale.set(1.25, 0.85, 1.25);
    g.add(lump);
  }
  g.add(part(new THREE.CylinderGeometry(0.43, 0.43, 0.04, 24), SNOW, 0, top, 0));

  const sack = paint(0xb79c74, 0.8);
  for (const a of [0.6, 2.4, 4.4]) {
    g.add(part(turned([[0.0, -0.13], [0.07, -0.11], [0.08, -0.02], [0.03, 0.07], [0.045, 0.11]], 12, 12), sack, cos(a) * 0.5, top - 0.2, sin(a) * 0.5));
  }
  const wreath = part(new THREE.TorusGeometry(0.075, 0.028, 8, 16), paint(0x1d7a30, 0.7), 0.47, top - 0.2, 0);
  wreath.rotation.y = PI / 2;
  g.add(wreath);

  // Santa
  const red = paint(0xd0101c, 0.55);
  const black = paint(0x15151a, 0.4);
  const santa = new THREE.Group();
  santa.position.set(-0.16, top, 0.08);
  santa.add(part(ball(0.17), red, 0, 0.14, 0));
  const belt = part(new THREE.TorusGeometry(0.165, 0.02, 8, 24), black, 0, 0.12, 0);
  belt.rotation.x = PI / 2;
  santa.add(belt, part(box(0.06, 0.05, 0.02, 0.008), GOLD, 0, 0.12, 0.185));
  santa.add(part(ball(0.095, 16), paint(0xf2bd92, 0.6), 0, 0.36, 0));
  santa.add(part(ball(0.022, 8), paint(0xe58a6a, 0.5), 0, 0.36, 0.095));
  for (const side of [-1, 1]) santa.add(part(ball(0.012, 6), black, side * 0.034, 0.385, 0.086));
  const beard = part(ball(0.085, 16), SNOW, 0, 0.31, 0.05);
  beard.scale.set(1, 0.95, 0.7);
  santa.add(beard);
  santa.add(part(new THREE.ConeGeometry(0.09, 0.2, 16), red, 0, 0.5, 0));
  const brim = part(new THREE.TorusGeometry(0.085, 0.024, 8, 20), SNOW, 0, 0.42, 0);
  brim.rotation.x = PI / 2;
  santa.add(brim, part(ball(0.032, 10), SNOW, 0, 0.61, 0));
  for (const side of [-1, 1]) {
    const arm = part(new THREE.CapsuleGeometry(0.04, 0.2, 4, 8), red, side * 0.2, 0.33, 0);
    arm.rotation.z = -side * 0.7;
    santa.add(arm, part(ball(0.05, 10), black, side * 0.3, 0.46, 0));
  }
  g.add(santa);

  // Tree, with a few baubles
  const green = paint(0x17742f, 0.7);
  [0.18, 0.14, 0.1].forEach((r, i) => g.add(part(new THREE.ConeGeometry(r, 0.24, 14), green, 0.2, top + 0.14 + i * 0.15, -0.08)));
  for (let i = 0; i < 9; i++) {
    const [a, h] = [i * 2.4, i / 9];
    g.add(part(ball(0.017, 6), i % 2 ? red : GOLD, 0.2 + cos(a) * 0.15 * (1 - h * 0.75), top + 0.08 + h * 0.36, -0.08 + sin(a) * 0.15 * (1 - h * 0.75)));
  }
  g.add(part(new THREE.OctahedronGeometry(0.05), GOLD, 0.2, top + 0.62, -0.08));

  // Presents
  const present = (size: number, look: Look, x: number, z: number) => {
    const p = new THREE.Group();
    p.position.set(x, top + size / 2 + 0.02, z);
    p.add(part(box(size, size, size, 0.01, 1), look));
    p.add(part(box(size * 1.04, size * 1.04, size * 0.2, 0.004, 1), GOLD), part(box(size * 0.2, size * 1.04, size * 1.04, 0.004, 1), GOLD));
    g.add(p);
  };
  present(0.16, paint(0x1e88e5, 0.35), 0.12, 0.22);
  present(0.12, paint(0xb3122b, 0.35), -0.04, 0.28);

  return { parts: g, floats: true, scale: 0.97 };
}

// ------------------------------------------------------------ game stand

/** A white two-tone gamepad, facing +z. */
function buildController(): THREE.Group {
  const c = new THREE.Group();
  const white = paint(0xf4f5f8, 0.32);
  const dark = paint(0x17181d, 0.35);
  const grey = paint(0xb9bdc6, 0.35);
  // Half of the outline, from the top middle round to the bottom middle.
  const half: [number, number][] = [[0, 0.27], [0.24, 0.28], [0.42, 0.29], [0.56, 0.2], [0.64, -0.06], [0.68, -0.36], [0.62, -0.52], [0.5, -0.5], [0.4, -0.3], [0.28, -0.17], [0, -0.15]];
  const outline = [...half, ...half.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y));
  const curve = new THREE.CatmullRomCurve3(outline.map((p) => v3(p.x, p.y, 0)), true, 'centripetal');
  const shape = new THREE.Shape(curve.getPoints(56).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y)));
  const shell = soft(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 5, curveSegments: 1, steps: 1 }));
  c.add(part(shell, white, 0, 0, -0.05));

  const press = (geo: THREE.BufferGeometry, look: Look, x: number, y: number, z: number) => {
    const m = part(geo, look, x, y, z);
    m.rotation.x = PI / 2;
    c.add(m);
  };
  // Dark centre with the two sticks on it, and the touchpad above.
  c.add(part(box(0.5, 0.2, 0.05, 0.08, 3), dark, 0, -0.06, 0.125));
  c.add(part(box(0.34, 0.2, 0.05, 0.03, 2), grey, 0, 0.15, 0.12));
  for (const side of [-1, 1]) {
    press(new THREE.CylinderGeometry(0.095, 0.1, 0.03, 24), dark, side * 0.17, -0.08, 0.155);
    press(turned([[0.0, 0], [0.04, 0], [0.04, 0.05], [0.078, 0.07], [0.08, 0.1], [0.055, 0.105], [0, 0.09]], 20, 20), dark, side * 0.17, -0.08, 0.15);
    const trigger = part(box(0.24, 0.12, 0.16, 0.05, 3), dark, side * 0.42, 0.31, -0.02);
    trigger.rotation.z = -side * 0.12;
    c.add(trigger);
    c.add(part(box(0.018, 0.2, 0.03, 0.008, 1), paint(0x000000, 0.4, 0, 1.6), side * 0.2, 0.15, 0.13));
  }
  // D-pad on the left, action buttons on the right.
  c.add(part(box(0.17, 0.056, 0.04, 0.015, 1), dark, -0.41, 0.1, 0.14), part(box(0.056, 0.17, 0.04, 0.015, 1), dark, -0.41, 0.1, 0.14));
  ([[0, 0.068, 0x36c48b], [0, -0.068, 0x4f8dff], [0.068, 0, 0xff5468], [-0.068, 0, 0xf08ad0]] as const).forEach(([dx, dy, color]) =>
    press(new THREE.CylinderGeometry(0.03, 0.033, 0.035, 14), paint(color, 0.25), 0.41 + dx, 0.1 + dy, 0.14),
  );
  return c;
}

/** Six made-up game covers on one sheet, three by two. Each cell: the art, under a coloured header. */
function covers(): Look {
  const [W, H] = [256, 330];
  type Art = (ctx: CanvasRenderingContext2D) => void;
  const sky = (ctx: CanvasRenderingContext2D, top: string, bottom: string) => {
    const grad = ctx.createLinearGradient(0, 40, 0, H);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    flood(ctx, W, H, '#000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  };
  const disc = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  };
  const ridge = (ctx: CanvasRenderingContext2D, color: string, points: [number, number][]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (const [x, y] of points) ctx.lineTo(x * W, y * H);
    ctx.lineTo(W, H);
    ctx.fill();
  };
  const arts: Art[] = [
    // An adventure at sunset
    (ctx) => {
      sky(ctx, '#17326b', '#ffb457');
      disc(ctx, 168, 176, 44, '#fff0b8');
      ridge(ctx, '#35528f', [[0, 0.66], [0.22, 0.44], [0.42, 0.68], [0.66, 0.5], [1, 0.72]]);
      ridge(ctx, '#1c6b58', [[0, 0.84], [0.3, 0.7], [0.6, 0.84], [1, 0.74]]);
      ridge(ctx, '#0d3a33', [[0, 0.92], [0.5, 0.86], [1, 0.94]]);
    },
    // A race
    (ctx) => {
      sky(ctx, '#e3151f', '#7a0510');
      ctx.fillStyle = '#ffd21f';
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.translate(W * 0.5, H * 0.52);
        ctx.rotate(-0.5);
        ctx.fillRect(-W, -70 + i * 34, W * 2, 12 - i * 1.6);
        ctx.restore();
      }
      for (let y = 0; y < 3; y++) for (let x = 0; x < 11; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#111' : '#fff';
        ctx.fillRect(x * 24, H - 72 + y * 24, 24, 24);
      }
    },
    // Space
    (ctx) => {
      sky(ctx, '#0b0a2a', '#4a1f8a');
      const roll = dice(3);
      for (let i = 0; i < 70; i++) disc(ctx, roll() * W, 50 + roll() * H, 0.6 + roll() * 1.6, '#fff');
      disc(ctx, 120, 205, 66, '#ff7a4d');
      disc(ctx, 102, 188, 46, '#ffa56f');
      ctx.strokeStyle = '#ffe3a8';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(120, 205, 112, 24, -0.35, 0, TAU);
      ctx.stroke();
    },
    // A castle at night
    (ctx) => {
      sky(ctx, '#10131f', '#8d1a22');
      disc(ctx, 74, 118, 30, '#ffe9c4');
      ctx.fillStyle = '#0a0a10';
      for (const [x, w, y] of [[60, 42, 190], [104, 58, 146], [164, 40, 206]]) {
        ctx.fillRect(x, y, w, H);
        for (let k = 0; k < 3; k++) ctx.fillRect(x + (k * w) / 2.5, y - 12, w / 5, 14);
      }
      ctx.fillStyle = '#ffc04a';
      for (const [x, y] of [[126, 186], [126, 226], [78, 224], [180, 240]]) ctx.fillRect(x, y, 10, 18);
    },
    // Under the sea
    (ctx) => {
      sky(ctx, '#bfeaff', '#0a62a8');
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = `rgba(0, 60, 130, ${0.2 + i * 0.1})`;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 8) ctx.lineTo(x, 130 + i * 38 + sin(x / 26 + i * 1.7) * 12);
        ctx.lineTo(W, H);
        ctx.fill();
      }
      ctx.fillStyle = '#ff8a2b';
      ctx.beginPath();
      ctx.ellipse(120, 216, 46, 27, 0, 0, TAU);
      ctx.moveTo(158, 216);
      ctx.lineTo(196, 192);
      ctx.lineTo(196, 240);
      ctx.fill();
      disc(ctx, 98, 208, 6, '#fff');
    },
    // Football
    (ctx) => {
      sky(ctx, '#1f9d4a', '#0c5a2a');
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      for (let i = 0; i < 4; i++) ctx.fillRect(0, 60 + i * 72, W, 36);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(W / 2, 205, 82, 0, TAU);
      ctx.stroke();
      disc(ctx, W / 2, 205, 46, '#fff');
      ctx.fillStyle = '#111';
      star(ctx, W / 2, 205, 20, 5, 0.8);
      for (let i = 0; i < 5; i++) star(ctx, W / 2 + cos(i * 1.2566 - PI / 2) * 40, 205 + sin(i * 1.2566 - PI / 2) * 40, 10, 5, 0.8);
    },
  ];
  return print({
    w: W * 3,
    h: H * 2,
    roughness: 0.2,
    color: (ctx) =>
      arts.forEach((art, i) => {
        ctx.save();
        ctx.translate((i % 3) * W, Math.floor(i / 3) * H);
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.clip();
        art(ctx);
        flood(ctx, W, 46, i === 4 ? '#f2f4f8' : '#0a4fd0');
        // A made-up maker's mark, where a real case has its logo.
        ctx.fillStyle = i === 4 ? '#0a4fd0' : '#fff';
        star(ctx, 24, 24, 12);
        ctx.fillRect(44, 19, 84, 9);
        ctx.restore();
      }),
  });
}

function buildStand(): Kit {
  const g = new THREE.Group();
  const plastic = paint(0x1b1c22, 0.38);
  const steel = paint(0x8a8e98, 0.3, 1);

  // The strip of light round the foot.
  g.add(part(box(2.8, 0.06, 1.8, 0.03), paint(0x000000, 0.5, 0, 2), 0, 0.03, 0));
  g.add(part(box(2.72, 0.24, 1.72, 0.06, 3), plastic, 0, 0.17, 0));
  const top = 0.29;

  // Side plates: wide at the foot, pinched at the waist where the controllers
  // hang, square at the head with two diamond cut-outs.
  const outline = new THREE.Shape();
  outline.moveTo(-0.78, 0);
  outline.lineTo(0.78, 0);
  outline.quadraticCurveTo(0.36, 0.55, 0.42, 1.0);
  outline.quadraticCurveTo(0.46, 1.36, 0.72, 1.4);
  outline.lineTo(0.72, 1.92);
  outline.lineTo(-0.72, 1.92);
  outline.lineTo(-0.72, 1.4);
  outline.quadraticCurveTo(-0.46, 1.36, -0.42, 1.0);
  outline.quadraticCurveTo(-0.36, 0.55, -0.78, 0);
  for (const cy of [1.56, 1.76]) {
    const d = 0.075;
    const hole = new THREE.Path();
    hole.moveTo(0, cy + d);
    hole.lineTo(d, cy);
    hole.lineTo(0, cy - d);
    hole.lineTo(-d, cy);
    hole.closePath();
    outline.holes.push(hole);
  }
  const plate = slab(outline, 0.1, 0.02, 14);
  for (const side of [-1, 1]) {
    const p = part(plate, { ...plastic, unshaded: true }, side * 1.25 - 0.05, top, 0);
    p.rotation.y = PI / 2;
    g.add(p, part(box(0.24, 0.08, 0.3, 0.03), plastic, side * 1.4, top + 1.1, 0));
    const pad = buildController();
    pad.position.set(side * 1.53, top + 0.98, 0);
    pad.rotation.set(0, (side * PI) / 2, -side * 0.1);
    g.add(pad);
  }
  const bar = part(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 20), steel, 0, top + 1.78, 0.42);
  bar.rotation.z = PI / 2;
  g.add(bar);
  for (let i = 0; i < 11; i++) g.add(part(box(0.025, 0.18, 0.08, 0.008, 1), plastic, (i - 5) * 0.2, top + 1.68, 0.42));

  [0.15, 0.42, 0.69].forEach((x) => g.add(part(box(0.18, 0.07, 0.02, 0.01, 1), steel, x, 0.17, 0.86)));
  const button = part(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20), paint(0x000000, 0.4, 0, 1.2), -0.3, 0.17, 0.86);
  button.rotation.x = PI / 2;
  g.add(button);

  // Game cases, each with its cover on both sides and a strip of it on the spine.
  const art = covers();
  for (let i = 0; i < 6; i++) {
    const [cu, cv] = [(i % 3) / 3, 1 - (Math.floor(i / 3) + 1) / 2];
    const geo = new THREE.BoxGeometry(0.13, 1.55, 1.2);
    const uv = geo.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) {
      const face = Math.floor(k / 4);
      // Faces: +x, -x, +y, -y, +z (the spine, facing the front), -z.
      const [u, v] = [uv.getX(k), uv.getY(k)];
      const across = face < 2 ? u : face === 4 ? 0.02 + u * 0.12 : 0.9;
      const up = face === 2 || face === 3 || face === 5 ? 0.95 : v;
      uv.setXY(k, cu + (0.005 + across * 0.99) / 3, cv + (0.005 + up * 0.99) / 2);
    }
    g.add(part(geo, art, (i - 2.5) * 0.2 + 0.3, top + 0.775, 0.05));
  }

  return {
    parts: g,
    scale: 0.95,
    update(time) {
      STUDIO.uGlow.value.setHSL((time * 0.12) % 1, 1, 0.5);
    },
  };
}

// ------------------------------------------------------------------ wine

/** Writes one line of text centred on `x`, shrunk to fit `maxWidth` if needed. */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, font: string): void {
  ctx.font = font;
  const width = ctx.measureText(text).width;
  ctx.save();
  ctx.translate(x, y);
  if (width > maxWidth) ctx.scale(maxWidth / width, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Part of a cylinder's wall, `arc` radians wide, centred on `facing` (0 is the front). */
const wrap = (r: number, y0: number, y1: number, arc: number, facing: number, n: number, uvAt?: (u: number, v: number) => [number, number]) =>
  sheet(n, 1, (u, v): Vec => {
    const a = facing + (u - 0.5) * arc;
    return [sin(a) * r, y0 + (y1 - y0) * v, cos(a) * r];
  }, false, uvAt);

/** A Bordeaux-shaped red wine bottle: dark glass, black capsule, labels from a made-up winery. */
function buildWine(): Kit {
  const g = new THREE.Group();
  const R = 0.41;
  // Straight sides, then high round shoulders into the neck.
  const outline = new THREE.Path();
  outline.moveTo(0, 0.06);
  outline.quadraticCurveTo(R * 0.7, 0.05, R - 0.06, 0);
  outline.quadraticCurveTo(R, 0, R, 0.07);
  outline.lineTo(R, 1.95);
  outline.bezierCurveTo(R, 2.28, 0.17, 2.26, 0.158, 2.56);
  outline.lineTo(0.15, 3.12);
  g.add(part(new THREE.LatheGeometry(outline.getPoints(16), 56), paint(0x10140a, 0.07, 0.12)));

  // One sheet: the front label on the left, the back label and the capsule on the right.
  const ink = '#16181f';
  const cream = '#f4ecdf';
  const copper = '#e39a55';
  const [W, H] = [1024, 640];
  const foil = (ctx: CanvasRenderingContext2D, c: string, d: string) => {
    ctx.strokeStyle = ctx.fillStyle = c;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // Front label, 640 wide.
    ctx.lineWidth = 5;
    ctx.strokeRect(20, 20, 600, 600);
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, 576, 576);
    // A sun rising over terraced vines, for the name.
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(320, 132, 36, PI, 0);
    ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = PI + (i / 8) * PI;
      ctx.beginPath();
      ctx.moveTo(320 + cos(a) * 46, 132 + sin(a) * 46);
      ctx.lineTo(320 + cos(a) * (i % 2 ? 60 : 72), 132 + sin(a) * (i % 2 ? 60 : 72));
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(320, 146 + i * 13, 120 - i * 20, 7, 0, PI, 0);
      ctx.stroke();
    }
    fitText(ctx, 'Quinta do', 320, 254, 320, 'italic 76px "Snell Roundhand", "Apple Chancery", Georgia, cursive');
    fitText(ctx, 'RESERVA', 320, 432, 300, '800 48px Archivo, system-ui, sans-serif');
    ctx.fillRect(70, 470, 500, 3);
    fitText(ctx, 'DOURO', 420, 548, 200, '800 46px Archivo, system-ui, sans-serif');
    // Capsule: a band and the emblem.
    ctx.fillRect(660, 560, 344, 6);
    ctx.fillRect(660, 604, 344, 6);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(832, 500, 26, 0, TAU);
    ctx.stroke();
    star(ctx, 832, 500, 17, 8, 0.4);
    ctx.fillStyle = d;
    fitText(ctx, 'HORIZONTE', 320, 356, 540, 'bold 112px Georgia, "Times New Roman", serif');
    fitText(ctx, '2023', 216, 550, 180, 'bold 56px Georgia, serif');
  };
  const label = print({
    w: W,
    h: H,
    roughness: 0.72,
    foil: 0.26,
    depth: 0.8,
    color: (ctx) => {
      flood(ctx, W, H, ink);
      fibres(ctx, 640, H, 1500, 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.25)');
      // Back label: cream paper with a few lines of small print.
      ctx.fillStyle = cream;
      ctx.fillRect(652, 0, 372, 380);
      ctx.fillStyle = '#5b2a2a';
      ctx.textAlign = 'center';
      fitText(ctx, 'Quinta do Horizonte', 838, 60, 320, 'italic 34px Georgia, serif');
      ctx.fillStyle = 'rgba(60, 40, 40, 0.65)';
      const roll = dice(9);
      for (let i = 0; i < 9; i++) ctx.fillRect(690, 92 + i * 20, 190 + roll() * 100, 6);
      ctx.fillStyle = '#222';
      for (let x = 740; x < 936; x += 6) ctx.fillRect(x, 292, 1 + roll() * 4, 60);
      foil(ctx, copper, cream);
    },
    height: (ctx) => {
      flood(ctx, W, H, '#666');
      fibres(ctx, 640, H, 1500, '#707070', '#5c5c5c');
      foil(ctx, '#999', '#888');
    },
    metal: (ctx) => foil(ctx, '#fff', '#000'),
  });
  const cell = (x0: number, y0: number, x1: number, y1: number) => (u: number, v: number): [number, number] => [(x0 + (x1 - x0) * u) / W, 1 - (y1 + (y0 - y1) * v) / H];
  g.add(part(wrap(R + 0.006, 0.42, 1.66, 2.5, 0, 28, cell(4, 4, 636, 636)), label));
  g.add(part(wrap(R + 0.006, 0.5, 1.36, 1.8, PI, 20, cell(656, 4, 1020, 376)), label));
  // The capsule: the same print front and back.
  for (const facing of [0, PI]) g.add(part(wrap(0.172, 2.5, 3.14, PI, facing, 20, cell(660, 396, 1004, 632)), label));
  const black = paint(0x16161b, 0.3, 0.6);
  g.add(part(turned([[0.172, 3.12], [0.182, 3.13], [0.182, 3.2], [0.168, 3.215], [0.0, 3.21]], 40, 24), black));
  return { parts: g };
}

// ---------------------------------------------------------------- platter

/** A point on a superellipse: a rectangle with rounded corners and gently bulging sides. */
function squircle(angle: number, a: number, b: number, n = 4): [number, number] {
  const c = cos(angle);
  const s = sin(angle);
  const r = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n);
  return [a * c * r, b * s * r];
}

/** The platter's painting: cobalt flowers inside a tiled border, in the manner of old azulejos. */
function delft(): Look {
  const [W, H] = [1200, 800];
  const petals = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, turn = 0) => {
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((i / n) * TAU + turn);
      const g = ctx.createLinearGradient(0, 0, r, 0);
      g.addColorStop(0, '#04185e');
      g.addColorStop(1, '#2c5fc8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(r * 0.55, 0, r * 0.45, r * (1.5 / n), 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#d9a02c';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.17, 0, TAU);
    ctx.fill();
  };
  const leaf = (ctx: CanvasRenderingContext2D, x: number, y: number, a: number, l: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = '#1f4cae';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(l * 0.5, -l * 0.34, l, 0);
    ctx.quadraticCurveTo(l * 0.5, l * 0.34, 0, 0);
    ctx.fill();
    ctx.strokeStyle = '#dfe9fb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(l * 0.12, 0);
    ctx.lineTo(l * 0.86, 0);
    ctx.stroke();
    ctx.restore();
  };
  return print({
    w: W,
    h: H,
    roughness: 0.09,
    color: (ctx) => {
      flood(ctx, W, H, '#ecebe4');
      const at = (t: number, k: number): [number, number] => {
        const [x, y] = squircle(t, (W / 2) * k, (H / 2) * k);
        return [W / 2 + x, H / 2 + y];
      };
      const line = (k: number, width: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i <= 200; i++) ctx.lineTo(...at((i / 200) * TAU, k));
        ctx.closePath();
        ctx.stroke();
      };
      // Border: a cobalt band with flowers on it, between thin lines.
      line(0.895, 74, '#123a9c');
      line(0.985, 7, '#0b2f8f');
      line(0.8, 5, '#0b2f8f');
      line(0.775, 2.5, '#5f8fe0');
      // Evenly spaced along the edge, not by angle, so the corners don't crowd.
      const ring = Array.from({ length: 721 }, (_, i) => at((i / 720) * TAU, 0.895));
      const walked = [0];
      for (let i = 1; i < ring.length; i++) walked.push(walked[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]));
      const N = 28;
      for (let k = 0; k < N; k++) {
        const i = walked.findIndex((d) => d >= (k / N) * walked[720]);
        const [x, y] = ring[i];
        ctx.fillStyle = '#fbfaf5';
        if (k % 2) {
          star(ctx, x, y, 25, 4, 0.36);
        } else {
          for (let p = 0; p < 6; p++) {
            ctx.beginPath();
            ctx.ellipse(x + cos((p / 6) * TAU) * 14, y + sin((p / 6) * TAU) * 14, 10, 6, (p / 6) * TAU, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = '#d9a02c';
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, TAU);
          ctx.fill();
        }
      }
      // A spray of flowers in the middle, the same on both sides.
      const [cx, cy] = [W / 2, H / 2];
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(side * 1.3, 1.3);
        ctx.strokeStyle = '#1b49b4';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        for (const [ex, ey, bx, by] of [[290, -30, 170, -110], [215, 125, 130, 40], [175, -150, 70, -120]]) {
          ctx.beginPath();
          ctx.moveTo(20, 10);
          ctx.quadraticCurveTo(bx, by, ex, ey);
          ctx.stroke();
        }
        for (const [x, y, a, l] of [[110, -66, -1.1, 74], [170, -72, 0.7, 70], [226, -58, -0.7, 66], [104, 28, 1.7, 70], [160, 62, -0.2, 74], [116, -104, 2.7, 58], [262, -42, 1.2, 52]]) leaf(ctx, x, y, a, l);
        petals(ctx, 290, -30, 52, 6, 0.2);
        petals(ctx, 215, 125, 46, 6);
        petals(ctx, 175, -150, 42, 5, 0.4);
        ctx.restore();
      }
      petals(ctx, cx, cy, 150, 10);
      petals(ctx, cx, cy, 90, 8, 0.2);
    },
  });
}

/** A painted porcelain serving platter with a gold rim, shown on a plate stand. */
function buildPlatter(): Kit {
  const g = new THREE.Group();
  const A = 1.5;
  const B = 1.0;
  // How high the dish is at each distance from its middle.
  const rise = (k: number) => 0.15 * Math.pow(Math.max(0, (k - 0.72) / 0.28), 1.6);
  const face = sheet(96, 16, (u, v) => {
    // More rings towards the edge, where it curves.
    const k = Math.max(0.001, 1 - (1 - v) * (1 - v));
    const [x, z] = squircle(u * TAU, A * k, B * k);
    return [x, rise(k), z];
  }, false, (u, v) => {
    const k = 1 - (1 - v) * (1 - v);
    const [x, z] = squircle(u * TAU, k, k);
    return [0.5 + x / 2, 0.5 - z / 2];
  });
  const glaze = paint(0xf6f3ea, 0.12);
  const under = sheet(72, 8, (u, v) => {
    const k = Math.max(0.001, v);
    const [x, z] = squircle(u * TAU, A * k, B * k);
    return [x, rise(k) - 0.045 * (1 - 0.6 * Math.max(0, (k - 0.75) * 4)), z];
  }, true);

  // The dish lies in its own frame, face up; the pivot tilts it towards the audience.
  const pivot = new THREE.Group();
  // The face winds the other way round its normal, so check which side is up.
  const up = face.getAttribute('normal').getY(97 * 4) > 0;
  pivot.add(part(up ? face : flipped(face), delft()), part(up ? under : flipped(under), glaze));
  const edge = (k: number, y: number) => Array.from({ length: 64 }, (_, i) => {
    const [x, z] = squircle((i / 64) * TAU, A * k, B * k);
    return v3(x, y, z);
  });
  pivot.add(part(tube(edge(1, 0.145), 0.026, 160, true), GOLD));
  pivot.add(part(tube(edge(0.62, -0.06), 0.03, 90, true, 6), glaze));

  const tilt = 1.2;
  pivot.rotation.x = tilt;
  pivot.position.set(0, B * sin(tilt) + 0.14, -0.05);
  g.add(pivot);

  // Plate stand in turned walnut: two feet, a lip in front and a back leg.
  const wood = paint(0x5a3018, 0.32);
  g.add(part(box(1.9, 0.1, 0.16, 0.04, 3), wood, 0, 0.1, 0.3));
  for (const side of [-1, 1]) {
    g.add(part(box(0.14, 0.1, 1.2, 0.04, 3), wood, side * 0.62, 0.05, -0.1));
    g.add(part(turned([[0, 0], [0.075, 0.01], [0.09, 0.07], [0.05, 0.13], [0.07, 0.19], [0.0, 0.25]], 20, 20), wood, side * 0.62, 0.1, 0.44));
    const leg = part(box(0.1, 1.5, 0.07, 0.03, 2), wood, side * 0.45, 0.76, -0.5);
    leg.rotation.x = 0.32;
    g.add(leg);
  }
  return { parts: g, facesFront: true };
}

/** The same shape, seen from its other side. */
function flipped(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = geo.getAttribute('normal');
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  geo.setIndex(Array.from(geo.index!.array).reverse());
  return geo;
}

// ------------------------------------------------------------------ gift

/** A wrapped present: the stand-in for a prize without a model of its own. */
function buildGift(): Kit {
  const g = new THREE.Group();
  const paper = wrapping();
  const satin = paint(0xffc22e, 0.3, 0.55);
  g.add(part(box(2, 1.5, 2, 0.05, 3), paper, 0, 0.75, 0));
  g.add(part(tile(box(2.14, 0.4, 2.14, 0.05, 3), 1.07, 0.26), paper, 0, 1.64, 0));
  // Ribbon over both sides, lid included.
  for (const turn of [0, PI / 2]) {
    const bands = new THREE.Group();
    bands.rotation.y = turn;
    bands.add(part(box(0.34, 1.46, 2.04, 0.02), satin, 0, 0.75, 0), part(box(0.34, 0.43, 2.18, 0.02), satin, 0, 1.64, 0));
    g.add(bands);
  }

  // The bow: loops of ribbon in two tiers, two tails, and a knot.
  const y0 = 1.86;
  const loop = (a: number, length: number, height: number, lift: number) => {
    const out = v3(cos(a), 0, sin(a));
    const path = (t: number) => {
      const th = t * TAU;
      const r = (length * (1 - cos(th))) / 2;
      return out.clone().multiplyScalar(r).setY(y0 + 0.05 + (r / length) * lift - sin(th) * height * (0.35 + (0.65 * r) / length));
    };
    for (const face of ribbon(path, v3(-sin(a), 0, cos(a)), (t) => 0.1 + 0.32 * Math.pow(sin(PI * Math.min(1, Math.max(0, t))), 0.7), 26)) g.add(part(face, satin));
  };
  for (let i = 0; i < 6; i++) loop((i / 6) * TAU + 0.26, 0.86, 0.23, 0.2);
  for (let i = 0; i < 5; i++) loop((i / 5) * TAU + 0.7, 0.58, 0.2, 0.5);
  const knot = part(ball(0.15, 18), satin, 0, y0 + 0.24, 0);
  knot.scale.y = 0.8;
  g.add(knot);
  for (const side of [-1, 1]) {
    const a = 0.9 + (side > 0 ? 0 : PI);
    const path = (t: number) => v3(cos(a) * t * 1.02, y0 + 0.03 + Math.abs(sin(t * 7)) * 0.07, sin(a) * t * 1.02);
    for (const face of ribbon(path, v3(-sin(a), 0, cos(a)), () => 0.3, 18)) g.add(part(face, satin));
  }
  return { parts: g, scale: 0.8 };
}

// ----------------------------------------------------------------- basket

/** A gift hamper: a wicker basket with a handle, lined with gingham, full of good things. */
function buildBasket(): Kit {
  const g = new THREE.Group();
  const willow = wicker();
  const cane = paint(0xb9793a, 0.5);
  const H = 1.1;
  // The basket opens out towards the top.
  const wall = (u: number, k: number): [number, number] => squircle(u * TAU, 1.02 + 0.2 * k, 0.66 + 0.16 * k, 5);
  const around = (u: number, v: number): Vec => {
    const [x, z] = wall(u, v);
    return [x, v * H, z];
  };
  g.add(part(tile(sheet(72, 6, around, true), 9, 3), willow));
  g.add(part(tile(sheet(72, 2, (u, v) => {
    const [x, y, z] = around(u, 0.55 + v * 0.45);
    return [x * 0.96, y, z * 0.95];
  }), 9, 1.4), willow));
  // Two canes twisted round each other along the rim, the foot and the handle.
  const braid = (path: (t: number) => THREE.Vector3, r: number, twists: number, closed: boolean, segments: number) => {
    for (const phase of [0, PI]) {
      const points = Array.from({ length: segments }, (_, i) => {
        const t = i / (closed ? segments : segments - 1);
        const p = path(t);
        const ahead = path(t + 1e-3).sub(path(t - 1e-3)).normalize();
        const side = ahead.clone().cross(Math.abs(ahead.y) > 0.9 ? v3(0, 0, 1) : v3(0, 1, 0)).normalize();
        const up = side.clone().cross(ahead);
        const a = t * twists * TAU + phase;
        return p.addScaledVector(side, cos(a) * r).addScaledVector(up, sin(a) * r);
      });
      g.add(part(tube(points, r * 1.05, segments * 2, closed, 6), cane));
    }
  };
  const loop = (k: number, y: number) => (t: number) => {
    const [x, z] = wall(t, k);
    return v3(x, y, z);
  };
  braid(loop(1, H), 0.05, 26, true, 150);
  braid(loop(0, 0.05), 0.04, 26, true, 150);
  braid((t) => v3(-cos(t * PI) * 1.16, H + Math.pow(Math.max(0, sin(t * PI)), 0.8) * 1.12, 0), 0.05, 13, false, 80);

  // The cloth: up from the inside, over the rim, hanging outside in points.
  const cloth = gingham();
  const drape = (u: number, v: number): Vec => {
    const point = Math.abs(((u * 10) % 1) * 2 - 1);
    const drop = 0.24 + 0.2 * point;
    const [x, z] = wall(u, 1);
    if (v < 0.4) {
      const t = v / 0.4;
      return [x * (0.86 + 0.14 * t), H - 0.1 + 0.22 * sin((t * PI) / 2), z * (0.8 + 0.2 * t)];
    }
    const t = (v - 0.4) / 0.6;
    const ripple = 1 + 0.02 * sin(u * TAU * 20) * t;
    const bulge = 1 + 0.115 * sin(Math.min(1, t * 4) * PI * 0.5) - 0.045 * t;
    return [x * bulge * ripple, H + 0.12 - (drop + 0.04) * Math.pow(t, 1.5) - 0.02 * t, z * (bulge + 0.03) * ripple];
  };
  g.add(part(tile(sheet(120, 10, drape), 14, 1.6), cloth));
  g.add(part(sheet(48, 1, (u, v) => {
    const [x, z] = wall(u, 1);
    return [x * 0.93 * v, H - 0.12, z * 0.9 * v];
  }, true, (u, v) => {
    const [x, z] = wall(u, 1);
    return [x * v * 1.6, z * v * 1.6];
  }), cloth));

  // What's inside.
  const y = H - 0.12;
  const glass = paint(0x0e3a1e, 0.07, 0.15);
  const bottle = new THREE.Group();
  bottle.add(part(turned([[0.17, -0.2], [0.17, 0.1], [0.17, 0.5], [0.16, 0.62], [0.08, 0.78], [0.06, 0.9], [0.06, 1.05]], 28, 40), glass));
  bottle.add(part(new THREE.CylinderGeometry(0.068, 0.07, 0.3, 20), GOLD, 0, 0.98, 0));
  bottle.add(part(new THREE.CylinderGeometry(0.174, 0.174, 0.3, 28, 1, true), paint(0xf4ead2, 0.7), 0, 0.3, 0));
  bottle.add(part(new THREE.CylinderGeometry(0.176, 0.176, 0.05, 28, 1, true), GOLD, 0, 0.3, 0));
  bottle.position.set(-0.68, y, -0.18);
  bottle.rotation.z = 0.12;
  g.add(bottle);
  g.add(part(turned([[0, 0], [0.2, 0.01], [0.225, 0.06], [0.225, 0.34], [0.18, 0.41], [0.18, 0.44]], 28, 30), paint(0xf09a14, 0.08, 0.1), -0.12, y, -0.32));
  g.add(part(turned([[0.27, 0.38], [0.2, 0.44], [0.2, 0.5], [0.1, 0.54], [0, 0.545]], 28, 20), paint(0xd0101c, 0.6), -0.12, y, -0.32));
  // A loaf with cuts across the crust.
  const crust = paint(0xc27a2c, 0.65);
  const crumb = paint(0xf0cf95, 0.8);
  const loaf = new THREE.Group();
  const bread = part(ball(0.27, 24), crust);
  bread.scale.set(2.1, 0.85, 1);
  loaf.add(bread);
  for (const x of [-0.28, -0.08, 0.12, 0.32]) {
    const cut = part(new THREE.TorusGeometry(0.21, 0.028, 6, 14, PI * 0.8), crumb, x, 0.02, 0);
    cut.rotation.set(0, PI / 2 + 0.5, PI * 0.1, 'YXZ');
    loaf.add(cut);
  }
  loaf.position.set(0.56, y + 0.24, -0.22);
  loaf.rotation.set(0, 0.3, 0.22);
  g.add(loaf);
  // Apples, grapes and a wedge of cheese along the front.
  const skin = paint(0xd21420, 0.22);
  const stem = paint(0x4a2f12, 0.8);
  for (const [x, z, r] of [[-0.32, 0.3, 0.2], [0.04, 0.36, 0.19], [-0.14, 0.06, 0.18]]) {
    const apple = part(turned([[0.0, -0.8], [0.35, -0.95], [0.85, -0.5], [1.0, 0.1], [0.8, 0.65], [0.4, 0.85], [0.0, 0.6]], 22, 24), skin, x, y + r * 0.85, z);
    apple.scale.setScalar(r);
    g.add(apple, part(new THREE.CylinderGeometry(0.012, 0.018, 0.13, 6), stem, x, y + r * 1.75, z));
  }
  const grape = paint(0x5a1a78, 0.2);
  const roll = dice(21);
  for (let i = 0; i < 22; i++) {
    const t = i / 22;
    const a = i * 2.4;
    const r = 0.17 * (1 - t * 0.6);
    g.add(part(ball(0.07, 10), grape, 0.46 + cos(a) * r + t * 0.16, y + 0.07 + (1 - t) * 0.16 * roll() + 0.04, 0.36 + sin(a) * r * 0.8));
  }
  const wedge = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.44, 0), new THREE.Vector2(0, 0.26)]);
  const cheese = part(slab(wedge, 0.18, 0.015), paint(0xffcb3d, 0.5), -0.86, y + 0.02, 0.2);
  cheese.rotation.y = 0.35;
  g.add(cheese);
  return { parts: g };
}

// --------------------------------------------------------------- envelope

/** A voucher envelope standing on a little gold easel, sealed with wax, a card peeking out. */
function buildEnvelope(): Kit {
  const g = new THREE.Group();
  const [w, h] = [2.6, 1.7];
  const body = new THREE.Group();

  // One sheet: the envelope's front above, the card below.
  const [W, H, F] = [1024, 1150, 670];
  const folds = (ctx: CanvasRenderingContext2D, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, F);
    ctx.lineTo(W / 2, F * 0.42);
    ctx.lineTo(W, F);
    ctx.stroke();
  };
  const foil = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 8;
    ctx.strokeRect(24, F + 24, W - 48, H - F - 48);
    ctx.lineWidth = 3;
    ctx.strokeRect(40, F + 40, W - 80, H - F - 80);
    // Fine rosettes either side of the €, as on a banknote.
    for (const x of [230, W - 230]) {
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.ellipse(x, F + 150, 96, 34, (i / 14) * PI, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.font = 'bold 230px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('€', W / 2, F + 160);
  };
  const stationery = print({
    w: W,
    h: H,
    roughness: 0.75,
    foil: 0.22,
    depth: 0.9,
    detailScale: 0.75,
    color: (ctx) => {
      flood(ctx, W, H, '#f6e9cb');
      fibres(ctx, W, F, 5000, 'rgba(255,255,255,0.45)', 'rgba(150,110,50,0.16)');
      folds(ctx, 'rgba(120, 84, 30, 0.35)', 5);
      ctx.fillStyle = '#0c2496';
      ctx.fillRect(0, F, W, H - F);
      foil(ctx, '#ffc43a');
    },
    height: (ctx) => {
      flood(ctx, W, H, '#777');
      fibres(ctx, W, F, 5000, '#828282', '#6c6c6c');
      folds(ctx, '#4a4a4a', 7);
      foil(ctx, '#aaa');
    },
    metal: (ctx) => foil(ctx, '#fff'),
  });
  const cell = (y0: number, y1: number) => (geo: THREE.BufferGeometry) => {
    // Every face shows its part of the sheet; only the front is ever seen.
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (y1 + (y0 - y1) * uv.getY(i)) / H);
    return geo;
  };
  body.add(part(cell(4, F - 4)(box(w, h, 0.07, 0.03)), stationery, 0, h / 2, 0));
  const cw = w - 0.36;
  body.add(part(cell(F + 2, H - 2)(box(cw, (cw * (H - F)) / W, 0.03, 0.012)), stationery, 0, h + 0.04, -0.06));

  // The flap, folded down over the front, with a gold border.
  const flap = (inset: number) => new THREE.Shape([new THREE.Vector2(-w / 2 + inset * 2.2, h - inset), new THREE.Vector2(0, h * 0.4 + inset * 1.3), new THREE.Vector2(w / 2 - inset * 2.2, h - inset)]);
  body.add(part(slab(flap(0.03), 0.02, 0.012), GOLD, 0, 0, 0.045));
  body.add(part(slab(flap(0.075), 0.03, 0.012), paint(0xeed9ac, 0.7), 0, 0, 0.055));

  // Red wax, pressed with a star, where the flap's tip lands.
  const wax = paint(0xb50f1e, 0.25);
  const tip = h * 0.44;
  const blob = (u: number) => 0.27 + 0.022 * sin(u * TAU * 5 + 1) + 0.014 * sin(u * TAU * 8);
  const seal = sheet(48, 12, (u, v) => {
    // Out from the middle: the pressed disc, a raised lip, then down to the paper.
    const r = blob(u) * v;
    const z = v < 0.62 ? 0.05 : 0.05 + 0.045 * sin(((v - 0.62) / 0.38) * PI * 0.9) - 0.05 * Math.pow((v - 0.62) / 0.38, 3);
    return [cos(u * TAU) * r, sin(u * TAU) * r, z];
  }, true);
  body.add(part(seal, wax, 0, tip, 0.09));
  const points = Array.from({ length: 10 }, (_, i) => {
    const [r, a] = [i % 2 ? 0.055 : 0.13, (i / 10) * TAU + PI / 2];
    return new THREE.Vector2(cos(a) * r, sin(a) * r);
  });
  body.add(part(slab(new THREE.Shape(points), 0.015, 0.012), paint(0xd3202e, 0.22), 0, tip, 0.14));

  // Leaning back a little on a gold easel: a ledge in front and a leg behind.
  body.rotation.x = -0.16;
  body.position.set(0, 0.12, 0.15);
  g.add(body);
  g.add(part(box(w * 0.8, 0.1, 0.46, 0.04, 3), GOLD, 0, 0.05, 0.16), part(box(w * 0.8, 0.12, 0.06, 0.025, 2), GOLD, 0, 0.12, 0.36));
  const leg = part(box(0.1, h * 0.95, 0.08, 0.03), GOLD, 0, h * 0.42, -0.42);
  leg.rotation.x = 0.35;
  g.add(leg);
  return { parts: g, facesFront: true, scale: 0.95 };
}

// ------------------------------------------------------------------ photo

const SHADOW_SIZE = 64;
const SHADOW_REACH = 2;

/** Melts a kit into what stands on the pedestal, with its shadow. */
function finish(kit: Kit, fixedSize = false): Model {
  const { group, positions, index } = melt(kit.parts, fixedSize ? undefined : (bounds) => {
    // Every prize gets the same footprint on the turntable.
    const size = bounds.getSize(new THREE.Vector3());
    const centre = bounds.getCenter(new THREE.Vector3());
    const k = Math.min(3.2 / size.y, 3.3 / Math.max(size.x, size.z)) * (kit.scale ?? 1);
    return new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-centre.x, -bounds.min.y, -centre.z));
  });
  const shadow = shadowMesh(footprint(positions, index, SHADOW_SIZE, SHADOW_REACH), SHADOW_SIZE, SHADOW_REACH);
  const { floats, facesFront, update } = kit;
  return { object: group, shadow, floats, facesFront, update };
}

/** The gold frame and its easel, for a picture this wide and high. */
function buildFrame(pw: number, ph: number): { parts: THREE.Group; middle: number } {
  const g = new THREE.Group();
  const frame = new THREE.Group();
  const [border, bar] = [0.14, 0.17];
  const [mw, mh] = [pw + border * 2, ph + border * 2];
  const [ow, oh] = [mw + bar * 2, mh + bar * 2];
  frame.add(part(box(mw, mh, 0.1, 0.01, 1), paint(0xfbf6ee, 0.85)));
  frame.add(part(box(mw, mh, 0.02, 0.005, 1), paint(0x0a1f78, 0.5), 0, 0, -0.06));
  // Two steps of moulding: a wide bar, and a slim raised one on its inner edge.
  for (const [thick, deep, inset] of [[bar, 0.2, 0], [0.06, 0.28, bar - 0.05]]) {
    const [w, h] = [ow - inset * 2, oh - inset * 2];
    for (const side of [-1, 1]) {
      frame.add(part(box(w, thick, deep, 0.035, 3), GOLD, 0, side * (h - thick) / 2, 0));
      frame.add(part(box(thick, h, deep, 0.035, 3), GOLD, side * (w - thick) / 2, 0, 0));
    }
  }
  const middle = oh / 2 + 0.12;
  frame.position.set(0, middle, 0.1);
  frame.rotation.x = -0.1;
  g.add(frame);
  // The easel: a gold ledge in front, and a leg behind.
  g.add(part(box(2.2, 0.12, 0.45, 0.04, 3), GOLD, 0, 0.06, 0.2));
  const leg = part(box(0.12, 2.3, 0.1, 0.03), GOLD, 0, 1.05, -0.45);
  leg.rotation.x = 0.35;
  g.add(leg);
  return { parts: g, middle };
}

/**
 * A photo of the real prize in a gold frame on an easel. The picture loads in
 * the background; `onError` is called if it can't be read.
 */
export function buildPhoto(src: string, onError: () => void): Model {
  const object = new THREE.Group();
  const shadow = new THREE.Group();
  const picture = new THREE.MeshBasicMaterial({ color: 0x1b2a6b });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), picture);

  /** Sizes the picture to its own shape, within a 2.6 × 2.4 area, and builds the frame round it. */
  const fit = (aspect: number) => {
    const [pw, ph] = aspect >= 2.6 / 2.4 ? [2.6, 2.6 / aspect] : [2.4 * aspect, 2.4];
    const { parts, middle } = buildFrame(pw, ph);
    const model = finish({ parts }, true);
    photo.scale.set(pw, ph, 1);
    photo.rotation.x = -0.1;
    photo.position.set(0, middle + 0.052 * sin(0.1), 0.1 + 0.052 * cos(0.1));
    // Always the same size on the pedestal, whatever the photo's shape.
    object.clear().add(model.object, photo);
    shadow.clear().add(model.shadow);
  };
  fit(4 / 3);

  new THREE.TextureLoader().load(
    src,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      picture.map = texture;
      picture.color.set(0xffffff);
      picture.needsUpdate = true;
      const img = texture.image as { width: number; height: number };
      fit(img.width / img.height || 4 / 3);
    },
    undefined,
    onError,
  );
  return { object, shadow, facesFront: true };
}

const BUILDERS: Record<PrizeModel, () => Kit> = {
  gift: buildGift,
  basket: buildBasket,
  envelope: buildEnvelope,
  wine: buildWine,
  balloon: buildBalloon,
  stand: buildStand,
  platter: buildPlatter,
};

export const buildPrize = (kind: PrizeModel): Model => finish(BUILDERS[kind]());
