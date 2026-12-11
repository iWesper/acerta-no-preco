import * as THREE from 'three';
import type { PrizeModel } from './config';

export interface Model {
  object: THREE.Object3D;
  /** Hangs in the air above the pedestal instead of sitting on it. */
  floats?: boolean;
  /** Flat, with a front: sways to face the audience instead of turning all the way round. */
  facesFront?: boolean;
  /** Already built at its size on the pedestal: not measured and scaled to fit. */
  fixedSize?: boolean;
  /** Shown smaller than the standard fit (a solid box fills more of the frame). */
  scale?: number;
  update?(time: number): void;
}

export function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

const std = (color: number, roughness = 0.6, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** A chain of alternating links between two points. */
function chain(from: THREE.Vector3, to: THREE.Vector3, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const dir = to.clone().sub(from);
  const len = dir.length();
  dir.normalize();
  const geo = new THREE.TorusGeometry(0.034, 0.009, 6, 12);
  const align = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const quarter = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const n = Math.max(2, Math.round(len / 0.052));
  for (let i = 0; i <= n; i++) {
    const link = new THREE.Mesh(geo, mat);
    link.position.copy(from).addScaledVector(dir, (len * i) / n);
    link.quaternion.copy(align);
    if (i % 2) link.quaternion.multiply(quarter);
    link.scale.y = 1.25;
    g.add(link);
  }
  return g;
}

// ---------------------------------------------------------------- balloon

function buildBalloon(): Model {
  const g = new THREE.Group();

  const profile = new THREE.SplineCurve(
    [
      [0.4, 0], [0.5, 0.25], [0.74, 0.8], [0.93, 1.35], [1.0, 1.8],
      [0.93, 2.15], [0.72, 2.42], [0.4, 2.58], [0.0, 2.63],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
  ).getPoints(48);
  const stripes = canvasTexture(240, 4, (ctx) => {
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? '#f6f1f1' : '#c4161c';
      ctx.fillRect(i * 20, 0, 20, 4);
    }
  });
  stripes.wrapS = THREE.RepeatWrapping;
  const envelope = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 64),
    new THREE.MeshPhysicalMaterial({ map: stripes, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 }),
  );
  g.add(envelope);

  const gold = std(0xb8862b, 0.35, 0.9);
  const ring = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.13, 40, 1, true), gold, 0, -0.04, 0);
  (ring.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  g.add(ring);

  const iron = std(0x1b1b1f, 0.5, 0.8);
  const basketTop = -1.22;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    g.add(
      chain(
        new THREE.Vector3(dx * 0.4, -0.1, dz * 0.4),
        new THREE.Vector3(dx * 0.44, basketTop, dz * 0.44),
        iron,
      ),
    );
  }
  g.add(chain(new THREE.Vector3(0, 2.63, 0), new THREE.Vector3(0, 3.05, 0), iron));

  const wicker = canvasTexture(256, 128, (ctx) => {
    ctx.fillStyle = '#8a5a26';
    ctx.fillRect(0, 0, 256, 128);
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 16; col++) {
        const off = row % 2 ? 8 : 0;
        ctx.fillStyle = (row + col) % 2 ? '#a9753a' : '#6f4519';
        ctx.fillRect(col * 16 + off + 1, row * 16 + 2, 14, 12);
      }
    }
  });
  wicker.wrapS = THREE.RepeatWrapping;
  wicker.repeat.set(2, 1);
  g.add(
    mesh(
      new THREE.CylinderGeometry(0.46, 0.38, 0.46, 32),
      new THREE.MeshStandardMaterial({ map: wicker, roughness: 0.9 }),
      0,
      basketTop - 0.23,
      0,
    ),
  );
  const snow = std(0xffffff, 0.8);
  const rim = mesh(new THREE.TorusGeometry(0.46, 0.07, 12, 40), snow, 0, basketTop, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  g.add(mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 32), snow, 0, basketTop, 0));

  const grey = std(0x8c9096, 0.7);
  for (const a of [0.6, 2.4, 4.4]) {
    const bag = mesh(new THREE.SphereGeometry(0.075, 12, 10), grey, Math.cos(a) * 0.49, basketTop - 0.2, Math.sin(a) * 0.49);
    bag.scale.y = 1.5;
    g.add(bag);
  }
  const wreath = mesh(new THREE.TorusGeometry(0.075, 0.028, 8, 16), std(0x1d6b2c, 0.8), 0.46, basketTop - 0.2, 0);
  wreath.rotation.y = Math.PI / 2;
  g.add(wreath);

  // Santa
  const red = std(0xc4161c, 0.6);
  const black = std(0x111111, 0.6);
  const santa = new THREE.Group();
  santa.position.set(-0.16, basketTop, 0.08);
  santa.add(mesh(new THREE.SphereGeometry(0.17, 20, 16), red, 0, 0.14, 0));
  const belt = mesh(new THREE.TorusGeometry(0.165, 0.02, 8, 24), black, 0, 0.12, 0);
  belt.rotation.x = Math.PI / 2;
  santa.add(belt);
  santa.add(mesh(new THREE.SphereGeometry(0.095, 16, 12), std(0xf2c29b, 0.7), 0, 0.36, 0));
  const beard = mesh(new THREE.SphereGeometry(0.085, 16, 12), snow, 0, 0.31, 0.05);
  beard.scale.set(1, 0.9, 0.7);
  santa.add(beard);
  santa.add(mesh(new THREE.ConeGeometry(0.09, 0.2, 16), red, 0, 0.5, 0));
  const brim = mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 20), snow, 0, 0.42, 0);
  brim.rotation.x = Math.PI / 2;
  santa.add(brim);
  santa.add(mesh(new THREE.SphereGeometry(0.03, 8, 8), snow, 0, 0.61, 0));
  for (const side of [-1, 1]) {
    const arm = mesh(new THREE.CapsuleGeometry(0.04, 0.2, 4, 8), red, side * 0.2, 0.33, 0);
    arm.rotation.z = -side * 0.7;
    santa.add(arm);
    santa.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), black, side * 0.3, 0.46, 0));
  }
  g.add(santa);

  // Tree
  const green = std(0x14622a, 0.8);
  [0.18, 0.14, 0.1].forEach((r, i) => {
    g.add(mesh(new THREE.ConeGeometry(r, 0.24, 14), green, 0.2, basketTop + 0.14 + i * 0.15, -0.08));
  });
  g.add(mesh(new THREE.OctahedronGeometry(0.05), std(0xffd23f, 0.3, 0.6), 0.2, basketTop + 0.62, -0.08));

  // Presents
  const ribbon = std(0xffd23f, 0.5);
  const present = (size: number, color: number, x: number, z: number) => {
    const p = new THREE.Group();
    p.position.set(x, basketTop + size / 2 + 0.02, z);
    p.add(mesh(new THREE.BoxGeometry(size, size, size), std(color, 0.6)));
    p.add(mesh(new THREE.BoxGeometry(size * 1.03, size * 1.03, size * 0.2), ribbon));
    p.add(mesh(new THREE.BoxGeometry(size * 0.2, size * 1.03, size * 1.03), ribbon));
    g.add(p);
  };
  present(0.16, 0x1e88e5, 0.12, 0.22);
  present(0.12, 0xb3122b, -0.04, 0.28);

  return { object: g, floats: true };
}

// ------------------------------------------------------------ game stand

/** A white two-tone gamepad, facing +z. */
function buildController(): THREE.Group {
  const c = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf1f2f4, roughness: 0.45, clearcoat: 0.3 });
  const grey = std(0xa9adb3, 0.55);
  const dark = std(0x1a1b20, 0.45);
  const glow = new THREE.MeshBasicMaterial({ color: 0x4f8dff, toneMapped: false });

  const body = mesh(new THREE.SphereGeometry(0.5, 32, 24), white, 0, 0.05, 0);
  body.scale.set(1.02, 0.46, 0.36);
  c.add(body);
  // Dark centre section between the grips, with the two sticks on it.
  const centre = mesh(new THREE.SphereGeometry(0.5, 24, 18), dark, 0, -0.1, 0.03);
  centre.scale.set(0.62, 0.34, 0.34);
  c.add(centre);
  const touchpad = mesh(new THREE.SphereGeometry(0.5, 24, 18), white, 0, 0.12, 0.1);
  touchpad.scale.set(0.38, 0.24, 0.2);
  c.add(touchpad);

  for (const side of [-1, 1]) {
    const grip = mesh(new THREE.CapsuleGeometry(0.135, 0.46, 8, 20), white, side * 0.4, -0.3, -0.03);
    grip.rotation.z = side * 0.3;
    grip.scale.z = 0.92;
    c.add(grip);
    const stick = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.08, 20), dark, side * 0.17, -0.12, 0.2);
    stick.rotation.x = Math.PI / 2;
    c.add(stick);
    c.add(mesh(new THREE.BoxGeometry(0.22, 0.09, 0.16), grey, side * 0.33, 0.26, -0.02));
    c.add(mesh(new THREE.BoxGeometry(0.016, 0.17, 0.03), glow, side * 0.2, 0.11, 0.165));
    // D-pad on the left, action buttons on the right.
    for (const [dx, dy] of [[0, 0.06], [0, -0.06], [0.06, 0], [-0.06, 0]]) {
      const geo = side < 0 ? new THREE.BoxGeometry(0.05, 0.05, 0.03) : new THREE.SphereGeometry(0.03, 10, 8);
      c.add(mesh(geo, grey, side * 0.36 + dx, 0.07 + dy, 0.125));
    }
  }
  return c;
}

function buildStand(): Model {
  const g = new THREE.Group();
  const plastic = std(0x101012, 0.75);

  const led = new THREE.MeshBasicMaterial({ color: 0xff0055, toneMapped: false });
  g.add(mesh(new THREE.BoxGeometry(2.76, 0.05, 1.76), led, 0, 0.025, 0));
  g.add(mesh(new THREE.BoxGeometry(2.7, 0.24, 1.7), plastic, 0, 0.17, 0));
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
  for (const cy of [1.6, 1.75]) {
    const d = 0.055;
    const hole = new THREE.Path();
    hole.moveTo(0, cy + d);
    hole.lineTo(d, cy);
    hole.lineTo(0, cy - d);
    hole.lineTo(-d, cy);
    hole.closePath();
    outline.holes.push(hole);
  }
  const plateGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.14, bevelEnabled: false, curveSegments: 16 });
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(plateGeo, plastic);
    plate.rotation.y = Math.PI / 2;
    plate.position.set(side * 1.25 - 0.07, top, 0);
    g.add(plate);
    const hook = mesh(new THREE.BoxGeometry(0.2, 0.08, 0.3), plastic, side * 1.4, top + 1.12, 0);
    g.add(hook);
    const pad = buildController();
    pad.position.set(side * 1.52, top + 0.98, 0);
    pad.rotation.y = (side * Math.PI) / 2;
    pad.rotation.z = -side * 0.12;
    g.add(pad);
  }
  const bar = mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.5, 16), plastic, 0, top + 1.78, 0.42);
  bar.rotation.z = Math.PI / 2;
  g.add(bar);
  // Dividers hanging from the bar that keep the cases upright.
  for (let i = 0; i < 11; i++) {
    g.add(mesh(new THREE.BoxGeometry(0.02, 0.16, 0.06), plastic, (i - 5) * 0.2, top + 1.68, 0.42));
  }

  const port = std(0x3a3b40, 0.4, 0.5);
  [0.15, 0.42, 0.69].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.16, 0.06, 0.02), port, x, 0.17, 0.855)));
  const button = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 16), port, -0.3, 0.17, 0.855);
  button.rotation.x = Math.PI / 2;
  g.add(button);

  // Game cases: header colour, then the two colours of the cover art.
  const games: [string, string, string][] = [
    ['#0a47b8', '#3f8f6b', '#d9c9a0'],
    ['#0a47b8', '#a3161b', '#5c0d10'],
    ['#0a47b8', '#7a0f14', '#2a2a2e'],
    ['#0a47b8', '#15151a', '#a3161b'],
    ['#f2f2f2', '#9db4c8', '#dfe7ee'],
    ['#0a47b8', '#2f5f8f', '#a9c4d8'],
  ];
  const caseBlue = new THREE.MeshPhysicalMaterial({ color: 0x1456c8, roughness: 0.3, clearcoat: 0.6 });
  const caseWhite = new THREE.MeshPhysicalMaterial({ color: 0xe8eaee, roughness: 0.3, clearcoat: 0.6 });
  games.forEach(([header, a, b], i) => {
    const paint = (w: number) =>
      canvasTexture(w, 512, (ctx) => {
        const grad = ctx.createLinearGradient(0, 80, 0, 512);
        grad.addColorStop(0, a);
        grad.addColorStop(1, b);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, 512);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(w * 0.38, 130, w * 0.22, 250);
        ctx.fillStyle = header;
        ctx.fillRect(0, 0, w, 84);
      });
    const shell = header === '#f2f2f2' ? caseWhite : caseBlue;
    const spine = new THREE.MeshStandardMaterial({ map: paint(64), roughness: 0.35 });
    const cover = new THREE.MeshStandardMaterial({ map: paint(400), roughness: 0.35 });
    // Faces: +x, -x, +y, -y, +z (spine, facing the front), -z.
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.55, 1.2), [cover, cover, shell, shell, spine, shell]);
    box.position.set((i - 2.5) * 0.2 + 0.3, top + 0.775, 0.05);
    g.add(box);
  });

  return {
    object: g,
    update(time) {
      led.color.setHSL((time * 0.12) % 1, 1, 0.55);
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

/** A Bordeaux-shaped red wine bottle: dark glass, black capsule, charcoal label from a made-up winery. */
function buildWine(): Model {
  const g = new THREE.Group();
  const R = 0.41;
  const profile = new THREE.SplineCurve(
    [
      [0, 0], [R - 0.04, 0], [R, 0.05], [R, 1.95], [R - 0.03, 2.12], [0.27, 2.32],
      [0.17, 2.5], [0.155, 2.65], [0.155, 3.15],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
  ).getPoints(80);
  // Very dark red glass: the clearcoat gives it the bright highlights that
  // separate it from the matte label.
  g.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(profile, 56),
      new THREE.MeshPhysicalMaterial({
        color: 0x1c0408,
        roughness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.4,
      }),
    ),
  );

  const copper = '#d08a4c';
  const ink = '#1d1f26';

  // Label on the front only; the rest of the wrap is transparent. It is kept
  // narrow so the lettering stays on the part of the curve that faces you.
  const label = canvasTexture(1024, 480, (ctx) => {
    const x = 300;
    const w = 424;
    const cx = x + w / 2;
    ctx.fillStyle = ink;
    ctx.fillRect(x, 0, w, 480);
    ctx.strokeStyle = copper;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 14, 12, w - 28, 456);
    ctx.fillStyle = copper;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // Small emblem and founding year.
    ctx.beginPath();
    ctx.arc(cx, 60, 20, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.stroke();
    fitText(ctx, 'ESTD', cx - 58, 68, 70, 'italic 24px Georgia, serif');
    fitText(ctx, '1750', cx + 58, 68, 70, 'italic 24px Georgia, serif');
    fitText(ctx, 'Quinta', cx - 22, 168, 220, 'italic 92px "Snell Roundhand", "Brush Script MT", "Apple Chancery", Georgia, cursive');
    fitText(ctx, 'DO', cx + 112, 140, 40, 'bold 22px Georgia, serif');
    ctx.fillStyle = '#f2ece4';
    fitText(ctx, 'HORIZONTE', cx, 250, w - 64, 'bold 92px Georgia, "Times New Roman", serif');
    ctx.fillStyle = copper;
    fitText(ctx, 'RESERVA', cx, 318, 200, '600 40px Archivo, system-ui, sans-serif');
    // Thin copper rules framing the vintage line.
    ctx.fillRect(x + 32, 356, w - 64, 2);
    ctx.fillRect(x + 32, 430, w - 64, 2);
    ctx.fillStyle = '#f2ece4';
    fitText(ctx, '2023', cx - 62, 404, 110, 'bold 40px Georgia, serif');
    ctx.fillStyle = copper;
    fitText(ctx, 'DOURO', cx + 66, 404, 130, '600 34px Archivo, system-ui, sans-serif');
  });
  label.wrapS = THREE.RepeatWrapping;
  label.offset.x = 0.5;
  g.add(
    mesh(
      new THREE.CylinderGeometry(R + 0.006, R + 0.006, 1.2, 56, 1, true),
      new THREE.MeshStandardMaterial({ map: label, roughness: 0.85, alphaTest: 0.5 }),
      0,
      0.95,
      0,
    ),
  );

  // Black capsule over the neck with the name in gold.
  const capsule = canvasTexture(512, 160, (ctx) => {
    ctx.fillStyle = '#121216';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#c9a25a';
    ctx.textAlign = 'center';
    // Painted twice so it shows from the front and from the back.
    for (const cx of [128, 384]) {
      ctx.beginPath();
      ctx.arc(cx, 34, 12, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#c9a25a';
      ctx.stroke();
      fitText(ctx, 'HORIZONTE', cx, 112, 120, 'bold 38px Georgia, serif');
    }
  });
  capsule.offset.x = 0.25;
  capsule.wrapS = THREE.RepeatWrapping;
  const foil = new THREE.MeshStandardMaterial({ map: capsule, roughness: 0.45, metalness: 0.3 });
  g.add(mesh(new THREE.CylinderGeometry(0.168, 0.172, 0.75, 40), foil, 0, 2.82, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.02, 40), std(0x121216, 0.5), 0, 3.2, 0));
  return { object: g };
}

// ---------------------------------------------------------------- platter

/** A point on a superellipse: a rectangle with rounded corners and gently bulging sides. */
function squircle(angle: number, a: number, b: number, n = 4): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)];
}

/** A white porcelain serving platter with a silver rim, shown on a plate stand. */
function buildPlatter(): Model {
  const g = new THREE.Group();
  const A = 1.5;
  const B = 1.0;
  const N = 96;
  // Cross-section from the middle of the dish out to the rim: [scale, height].
  const profile: [number, number][] = [
    [0, 0], [0.45, 0], [0.78, 0], [0.84, 0.012], [0.9, 0.04], [0.95, 0.085], [0.985, 0.13], [1, 0.15],
  ];

  const positions: number[] = [];
  for (const [scale, y] of profile) {
    for (let i = 0; i < N; i++) {
      const [x, z] = squircle((i / N) * Math.PI * 2, A, B);
      positions.push(x * scale, y, z * scale);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < profile.length - 1; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * N + i;
      const b = j * N + ((i + 1) % N);
      const c = (j + 1) * N + i;
      const d = (j + 1) * N + ((i + 1) % N);
      index.push(a, c, b, b, c, d);
    }
  }
  const dish = new THREE.BufferGeometry();
  dish.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  dish.setIndex(index);
  dish.computeVertexNormals();
  const porcelain = new THREE.MeshPhysicalMaterial({
    color: 0xf4f2ec,
    roughness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
  });

  // The dish lies in its own frame, face up; the pivot tilts it towards the camera.
  const pivot = new THREE.Group();
  pivot.add(new THREE.Mesh(dish, porcelain));
  // The underside sits a little lower, so the dish has some thickness at the edge.
  const under = new THREE.Mesh(dish, porcelain);
  under.position.y = -0.035;
  under.scale.set(1.004, 1, 1.004);
  pivot.add(under);

  // Silver line round the rim.
  const rim = new THREE.CatmullRomCurve3(
    Array.from({ length: N }, (_, i) => {
      const [x, z] = squircle((i / N) * Math.PI * 2, A, B);
      return new THREE.Vector3(x, 0.15, z);
    }),
    true,
  );
  pivot.add(new THREE.Mesh(new THREE.TubeGeometry(rim, 240, 0.022, 8, true), std(0xd8dbe0, 0.2, 1)));
  // Foot ring underneath, so the back still reads as a dish while it turns.
  const foot = new THREE.CatmullRomCurve3(
    Array.from({ length: N }, (_, i) => {
      const [x, z] = squircle((i / N) * Math.PI * 2, A * 0.62, B * 0.62);
      return new THREE.Vector3(x, -0.06, z);
    }),
    true,
  );
  pivot.add(new THREE.Mesh(new THREE.TubeGeometry(foot, 200, 0.03, 8, true), porcelain));

  const tilt = 1.15;
  pivot.rotation.x = tilt;
  // Lift it so the lowest edge rests on the stand's lip.
  pivot.position.set(0, B * Math.sin(tilt) + 0.12, -0.05);
  g.add(pivot);

  // Plate stand: base, front lip and a back leg, in dark wood.
  const wood = std(0x3b2414, 0.6);
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.08, 1.3), wood, 0, 0.04, -0.15));
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.16, 0.08), wood, 0, 0.14, 0.42));
  // The back leg leans forward until it meets the back of the dish.
  const leg = mesh(new THREE.BoxGeometry(0.12, 1.36, 0.06), wood, 0, 0.715, -0.51);
  leg.rotation.x = 0.36;
  g.add(leg);
  return { object: g };
}

// ------------------------------------------------------------------ gift

/** A wrapped present: the stand-in for a prize without a model of its own. */
function buildGift(): Model {
  const g = new THREE.Group();
  const paper = std(0xb0101c, 0.55);
  const ribbon = std(0xf2c200, 0.4, 0.3);
  g.add(mesh(new THREE.BoxGeometry(2, 1.5, 2), paper, 0, 0.75, 0));
  g.add(mesh(new THREE.BoxGeometry(2.16, 0.42, 2.16), paper, 0, 1.66, 0));
  // Ribbon over both sides, lid included.
  g.add(mesh(new THREE.BoxGeometry(0.36, 1.9, 2.2), ribbon, 0, 0.94, 0));
  g.add(mesh(new THREE.BoxGeometry(2.2, 1.9, 0.36), ribbon, 0, 0.94, 0));
  // Bow: two upright loops leaning apart, with a knot between them.
  for (const side of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(0.3, 0.09, 12, 32), ribbon, side * 0.34, 2.18, 0);
    loop.rotation.z = -side * 0.6;
    loop.scale.set(1.15, 0.75, 1.6);
    g.add(loop);
  }
  g.add(mesh(new THREE.SphereGeometry(0.16, 16, 12), ribbon, 0, 1.98, 0));
  return { object: g, scale: 0.72 };
}

// ----------------------------------------------------------------- basket

/** Woven wicker: rows of overlapping strands in two shades of willow. */
function wickerTexture(): THREE.CanvasTexture {
  const t = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#7a4a1c';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const x = col * 32 + (row % 2) * 16;
        const y = row * 32 + 16;
        const g = ctx.createLinearGradient(0, y - 12, 0, y + 12);
        g.addColorStop(0, '#e2b06a');
        g.addColorStop(0.5, '#c48a43');
        g.addColorStop(1, '#8a5a26');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, y, 17, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The upright stakes the strands are woven around.
    ctx.fillStyle = 'rgba(70, 40, 12, 0.55)';
    for (let col = 0; col < 16; col++) ctx.fillRect(col * 16 + 7, 0, 2, 256);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Red and white gingham, for the cloth that lines the hamper. */
function ginghamTexture(): THREE.CanvasTexture {
  const t = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#fbf6ee';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(196, 24, 40, 0.55)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(i * 32, 0, 16, 128);
      ctx.fillRect(0, i * 32, 128, 16);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

/** A gift hamper: a wicker basket with a handle, lined with gingham, full of good things. */
function buildBasket(): Model {
  const g = new THREE.Group();
  const weave = wickerTexture();
  weave.repeat.set(4, 2);
  const wicker = new THREE.MeshStandardMaterial({ map: weave, roughness: 0.85 });
  const rimMat = std(0x8a5a26, 0.7);
  const [w, h, d] = [2.4, 1.15, 1.6];
  // Open box: four walls and a floor, so the contents sit inside it.
  const walls: [number, number, number, number, number, number][] = [
    [w, h, 0.08, 0, h / 2, d / 2],
    [w, h, 0.08, 0, h / 2, -d / 2],
    [0.08, h, d, w / 2, h / 2, 0],
    [0.08, h, d, -w / 2, h / 2, 0],
    [w, 0.08, d, 0, 0.04, 0],
  ];
  for (const [x, y, z, px, py, pz] of walls) g.add(mesh(new THREE.BoxGeometry(x, y, z), wicker, px, py, pz));
  // A braided rim round the top.
  for (const [x, z, len, rot] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, 1], [-w / 2, 0, d, 1]] as const) {
    const rim = mesh(new THREE.CylinderGeometry(0.07, 0.07, len + 0.14, 10), rimMat, x, h, z);
    rim.rotation.set(rot ? Math.PI / 2 : 0, 0, rot ? 0 : Math.PI / 2);
    g.add(rim);
  }
  // Handle arching over the long side.
  const handle = mesh(new THREE.TorusGeometry(w / 2 - 0.05, 0.07, 10, 48, Math.PI), rimMat, 0, h, 0);
  handle.scale.y = 1.05;
  g.add(handle);

  // The cloth spills over the rim at the front corners.
  const cloth = new THREE.MeshStandardMaterial({ map: ginghamTexture(), roughness: 0.9, side: THREE.DoubleSide });
  const lining = mesh(new THREE.BoxGeometry(w - 0.1, 0.06, d - 0.1), cloth, 0, h - 0.18, 0);
  g.add(lining);
  for (const side of [-1, 1]) {
    const flap = mesh(new THREE.PlaneGeometry(0.7, 0.55), cloth, side * (w / 2 - 0.45), h - 0.1, d / 2 + 0.06);
    flap.rotation.set(-0.25, 0, side * 0.12);
    g.add(flap);
  }

  // What's inside: a bottle, a jar, a loaf and a few apples.
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0f3d22, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.9, 24), glass, -0.65, h + 0.2, -0.2));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.15, 0.32, 20), glass, -0.65, h + 0.81, -0.2));
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 20), std(0xb8902a, 0.4, 0.6), -0.65, h + 1.05, -0.2));
  const honey = new THREE.MeshPhysicalMaterial({ color: 0xe39a1c, roughness: 0.2, transmission: 0.2, clearcoat: 1 });
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 28), honey, 0.05, h + 0.02, -0.3));
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 28), std(0xc4182a, 0.5), 0.05, h + 0.28, -0.3));
  const loaf = mesh(new THREE.CapsuleGeometry(0.24, 0.55, 8, 16), std(0xc98b45, 0.8), 0.6, h - 0.02, -0.15);
  loaf.rotation.set(0, 0.5, Math.PI / 2);
  loaf.scale.set(1, 1, 0.8);
  g.add(loaf);
  const apple = std(0xc8201e, 0.35);
  for (const [x, z] of [[-0.15, 0.35], [0.2, 0.42], [0.5, 0.3]]) {
    g.add(mesh(new THREE.SphereGeometry(0.2, 20, 16), apple, x, h - 0.02, z));
    g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 6), std(0x4a2f12), x, h + 0.2, z));
  }
  return { object: g, scale: 0.92 };
}

// --------------------------------------------------------------- envelope

/** A voucher envelope standing on a little gold easel, sealed with wax, a card peeking out. */
function buildEnvelope(): Model {
  const g = new THREE.Group();
  const [w, h] = [2.6, 1.7];
  const body = new THREE.Group();

  // The front, drawn flat: cream paper, the flap folded down with its shadow, and the side folds.
  const front = canvasTexture(1024, 670, (ctx) => {
    const [W, H] = [1024, 670];
    ctx.fillStyle = '#f3e6c8';
    ctx.fillRect(0, 0, W, H);
    // Side and bottom folds meeting under the flap.
    ctx.strokeStyle = 'rgba(120, 84, 30, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(W / 2, H * 0.42);
    ctx.lineTo(W, H);
    ctx.stroke();
    // The flap, slightly darker, with a soft shadow along its edges.
    ctx.save();
    ctx.shadowColor = 'rgba(80, 50, 10, 0.45)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#ead7ae';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W / 2, H * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // A thin gold edge all round.
    ctx.strokeStyle = '#c99a2e';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  });
  const paper = std(0xe9d8b4, 0.85);
  const faces = [paper, paper, paper, paper, new THREE.MeshStandardMaterial({ map: front, roughness: 0.85 }), paper];
  body.add(mesh(new THREE.BoxGeometry(w, h, 0.05), faces, 0, h / 2, 0));

  // The card inside, sliding out of the top with a big €.
  const card = canvasTexture(512, 256, (ctx) => {
    ctx.fillStyle = '#0a1f78';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#f2c200';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 484, 228);
    ctx.fillStyle = '#f2c200';
    ctx.font = 'bold 120px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('€', 256, 84);
  });
  const cardMat = new THREE.MeshStandardMaterial({ map: card, roughness: 0.5 });
  body.add(mesh(new THREE.BoxGeometry(w - 0.4, (w - 0.4) / 2, 0.02), cardMat, 0, h + 0.05, -0.01));

  // Red wax seal where the flap's tip lands.
  const tipY = h - h * 0.6;
  const seal = mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.07, 32), std(0xa3121f, 0.35, 0.1), 0, tipY, 0.06);
  seal.rotation.x = Math.PI / 2;
  body.add(seal);
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.06 : 0.14;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  body.add(mesh(new THREE.ShapeGeometry(star), std(0xd02a35, 0.3, 0.2), 0, tipY, 0.1));

  // Lean it back a little on a gold easel: a ledge in front and a leg behind.
  body.rotation.x = -0.18;
  body.position.set(0, 0.1, 0.15);
  g.add(body);
  const gold = std(0xf2c200, 0.3, 0.85);
  g.add(mesh(new THREE.BoxGeometry(w * 0.8, 0.1, 0.5), gold, 0, 0.05, 0.15));
  const leg = mesh(new THREE.BoxGeometry(0.1, h * 0.9, 0.08), gold, 0, h * 0.42, -0.4);
  leg.rotation.x = -0.35;
  g.add(leg);
  return { object: g, facesFront: true };
}

// ------------------------------------------------------------------ photo

/**
 * A photo of the real prize in a gold frame on an easel. The picture loads in
 * the background; `onError` is called if it can't be read.
 */
export function buildPhoto(src: string, onError: () => void): Model {
  const g = new THREE.Group();
  const gold = std(0xf2c200, 0.3, 0.85);
  const frame = new THREE.Group();
  const picture = new THREE.MeshBasicMaterial({ color: 0x1b2a6b });
  const photo = mesh(new THREE.PlaneGeometry(1, 1), picture, 0, 0, 0.051);
  const mat = mesh(new THREE.BoxGeometry(1, 1, 0.1), std(0xfbf6ee, 0.9));
  const back = mesh(new THREE.PlaneGeometry(1, 1), std(0x0a1f78, 0.6), 0, 0, -0.052);
  back.rotation.y = Math.PI;
  frame.add(mat, photo, back);
  const bars = [0, 1, 2, 3].map(() => mesh(new THREE.BoxGeometry(1, 1, 0.2), gold));
  frame.add(...bars);

  /** Sizes the picture to its own shape, within a 2.6 × 2.4 area, and builds the frame round it. */
  const fit = (aspect: number) => {
    const [pw, ph] = aspect >= 2.6 / 2.4 ? [2.6, 2.6 / aspect] : [2.4 * aspect, 2.4];
    const [border, bar] = [0.14, 0.16];
    photo.scale.set(pw, ph, 1);
    const [mw, mh] = [pw + border * 2, ph + border * 2];
    mat.scale.set(mw, mh, 1);
    back.scale.set(mw, mh, 1);
    const [ow, oh] = [mw + bar * 2, mh + bar * 2];
    const place = (b: THREE.Mesh, sx: number, sy: number, x: number, y: number) => {
      b.scale.set(sx, sy, 1);
      b.position.set(x, y, 0);
    };
    place(bars[0], ow, bar, 0, (oh - bar) / 2);
    place(bars[1], ow, bar, 0, -(oh - bar) / 2);
    place(bars[2], bar, mh, (ow - bar) / 2, 0);
    place(bars[3], bar, mh, -(ow - bar) / 2, 0);
    frame.position.set(0, oh / 2 + 0.12, 0.1);
  };
  fit(4 / 3);
  frame.rotation.x = -0.1;
  g.add(frame);

  // The easel: a gold ledge in front, and a leg behind.
  g.add(mesh(new THREE.BoxGeometry(2.2, 0.12, 0.45), gold, 0, 0.06, 0.2));
  const leg = mesh(new THREE.BoxGeometry(0.12, 2.3, 0.1), gold, 0, 1.05, -0.45);
  leg.rotation.x = 0.35;
  g.add(leg);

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
  // Always the same size on the pedestal, whatever the photo's shape.
  return { object: g, facesFront: true, fixedSize: true };
}

export function buildPrize(kind: PrizeModel): Model {
  if (kind === 'gift') return buildGift();
  if (kind === 'basket') return buildBasket();
  if (kind === 'envelope') return buildEnvelope();
  if (kind === 'balloon') return buildBalloon();
  if (kind === 'stand') return buildStand();
  if (kind === 'platter') return buildPlatter();
  return buildWine();
}
