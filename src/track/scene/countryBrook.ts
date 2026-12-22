/**
 * The water of a chessboard's country (country.ts): the brooks along the lines between two ranks, and the becks. A brook is a strip of
 * the lake's own water (the same program), clear at its edges, moving down the files; near the road it has banks, reeds and flags on
 * them, stepping stones, and a head of stone with a low arch in it where the road's ground takes the water in or gives it back.
 */
import * as THREE from 'three';
import type { Ctx } from './ctx';
import { type CountryBuf, Frame, KIND, type RGB, type Rig, type V3, hash, lin, mixed, scaled, solid } from './countryKit';
import type { Course, Land, Water } from './countryPlan';
import { makeWaterMaterial } from './water';

const EARTH: RGB = lin(0x75664a);
const TURF: RGB = lin(0x55682c);
const STONE: RGB = lin(0x9a9384);
const REED: RGB = lin(0x6f8a3a);
const REED_DRY: RGB = lin(0xa39a5a);
const FLAG: RGB = lin(0xe0b11e);
const LOOSE: RGB = lin(0x9a4a94);

/** Across a course at a point: the unit vector to its left, and along it. */
function sides(c: Course, i: number): { nx: number; nz: number; tx: number; tz: number } {
  const a = c.pts[Math.max(0, i - 1)];
  const b = c.pts[Math.min(c.pts.length - 1, i + 1)];
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const tx = (b.x - a.x) / l;
  const tz = (b.z - a.z) / l;
  // (left of the way it goes is (tz, -tx) on a map whose x runs west)
  return { nx: tz, nz: -tx, tx, tz };
}

export interface WaterBuilt {
  mesh: THREE.Mesh | null;
  triangles: number;
}

/** The water's own mesh: a strip of three cells across, deep in the middle, clear at the edges. */
export function waterGeometry(courses: Course[], width: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const cols = [-1, -0.8, 0.8, 1];
  const m = cols.length;
  let n = 0;
  courses.forEach((c, ci) => {
    for (let i = 0; i < c.pts.length; i++) {
      const p = c.pts[i];
      const { nx, nz } = sides(c, i);
      const half = (width / 2) * (1 + 0.12 * Math.sin(p.s * 0.083 + ci) + 0.07 * Math.sin(p.s * 0.21 + ci * 2.3));
      for (const k of cols) {
        pos.push(p.x + nx * half * k, p.y, p.z + nz * half * k);
        nor.push(0, 1, 0);
        // (along the water: its waves go the way it goes, whatever the compass says)
        uv.push(p.s, half * k + ci * 7);
        const d = 1 - Math.abs(k);
        const t = d > 0 ? 0.9 : 0;
        col.push(0.06 - 0.045 * t, 0.105 - 0.055 * t, 0.075 - 0.025 * t, k === -1 || k === 1 ? 0.35 : 0.97);
      }
      if (i) {
        for (let k = 0; k + 1 < m; k++) {
          const a = n - m + k;
          const b = n + k;
          // up-facing
          idx.push(a, b, b + 1, a, b + 1, a + 1);
        }
      }
      n += m;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

export function buildWaterMesh(ctx: Ctx, courses: Course[], width: number): WaterBuilt {
  if (!courses.length) return { mesh: null, triangles: 0 };
  const geo = waterGeometry(courses, width);
  const mat = makeWaterMaterial(ctx, 6.5, 2.3, { env: 1.35, roughness: 0.05 });
  // (over ground that is drawn in larger and larger cells the farther off it is)
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -4;
  let t = 0;
  ctx.updaters.push((dt) => {
    // it runs at a walk
    t += dt;
    mat.normalMap!.offset.set(-t * 0.11, 0.01 * Math.sin(t * 0.3));
    mat.clearcoatNormalMap!.offset.set(-t * 0.29, 0.02 * Math.sin(t * 0.4));
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'country_water';
  mesh.renderOrder = 5;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  ctx.disposables.push(geo);
  return { mesh, triangles: geo.index!.count / 3 };
}

/** The banks, the reeds and the stones of the brooks, as far as `near` metres from the road. */
export function emitBanks(buf: CountryBuf, land: Land, courses: Course[], width: number, near: number, tier: number, seed: number): { reeds: number; stones: number } {
  let reeds = 0;
  let stones = 0;
  const world = new Frame(buf, 0, 0, 0, 0);
  const stoneHand = 0.34;
  courses.forEach((c, ci) => {
    const half = width / 2;
    // the banks: a lip of turf over dark earth, the water's edge under it
    for (const s of [1, -1]) {
      let prev: V3[] | null = null;
      for (let i = 0; i < c.pts.length; i++) {
        const p = c.pts[i];
        if (land.dist(p.x, p.z) > near) {
          prev = null;
          continue;
        }
        const { nx, nz } = sides(c, i);
        const at = (d: number, y: number): V3 => [p.x + nx * s * d, y, p.z + nz * s * d];
        const g1 = land.y(p.x + nx * s * (half + 0.75), p.z + nz * s * (half + 0.75));
        const wob = 0.12 * Math.sin(p.s * 0.31 + s * 2 + ci);
        const ring = [at(half - 0.55 + wob, p.y - 0.12), at(half - 0.1 + wob, p.y + 0.07), at(half + 0.75 + wob, Math.max(g1, p.y - 0.1) + 0.05), at(half + 1.9, g1 - 0.25)];
        if (prev) {
          const cols: RGB[] = [EARTH, mixed(EARTH, TURF, 0.6), TURF];
          for (let k = 0; k < 3; k++) {
            if (s > 0) world.quad(prev[k], ring[k], ring[k + 1], prev[k + 1], cols[k], solid(0.8));
            else world.quad(prev[k + 1], ring[k + 1], ring[k], prev[k], cols[k], solid(0.8));
          }
        }
        prev = ring;
      }
    }
    // reeds in clumps, flags and loosestrife among them
    const len = c.pts[c.pts.length - 1].s;
    const every = [7, 4.6, 2.9, 2.3][tier];
    const q: Water = { x: 0, y: 0, z: 0, s: 0 };
    let hint = 0;
    for (let s = 3, k = 0; s < len - 3; s += every * (0.6 + 0.8 * hash(seed + ci * 911 + k)), k++) {
      while (hint + 2 < c.pts.length && c.pts[hint + 1].s < s) hint++;
      along(c, hint, s, q);
      if (land.dist(q.x, q.z) > near * 0.8) continue;
      const h = (n: number): number => hash(seed * 3 + ci * 5051 + k * 17 + n);
      // (in drifts: thick here, none there)
      if (Math.sin(s * 0.047 + ci * 1.9) + Math.sin(s * 0.013 + ci) < h(1) * 1.7 - 1) continue;
      const { nx, nz } = sides(c, hint);
      const side = h(2) < 0.5 ? 1 : -1;
      const off = side * (half - 0.35 + h(3) * 0.9);
      emitClump(buf, q.x + nx * off, q.y, q.z + nz * off, h, tier);
      reeds++;
    }
    // stepping stones, laid as somebody walks who starts with the right foot
    for (let s = 40 + 60 * hash(seed + ci * 77); s < len - 20; s += 170 + 90 * hash(seed + ci * 79 + Math.round(s))) {
      hint = 0;
      while (hint + 2 < c.pts.length && c.pts[hint + 1].s < s) hint++;
      along(c, hint, s, q);
      if (land.dist(q.x, q.z) > near * 0.7) continue;
      const { nx, nz, tx, tz } = sides(c, hint);
      for (let k = 0; k < 7; k++) {
        const d = -half - 0.2 + (k / 6) * (width + 0.4);
        const st = (k % 2 ? stoneHand : -stoneHand) + (hash(seed + k + ci * 7) - 0.5) * 0.15;
        const f = new Frame(buf, q.x + nx * d + tx * st, q.y, q.z + nz * d + tz * st, hash(k * 7 + ci) * 3);
        const r = 0.36 + 0.08 * hash(k + ci * 3);
        f.lathe(0, 0, [[r, -0.3], [r, 0.1], [r * 0.8, 0.17], [0, 0.18]], 7, scaled(STONE, 0.9), solid(0.8));
        stones++;
      }
    }
    // the heads
    for (const e of [0, 1] as const) {
      if (!c.heads[e]) continue;
      const i = e === 0 ? 0 : c.pts.length - 1;
      const p = c.pts[i];
      const { tx, tz } = sides(c, i);
      const g = land.y(p.x, p.z);
      // its face to the open water
      const f = new Frame(buf, p.x, p.y, p.z, e === 0 ? Math.atan2(tx, tz) : Math.atan2(-tx, -tz));
      emitHead(f, half, Math.max(g - p.y, 0) + 1.15);
    }
  });
  return { reeds, stones };
}

function along(c: Course, i: number, s: number, out: Water): void {
  const a = c.pts[i];
  const b = c.pts[Math.min(c.pts.length - 1, i + 1)];
  const t = b.s > a.s ? Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))) : 0;
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;
  out.s = s;
}

/** A clump at the water: blades that lean over, and by its luck a few flags (yellow) or a spike of loosestrife among them. */
function emitClump(buf: CountryBuf, x: number, y: number, z: number, h: (n: number) => number, tier: number): void {
  const n = tier === 0 ? 5 : 8;
  const tall = 0.65 + 0.75 * h(4);
  const col = mixed(REED, REED_DRY, h(5) * 0.6);
  const blade = (px: number, pz: number, a: number, H: number, w: number, lean: number, c0: RGB, c1: RGB): void => {
    const tx = Math.cos(a) * w;
    const tz = Math.sin(a) * w;
    const lx = Math.sin(a * 1.7) * lean;
    const lz = Math.cos(a * 1.3) * lean;
    const foot: Rig = [KIND.blade, 0, 0, 0];
    const tip: Rig = [KIND.blade, 0.05 * H, 0, 0];
    for (const s of [1, -1]) {
      const nx = -Math.sin(a) * s;
      const nz = Math.cos(a) * s;
      const i = buf.v(px - tx * s, y - 0.25, pz - tz * s, nx * 0.7, 0.7, nz * 0.7, scaled(c0, 0.55), foot);
      buf.v(px + tx * s, y - 0.25, pz + tz * s, nx * 0.7, 0.7, nz * 0.7, scaled(c0, 0.55), foot);
      buf.v(px + lx, y + H, pz + lz, nx * 0.7, 0.7, nz * 0.7, c1, tip);
      buf.tri(i, i + 1, i + 2);
    }
  };
  for (let k = 0; k < n; k++) {
    const a = h(10 + k) * Math.PI * 2;
    const r = 0.45 * h(20 + k);
    blade(x + Math.cos(a) * r, z + Math.sin(a) * r, a, tall * (0.6 + 0.5 * h(30 + k)), 0.032 + 0.02 * h(40 + k), 0.4 * h(50 + k), col, col);
  }
  const luck = h(6);
  if (tier > 0 && luck < 0.42) {
    const flower = luck < 0.24 ? FLAG : LOOSE;
    for (let k = 0; k < 3; k++) {
      const a = h(60 + k) * 6.28;
      const px = x + Math.cos(a) * 0.3;
      const pz = z + Math.sin(a) * 0.3;
      const y0 = tall * (0.72 + 0.2 * h(63 + k));
      const w = luck < 0.24 ? 0.1 : 0.06;
      const top = luck < 0.24 ? 0.2 : 0.55;
      for (const s of [1, -1]) {
        const i = buf.v(px - w * s, y + y0, pz, 0, 0.8, 0.6 * s, flower, [KIND.blade, 0.03, 0, 0]);
        buf.v(px + w * s, y + y0, pz, 0, 0.8, 0.6 * s, flower, [KIND.blade, 0.03, 0, 0]);
        buf.v(px, y + y0 + top, pz, 0, 0.8, 0.6 * s, flower, [KIND.blade, 0.05, 0, 0]);
        buf.tri(i, i + 1, i + 2);
      }
    }
  }
}

/** The head of a culvert: a low parapet of stone across the water with an arch in its face, looking along +z. */
function emitHead(f: Frame, half: number, h: number): void {
  const W = half + 1.3;
  const A = Math.min(half - 0.5, 1.9);
  const rise = Math.min(h - 0.35, 0.95);
  const rig = solid(1, 0.36);
  const N = 8;
  const arch = (k: number): [number, number] => [-A * Math.cos((k / N) * Math.PI), rise * Math.sin((k / N) * Math.PI)];
  // the face round the arch, the dark in it, and the ring of voussoirs that stands a little proud
  f.quad([-W, -1, 0], [-A, -1, 0], [-A, h, 0], [-W, h, 0], STONE, rig);
  f.quad([A, -1, 0], [W, -1, 0], [W, h, 0], [A, h, 0], STONE, rig);
  for (let k = 0; k < N; k++) {
    const a = arch(k);
    const b = arch(k + 1);
    f.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], h, 0], [a[0], h, 0], STONE, rig);
    f.quad([a[0], -0.4, -0.02], [b[0], -0.4, -0.02], [b[0], b[1], -0.02], [a[0], a[1], -0.02], [0.004, 0.005, 0.006], solid(0));
    const o = 1.16;
    f.quad([a[0] * 1, a[1], 0.07], [b[0], b[1], 0.07], [b[0] * o, b[1] * o + 0.04, 0.07], [a[0] * o, a[1] * o + 0.04, 0.07], scaled(STONE, k % 2 ? 1.2 : 1.05), solid(0.6));
  }
  // the parapet over it, with its coping, back over the road's side
  f.box(0, h - 0.35, -0.32, W, 0.35, 0.34, STONE, rig);
  f.box(0, h, -0.32, W + 0.14, 0.17, 0.44, scaled(STONE, 1.22), solid(0.7));
  f.quad([W, -1, -0.66], [-W, -1, -0.66], [-W, h, -0.66], [W, h, -0.66], STONE, rig);
  for (const s of [1, -1]) f.box(s * (W + 0.1), -1, -0.25, 0.34, h + 1.42, 0.42, scaled(STONE, 1.08), rig);
}

/** Half the length of a bridge's parapet beside the road (m). */
const PARAPET = 6.5;
/**
 * The parapet of the bridge a road goes over a beck by, one on each side, close behind the barrier: a low wall with a coping that rises
 * to the middle, a pier at each end, and on the pier a driver comes to first a lamp.
 */
export function emitParapet(f: Frame, first: 1 | -1): void {
  const rig = solid(1, 0.36);
  const N = 8;
  const top = (k: number): number => 0.75 + 0.5 * Math.sin((k / N) * Math.PI);
  for (let k = 0; k < N; k++) {
    const x0 = -PARAPET + (2 * PARAPET * k) / N;
    const x1 = -PARAPET + (2 * PARAPET * (k + 1)) / N;
    const a = top(k);
    const b = top(k + 1);
    f.quad([x0, -1, 0.24], [x1, -1, 0.24], [x1, b, 0.24], [x0, a, 0.24], STONE, rig);
    f.quad([x1, -1, -0.24], [x0, -1, -0.24], [x0, a, -0.24], [x1, b, -0.24], STONE, rig);
    const c = scaled(STONE, 1.25);
    f.quad([x0, a, 0.34], [x1, b, 0.34], [x1, b + 0.16, 0.34], [x0, a + 0.16, 0.34], c, solid(0.6));
    f.quad([x1, b, -0.34], [x0, a, -0.34], [x0, a + 0.16, -0.34], [x1, b + 0.16, -0.34], c, solid(0.6));
    f.quad([x0, a + 0.16, 0.34], [x1, b + 0.16, 0.34], [x1, b + 0.16, -0.34], [x0, a + 0.16, -0.34], c, solid(0.6));
  }
  for (const s of [1, -1]) {
    f.box(s * PARAPET, -1, 0, 0.42, 2.35, 0.42, STONE, rig);
    f.box(s * PARAPET, 1.35, 0, 0.55, 0.16, 0.55, scaled(STONE, 1.25), solid(0.6));
    if (s !== first) f.lathe(s * PARAPET, 0, [[0.05, 1.5], [0.32, 1.66], [0.36, 1.86], [0.24, 2.08], [0.01, 2.16]], 9, scaled(STONE, 1.1), solid(0.6));
    else {
      f.box(s * PARAPET, 1.5, 0, 0.16, 0.55, 0.16, lin(0x2b2f33), solid(0.2));
      f.lamp([s * PARAPET, 2.2, 0], 0.26, lin(0xffc070));
    }
  }
}
