import * as THREE from 'three';

/**
 * How everything on the stage is lit. Instead of three's standard material and an
 * environment map, the studio is described in the shader itself: three softboxes
 * (a warm key, a gold strip on the left, a cyan one on the right) that both light a
 * surface and show up as its reflections. It costs a fraction as much per pixel, which is
 * what an old laptop on a projector runs out of first, and it compiles quickly.
 *
 * There are three looks, and so three programs for the whole set:
 *  - paint: colour, roughness and metalness travel with each vertex, so parts of any
 *    colour can be merged into one mesh and drawn at once;
 *  - print: the same, with a picture and a relief map on top (labels, wicker, wrapping);
 *  - faces: the numbers on the wheel.
 */

/** Shared by every material: change one here and the whole set follows. */
export const STUDIO = {
  /** Where the band of light that sweeps over the prize is; far away when there is none. */
  uSweep: { value: -99 },
  /** The colour of the parts that glow by themselves. */
  uGlow: { value: new THREE.Color(0xff0055) },
  /** The slice of the wheel that is lit up (-1 for none), and how strongly. */
  uPick: { value: -1 },
  uPulse: { value: 0 },
};

const LIGHTS = /* glsl */ `
const vec3 KEY = vec3(0.36, 0.62, 0.70);
const vec3 WARM = vec3(1.0, 0.93, 0.80);
const vec3 GOLD = vec3(1.0, 0.66, 0.16);
const vec3 CYAN = vec3(0.16, 0.66, 1.0);`;

const VERTEX = /* glsl */ `${LIGHTS}
attribute vec3 tint;
attribute vec4 surface;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vTint;
varying vec4 vSurface;
varying vec3 vFall;
#ifndef PAINT
varying vec2 vUv;
#endif

/** The studio's light falling on a matte surface that faces n. It changes so gently that once per vertex is enough. */
vec3 fall(vec3 n) {
  vec3 c = mix(vec3(0.16, 0.19, 0.40), vec3(0.62, 0.66, 0.80), n.y * 0.5 + 0.5);
  c += WARM * 0.92 * max(dot(n, KEY), 0.0);
  c += GOLD * 0.30 * max(-n.x * 0.8 + n.z * 0.1, 0.0);
  c += CYAN * 0.34 * max(n.x * 0.8 + n.z * 0.1, 0.0);
  return c;
}

void main() {
  mat3 m = mat3(modelMatrix);
  // Correct for the squash and stretch of the entrance.
  vNormalW = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vTint = tint;
  vSurface = surface;
  vFall = fall(normalize(vNormalW)) * surface.w;
  #ifndef PAINT
  vUv = uv;
  #endif
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = /* glsl */ `${LIGHTS}
uniform float uSweep;
uniform vec3 uGlow;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vTint;
varying vec4 vSurface;
varying vec3 vFall;
#ifndef PAINT
uniform sampler2D map;
varying vec2 vUv;
#endif
#ifdef PRINT
uniform sampler2D detail;
uniform float depth;
#endif
#ifdef FACES
uniform float uPick;
uniform float uPulse;
#endif

// The key softbox as reflections see it: further round to the side than the light it gives, so
// a glazed or polished face turned to the audience shows its colours and not the lamp.
const vec3 LAMP = vec3(0.62, 0.62, 0.48);
const vec3 LAMP_U = vec3(0.612, 0.0, -0.791);
const vec3 LAMP_V = vec3(-0.490, 0.784, -0.379);

/** A softbox seen in direction d, softer the rougher the surface it is reflected in. */
float box(vec3 d, vec3 c, vec3 u, vec3 v, vec2 size, float blur) {
  float z = dot(d, c);
  vec2 p = abs(vec2(dot(d, u), dot(d, v))) / max(z, 0.02) - size;
  vec2 m = 1.0 - smoothstep(vec2(-blur), vec2(blur), p);
  return z > 0.0 ? m.x * m.y : 0.0;
}

/** The studio reflected in direction d. */
vec3 studio(vec3 d, float rough) {
  float blur = 0.03 + rough * 0.8;
  float soft = 1.0 / (1.0 + rough * 2.2);
  vec3 c = mix(vec3(0.02, 0.04, 0.16), vec3(0.20, 0.32, 0.78), smoothstep(-0.5 - rough, 0.9 + rough, d.y));
  c += WARM * 4.2 * soft * box(d, LAMP, LAMP_U, LAMP_V, vec2(0.30, 0.24), blur);
  // The strips on either side mirror each other, so one look covers both.
  vec3 side = vec3(abs(d.x), d.yz);
  c += (d.x < 0.0 ? GOLD : CYAN) * 3.3 * soft * box(side, vec3(0.94, 0.17, 0.29), vec3(-0.29, 0.0, 0.94), vec3(0.0, 1.0, 0.0), vec2(0.145, 0.95), blur);
  return c;
}

void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 base = vTint;
  float rough = vSurface.x;
  float metal = vSurface.y;
  float shade = vSurface.w;
  vec3 fall = vFall;
  vec3 glow = uGlow * vSurface.z;

  #ifdef PRINT
  base *= texture2D(map, vUv).rgb;
  vec4 d = texture2D(detail, vUv);
  rough = d.z;
  metal = d.w;
  if (depth > 0.0) {
    // The relief is tilted with the surface, worked out from how the picture lies on it.
    vec3 px = dFdx(vWorld), py = dFdy(vWorld);
    vec2 tx = dFdx(vUv), ty = dFdy(vUv);
    vec3 a = cross(py, n), b = cross(n, px);
    vec3 t = a * tx.x + b * ty.x, s = a * tx.y + b * ty.y;
    vec2 slope = (d.xy * 2.0 - 1.0) * depth;
    vec3 lean = (t * slope.x + s * slope.y) * inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-12));
    n = normalize(n + lean);
    fall *= 1.0 + 0.75 * dot(lean, KEY);
  }
  #endif

  #ifdef FACES
  float mask = texture2D(map, vUv).r;
  float edge = max(fwidth(mask) * 0.6, 0.02);
  float ink = smoothstep(0.5 - edge, 0.5 + edge, mask);
  // Raised numbers: lit along their upper edge, shaded along the lower one.
  float above = texture2D(map, vUv + vec2(0.0, 0.0045)).r;
  float bevel = clamp(mask - above, -1.0, 1.0);
  // The number it landed on turns gold with dark lettering, which reads from the back of the room.
  float lit = abs(vSurface.x - uPick) < 0.5 ? uPulse : 0.0;
  vec3 back = mix(base, vec3(1.0, 0.66, 0.0), lit) * (1.0 - 0.55 * clamp(above - mask, 0.0, 1.0));
  vec3 number = mix(vec3(1.0, 0.72, 0.0) * (1.0 + 0.8 * bevel), vec3(0.01, 0.02, 0.12), lit);
  base = mix(back, number, ink);
  glow = base * (0.42 + lit * 0.4);
  rough = 0.35;
  metal = 0.0;
  #endif

  // Reflectance: a little head-on, much more at a glancing angle, and tinted for metal.
  float away = 1.0 - clamp(dot(n, v), 0.0, 1.0);
  float away2 = away * away;
  vec3 f0 = mix(vec3(0.05), base, metal);
  vec3 mirror = f0 + (max(vec3(1.0 - rough), f0) - f0) * away2 * away2 * away;

  vec3 c = base * (1.0 - metal) * fall;
  // Metal has no matte colour of its own. In a real studio it would mirror a bright room;
  // here, a share of the falling light keeps gold gold instead of the blue of the set.
  // In the shade it turns amber, as gold does.
  c += base * mix(vec3(1.5, 0.95, 0.5), vec3(1.0), shade) * metal * fall.g * 0.5;
  c += studio(reflect(-v, n), rough) * mirror * mix(0.35, 1.0, shade);
  c += glow;

  // A band of light that travels up across the prize.
  if (uSweep > -50.0) {
    float band = vWorld.y * 0.9 + vWorld.x * 0.5 - uSweep;
    c += (0.25 + base) * exp(-band * band * 9.0) * 0.9;
  }

  // A soft shoulder keeps the colours saturated where the light is strong.
  c = c * 1.26 / (1.0 + c * 0.44);
  c = min(c, 1.0);
  // To screen colours: close to the sRGB curve, without a power.
  gl_FragColor = vec4(1.13 * sqrt(c) - 0.13 * c, 1.0);
}`;

function lit(defines: Record<string, string>, uniforms: Record<string, THREE.IUniform> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines,
    uniforms: { ...STUDIO, ...uniforms },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
}

/** The one material behind everything that has a plain colour. */
export const PAINT = lit({ PAINT: '' });

/** What a part looks like: a material, and what its vertices carry. */
export interface Look {
  material: THREE.Material;
  color: THREE.Color;
  roughness: number;
  metalness: number;
  /** How much it shines by itself, in the studio's glow colour. */
  glow: number;
  /** Set on large flat parts: they have too few vertices for baked shade to look smooth. */
  unshaded?: boolean;
}

/** A plain colour. */
export const paint = (color: number, roughness = 0.6, metalness = 0, glow = 0): Look => ({
  material: PAINT,
  color: new THREE.Color(color),
  roughness,
  metalness,
  glow,
});

/** Draws a picture for a texture. */
export function canvasOf(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, read = false): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  // Canvases whose pixels are read back stay on the CPU, where reading is quick.
  draw(canvas.getContext('2d', { willReadFrequently: read })!);
  return canvas;
}

type Draw = (ctx: CanvasRenderingContext2D) => void;

export interface Print {
  w: number;
  h: number;
  /** The picture. */
  color: Draw;
  /** The relief, in grey: white stands out, black is sunk. Flat when left out. */
  height?: Draw;
  /** How strong the relief is. */
  depth?: number;
  roughness?: number;
  /** Where the surface is metal foil, in white on black. Its roughness is `foil`. */
  metal?: Draw;
  foil?: number;
  /** Size of the relief and foil maps next to the picture's. */
  detailScale?: number;
}

/** Packs the relief (as slopes), the roughness and the foil into one texture. */
function detailTexture(p: Print): THREE.DataTexture {
  const flat = !p.height && !p.metal;
  const k = flat ? 0 : (p.detailScale ?? 1);
  const w = Math.max(1, Math.round(p.w * k));
  const h = Math.max(1, Math.round(p.h * k));
  const read = (draw?: Draw): Uint8ClampedArray | null =>
    draw
      ? canvasOf(w, h, (ctx) => {
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, w, h);
          ctx.scale(w / p.w, h / p.h);
          draw(ctx);
        }, true).getContext('2d')!.getImageData(0, 0, w, h).data
      : null;
  const height = read(p.height);
  const metal = read(p.metal);
  const rough = p.roughness ?? 0.6;
  const foil = p.foil ?? 0.3;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const up = ((y + h - 1) % h) * w;
    const down = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // Canvas rows run down and texture rows run up, so rows are written in reverse.
      const o = ((h - 1 - y) * w + x) * 4;
      let sx = 0;
      let sy = 0;
      if (height) {
        sx = height[(y * w + ((x + w - 1) % w)) * 4] - height[(y * w + ((x + 1) % w)) * 4];
        sy = height[(down + x) * 4] - height[(up + x) * 4];
      }
      const m = metal ? metal[i * 4] / 255 : 0;
      out[o] = Math.min(255, Math.max(0, 128 + sx / 2));
      out[o + 1] = Math.min(255, Math.max(0, 128 + sy / 2));
      out[o + 2] = (rough + (foil - rough) * m) * 255;
      out[o + 3] = m * 255;
    }
  }
  const t = smooth(new THREE.DataTexture(out, w, h));
  t.anisotropy = 1;
  return t;
}

function smooth<T extends THREE.Texture>(t: T): T {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return t;
}

/** A printed surface: a picture, its relief and its foil. */
export function print(p: Print): Look {
  const map = smooth(new THREE.CanvasTexture(canvasOf(p.w, p.h, p.color)));
  map.colorSpace = THREE.SRGBColorSpace;
  const material = lit({ PRINT: '' }, { map: { value: map }, detail: { value: detailTexture(p) }, depth: { value: p.height ? (p.depth ?? 1) : 0 } });
  return { material, color: new THREE.Color(0xffffff), roughness: 0.5, metalness: 0, glow: 0 };
}

/** The wheel's numbers: a one-channel mask, so a sheet of all of them stays small. */
export function faces(sheet: HTMLCanvasElement): Look {
  const { width: w, height: h } = sheet;
  const px = sheet.getContext('2d')!.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[(h - 1 - y) * w + x] = px[(y * w + x) * 4];
  const map = smooth(new THREE.DataTexture(mask, w, h, THREE.RedFormat));
  map.anisotropy = 4;
  map.unpackAlignment = 1;
  return { material: lit({ FACES: '' }, { map: { value: map } }), color: new THREE.Color(0xffffff), roughness: 0, metalness: 0, glow: 0 };
}

// ------------------------------------------------------------------ light

/** Bulbs and glints: points that add light to whatever is behind them, the page included. */
export interface Light {
  position: [number, number, number];
  color: number;
  /** Across, in stage units. */
  size: number;
  /** Where it is in the running pattern, in turns. */
  phase: number;
  /** A glint twinkles now and then; a bulb stays lit. */
  glint?: boolean;
}

export class Lights {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly time = { value: 0 };
  /** 0: all lit and still. 1: the light runs round. */
  readonly run = { value: 0 };
  readonly boost = { value: 1 };
  private height = { value: 1 };

  constructor(lights: Light[]) {
    const geo = new THREE.BufferGeometry();
    const color = new THREE.Color();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(lights.flatMap((l) => l.position), 3));
    geo.setAttribute('tint', new THREE.Float32BufferAttribute(lights.flatMap((l) => color.set(l.color).convertLinearToSRGB().toArray()), 3));
    geo.setAttribute('data', new THREE.Float32BufferAttribute(lights.flatMap((l) => [l.size, l.phase, l.glint ? 1 : 0]), 3));
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uTime: this.time, uRun: this.run, uBoost: this.boost, uHeight: this.height },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: /* glsl */ `
          attribute vec3 tint;
          attribute vec3 data;
          uniform float uTime, uRun, uBoost, uHeight;
          varying vec3 vTint;
          varying float vGlint;
          varying float vPower;
          void main() {
            vTint = tint;
            vGlint = data.z;
            float wave = 0.5 + 0.5 * cos(6.2832 * (data.y - uTime * 1.6));
            float bulb = mix(0.8, 0.25 + 0.95 * wave * wave, uRun) * uBoost;
            float twinkle = pow(max(sin(uTime * (0.7 + data.y) + data.y * 40.0), 0.0), 12.0);
            vPower = mix(bulb, twinkle, data.z);
            vec3 p = position;
            // Glints drift slowly upwards and start again at the bottom.
            p.y = mix(p.y, 0.5 + mod(p.y + uTime * 0.12, 3.6), data.z);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = vPower < 0.01 ? 0.0 : data.x * uHeight * 0.5 * projectionMatrix[1][1] / gl_Position.w;
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vTint;
          varying float vGlint;
          varying float vPower;
          void main() {
            vec2 p = gl_PointCoord * 2.0 - 1.0;
            float d = dot(p, p);
            float halo = max(1.0 - d, 0.0);
            halo *= halo * halo;
            float core = 1.0 - smoothstep(0.05, 0.10, d);
            vec2 q = abs(p);
            float star = max(1.0 - (q.x * 9.0 + q.y), 0.0) + max(1.0 - (q.y * 9.0 + q.x), 0.0);
            vec3 bulb = vTint * halo * 0.55 * vPower + mix(vTint * 0.35, vec3(1.0, 0.98, 0.85), min(vPower, 1.0)) * core;
            vec3 glint = (vTint * halo * 0.4 + star * star) * vPower;
            gl_FragColor = vec4(mix(bulb, glint, vGlint), core * (1.0 - vGlint));
          }`,
      }),
    );
    this.points.frustumCulled = false;
  }

  /** Points are sized in pixels, so they need to know the height of the picture. */
  resize(pixels: number): void {
    this.height.value = pixels;
  }
}

/** The soft shadow a prize casts on the pedestal, from a small map of how dark each spot is. */
export function shadowMesh(dark: Uint8Array<ArrayBuffer>, n: number, extent: number): THREE.Mesh {
  const map = new THREE.DataTexture(dark, n, n, THREE.RedFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(extent * 2, extent * 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { map: { value: map } },
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(0.0, 0.0, 0.03, texture2D(map, vUv).r); }',
    }),
  );
  return mesh;
}
