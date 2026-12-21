/**
 * The stone of canyon country as numbers (headless): what every piece of `SceneryDef.mesa` is made with.
 *
 *  - The beds. The ground's shader colours a wall by its height: a column of the scene's noise texture is a stack of beds
 *    (terrainMat.ts, `MESA_WALL_GLSL`). `mesaBed` reads the same column on the CPU, so that a needle or an arch can be cut the way
 *    it will be painted: the pale beds are the hard ones and stand proud, the dark ones are soft and have weathered back.
 *  - A buffer of vertices that carry three numbers for the shader beside their place (`StoneBuf`): the share of the zenith's light
 *    that reaches them past the rock above (`bakeZenith`: nothing in this land casts a shadow but downward, so a ledge's shade can
 *    be worked out once and kept), how deep in a crack or under a ledge they lie, and how much sand lies on them.
 */
import { mulberry32, smoothstep } from '../math';

// ── the noise texture, as the shaders read it ───────────────────────────────────────────────────────────────────────────────────

const BANDS = [4, 8, 16, 32];
let lattices: Float32Array[] | null = null;

/** Band `b` (0 = red, the coarsest .. 3 = alpha) of the scene's noise texture at (u, v): textures.ts `makeNoiseTexture`, read with repeat wrapping. 0..1. */
export function noiseBand(b: number, u: number, v: number): number {
  if (!lattices) {
    // (the texture's own dice, in its own order)
    const rnd = mulberry32(777);
    lattices = BANDS.map((n) => {
      const a = new Float32Array(n * n);
      for (let i = 0; i < a.length; i++) a[i] = rnd();
      return a;
    });
  }
  const n = BANDS[b];
  const L = lattices[b];
  const fx = (u - Math.floor(u)) * n;
  const fy = (v - Math.floor(v)) * n;
  const x0 = Math.floor(fx) % n;
  const y0 = Math.floor(fy) % n;
  const x1 = (x0 + 1) % n;
  const y1 = (y0 + 1) % n;
  let tx = fx - Math.floor(fx);
  let ty = fy - Math.floor(fy);
  tx = tx * tx * (3 - 2 * tx);
  ty = ty * ty * (3 - 2 * ty);
  return (L[y0 * n + x0] * (1 - tx) + L[y0 * n + x1] * tx) * (1 - ty) + (L[y1 * n + x0] * (1 - tx) + L[y1 * n + x1] * tx) * ty;
}

/** What the beds are at a place: `bed` picks the colour (dark maroon under 0.3, red, salmon, cream over 0.6), `thin` is the thin beds within the thick ones. */
export interface Bed {
  bed: number;
  thin: number;
}

const _bed: Bed = { bed: 0.5, thin: 0.5 };

/** The bed at a point of the world, as `MESA_WALL_GLSL` finds it. Written into `out` (default: one shared object). */
export function mesaBed(x: number, y: number, z: number, out: Bed = _bed): Bed {
  const g1 = noiseBand(0, x * 0.0037 + 0.31, z * 0.0037 + 0.31);
  const g2 = noiseBand(1, x * 0.0173 + 0.62, z * 0.0173 + 0.62);
  const bedY = y + 2.6 * (g1 - 0.5) + 0.9 * (g2 - 0.5);
  out.bed = noiseBand(0, 0.371, bedY * 0.0113) * 0.62 + noiseBand(1, 0.713, bedY * 0.043) * 0.38;
  out.thin = noiseBand(2, 0.127, bedY * 0.21);
  return out;
}

/**
 * How far a bed stands proud of the face it is in (+) or has weathered back (-), about -1..1: three steps (the dark soft beds, the
 * red ones, the pale hard ones) with ledges between them, and the thin beds as a ripple on each.
 */
export function bedRelief(x: number, y: number, z: number): number {
  const b = mesaBed(x, y, z);
  return smoothstep(0.4, 0.47, b.bed) + smoothstep(0.55, 0.62, b.bed) - 1 + (b.thin - 0.5) * 0.5;
}

// ── the buffer ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export class StoneBuf {
  pos: number[] = [];
  /** Per vertex: the share of the zenith's light it sees (1 until `bakeZenith` says otherwise), how open it lies (1 .. 0 deep in a crack), how much sand is on it (0..1). */
  rock: number[] = [];
  idx: number[] = [];
  n = 0;
  v(x: number, y: number, z: number, open = 1, sand = 0): number {
    this.pos.push(x, y, z);
    this.rock.push(1, open, sand);
    return this.n++;
  }
  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }
  /** a, b, c, d round the quad, counter-clockwise seen from outside. */
  quad(a: number, b: number, c: number, d: number): void {
    this.idx.push(a, b, c, a, c, d);
  }
  get tris(): number {
    return this.idx.length / 3;
  }
}

/** Turn the faces of the vertices from `from` on to look outward, if they look inward (by the sign of the volume they enclose). */
export function orientOutward(b: StoneBuf, from: number): void {
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = from; i < b.n; i++) {
    cx += b.pos[i * 3];
    cy += b.pos[i * 3 + 1];
    cz += b.pos[i * 3 + 2];
  }
  const n = Math.max(1, b.n - from);
  cx /= n;
  cy /= n;
  cz /= n;
  let vol = 0;
  const faces: number[] = [];
  for (let i = 0; i < b.idx.length; i += 3) {
    if (b.idx[i] < from) continue;
    faces.push(i);
    const p = b.idx[i] * 3;
    const q = b.idx[i + 1] * 3;
    const r = b.idx[i + 2] * 3;
    const ax = b.pos[p] - cx;
    const ay = b.pos[p + 1] - cy;
    const az = b.pos[p + 2] - cz;
    const bx = b.pos[q] - cx;
    const by = b.pos[q + 1] - cy;
    const bz = b.pos[q + 2] - cz;
    const ex = b.pos[r] - cx;
    const ey = b.pos[r + 1] - cy;
    const ez = b.pos[r + 2] - cz;
    vol += ax * (by * ez - bz * ey) + ay * (bz * ex - bx * ez) + az * (bx * ey - by * ex);
  }
  if (vol >= 0) return;
  for (const i of faces) {
    const t = b.idx[i + 1];
    b.idx[i + 1] = b.idx[i + 2];
    b.idx[i + 2] = t;
  }
}

/** Smooth normals of an indexed mesh (each face's weighs by its area). `from`: the first vertex to do. */
export function smoothNormals(pos: ArrayLike<number>, idx: ArrayLike<number>): Float32Array {
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a];
    const uy = pos[b + 1] - pos[a + 1];
    const uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a];
    const vy = pos[c + 1] - pos[a + 1];
    const vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) {
      nor[k] += nx;
      nor[k + 1] += ny;
      nor[k + 2] += nz;
    }
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l;
    nor[i + 1] /= l;
    nor[i + 2] /= l;
  }
  return nor;
}

/**
 * The mesh with an edge wherever two faces meet at more than an angle (its cosine: `cos`), and smooth elsewhere: a block that broke
 * along flat faces keeps them flat. Not indexed: three corners to a face, each with the normal of its own side of the edge.
 */
export function creased(b: StoneBuf, cos: number): { pos: Float32Array; nor: Float32Array; rock: Float32Array } {
  const nf = b.idx.length / 3;
  const fn = new Float32Array(nf * 3);
  const fu = new Float32Array(nf * 3);
  const of: number[][] = Array.from({ length: b.n }, () => []);
  for (let f = 0; f < nf; f++) {
    const a = b.idx[f * 3] * 3;
    const c = b.idx[f * 3 + 1] * 3;
    const d = b.idx[f * 3 + 2] * 3;
    const ux = b.pos[c] - b.pos[a];
    const uy = b.pos[c + 1] - b.pos[a + 1];
    const uz = b.pos[c + 2] - b.pos[a + 2];
    const vx = b.pos[d] - b.pos[a];
    const vy = b.pos[d + 1] - b.pos[a + 1];
    const vz = b.pos[d + 2] - b.pos[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    fn.set([nx, ny, nz], f * 3);
    fu.set([nx / l, ny / l, nz / l], f * 3);
    for (let k = 0; k < 3; k++) of[b.idx[f * 3 + k]].push(f);
  }
  const pos = new Float32Array(nf * 9);
  const nor = new Float32Array(nf * 9);
  const rock = new Float32Array(nf * 9);
  for (let f = 0; f < nf; f++) {
    for (let k = 0; k < 3; k++) {
      const v = b.idx[f * 3 + k];
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (const g of of[v]) {
        if (fu[g * 3] * fu[f * 3] + fu[g * 3 + 1] * fu[f * 3 + 1] + fu[g * 3 + 2] * fu[f * 3 + 2] < cos) continue;
        nx += fn[g * 3];
        ny += fn[g * 3 + 1];
        nz += fn[g * 3 + 2];
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      const o = (f * 3 + k) * 3;
      pos.set([b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2]], o);
      nor.set([nx / l, ny / l, nz / l], o);
      rock.set([b.rock[v * 3], b.rock[v * 3 + 1], b.rock[v * 3 + 2]], o);
    }
  }
  return { pos, nor, rock };
}

/**
 * The shade of a light at the zenith, worked out once: the mesh is drawn from above into a grid of `cell` metres (the highest rock
 * over each cell), and a vertex that has rock more than a little above it, a step out along its own normal, is under a ledge. The
 * share of the light it keeps is written into `b.rock` (its first number): 1 in the open, 0 well under.
 */
export function bakeZenith(b: StoneBuf, nor: ArrayLike<number>, cell = 0.5, from = 0): void {
  const pos = b.pos;
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (let i = from * 3; i < pos.length; i += 3) {
    if (pos[i] < x0) x0 = pos[i];
    if (pos[i] > x1) x1 = pos[i];
    if (pos[i + 2] < z0) z0 = pos[i + 2];
    if (pos[i + 2] > z1) z1 = pos[i + 2];
  }
  if (!(x1 >= x0)) return;
  x0 -= cell * 3;
  z0 -= cell * 3;
  const nx = Math.ceil((x1 - x0) / cell) + 4;
  const nz = Math.ceil((z1 - z0) / cell) + 4;
  const top = new Float32Array(nx * nz).fill(-1e9);
  const put = (x: number, y: number, z: number): void => {
    const k = Math.floor((z - z0) / cell) * nx + Math.floor((x - x0) / cell);
    if (y > top[k]) top[k] = y;
  };
  // every face, sampled closely enough that no cell under it is missed
  for (let i = 0; i < b.idx.length; i += 3) {
    const a = b.idx[i] * 3;
    const c = b.idx[i + 1] * 3;
    const d = b.idx[i + 2] * 3;
    if (b.idx[i] < from) continue;
    const span = Math.max(Math.hypot(pos[c] - pos[a], pos[c + 2] - pos[a + 2]), Math.hypot(pos[d] - pos[a], pos[d + 2] - pos[a + 2]), Math.hypot(pos[d] - pos[c], pos[d + 2] - pos[c + 2]));
    const n = Math.min(24, Math.max(1, Math.ceil((span / cell) * 1.5)));
    for (let p = 0; p <= n; p++) {
      for (let q = 0; q <= n - p; q++) {
        const u = p / n;
        const v = q / n;
        const w = 1 - u - v;
        put(pos[a] * w + pos[c] * u + pos[d] * v, pos[a + 1] * w + pos[c + 1] * u + pos[d + 1] * v, pos[a + 2] * w + pos[c + 2] * u + pos[d + 2] * v);
      }
    }
  }
  const at = (x: number, z: number): number => top[Math.floor((z - z0) / cell) * nx + Math.floor((x - x0) / cell)];
  for (let i = from; i < b.n; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    const hx = nor[i * 3];
    const hz = nor[i * 3 + 2];
    const hl = Math.hypot(hx, hz);
    let over = 0;
    if (hl > 0.05) {
      // (a step and two steps out of the face: the face's own higher part, which leans back, is not over it)
      for (const k of [1.1, 2.2]) {
        const h = at(x + (hx / hl) * cell * k, z + (hz / hl) * cell * k) - y;
        if (h > over) over = h;
      }
    }
    b.rock[i * 3] = 1 - smoothstep(0.3, 1.5, over);
  }
}

/** A point on a curve through keys [t, value] (t ascending): a smooth one, with no flat at a key (Catmull-Rom). */
export function keyed(keys: readonly (readonly [number, number])[], t: number): number {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (i + 2 < n && t > keys[i + 1][0]) i++;
  const [t0, v0] = keys[i];
  const [t1, v1] = keys[i + 1];
  const slope = (j: number): number => {
    const a = keys[Math.max(0, j - 1)];
    const b = keys[Math.min(n - 1, j + 1)];
    return (b[1] - a[1]) / (b[0] - a[0] || 1);
  };
  const h = t1 - t0 || 1;
  const k = (t - t0) / h;
  const k2 = k * k;
  const k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * v0 + (k3 - 2 * k2 + k) * h * slope(i) + (-2 * k3 + 3 * k2) * v1 + (k3 - k2) * h * slope(i + 1);
}
