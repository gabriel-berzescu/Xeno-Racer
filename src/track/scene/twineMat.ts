/**
 * What the Twine is drawn with: a grey bark (its ridges and its relief from one height field; the trees colour it white or red), an
 * atlas (two pads of heart-shaped leaves in neutral light, a fern, bluebells standing and seen from above, the bindweed's flower, a
 * plain tile, a garland), and five materials: `bark`, `leaf`, `caster` (the stand-ins that cast the wood's shadow: see giantsMat.ts),
 * `motes` (pollen in the sun by day, glow-worms by night) and `beams` (the sun coming down between the crowns).
 *
 * `bark` and `leaf` multiply the sun's light by `aSun` (twineShade.ts) and carry `aGlow`, the light of the bindweed's flowers, which
 * open at dusk: the flowers themselves, and the bark they climb.
 */
import * as THREE from 'three';
import { mulberry32 } from '../math';
import type { Ctx } from './ctx';
import { atlasTexture, pnoise, tiling } from './giantsMat';
import { sunGlow } from './trees';
import { SPRAY, sprayPixels } from './twineShade';
import { TILES } from './twineTree';

/** The bark as numbers (headless): colour (sRGB bytes, a light warm grey) and relief, both repeating. Long smooth muscles, fine fibres, a few eyes. */
export function twineBarkPixels(W = 256, H = 512): { color: Uint8Array; normal: Uint8Array; width: number; height: number } {
  const hgt = new Float32Array(W * H);
  const eye = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const u = i / W;
      const v = j / H;
      const warp = (pnoise(u * 3, v * 3, 3, 3, 21) - 0.5) * 0.16 + (pnoise(u * 8, v * 7, 8, 7, 22) - 0.5) * 0.05;
      const x = (u + warp) * 6;
      const c = x - Math.floor(x);
      const muscle = Math.pow(Math.sin(Math.PI * c), 0.7);
      const x2 = (u + warp * 0.6 + (pnoise(u * 6, v * 5, 6, 5, 23) - 0.5) * 0.05) * 21;
      const c2 = x2 - Math.floor(x2);
      const fine = Math.pow(1 - Math.abs(2 * c2 - 1), 0.5);
      const fibre = pnoise(u * 128, v * 12, 128, 12, 25) * 0.16 + pnoise(u * 64, v * 40, 64, 40, 26) * 0.1;
      // lenticels: short level scars, as a birch has
      const e = Math.max(0, pnoise(u * 12, v * 64, 12, 64, 27) - 0.8) * 5 * (pnoise(u * 5, v * 7, 5, 7, 28) > 0.5 ? 1 : 0);
      eye[j * W + i] = Math.min(1, e);
      hgt[j * W + i] = Math.min(1, Math.max(0, 0.5 * muscle + 0.22 * fine + fibre - 0.2 * Math.min(1, e)));
    }
  }
  const color = new Uint8Array(W * H * 4);
  const normal = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const o = j * W + i;
      const h = hgt[o];
      const patch = pnoise((i / W) * 4, (j / H) * 5, 4, 5, 29);
      const k = (98 + 124 * Math.pow(h, 0.8)) * (0.86 + 0.24 * patch) * (1 - 0.55 * eye[o]);
      color[o * 4] = Math.min(255, k * 1.02);
      color[o * 4 + 1] = Math.min(255, k * 0.99);
      color[o * 4 + 2] = Math.min(255, k * 0.95);
      color[o * 4 + 3] = 255;
      const nx = -(hgt[j * W + ((i + 1) % W)] - hgt[j * W + ((i + W - 1) % W)]) * 3.6;
      const ny = -(hgt[((j + 1) % H) * W + i] - hgt[((j + H - 1) % H) * W + i]) * 3.6;
      const nl = Math.hypot(nx, ny, 1);
      normal[o * 4] = (nx / nl) * 127.5 + 127.5;
      normal[o * 4 + 1] = (ny / nl) * 127.5 + 127.5;
      normal[o * 4 + 2] = (1 / nl) * 127.5 + 127.5;
      normal[o * 4 + 3] = 255;
    }
  }
  return { color, normal, width: W, height: H };
}

// ── the atlas ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const PX = 256;
type G = CanvasRenderingContext2D;
type Rnd = () => number;

function clip(g: G, ox: number, draw: () => void): void {
  g.save();
  g.beginPath();
  g.rect(ox, 0, PX, PX);
  g.clip();
  draw();
  g.restore();
}

/** A leaf like a heart, as bindweed's is, its point along `ang`: two halves in two tones, for the fold. */
function heart(g: G, x: number, y: number, ang: number, r: number, a: string, b: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  for (const s of [1, -1]) {
    g.fillStyle = s > 0 ? a : b;
    g.beginPath();
    g.moveTo(-r * 0.35, 0);
    g.bezierCurveTo(-r * 0.95, s * r * 0.35, -r * 0.55, s * r * 0.95, 0, s * r * 0.68);
    g.bezierCurveTo(r * 0.45, s * r * 0.45, r * 0.7, s * r * 0.16, r * 1.15, 0);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** A pad of leaves: lumps of them, each darker inside and lighter where it reaches the open. In grey-gold: the tree gives the colour. */
function paintPad(g: G, ox: number, rnd: Rnd): void {
  clip(g, ox, () => {
    const lumps: [number, number, number][] = [];
    const K = 12 + Math.floor(rnd() * 4);
    for (let k = 0; k < K; k++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 70;
      lumps.push([ox + PX / 2 + Math.cos(a) * r, PX / 2 + Math.sin(a) * r, 17 + rnd() * 19]);
    }
    const grey = (v: number): string => `rgb(${Math.round(v * 1.02)},${Math.round(v)},${Math.round(v * 0.9)})`;
    for (const [count, size, edge, tone] of [
      [330, 1.05, 0, 92],
      [250, 1, 0.25, 142],
      [170, 0.92, 0.45, 186],
      [70, 0.8, 0.65, 232],
    ]) {
      for (let i = 0; i < count; i++) {
        const l = lumps[Math.floor(rnd() * K)];
        const a = rnd() * Math.PI * 2;
        const r = l[2] * (edge + (1 - edge) * Math.sqrt(rnd()));
        const x = l[0] + Math.cos(a) * r;
        const y = l[1] + Math.sin(a) * r;
        if (x < ox + 13 || x > ox + PX - 13 || y < 13 || y > PX - 13) continue;
        const v = tone * (0.86 + 0.28 * rnd());
        heart(g, x, y, a + (rnd() - 0.5) * 1.8, (6.5 + 4 * rnd()) * size, grey(Math.min(255, v)), grey(v * 0.8));
      }
    }
  });
}

/** A fern: fronds arching out of one foot at the bottom of the tile. */
function paintFern(g: G, ox: number, rnd: Rnd): void {
  clip(g, ox, () => {
    const cols = ['#23491a', '#2f6320', '#3f7d28', '#5a9a34', '#7db648'];
    const fx = ox + PX / 2;
    const fy = PX - 3;
    const n = 13;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const lean = side * (1.25 - (1.15 * Math.floor(i / 2)) / (n / 2)) + (rnd() - 0.5) * 0.2;
      const L = 150 + 80 * rnd();
      const tone = Math.min(4, Math.floor((i / n) * 3 + rnd() * 2));
      const ex = fx + Math.sin(lean) * L * 0.52;
      const ey = fy - Math.cos(lean) * L * 0.86;
      const mx = fx + Math.sin(lean) * L * 0.16;
      const my = fy - L * 0.72;
      const at = (t: number): [number, number] => [(1 - t) * (1 - t) * fx + 2 * t * (1 - t) * mx + t * t * ex, (1 - t) * (1 - t) * fy + 2 * t * (1 - t) * my + t * t * ey];
      g.strokeStyle = cols[Math.max(0, tone - 1)];
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(fx, fy);
      g.quadraticCurveTo(mx, my, ex, ey);
      g.stroke();
      g.fillStyle = cols[tone];
      for (let k = 3; k < 30; k++) {
        const t = k / 30;
        const [x, y] = at(t);
        const [x2, y2] = at(t + 0.02);
        const dir = Math.atan2(y2 - y, x2 - x);
        const bl = 28 * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 0.7 + 4;
        for (const s of [-1, 1]) {
          const a = dir + s * 1.15;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + Math.cos(a - s * 0.3) * bl * 0.6, y + Math.sin(a - s * 0.3) * bl * 0.6 - 1.5, x + Math.cos(a) * bl, y + Math.sin(a) * bl);
          g.quadraticCurveTo(x + Math.cos(a + s * 0.35) * bl * 0.5, y + Math.sin(a + s * 0.35) * bl * 0.5, x + Math.cos(dir) * 5, y + Math.sin(dir) * 5);
          g.closePath();
          g.fill();
        }
      }
    }
  });
}

const BELLS = ['#4a4694', '#5751a6', '#665fb6', '#7d76c6', '#9992d4', '#403c80'];

/** A clump of bluebells: blades, and stems that nod over at the top, all to the same side, with their bells along them. */
function paintBells(g: G, ox: number, rnd: Rnd): void {
  clip(g, ox, () => {
    g.lineCap = 'round';
    const greens = ['#1f4a1c', '#2c6122', '#3b7a2a', '#4f9234'];
    for (let i = 0; i < 46; i++) {
      const x0 = ox + 40 + (PX - 80) * rnd();
      const L = 70 + 90 * rnd();
      const lean = (rnd() - 0.5) * 80;
      g.strokeStyle = greens[Math.floor(rnd() * greens.length)];
      g.lineWidth = 4 + 3 * rnd();
      g.beginPath();
      g.moveTo(x0, PX);
      g.quadraticCurveTo(x0 + lean * 0.2, PX - L * 0.7, x0 + lean, PX - L);
      g.stroke();
    }
    for (let i = 0; i < 17; i++) {
      const x0 = ox + 34 + (PX - 84) * rnd();
      const L = 130 + 88 * rnd();
      const top = PX - L;
      g.strokeStyle = '#3a6a34';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x0, PX);
      g.quadraticCurveTo(x0 - 4, top + 10, x0 + 20, top);
      g.stroke();
      for (let k = 0; k < 9; k++) {
        const t = k / 8;
        const bx = x0 + 4 + 18 * (1 - t) + (rnd() - 0.5) * 5;
        const by = top + 4 + t * 62;
        g.fillStyle = BELLS[Math.floor(rnd() * BELLS.length)];
        g.beginPath();
        g.moveTo(bx - 1, by);
        g.quadraticCurveTo(bx + 10, by + 1, bx + 11, by + 16);
        g.lineTo(bx + 6, by + 13);
        g.lineTo(bx + 2, by + 17);
        g.quadraticCurveTo(bx - 2, by + 8, bx - 1, by);
        g.fill();
      }
    }
  });
}

/** The bluebells' carpet from above: leaves, and over them drifts of blue that thin out to a ragged edge. */
function paintCarpet(g: G, ox: number, rnd: Rnd): void {
  clip(g, ox, () => {
    const c = ox + PX / 2;
    const lobes: number[] = [];
    for (let k = 0; k < 11; k++) lobes.push(0.66 + 0.34 * rnd());
    const reach = (a: number): number => {
      const f = ((a / (Math.PI * 2)) * 11 + 110) % 11;
      const i = Math.floor(f);
      const t = f - i;
      return (lobes[i] * (1 - t) + lobes[(i + 1) % 11] * t) * (PX / 2 - 5);
    };
    const greens = ['#1c3f18', '#28561f', '#356b27', '#19361a'];
    g.lineCap = 'round';
    for (let i = 0; i < 3400; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.6) * reach(a) * 0.94;
      const x = c + Math.cos(a) * d;
      const y = PX / 2 + Math.sin(a) * d;
      const dir = rnd() * 6.28;
      const len = 4 + 6 * rnd();
      g.strokeStyle = greens[Math.floor(rnd() * greens.length)];
      g.lineWidth = 1.5 + 1.5 * rnd();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(dir) * len, y + Math.sin(dir) * len);
      g.stroke();
    }
    for (let i = 0; i < 1500; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.6) * reach(a);
      g.fillStyle = BELLS[Math.floor(rnd() * BELLS.length)];
      g.beginPath();
      g.arc(c + Math.cos(a) * d, PX / 2 + Math.sin(a) * d, 1.1 + 1.5 * rnd(), 0, 7);
      g.fill();
    }
  });
}

/** The bindweed's flower from in front: a white trumpet, five ribs that turn as they run out, a throat of pale gold. */
function paintBloom(g: G, ox: number): void {
  clip(g, ox, () => {
    const c = ox + PX / 2;
    const m = PX / 2;
    const R = PX / 2 - 8;
    const rim = (a: number): number => R * (0.965 + 0.035 * Math.cos(a * 5));
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const r = rim(a);
      if (i) g.lineTo(c + Math.cos(a) * r, m + Math.sin(a) * r);
      else g.moveTo(c + r, m);
    }
    g.closePath();
    const gr = g.createRadialGradient(c, m, 4, c, m, R);
    gr.addColorStop(0, '#d9b64e');
    gr.addColorStop(0.13, '#efe6b4');
    gr.addColorStop(0.3, '#dfe0de');
    gr.addColorStop(0.62, '#f8f7f3');
    gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr;
    g.fill();
    // the pinwheel: each rib sweeps round as it goes out, all the same way
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * Math.PI * 2;
      const at = (r: number, w: number): [number, number] => {
        const a = a0 - 1.15 * Math.pow(r, 0.8) + w * (0.05 + 0.2 * r);
        return [c + Math.cos(a) * r * R * 0.94, m + Math.sin(a) * r * R * 0.94];
      };
      g.fillStyle = 'rgba(188,176,214,0.6)';
      g.beginPath();
      for (let i = 0; i <= 14; i++) g.lineTo(...at(0.1 + (0.86 * i) / 14, 0));
      for (let i = 14; i >= 0; i--) g.lineTo(...at(0.1 + (0.86 * i) / 14, 1.7 * Math.sin((Math.PI * i) / 14) + 0.25));
      g.closePath();
      g.fill();
    }
  });
}

/** A garland: strands of small hearts hanging from the top edge. */
function paintGarland(g: G, ox: number, rnd: Rnd): void {
  clip(g, ox, () => {
    for (let i = 0; i < 15; i++) {
      const x0 = ox + 18 + (PX - 36) * ((i + rnd() * 0.6) / 15);
      const len = (90 + 150 * rnd()) * (0.6 + 0.4 * Math.sin((Math.PI * (i + 0.5)) / 15));
      const sway = (rnd() - 0.5) * 22;
      g.strokeStyle = 'rgb(120,118,92)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x0, -2);
      g.quadraticCurveTo(x0 + sway, len * 0.5, x0 + sway * 0.4, len);
      g.stroke();
      for (let y = 4; y < len; y += 9) {
        const t = y / len;
        const x = x0 + 2 * t * (1 - t) * sway + t * t * sway * 0.4;
        const v = 130 + 100 * rnd();
        heart(g, x + (rnd() - 0.5) * 9, y, Math.PI / 2 + (rnd() - 0.5) * 1.6, 7 + 3 * rnd(), `rgb(${v | 0},${v | 0},${(v * 0.9) | 0})`, `rgb(${(v * 0.8) | 0},${(v * 0.8) | 0},${(v * 0.7) | 0})`);
      }
    }
  });
}

const ALPHA_TEST = 0.42;

function atlas(aniso: number): THREE.DataTexture {
  const c = document.createElement('canvas');
  c.width = PX * TILES;
  c.height = PX;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.clearRect(0, 0, c.width, c.height);
  const rnd = mulberry32(6000);
  paintPad(g, 0, rnd);
  paintPad(g, PX, rnd);
  paintFern(g, PX * 2, rnd);
  paintBells(g, PX * 3, rnd);
  paintCarpet(g, PX * 4, rnd);
  paintBloom(g, PX * 5);
  g.fillStyle = '#ffffff';
  g.fillRect(PX * 6, 0, PX, PX);
  paintGarland(g, PX * 7, rnd);
  return atlasTexture(c, TILES, aniso, ALPHA_TEST);
}

// ── the materials ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface TwineMaterials {
  bark: THREE.MeshStandardMaterial;
  leaf: THREE.MeshLambertMaterial;
  caster: THREE.MeshBasicMaterial;
  motes: THREE.PointsMaterial;
  beams: THREE.MeshBasicMaterial;
}

const VERT = '#include <common>\nattribute float aSun;\nattribute float aGlow;\nvarying float vTwSun;\nvarying float vTwGlow;';
const FRAG = '#include <common>\nvarying float vTwSun;\nvarying float vTwGlow;\nuniform vec3 uTwGlow;';
/** The direct light, times the share of the sun the vertex sees. */
const SUN_APPLY = '#include <lights_fragment_begin>\n  reflectedLight.directDiffuse *= vTwSun;\n  reflectedLight.directSpecular *= vTwSun;';
/** The light of the flowers: a cool white, at nothing by day. */
const GLOW_COLOUR = new THREE.Vector3(0.47, 0.65, 0.78);

export function makeTwineMaterials(ctx: Ctx): TwineMaterials {
  const aniso = ctx.q.aniso;
  const px = twineBarkPixels();
  const barkMap = tiling(px.color, px.width, px.height, true, aniso);
  const barkNor = tiling(px.normal, px.width, px.height, false, aniso);
  const leaves = atlas(aniso);
  const spray = tiling(sprayPixels(pnoise), SPRAY, SPRAY, false, 1);
  const uTime = { value: 0 };
  const uSunDir = { value: new THREE.Vector3(0, 1, 0) };
  const uSunCol = { value: new THREE.Vector3(0.3, 0.25, 0.18) };
  const uGlow = { value: new THREE.Vector3() };
  const uNight = { value: 0 };
  const uDay = { value: 0 };

  const bark = new THREE.MeshStandardMaterial({ map: barkMap, normalMap: barkNor, normalScale: new THREE.Vector2(1, 1), vertexColors: true, roughness: 0.86, metalness: 0, envMapIntensity: 0.6 });
  bark.name = 'twineBark';
  bark.onBeforeCompile = (shader) => {
    shader.uniforms.uTwGlow = uGlow;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTwSun = aSun;\n  vTwGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAG)
      .replace('#include <lights_fragment_begin>', SUN_APPLY)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += (diffuseColor.rgb * 0.8 + 0.05) * uTwGlow * (vTwGlow * 0.5);');
  };
  bark.customProgramCacheKey = () => 'twine-bark-1';

  const leaf = new THREE.MeshLambertMaterial({ map: leaves, vertexColors: true, side: THREE.DoubleSide, alphaTest: ALPHA_TEST, alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  leaf.name = 'twineLeaf';
  leaf.onBeforeCompile = (shader) => {
    shader.uniforms.uTwGlow = uGlow;
    shader.uniforms.uTwTime = uTime;
    shader.uniforms.uTwSunDir = uSunDir;
    shader.uniforms.uTwSunCol = uSunCol;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `${VERT}\nattribute float aWind;\nuniform float uTwTime;`).replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
  vTwSun = aSun;
  vTwGlow = aGlow;
  {
    float ph = position.x * 0.13 + position.z * 0.11;
    transformed.x += sin(uTwTime * 0.9 + ph) * aWind * 0.5;
    transformed.z += cos(uTwTime * 0.7 + ph * 1.3) * aWind * 0.4;
  }`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <common>', `${FRAG}\nuniform vec3 uTwSunDir;\nuniform vec3 uTwSunCol;`)
      .replace('#include <lights_fragment_begin>', SUN_APPLY)
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
{
  // a broad leaf lets the light through: seen from its dark side it is brighter than from the sunny one, and yellower
  vec3 Lv = normalize((viewMatrix * vec4(uTwSunDir, 0.0)).xyz);
  float back = clamp(-dot(normalize(vViewPosition), Lv), 0.0, 1.0);
  float sunSeen = xrSunVisAt(cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz);
  float through = (0.42 + 0.5 * back + 1.5 * pow(back, 4.0)) * smoothstep(0.02, 0.16, uTwSunDir.y + 0.02) * sunSeen * vTwSun * clamp(1.0 - abs(vTwGlow), 0.0, 1.0);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1.05, 0.55) * uTwSunCol * through;
  // (aGlow -1 and -2: a snail, which no light comes through; at -2 its shell, which has a little of its own after dark)
  totalEmissiveRadiance += diffuseColor.rgb * (vTwGlow > 0.0 ? uTwGlow * vTwGlow : vec3(0.5, 0.35, 0.18) * uTwGlow.b * clamp(-1.0 - vTwGlow, 0.0, 1.0));
}`,
      );
  };
  leaf.customProgramCacheKey = () => 'twine-leaf-1';

  const caster = new THREE.MeshBasicMaterial({ map: spray, alphaTest: 0.5, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
  caster.name = 'twineCaster';
  caster.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
  };
  caster.customProgramCacheKey = () => 'twine-caster-1';

  // points of light that wander round their places (aMote: a phase, a pace, a size in metres, and whether it is a mote of pollen, 0,
  // that shows when the sun is out, or a glow-worm, 1, that shows after dark)
  const motes = new THREE.PointsMaterial({ color: 0xffffff, vertexColors: true, size: 1, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  motes.name = 'twineMotes';
  const FOG = /* glsl */ `#ifdef USE_FOG
  #ifdef FOG_EXP2
    gl_FragColor.rgb *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
    gl_FragColor.rgb *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
  #endif
#endif`;
  motes.onBeforeCompile = (shader) => {
    shader.uniforms.uTwTime = uTime;
    shader.uniforms.uTwNight = uNight;
    shader.uniforms.uTwDay = uDay;
    shader.uniforms.uTwSunDir = uSunDir;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMote;\nuniform float uTwTime;\nuniform float uTwNight;\nuniform float uTwDay;\nuniform vec3 uTwSunDir;\nvarying float vMote;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
  {
    float t = uTwTime * aMote.y + aMote.x * 6.2832;
    transformed += vec3(sin(t * 0.61) + 0.5 * sin(t * 1.7 + aMote.x * 40.0), 0.6 * sin(t * 0.83 + 1.3) + 0.25 * sin(t * 2.3), cos(t * 0.53) + 0.5 * cos(t * 1.9 + aMote.x * 23.0)) * 1.6;
    float f = fract(uTwTime * 0.21 * aMote.y + aMote.x * 7.0);
    float breath = smoothstep(0.0, 0.18, f) * (1.0 - smoothstep(0.3, 0.72, f));
    // pollen is seen toward the sun, a glow-worm from anywhere
    float to = clamp(dot(normalize(transformed - cameraPosition), uTwSunDir), 0.0, 1.0);
    vMote = mix(uTwDay * (0.08 + 0.92 * pow(to, 5.0)) * (0.6 + 0.4 * sin(t * 3.1)), uTwNight * breath, aMote.w);
  }`,
      )
      .replace('gl_PointSize = size;', 'gl_PointSize = size * aMote.z;')
      .replace(
        '#include <fog_vertex>',
        /* glsl */ `{
    float px = gl_PointSize;
    gl_PointSize = clamp(px, 1.6, 20.0);
    vMote *= min(1.0, (px * px) / (1.6 * 1.6));
  }
#include <fog_vertex>`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vMote;')
      .replace('#include <map_particle_fragment>', '{ float r = length(gl_PointCoord - 0.5) * 2.0; float g = 1.0 - smoothstep(0.0, 1.0, r); diffuseColor.a *= (0.25 * g + 0.75 * g * g * g * g) * vMote; }')
      .replace('#include <fog_fragment>', FOG);
  };
  motes.customProgramCacheKey = () => 'twine-motes-1';

  // The beams. Each is a card along the sun's ray, from where the light gets past the crowns to where it lands, turned about that ray
  // to face the eye (`aRay`: the way up it, times its length; `aBeam`: across, -1..1, along, 0 at the ground, half its width, its
  // strength). They are the light itself seen on the wood's air: strongest toward the sun, gone when one is inside one of them.
  const beams = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true });
  beams.name = 'twineBeams';
  beams.onBeforeCompile = (shader) => {
    shader.uniforms.uTwTime = uTime;
    shader.uniforms.uTwDay = uDay;
    shader.uniforms.uTwSunDir = uSunDir;
    shader.uniforms.uTwSunCol = uSunCol;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aBeam;\nattribute vec3 aRay;\nuniform float uTwTime;\nuniform float uTwDay;\nuniform vec3 uTwSunDir;\nvarying vec2 vBeam;\nvarying float vBeamK;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `vec3 transformed = position + aRay * aBeam.y;
  {
    vec3 eye = transformed - cameraPosition;
    vec3 side = cross(eye, uTwSunDir);
    float sl = length(side);
    transformed += side / max(sl, 1e-3) * aBeam.x * aBeam.z;
    float far = length(eye);
    float to = clamp(dot(eye / max(far, 1e-3), uTwSunDir), 0.0, 1.0);
    vBeam = vec2(aBeam.x, aBeam.y);
    // (seen end on it has no side to show)
    // (under a low sun they lie across the whole wood, and one looks through a great many at once: each is the fainter)
    vBeamK = uTwDay * aBeam.w * (uTwSunDir.y / (uTwSunDir.y + 0.3)) * mix(0.2 + 0.8 * to * to, 1.0, 0.7 * uTwSunDir.y * uTwSunDir.y) * smoothstep(9.0, 34.0, sl) * smoothstep(6.0, 30.0, far) * (0.82 + 0.18 * sin(uTwTime * 0.23 + position.x));
  }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vBeam;\nvarying float vBeamK;\nuniform vec3 uTwSunCol;')
      .replace(
        '#include <map_fragment>',
        /* glsl */ `{
    float w = 1.0 - vBeam.x * vBeam.x;
    float along = smoothstep(0.0, 0.1, vBeam.y) * (1.0 - smoothstep(0.35, 1.0, vBeam.y));
    diffuseColor.rgb = uTwSunCol * vec3(0.95, 1.06, 1.18);
    diffuseColor.a = w * w * along * vBeamK;
  }`,
      )
      .replace('#include <fog_fragment>', FOG);
  };
  beams.customProgramCacheKey = () => 'twine-beams-1';

  ctx.updaters.push((_dt, _camera, time) => {
    uTime.value = time % 3600;
  });
  ctx.envListeners.push((env) => {
    uSunDir.value.copy(env.sunDirection).normalize();
    sunGlow(env.sunIntensity, uSunCol.value);
    const dark = Math.min(1, Math.max(0, (env.darkness - 0.3) / 0.45));
    const open = dark * dark * (3 - 2 * dark);
    uGlow.value.copy(GLOW_COLOUR).multiplyScalar(open);
    uNight.value = open * Math.max(0, 1 - 2.5 * env.rain);
    // (the light on the air needs a sun that is out: none after dark, nor under a cloud deck)
    uDay.value = (1 - dark) * Math.min(1, Math.max(0, (env.sunIntensity - 0.35) / 1.2)) * Math.max(0, 1 - 2 * env.rain);
  });
  ctx.disposables.push(barkMap, barkNor, leaves, spray, bark, leaf, caster, motes, beams);
  return { bark, leaf, caster, motes, beams };
}
