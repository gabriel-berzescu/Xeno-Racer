/**
 * Instanced procedural trees.
 *
 *  - Near LOD: lumpy lobes of many small alpha-tested leaf-cluster cards (oak/poplar) or whorls of drooping needle
 *    sprays (pine), with soft spherical normals and baked inner-crown darkening so the crown reads as one lit
 *    volume instead of individual plates.
 *  - Far LOD: three crossed billboards painted from the same silhouettes.
 *  - LODs cross-fade with a screen-door dither (no popping), are distance-culled in the vertex shader, and leaves
 *    glow when the camera looks toward the sun through them (golden-hour translucency).
 *
 * Placement is noise-driven forests that keep clear of the road.
 */
import * as THREE from 'three';
import { Noise2, mulberry32, smoothstep } from '../math';
import type { SpeciesId, VegetationDef } from '../types';
import type { Ctx } from './ctx';
import { yieldFrame } from './ctx';
import { BB_TILES, BB_TILES_WINTER, BB_WIDTH, makeBillboardAtlas, makeLeafAtlas, tileU, type FoliageKind } from './foliage';

export interface Inst {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Tree height (m). */
  s: number;
  /** Brightness multiplier. */
  tint: number;
  /** Hue shift -1..1 (yellower / bluer). */
  hue: number;
  /** Width multiplier. */
  w: number;
}

// ── geometry ─────────────────────────────────────────────────────────────────────

class TreeBuf {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  n = 0;
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: number): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    this.col.push(c, c, c);
    return this.n++;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const CLUSTER_U = [tileU(0), tileU(1)];
const BARK_U0 = tileU(2)[0] + 0.1 / 3;
const BARK_U1 = tileU(2)[1] - 0.02 / 3;

const _up = new THREE.Vector3(0, 1, 0);

function trunk(b: TreeBuf, height: number, r0: number, r1: number, sides: number, segs: number, lean: [number, number] = [0, 0]): void {
  const base = b.n;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    const y = height * t;
    const r = r0 + (r1 - r0) * t;
    const cx = lean[0] * t * t;
    const cz = lean[1] * t * t;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      b.v(cx + nx * r, y, cz + nz * r, nx, 0.15, nz, BARK_U0 + (BARK_U1 - BARK_U0) * (i / sides), t * 0.8 + 0.1, 0.9);
    }
  }
  const row = sides + 1;
  for (let k = 0; k < segs; k++) {
    for (let i = 0; i < sides; i++) {
      const a = base + k * row + i;
      b.idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
}

function branch(b: TreeBuf, from: [number, number, number], to: [number, number, number], r: number): void {
  // thin 4-sided tapered tube
  const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = dir.length();
  dir.normalize();
  const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(dir, up).normalize();
  const w = new THREE.Vector3().crossVectors(dir, u).normalize();
  const base = b.n;
  for (let k = 0; k < 2; k++) {
    const p = k === 0 ? from : to;
    const rr = k === 0 ? r : r * 0.35;
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const nx = Math.cos(a) * u.x + Math.sin(a) * w.x;
      const ny = Math.cos(a) * u.y + Math.sin(a) * w.y;
      const nz = Math.cos(a) * u.z + Math.sin(a) * w.z;
      b.v(p[0] + nx * rr, p[1] + ny * rr, p[2] + nz * rr, nx, ny, nz, BARK_U0 + (BARK_U1 - BARK_U0) * (i / 4), k * Math.min(1, len * 2), 0.85);
    }
  }
  for (let i = 0; i < 4; i++) b.idx.push(base + i, base + i + 1, base + 6 + i, base + i + 1, base + 7 + i, base + 6 + i);
}

/**
 * One leaf card: centre, two in-plane axes (half extents baked in). Lighting normals are soft (pointing away from
 * `ref`, blended toward up) and the vertex colour is `light(p)`.
 */
function card(
  b: TreeBuf,
  c: THREE.Vector3,
  ax: THREE.Vector3,
  ay: THREE.Vector3,
  ref: THREE.Vector3,
  light: (p: THREE.Vector3) => number,
  tile: number,
  flipU: boolean,
  flipV: boolean,
  normalMix: number,
): void {
  const base = b.n;
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const n = new THREE.Vector3();
  const p = new THREE.Vector3();
  const [u0, u1] = CLUSTER_U[tile];
  for (const [sx, sy] of corners) {
    p.copy(c).addScaledVector(ax, sx).addScaledVector(ay, sy);
    n.copy(p).sub(ref).normalize().multiplyScalar(normalMix);
    n.y += 1 - normalMix; // blend toward up for a soft top-lit canopy
    n.normalize();
    const u = (sx * (flipU ? -1 : 1) + 1) / 2;
    const v = (sy * (flipV ? -1 : 1) + 1) / 2;
    b.v(p.x, p.y, p.z, n.x, n.y, n.z, u0 + (u1 - u0) * u, 0.02 + 0.96 * v, light(p));
  }
  b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function randUnit(rnd: () => number, out: THREE.Vector3): THREE.Vector3 {
  const z = rnd() * 2 - 1;
  const a = rnd() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return out.set(r * Math.cos(a), z, r * Math.sin(a));
}

function cardBasis(normal: THREE.Vector3, half: number, aspect: number, roll: number, ax: THREE.Vector3, ay: THREE.Vector3): void {
  const ref = Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  ax.crossVectors(normal, ref).normalize();
  ay.crossVectors(normal, ax).normalize();
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const rx = ax.clone().multiplyScalar(c).addScaledVector(ay, s);
  const ry = ay.clone().multiplyScalar(c).addScaledVector(ax, -s);
  ax.copy(rx).multiplyScalar(half);
  ay.copy(ry).multiplyScalar(half * aspect);
}

/**
 * One palm frond: a ribbon along an arching curve (rising at `e0` radians, drooping by `droop` of its length), `width` across,
 * rolled a little about its axis. Cut out by the frond tile of the atlas; the lighting normals lean up and out (soft crown).
 */
function palmFrond(b: TreeBuf, root: [number, number, number], az: number, e0: number, len: number, width: number, droop: number, tile: number, shade: number): void {
  const S = 6;
  const dx = Math.cos(az);
  const dz = Math.sin(az);
  const roll = (Math.sin(az * 3.1) * 0.5 + 0.2) * 0.6;
  const [u0, u1] = CLUSTER_U[tile];
  const base = b.n;
  for (let j = 0; j <= S; j++) {
    const t = j / S;
    const r = len * t * Math.cos(e0 * (1 - 0.35 * t));
    const y = len * (Math.sin(e0) * t - droop * 0.6 * t * t);
    // direction of the ribbon at t (for the sideways vector) is horizontal-perpendicular to the azimuth
    const px = root[0] + dx * r;
    const py = root[1] + y;
    const pz = root[2] + dz * r;
    const wx = -dz * (width / 2);
    const wz = dx * (width / 2);
    // the ribbon rolls about its axis: one edge rises, the other falls
    const rise = Math.sin(roll) * (width / 2);
    const nx = dx * 0.35;
    const nz = dz * 0.35;
    const light = shade * (0.62 + 0.38 * t);
    for (const side of [-1, 1]) {
      const ny = 0.9;
      const l = Math.hypot(nx, ny, nz);
      b.v(px + wx * side, py + rise * side, pz + wz * side, nx / l, ny / l, nz / l, u0 + (u1 - u0) * t, side < 0 ? 0.02 : 0.98, light);
    }
  }
  for (let j = 0; j < S; j++) {
    const a = base + j * 2;
    b.idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
}

/** Dark low-poly ellipsoid inside a crown: what you see through the gaps between cards (depth instead of sky). */
function core(b: TreeBuf, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, rings: number, segs: number, shade: number): void {
  const [u0, u1] = CLUSTER_U[0];
  // a dense patch of the cluster tile (leaf-filled), sampled as a constant: UV just off the centre
  const u = u0 + (u1 - u0) * 0.43;
  const base = b.n;
  for (let r = 0; r <= rings; r++) {
    const th = (r / rings) * Math.PI;
    const y = Math.cos(th);
    const rr = Math.sin(th);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const nx = Math.cos(a) * rr;
      const nz = Math.sin(a) * rr;
      const n = new THREE.Vector3(nx / rx, y / ry, nz / rz).normalize();
      b.v(cx + nx * rx, cy + y * ry, cz + nz * rz, n.x, n.y, n.z, u, 0.46, shade * (0.7 + 0.3 * (y * 0.5 + 0.5)));
    }
  }
  const row = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < segs; i++) {
      const a = base + r * row + i;
      b.idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Geometry for a unit-height tree. `detail` scales the card counts (low tiers use fewer); `close` builds the hero
 * version used within a few tens of metres of the camera: ~2.3x the cards at ~0.72x the size, a thicker leaf shell.
 */
export function treeGeometry(species: SpeciesId, seed: number, detail = 1, close = false): THREE.BufferGeometry {
  const rnd = mulberry32(seed);
  const b = new TreeBuf();
  const ax = new THREE.Vector3();
  const ay = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const ctr = new THREE.Vector3();
  const ref = new THREE.Vector3();
  const crown = new THREE.Vector3();
  const dens = close ? 2.3 : 1;
  const sz = close ? 0.72 : 1;
  const cnt = (n: number) => Math.max(3, Math.round(n * detail * dens));

  if (species === 'oak' || species === 'birch') {
    const birch = species === 'birch';
    const th = birch ? 0.52 : 0.4;
    trunk(b, th * 1.05, birch ? 0.016 : 0.024, birch ? 0.009 : 0.012, close ? 9 : 7, 3, [0.02 * (rnd() - 0.5), 0.02 * (rnd() - 0.5)]);
    const cy = birch ? 0.66 : 0.62;
    const rx = birch ? 0.26 : 0.36;
    const ry = birch ? 0.34 : 0.3;
    crown.set(0, cy, 0);
    // a small dark core: what shows through the gaps between the outer cards is shade, not sky
    core(b, 0, cy + ry * 0.05, 0, rx * 0.3, ry * 0.28, rx * 0.3, 3, 7, 0.1);
    // limbs from the trunk into the crown (seen from below / between the leaves)
    for (let i = 0; i < (close ? 5 : 3); i++) {
      const a = rnd() * Math.PI * 2;
      branch(b, [0, th * 0.85, 0], [Math.cos(a) * rx * 0.6, cy - 0.04 + rnd() * 0.08, Math.sin(a) * rx * 0.6], 0.008);
    }
    // lumpy crown surface: pseudo-noise radius from a few random plane waves
    const waves: [number, number, number, number, number][] = [];
    for (let k = 0; k < 4; k++) {
      const d = randUnit(rnd, new THREE.Vector3()).multiplyScalar(2.4 + 2.2 * rnd());
      waves.push([d.x, d.y, d.z, rnd() * 6.28, 0.14 / (1 + k * 0.55)]);
    }
    const lump = (x: number, y: number, z: number) => {
      let v = 0;
      for (const w of waves) v += w[4] * Math.sin(w[0] * x + w[1] * y + w[2] * z + w[3]);
      return 1 + v;
    };
    const GOLD = 2.399963;
    const nOuter = cnt(175);
    const nInner = cnt(70);
    const phase = rnd() * 6.28;
    for (let i = 0; i < nOuter + nInner; i++) {
      const inner = i >= nOuter;
      const m = inner ? i - nOuter : i;
      const nn0 = inner ? nInner : nOuter;
      // stratified directions with jitter (an exact golden-angle spiral shows up as ribbons at close range)
      const t = (m + 0.15 + 0.7 * rnd()) / nn0;
      const yy = (1 - 2 * t) * 0.97;
      const rr0 = Math.sqrt(1 - yy * yy);
      const az = m * GOLD + phase + (rnd() - 0.5) * (6.28 / Math.sqrt(nn0)) * 1.1;
      nrm.set(Math.cos(az) * rr0, yy, Math.sin(az) * rr0);
      // a thick shell: cards sit anywhere in the outer quarter of the crown so leaves interpenetrate
      const L = lump(nrm.x, nrm.y, nrm.z) * (inner ? 0.42 + 0.3 * rnd() : 0.8 + 0.22 * rnd());
      ctr.set(nrm.x * rx * L, cy + nrm.y * ry * L, nrm.z * rx * L);
      const nn = randUnit(rnd, new THREE.Vector3()).multiplyScalar(0.62).add(nrm).normalize();
      const size = (0.05 + rnd() * 0.04) * sz;
      cardBasis(nn, size, 1, rnd() * Math.PI * 2, ax, ay);
      const valley = clamp01((L - 0.8) / 0.36);
      const depth = inner ? 0.3 + 0.2 * rnd() : 0.55 + 0.45 * clamp01((L - 0.78) / 0.24);
      const ao = depth * (0.62 + 0.38 * valley) * (0.92 + rnd() * 0.16);
      const cyy = cy;
      ref.copy(crown);
      card(b, ctr, ax, ay, ref, (p) => ao * (0.8 + 0.2 * clamp01((p.y - cyy) * 1.5 + 0.5)), rnd() < 0.5 ? 0 : 1, rnd() < 0.5, rnd() < 0.5, 0.85);
    }
  } else if (species === 'palm') {
    // date palm: a slender, slightly curved trunk (ringed bark) under a starburst of arching, drooping fronds
    const lean: [number, number] = [(rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.1];
    const th = 0.86;
    trunk(b, th, 0.022, 0.012, close ? 9 : 6, close ? 8 : 5, lean);
    const hx = lean[0];
    const hz = lean[1];
    const nF = Math.max(8, Math.round((close ? 17 : 13) * Math.min(1.1, detail + 0.2)));
    const nU = close ? 6 : 4;
    for (let k = 0; k < nF + nU; k++) {
      const upright = k >= nF;
      const a = (k / (upright ? nU : nF)) * Math.PI * 2 + rnd() * 0.5 + (upright ? 0.4 : 0);
      const e0 = upright ? 1.1 + rnd() * 0.25 : 0.12 + rnd() * 0.5;
      const len = (upright ? 0.17 : 0.26 + rnd() * 0.09) * (close ? 1 : 1.04);
      palmFrond(b, [hx, th, hz], a, e0, len, upright ? 0.075 : 0.11, upright ? 0.15 : 0.6 + 0.5 * rnd(), rnd() < 0.5 ? 0 : 1, 0.78 + 0.22 * rnd());
    }
    // a boss of dates under the crown
    for (let k = 0; k < 4; k++) core(b, hx + (rnd() - 0.5) * 0.03, th - 0.012, hz + (rnd() - 0.5) * 0.03, 0.014, 0.02, 0.014, 2, 5, 0.13);
  } else if (species === 'poplar' || species === 'snowbirch') {
    // (a winter birch is bare: a long white trunk, a loose crown of twig sprays and no dark core)
    const bare = species === 'snowbirch';
    trunk(b, bare ? 0.5 : 0.26, bare ? 0.013 : 0.016, bare ? 0.007 : 0.01, close ? 8 : 6, 2);
    crown.set(0, 0.58, 0);
    if (!bare) core(b, 0, 0.58, 0, 0.04, 0.28, 0.04, 3, 6, 0.25);
    else for (let i = 0; i < 5; i++) {
      const a = rnd() * Math.PI * 2;
      branch(b, [0, 0.42 + rnd() * 0.12, 0], [Math.cos(a) * 0.1, 0.66 + rnd() * 0.2, Math.sin(a) * 0.1], 0.006);
    }
    const nOuter = cnt(bare ? 46 : 76);
    const nInner = cnt(bare ? 12 : 18);
    const GOLD = 2.399963;
    for (let i = 0; i < nOuter + nInner; i++) {
      const inner = i >= nOuter;
      const m = inner ? i - nOuter : i;
      const t = (m + 0.15 + 0.7 * rnd()) / (inner ? nInner : nOuter);
      const a = m * GOLD + rnd() * 0.5;
      const hy = bare ? 0.4 + 0.58 * t : 0.17 + 0.8 * t;
      const prof = Math.sin(Math.PI * Math.min(1, Math.max(0, (hy - (bare ? 0.36 : 0.14)) / (bare ? 0.64 : 0.86))) ** 0.85);
      const rad = (bare ? 0.04 + 0.19 * prof : 0.03 + 0.12 * prof) * (inner ? 0.5 : 0.8 + 0.24 * rnd());
      ctr.set(Math.cos(a) * rad, hy, Math.sin(a) * rad);
      nrm.set(Math.cos(a), 0.25, Math.sin(a)).normalize();
      nrm.add(randUnit(rnd, new THREE.Vector3()).multiplyScalar(0.55)).normalize();
      cardBasis(nrm, (0.06 + rnd() * 0.03) * sz * (bare ? 1.7 : 1), bare ? 1 : 1.3, rnd() * Math.PI * 2, ax, ay);
      ref.set(0, hy - 0.02, 0);
      const shade = (inner ? 0.42 : 0.72 + 0.28 * (rad / 0.15)) * (0.92 + rnd() * 0.16);
      card(b, ctr, ax, ay, ref, (p) => shade * (0.82 + 0.18 * clamp01((p.y - 0.2) * 1.3)), rnd() < 0.5 ? 0 : 1, rnd() < 0.5, rnd() < 0.5, 0.7);
    }
  } else {
    // pine / fir: whorls of drooping needle sprays hinged on the trunk (a spruce: more tiers, a narrower cone, heavier branches that sag under the snow)
    const spruce = species === 'spruce';
    trunk(b, 0.96, 0.02, 0.004, close ? 8 : 6, 3);
    const layers = Math.max(6, Math.round((spruce ? 15 : 11) * Math.min(1, detail + 0.15) * (close ? 1.5 : 1)));
    const tmpT = new THREE.Vector3();
    for (let l = 0; l < layers; l++) {
      const t = l / (layers - 1);
      const y = 0.12 + 0.85 * t;
      const R = (spruce ? 0.27 : 0.3) * Math.pow(1 - t, spruce ? 0.82 : 0.95) + 0.03;
      const per = Math.max(4, Math.round((4.4 + 5.6 * (1 - t)) * Math.min(1.15, 0.55 + detail * 0.5) * (close ? 1.55 : 1) * (spruce ? 1.1 : 1)));
      for (let k = 0; k < per; k++) {
        const a = ((k + rnd() * 0.6) / per) * Math.PI * 2 + l * 0.9;
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        const len = R * (1.25 + rnd() * 0.2);
        const droop = len * ((spruce ? 0.34 : 0.26) + 0.14 * (1 - t) + rnd() * 0.08);
        const half = len * (0.46 + rnd() * 0.12) * (close ? 0.8 : 1);
        const root = ctr.set(0, y + (close ? (rnd() - 0.5) * 0.02 : 0), 0);
        ax.set(dx * len * 0.5, -droop * 0.5, dz * len * 0.5);
        tmpT.set(-dz, 0, dx).multiplyScalar(half).addScaledVector(_up, (rnd() - 0.5) * half * 0.5);
        const c = new THREE.Vector3().copy(root).add(ax);
        ref.set(0, y - 0.1, 0);
        const ao0 = 0.72 + 0.28 * t;
        const shade = ao0 * (0.9 + rnd() * 0.2);
        const Rr = Math.max(0.05, len);
        card(
          b,
          c,
          ax.clone(),
          tmpT.clone(),
          ref,
          (p) => shade * (0.5 + 0.5 * clamp01(Math.hypot(p.x, p.z) / Rr)),
          rnd() < 0.5 ? 0 : 1,
          false,
          rnd() < 0.5,
          0.78,
        );
      }
    }
  }
  return b.build();
}

/** Three crossed unit quads (half width 0.5, base at y = 0) for the far LOD, with rounded soft normals and a baked
 * darker base (the vertical gradient stands in for crown self-shadowing). */
function billboardGeometry(): THREE.BufferGeometry {
  const b = new TreeBuf();
  for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const base = b.n;
    const corner = (side: number, y: number) => {
      const ny = 0.2 + 0.65 * y;
      const h = 0.7 * side;
      const l = Math.hypot(h, ny);
      b.v(cx * 0.5 * side, y, cz * 0.5 * side, (cx * h) / l, ny / l, (cz * h) / l, side < 0 ? 0 : 1, y, 0.7 + 0.3 * y);
    };
    corner(-1, 0);
    corner(1, 0);
    corner(1, 1);
    corner(-1, 1);
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return b.build();
}

// ── materials ────────────────────────────────────────────────────────────────────

export interface TreeShared {
  uTime: { value: number };
  uCam: { value: THREE.Vector3 };
  /** World-space unit vector toward the sun. */
  uSunDir: { value: THREE.Vector3 };
  /** Linear sun radiance used for the leaf translucency glow. */
  uSunCol: { value: THREE.Vector3 };
}

export function makeShared(): TreeShared {
  return {
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector3() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Vector3(0.3, 0.25, 0.18) },
  };
}

/** Sun radiance (for translucency) from the environment: warm white scaled by its intensity. */
export function sunGlow(intensity: number, out: THREE.Vector3): THREE.Vector3 {
  const k = 0.16 * Math.min(6, Math.max(0, intensity));
  return out.set(k, k * 0.82, k * 0.6);
}

/**
 * `fade` = [fadeInStart, fadeInEnd, fadeOutStart, fadeOutEnd] distances (m) from the camera. A LOD is invisible
 * outside [fadeInStart, fadeOutEnd] (collapsed in the vertex shader) and dithers in/out across the two bands.
 */
function foliageMaterial(tex: THREE.Texture, fade: [number, number, number, number], shared: TreeShared, billboard: boolean): THREE.MeshLambertMaterial {
  // Lambert: leaves get no specular term (the Fresnel sheen of a rough standard material reflected the bright sky off
  // grazing cards and made canopies look frosty), and the shader is cheaper for the low tier.
  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaTest: 0.42,
    alphaToCoverage: true,
    envMapIntensity: 0.9,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uCam = shared.uCam;
    shader.uniforms.uSunDir = shared.uSunDir;
    shader.uniforms.uSunCol = shared.uSunCol;
    shader.uniforms.uFade = { value: new THREE.Vector4(fade[0], fade[1], fade[2], fade[3]) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec3 uCam;\nuniform vec4 uFade;\nvarying float vTreeDist;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 iw = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
  float swayPh = iw.x * 0.31 + iw.z * 0.23;
  float swayAmp = smoothstep(0.3, 1.0, position.y) * ${billboard ? '0.0' : '0.02'};
  transformed.x += sin(uTime * 1.6 + swayPh) * swayAmp;
  transformed.z += cos(uTime * 1.2 + swayPh * 1.4) * swayAmp * 0.8;
  vTreeDist = distance(iw, uCam);
#else
  vTreeDist = 0.0;
#endif`,
      )
      .replace('#include <project_vertex>', '#include <project_vertex>\n  if (vTreeDist < uFade.x || vTreeDist >= uFade.w) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
    shader.fragmentShader = shader.fragmentShader
      // the soft canopy normals are view-independent: never flip them on back faces (that made neighbouring cards
      // light up or go dark at random, the "crumpled paper" look)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <common>', '#include <common>\nuniform vec4 uFade;\nuniform vec3 uSunDir;\nuniform vec3 uSunCol;\nvarying float vTreeDist;')
      .replace(
        '#include <alphatest_fragment>',
        `{
  // screen-door cross-fade between LODs (complementary patterns, so there is never a hole or a double)
  float tn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float fin = smoothstep(uFade.x, uFade.y, vTreeDist);
  float fout = 1.0 - smoothstep(uFade.z, uFade.w, vTreeDist);
  if (tn > fout || (1.0 - tn) > fin) discard;
}
#include <alphatest_fragment>`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
{
  // leaves lit from behind (camera looking toward the sun) glow with transmitted light
  vec3 Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  float back = clamp(-dot(normalize(vViewPosition), Lv), 0.0, 1.0);
  // (no sun to shine through the leaves where the terrain hides it: the share of its disc that is visible from here, xrSunVisAt)
  float sunSeen = xrSunVisAt(cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz);
  totalEmissiveRadiance += diffuseColor.rgb * uSunCol * (pow(back, 3.0) * smoothstep(0.02, 0.16, uSunDir.y) * sunSeen);
}`,
      );
  };
  mat.customProgramCacheKey = () => `tree-${billboard ? 'bb' : 'card'}-6`;
  return mat;
}

// ── scatter ──────────────────────────────────────────────────────────────────────

const noTrees = (): Record<SpeciesId, Inst[]> => ({ oak: [], poplar: [], pine: [], birch: [], palm: [], spruce: [], snowbirch: [] });

/** The far forest's density, as a share of the scattered forest's: at its inner edge, and from a few hundred metres further out. */
const FAR_DENSITY_IN = 0.9;
const FAR_DENSITY_OUT = 0.35;

function scatter(ctx: Ctx, veg: VegetationDef, far = 0): { near: Record<SpeciesId, Inst[]>; far: Record<SpeciesId, Inst[]> } {
  const rt = ctx.rt;
  const out = noTrees();
  const rnd = mulberry32(rt.def.seed ^ 0x7f4a7c15);
  const noise = new Noise2(rt.def.seed + 5);
  const noise2 = new Noise2(rt.def.seed + 17);
  const b = rt.bounds;
  const margin = veg.reach + rt.maxWall + 20;
  const g = 6.5;
  const lakeLevel = rt.terrain.lakeLevel;
  const scale = ctx.q.trees;
  const totalW = veg.species.reduce((a, s) => a + s[1], 0);
  const pick = (): SpeciesId => {
    let r = rnd() * totalW;
    for (const [id, w] of veg.species) {
      r -= w;
      if (r <= 0) return id;
    }
    return veg.species[0][0];
  };
  const accept0 = (veg.density / 100) * g * g * scale; // probability scale at full forest
  const e = 2.2;
  for (let z = b.minZ - margin; z <= b.maxZ + margin; z += g) {
    for (let x = b.minX - margin; x <= b.maxX + margin; x += g) {
      const px = x + (rnd() - 0.5) * g;
      const pz = z + (rnd() - 0.5) * g;
      const m = rt.stripMargin(px, pz);
      if (m < veg.clearance || m > veg.reach) continue;
      const f = noise.fbm(px / veg.forestScale, pz / veg.forestScale, 3) * 0.7 + noise2.noise(px / (veg.forestScale * 0.31), pz / (veg.forestScale * 0.31)) * 0.3;
      const forest = smoothstep(veg.forestThreshold, veg.forestThreshold + 0.28, f);
      const ramp = smoothstep(veg.clearance, veg.clearance + veg.ramp, m);
      const p = accept0 * (0.04 + 0.96 * forest) * (0.15 + 0.85 * ramp);
      if (rnd() > p) continue;
      const y = rt.fieldHeight(px, pz);
      if (veg.maxY !== undefined && y > veg.maxY) continue;
      if (lakeLevel !== null && y < lakeLevel + 0.9) continue;
      // (none on the ice of a frozen lake, and few on its shore)
      if (rt.iceLake && rt.terrain.iceMask(px, pz) > 0.04) continue;
      const hx = (rt.fieldHeight(px + e, pz) - rt.fieldHeight(px - e, pz)) / (2 * e);
      const hz = (rt.fieldHeight(px, pz + e) - rt.fieldHeight(px, pz - e)) / (2 * e);
      if (Math.hypot(hx, hz) > veg.slopeMax) continue;
      let blocked = false;
      for (const r of ctx.reserved) {
        if (r(px, pz, 5)) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (const r of ctx.viewReserved) {
          if (r(px, pz, 4.5)) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;
      let sp = pick();
      // poplars like the water (of a lake: by the sea it is palms, and they are in the mix already)
      if (lakeLevel !== null && !rt.def.terrain.ocean && y < lakeLevel + 6 && rnd() < 0.5) sp = 'poplar';
      let tint = 0.88 + rnd() * 0.24;
      let hue = (rnd() - 0.5) * 0.2;
      let hmul = sp === 'poplar' ? 1.5 : sp === 'pine' ? 1.15 : sp === 'spruce' ? 1.25 : sp === 'snowbirch' ? 0.9 : 1;
      if (sp === 'birch') {
        // birches share the oak geometry: lighter, yellower and smaller
        sp = 'oak';
        tint = 1.1 + rnd() * 0.2;
        hue = 0.15 + rnd() * 0.15;
        hmul = 0.85;
      }
      const h = veg.scale * (0.72 + rnd() * 0.5) * hmul;
      out[sp].push({ x: px, y: y - 0.12, z: pz, yaw: rnd() * Math.PI * 2, s: h, tint, hue, w: 0.85 + rnd() * 0.35 });
    }
  }
  return { near: out, far: far > veg.reach ? scatterFar(ctx, veg, far, pick) : noTrees() };
}

/**
 * The far forest: the same forest patches (the same noise) carried on from the reach of the scattered trees to `far` metres from the
 * road, as billboards only (they always stand further from the camera than the near trees' range), thinner with the distance and
 * thinning out to nothing over the last quarter, where the terrain's far-hill canopy colour takes over. No lone trees out here: at a few
 * hundred metres only the patches read.
 */
function scatterFar(ctx: Ctx, veg: VegetationDef, far: number, pick: () => SpeciesId): Record<SpeciesId, Inst[]> {
  const rt = ctx.rt;
  const out = noTrees();
  const rnd = mulberry32(rt.def.seed ^ 0x2c1b3c6d);
  const noise = new Noise2(rt.def.seed + 5);
  const noise2 = new Noise2(rt.def.seed + 17);
  const b = rt.bounds;
  const g = 9;
  const lakeLevel = rt.terrain.lakeLevel;
  const accept0 = (veg.density / 100) * g * g * ctx.q.trees;
  const e = 4;
  // the distance to the road, coarse but global (every 6th centreline sample, on a 24 m grid): the exact margin is only asked near the reach
  const pts: number[] = [];
  for (let i = 0; i < rt.count; i += 6) pts.push(rt.X[i], rt.Z[i]);
  const C = 24;
  const x0 = b.minX - far - C;
  const z0 = b.minZ - far - C;
  const nx = Math.ceil((b.maxX - b.minX + 2 * far + 2 * C) / C) + 1;
  const nz = Math.ceil((b.maxZ - b.minZ + 2 * far + 2 * C) / C) + 1;
  const coarse = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * C;
      const z = z0 + j * C;
      let best = Infinity;
      for (let k = 0; k < pts.length; k += 2) {
        const dx = pts[k] - x;
        const dz = pts[k + 1] - z;
        const dd = dx * dx + dz * dz;
        if (dd < best) best = dd;
      }
      coarse[j * nx + i] = Math.sqrt(best);
    }
  }
  const coarseAt = (x: number, z: number): number => {
    const i = Math.min(nx - 1, Math.max(0, Math.round((x - x0) / C)));
    const j = Math.min(nz - 1, Math.max(0, Math.round((z - z0) / C)));
    return coarse[j * nx + i];
  };
  // (the centreline is not the edge of the strip: the barriers and the run-off stand up to this far off it)
  const side = rt.maxWall + 30;
  for (let z = b.minZ - far; z <= b.maxZ + far; z += g) {
    for (let x = b.minX - far; x <= b.maxX + far; x += g) {
      const px = x + (rnd() - 0.5) * g;
      const pz = z + (rnd() - 0.5) * g;
      const sp0 = rnd();
      const c = coarseAt(px, pz);
      if (c > far + side || c < veg.reach) continue;
      const m = c < veg.reach + side + 2 * C ? rt.stripMargin(px, pz) : c - side;
      if (m <= veg.reach || m > far) continue;
      const f = noise.fbm(px / veg.forestScale, pz / veg.forestScale, 3) * 0.7 + noise2.noise(px / (veg.forestScale * 0.31), pz / (veg.forestScale * 0.31)) * 0.3;
      const forest = smoothstep(veg.forestThreshold, veg.forestThreshold + 0.28, f);
      if (forest <= 0) continue;
      const thin = FAR_DENSITY_IN + (FAR_DENSITY_OUT - FAR_DENSITY_IN) * smoothstep(veg.reach, veg.reach + 400, m);
      if (sp0 > accept0 * forest * thin * (1 - smoothstep(far * 0.75, far, m))) continue;
      const y = rt.fieldHeight(px, pz);
      if (veg.maxY !== undefined && y > veg.maxY) continue;
      if (lakeLevel !== null && y < lakeLevel + 0.9) continue;
      if (rt.iceLake && rt.terrain.iceMask(px, pz) > 0.04) continue;
      const hx = (rt.fieldHeight(px + e, pz) - rt.fieldHeight(px - e, pz)) / (2 * e);
      const hz = (rt.fieldHeight(px, pz + e) - rt.fieldHeight(px, pz - e)) / (2 * e);
      if (Math.hypot(hx, hz) > veg.slopeMax) continue;
      if (ctx.reserved.some((r) => r(px, pz, 5)) || ctx.viewReserved.some((r) => r(px, pz, 4.5))) continue;
      let sp = pick();
      let tint = 0.88 + rnd() * 0.24;
      let hue = (rnd() - 0.5) * 0.2;
      let hmul = sp === 'poplar' ? 1.5 : sp === 'pine' ? 1.15 : sp === 'spruce' ? 1.25 : sp === 'snowbirch' ? 0.9 : 1;
      if (sp === 'birch') {
        sp = 'oak';
        tint = 1.1 + rnd() * 0.2;
        hue = 0.15 + rnd() * 0.15;
        hmul = 0.85;
      }
      // (sunk a little: the coarse terrain tiles out here are not exactly the height field, and a tree that floats shows its foot)
      out[sp].push({ x: px, y: y - 0.6, z: pz, yaw: rnd() * Math.PI * 2, s: veg.scale * (0.72 + rnd() * 0.5) * hmul, tint, hue, w: 0.85 + rnd() * 0.35 });
    }
  }
  return out;
}

// ── instancing ───────────────────────────────────────────────────────────────────

export interface TreeSystem {
  group: THREE.Group;
  /** Call every frame with the camera and a time in seconds. */
  update(camera: THREE.Camera, time: number): void;
  setSun(dir: THREE.Vector3, intensity: number, glow?: number): void;
  disposables: Array<{ dispose(): void }>;
}

/**
 * Near-LOD range (m) and card-count factor per quality tier (0 low .. 3 ultra), and how far from the road the far forest goes (m; 0 =
 * none): past the reach of the scattered trees, billboards carry the forest patches on toward the horizon.
 */
export function treeRanges(tier: number): { r0: number; detail: number; far: number } {
  return { r0: [60, 90, 125, 170][tier], detail: [0.5, 0.7, 0.9, 1.1][tier], far: [0, 700, 1100, 1500][tier] };
}

const FADE_BAND = 10;
const CLOSE_BAND = 8;

/** Build instanced meshes for hand- or noise-placed trees. */
export function instantiateTrees(inst: Record<SpeciesId, Inst[]>, tier: number, aniso: number, seed = 100, farInst?: Record<SpeciesId, Inst[]>): TreeSystem {
  const group = new THREE.Group();
  group.name = 'trees';
  const disposables: Array<{ dispose(): void }> = [];
  const shared = makeShared();
  const { r0, detail } = treeRanges(tier);
  const rC = [0, 0, 36, 48][tier]; // hero ("close") LOD range; none on low / medium
  const cell0 = 96;
  const cellC = 64;
  const cellB = 512;
  // (the species of a winter circuit stand after the others, in the billboard atlas too; a pine there is a snow-laden conifer like the spruce)
  const winter = inst.spruce.length + inst.snowbirch.length > 0;
  const bbTiles = winter ? BB_TILES_WINTER : BB_TILES;
  const kinds: SpeciesId[] = ['oak', 'poplar', 'pine', 'palm', 'spruce', 'snowbirch'];
  const atlasKind: Record<string, FoliageKind> = { oak: 'broad', poplar: 'poplar', pine: winter ? 'spruce' : 'pine', palm: 'palm', spruce: 'spruce', snowbirch: 'bare' };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  interface LodMesh {
    mesh: THREE.InstancedMesh;
    center: THREE.Vector3;
    r: number;
    far: boolean;
    close?: boolean;
    /** The mesh only casts the shadow of trees drawn by another (see shadowProxy). */
    shadowOnly?: boolean;
    /** The mesh is drawn with needle cards, and its shadow is cast by a proxy. */
    proxied?: boolean;
  }
  const lodMeshes: LodMesh[] = [];
  let seedBase = seed;

  // The conifers of a winter circuit cast their shadows from a hull of their own (five stacked tiers of seven sides, so that the outline
  // of the shadow steps in and out like a spruce's, with the holes of a noise texture that let through about a third of the light, as
  // the gaps between the needle sprays do) and the birches from a bare trunk, not from their cards: a dense forest of alpha-tested
  // cards, drawn again into every cascade of the sun, cost two thirds of the GPU time of the shadows (6 ms of 16 in a split screen).
  // The hull is drawn with the very same instance matrices; what it is drawn with in the picture is a program that puts every vertex
  // outside the view (the shadow pass has a depth material of its own, made from the texture and the alpha test), so it costs nothing there.
  let hullGeo: THREE.BufferGeometry | null = null;
  let trunkGeo: THREE.BufferGeometry | null = null;
  let hullMat: THREE.MeshBasicMaterial | null = null;
  let trunkMat: THREE.MeshBasicMaterial | null = null;
  const shadowProxy = (mesh: THREE.InstancedMesh, sp: SpeciesId, name: string): LodMesh => {
    if (!hullMat) {
      // (the unit tree: 1 high; each tier is a frustum, [radius at its foot, height of its foot, radius at its top, height of its top]; the
      // hull stands a little inside the tips of the whorls, since the tips droop)
      const tiers: Array<[number, number, number, number]> = [[0.4, 0.03, 0.16, 0.25], [0.34, 0.24, 0.13, 0.44], [0.26, 0.43, 0.1, 0.62], [0.18, 0.61, 0.08, 0.79], [0.115, 0.78, 0, 1]];
      const sides = 7;
      const verts: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      for (const [rb, yb, rt, yt] of tiers) {
        const o = verts.length / 3;
        for (const [r, y] of [[rb, yb], [rt, yt]]) {
          for (let k = 0; k < sides; k++) {
            const a = (k / sides) * Math.PI * 2;
            verts.push(Math.cos(a) * r, y, Math.sin(a) * r);
            uvs.push((k / sides) * 3.5, y * 2);
          }
        }
        for (let k = 0; k < sides; k++) {
          const n = (k + 1) % sides;
          idx.push(o + k, o + n, o + sides + k, o + n, o + sides + n, o + sides + k);
        }
      }
      hullGeo = new THREE.BufferGeometry();
      hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      hullGeo.setIndex(idx);
      hullGeo.computeBoundingSphere();
      trunkGeo = new THREE.CylinderGeometry(0.012, 0.02, 0.95, 5, 1, true).translate(0, 0.475, 0);
      // (blotches, not speckle: a 16 by 16 noise, filtered, and cut at the alpha test)
      const rnd = mulberry32(seed + 41);
      const holes = new Uint8Array(16 * 16 * 4).fill(255);
      for (let i = 0; i < 16 * 16; i++) holes[i * 4 + 3] = Math.floor(rnd() * 256);
      const noise = new THREE.DataTexture(holes, 16, 16, THREE.RGBAFormat);
      noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
      noise.magFilter = noise.minFilter = THREE.LinearFilter;
      noise.needsUpdate = true;
      const clipped = (m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial => {
        m.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
        };
        m.customProgramCacheKey = () => 'tree-shadow-proxy';
        return m;
      };
      hullMat = clipped(new THREE.MeshBasicMaterial({ map: noise, alphaTest: 0.3, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }));
      trunkMat = clipped(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false }));
      disposables.push(hullGeo, trunkGeo, noise, hullMat, trunkMat);
    }
    const proxy = new THREE.InstancedMesh(sp === 'snowbirch' ? trunkGeo! : hullGeo!, sp === 'snowbirch' ? trunkMat! : hullMat, mesh.count);
    proxy.instanceMatrix = mesh.instanceMatrix;
    proxy.boundingSphere = mesh.boundingSphere!.clone();
    proxy.castShadow = true;
    proxy.receiveShadow = false;
    proxy.name = name;
    group.add(proxy);
    return { mesh: proxy, center: proxy.boundingSphere.center.clone(), r: proxy.boundingSphere.radius, far: false, shadowOnly: true };
  };

  // far LOD: one atlas for the three silhouettes, three crossed quads per tree
  const bbAtlas = makeBillboardAtlas(Math.min(aniso, 4), winter);
  const bbMat = foliageMaterial(bbAtlas, [r0 - FADE_BAND, r0, 1e8, 1e9], shared, true);
  const bbPrev = bbMat.onBeforeCompile;
  bbMat.onBeforeCompile = (shader, renderer) => {
    bbPrev(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aBB;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = vMapUv * aBB.zw + aBB.xy;\n#endif');
  };
  bbMat.customProgramCacheKey = () => 'tree-bb-atlas-6';
  const geoB = billboardGeometry();
  disposables.push(bbAtlas, bbMat, geoB);

  const place = (mesh: THREE.InstancedMesh, list: Inst[], wMul = 1) => {
    list.forEach((t, i) => {
      q.setFromAxisAngle(up, t.yaw);
      sc.set(t.s * t.w * wMul, t.s, t.s * t.w * wMul);
      pos.set(t.x, t.y, t.z);
      m4.compose(pos, q, sc);
      mesh.setMatrixAt(i, m4);
      col.setRGB(t.tint * (1 + t.hue * 0.55), t.tint, t.tint * (1 - t.hue * 0.7));
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  const cellsOf = <T extends { x: number; z: number }>(list: T[], cell: number) => {
    const cells = new Map<string, T[]>();
    for (const t of list) {
      const key = `${Math.floor(t.x / cell)}_${Math.floor(t.z / cell)}`;
      let a = cells.get(key);
      if (!a) cells.set(key, (a = []));
      a.push(t);
    }
    return cells;
  };

  // near LOD per species
  for (const sp of kinds) {
    const list = inst[sp];
    if (!list.length) continue;
    const atlas = makeLeafAtlas(atlasKind[sp], aniso);
    const geos = sp === 'poplar' ? [treeGeometry(sp, seedBase++, detail)] : [treeGeometry(sp, seedBase++, detail), treeGeometry(sp, seedBase++, detail)];
    const mat = foliageMaterial(atlas, rC ? [rC - CLOSE_BAND, rC, r0 - FADE_BAND, r0] : [-30, -10, r0 - FADE_BAND, r0], shared, false);
    disposables.push(atlas, mat, ...geos);
    if (rC) {
      const geoC = treeGeometry(sp, seedBase++, detail, true);
      const matC = foliageMaterial(atlas, [-30, -10, rC - CLOSE_BAND, rC], shared, false);
      disposables.push(geoC, matC);
      for (const [key, arr] of cellsOf(list, cellC)) {
        const mesh = new THREE.InstancedMesh(geoC, matC, arr.length);
        place(mesh, arr);
        mesh.boundingSphere!.radius += 20;
        mesh.castShadow = false; // the regular near LOD casts for it
        mesh.receiveShadow = true;
        mesh.name = `tree0c_${sp}_${key}`;
        group.add(mesh);
        lodMeshes.push({ mesh, center: mesh.boundingSphere!.center.clone(), r: mesh.boundingSphere!.radius, far: false, close: true });
      }
    }
    for (const [key, arr] of cellsOf(list, cell0)) {
      const variants: Inst[][] = geos.map(() => []);
      arr.forEach((t, i) => variants[i % geos.length].push(t));
      variants.forEach((vs, vi) => {
        if (!vs.length) return;
        const mesh = new THREE.InstancedMesh(geos[vi], mat, vs.length);
        place(mesh, vs);
        mesh.boundingSphere!.radius += 28;
        const proxied = winter && (sp === 'spruce' || sp === 'pine' || sp === 'snowbirch');
        mesh.castShadow = !proxied;
        // (it casts only while the camera is near, and is hidden while it is far: the warm-up frame must still know its kind,
        // see render/casters.ts)
        if (!proxied) mesh.userData.xrNearCaster = true;
        mesh.receiveShadow = true;
        mesh.name = `tree0_${sp}_${key}_${vi}`;
        group.add(mesh);
        lodMeshes.push({ mesh, center: mesh.boundingSphere!.center.clone(), r: mesh.boundingSphere!.radius, far: false, proxied });
        if (proxied) lodMeshes.push(shadowProxy(mesh, sp, `tree0s_${sp}_${key}_${vi}`));
      });
    }
  }

  // far LOD: one instanced mesh per cell for all species
  const allTrees: { x: number; z: number; t: Inst; sp: number }[] = [];
  kinds.forEach((k, ki) => inst[k].forEach((t) => allTrees.push({ x: t.x, z: t.z, t, sp: ki })));
  // (the far forest has only this LOD: it stands further from the road than the near trees are ever drawn)
  if (farInst) kinds.forEach((k, ki) => farInst[k].forEach((t) => allTrees.push({ x: t.x, z: t.z, t, sp: ki })));
  for (const [key, arr] of cellsOf(allTrees, cellB)) {
    const g = geoB.clone();
    const rect = new Float32Array(arr.length * 4);
    const mesh = new THREE.InstancedMesh(g, bbMat, arr.length);
    const widthOf = [BB_WIDTH.broad, BB_WIDTH.poplar, winter ? BB_WIDTH.spruce : BB_WIDTH.pine, BB_WIDTH.palm, BB_WIDTH.spruce, BB_WIDTH.bare];
    arr.forEach((e, i) => {
      q.setFromAxisAngle(up, e.t.yaw);
      const wm = widthOf[e.sp] * e.t.w;
      sc.set(e.t.s * wm, e.t.s, e.t.s * wm);
      pos.set(e.t.x, e.t.y, e.t.z);
      m4.compose(pos, q, sc);
      mesh.setMatrixAt(i, m4);
      col.setRGB(e.t.tint * (1 + e.t.hue * 0.55), e.t.tint, e.t.tint * (1 - e.t.hue * 0.7));
      mesh.setColorAt(i, col);
      const inset = 0.02 / bbTiles;
      // (a pine on a winter circuit is drawn as the spruce)
      const tile = winter && e.sp === 2 ? 4 : e.sp;
      rect[i * 4] = tile / bbTiles + inset;
      rect[i * 4 + 1] = 0;
      rect[i * 4 + 2] = 1 / bbTiles - inset * 2;
      rect[i * 4 + 3] = 1;
    });
    g.setAttribute('aBB', new THREE.InstancedBufferAttribute(rect, 4));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += 40;
    mesh.receiveShadow = false;
    mesh.name = `treeB_${key}`;
    group.add(mesh);
    disposables.push(g);
    lodMeshes.push({ mesh, center: mesh.boundingSphere!.center.clone(), r: mesh.boundingSphere!.radius, far: true });
  }

  const camPos = new THREE.Vector3();
  return {
    group,
    disposables,
    update(camera, time) {
      shared.uTime.value = time;
      camPos.copy(camera.position);
      shared.uCam.value.copy(camPos);
      for (const m of lodMeshes) {
        // (the warm-up frame is showing this one whatever its distance: render/casters.ts)
        if (m.mesh.userData.xrWarming) continue;
        const d = camPos.distanceTo(m.center);
        if (m.close) {
          m.mesh.visible = d - m.r < rC + 4;
          continue;
        }
        // only trees whose (long, low-sun) shadows can reach the track area cast into the shadow cascades
        if (m.shadowOnly) {
          m.mesh.visible = m.mesh.castShadow = d - m.r < 100;
          continue;
        }
        m.mesh.visible = m.far ? d + m.r > r0 - FADE_BAND : d - m.r < r0 + 4;
        if (!m.far && !m.proxied) m.mesh.castShadow = d - m.r < 100;
      }
    },
    setSun(dir, intensity, glow = 1) {
      shared.uSunDir.value.copy(dir).normalize();
      sunGlow(intensity * glow, shared.uSunCol.value);
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────

export async function buildTrees(ctx: Ctx): Promise<THREE.Group | null> {
  const veg = ctx.rt.def.scenery?.vegetation;
  const extra = ctx.extraTrees;
  if ((!veg || ctx.q.trees < 0.05) && !extra) return null;
  const scattered = veg && ctx.q.trees >= 0.05 ? scatter(ctx, veg, treeRanges(ctx.q.tier).far) : { near: noTrees(), far: noTrees() };
  const inst = scattered.near;
  // hand-placed trees (palms along the streets) join the scattered ones; fewer of them on the lower tiers, like the forest
  for (const sp of Object.keys(extra ?? {}) as SpeciesId[]) {
    const list = extra![sp] ?? [];
    const keep = Math.min(1, 0.4 + 0.6 * ctx.q.trees);
    // (and, like the scattered trees, none in the TV cameras' sightlines)
    inst[sp].push(...list.filter((t, i) => (i * 0.618) % 1 < keep && !ctx.viewReserved.some((r) => r(t.x, t.z, 4.5))));
  }
  ctx.progress(0.7, 'trees');
  await yieldFrame();
  const sys = instantiateTrees(inst, ctx.q.tier, ctx.q.aniso, 100, scattered.far);
  ctx.disposables.push(...sys.disposables);
  ctx.updaters.push((_dt, camera, time) => sys.update(camera, time));
  ctx.envListeners.push((env) => sys.setSun(env.sunDirection, env.sunIntensity));
  return sys.group;
}
