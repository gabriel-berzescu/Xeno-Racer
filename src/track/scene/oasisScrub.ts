/**
 * The scrub of a canyon's floors (`OasisDef.scrub`): sage, dry grass and yucca on the sand beside the road, reeds at the water.
 *
 * It grows where the cottonwoods do, on the floors of the canyons (level ground at the road's own height, where the water is under
 * the sand), in drifts: thick here, none for fifty metres there. None on the rock of the plateau, on a wall or its scree, on the
 * road's own run-offs, in the water, or where something is built. The plants are a dozen triangles each, with no texture: blades
 * and leaves in the colours of dry country, merged a stretch of the lap at a time (a stretch out of sight is not drawn), swaying a
 * little, and drawn smaller and smaller from a hundred metres away until at a hundred and fifty they are not there (a blade
 * finer than a pixel only flickers).
 *
 * One material and one program, built with the scene.
 */
import * as THREE from 'three';
import { mulberry32 } from '../math';
import type { TrackRuntimeImpl } from '../runtime';
import type { ScrubDef } from '../types';
import type { Ctx } from './ctx';
import { type RGB, hash } from './oasisKit';

export const PLANT = { sage: 0, grass: 1, yucca: 2, reed: 3 } as const;

export interface Plant {
  x: number;
  y: number;
  z: number;
  kind: number;
  /** Its height (m) and which way it is turned. */
  size: number;
  turn: number;
}

/** Metres of lap to a mesh. */
const CHUNK = 400;
/** A floor is ground within this of the road's own height (m), and this level (rise over run). */
const FLOOR = 2.3;
const LEVEL = 0.15;
/** Where the plants begin to be drawn smaller, and where they are gone (m from the eye). */
const FADE: [number, number] = [105, 150];

/** A smooth number in 0..1 over the map, `scale` m to a cell: the drifts of the scrub. */
function drift(x: number, z: number, scale: number, seed: number): number {
  const fx = x / scale;
  const fz = z / scale;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = fx - ix;
  const tz = fz - iz;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);
  const h = (a: number, b: number): number => hash(a * 73856093 + b * 19349663 + seed * 83492791);
  return (h(ix, iz) * (1 - sx) + h(ix + 1, iz) * sx) * (1 - sz) + (h(ix, iz + 1) * (1 - sx) + h(ix + 1, iz + 1) * sx) * sz;
}

/**
 * Where the scrub grows: the plants of each stretch of the lap. `built`: ground that something stands on (true: nothing grows there).
 */
export function planScrub(rt: TrackRuntimeImpl, def: ScrubDef, tier: number, seed: number, built: (x: number, z: number, margin: number) => boolean = () => false): Plant[][] {
  const rnd = mulberry32(seed ^ 0x73637275);
  const amount = [0.4, 0.7, 1, 1.15][tier];
  const maxY = rt.def.scenery?.vegetation?.maxY ?? Infinity;
  const lake = rt.def.terrain.lake;
  const chunks: Plant[][] = [];
  const n = Math.ceil(rt.length / CHUNK);
  for (let c = 0; c < n; c++) chunks.push([]);
  const floorAt = (x: number, z: number, roadY: number): number | null => {
    const y = rt.heightFast(x, z);
    if (Math.abs(y - roadY) > FLOOR || y > maxY) return null;
    if (lake && y < lake.level + 0.25) return null;
    if (Math.abs(rt.heightFast(x + 1.5, z) - y) > LEVEL * 1.5 || Math.abs(rt.heightFast(x, z + 1.5) - y) > LEVEL * 1.5) return null;
    return y;
  };
  // beside the road, both sides: a few tries every few metres of lap, kept where the ground is a floor and the drift is thick
  const tries = Math.max(1, Math.round((def.density * (def.reach / 100) * 4 * amount) / 2));
  for (let s = 0; s < rt.length; s += 4) {
    const i = Math.min(rt.count - 1, Math.round(s / rt.spacing));
    if (rt.tunnelMask[i] || rt.Y[i] > maxY) continue;
    for (const sgn of [1, -1]) {
      const wall = sgn > 0 ? rt.L.wall[i] : rt.R.wall[i];
      for (let k = 0; k < tries; k++) {
        // (thicker near the road than far from it: that is where it is seen)
        const d = wall + 7 + def.reach * Math.pow(rnd(), 1.5);
        const x = rt.X[i] + sgn * rt.HLX[i] * d + (rnd() - 0.5) * 4;
        const z = rt.Z[i] + sgn * rt.HLZ[i] * d + (rnd() - 0.5) * 4;
        const pick = rnd();
        const size = rnd();
        const turn = rnd() * 6.2832;
        const thick = drift(x, z, 34, seed) * 0.65 + drift(x, z, 9, seed + 5) * 0.35;
        if (thick < 0.47) continue;
        const y = floorAt(x, z, rt.Y[i]);
        if (y === null) continue;
        // off every part of the road and its run-offs (another leg of it may be nearer than this one)
        if (rt.stripMargin(x, z) < 2 || built(x, z, 1.5)) continue;
        const kind = pick < 0.44 ? PLANT.sage : pick < 0.86 ? PLANT.grass : PLANT.yucca;
        chunks[Math.min(n - 1, Math.floor(s / CHUNK))].push({ x, y, z, kind, size: kind === PLANT.sage ? 0.45 + 0.55 * size : kind === PLANT.grass ? 0.45 + 0.45 * size : 0.55 + 0.5 * size, turn });
      }
    }
  }
  // the reeds: clumps at the water's edge, round the pool
  if (lake && def.reeds) {
    const clumps = Math.round(def.reeds * amount);
    const cr = Math.cos(lake.rot);
    const sr = Math.sin(lake.rot);
    let guard = 0;
    let made = 0;
    while (made < clumps && guard++ < clumps * 40) {
      const an = rnd() * 6.2832;
      // walk out from inside the pool to where the bed comes up to the water
      for (let f = 0.55; f < 1.5; f += 0.02) {
        const ex = Math.cos(an) * lake.rx * f;
        const ez = Math.sin(an) * lake.rz * f;
        const x = lake.x + ex * cr - ez * sr;
        const z = lake.z + ex * sr + ez * cr;
        const y = rt.heightFast(x, z);
        if (y < lake.level - 0.3) continue;
        if (y > lake.level + 0.3 || rt.stripMargin(x, z) < 2) break;
        const i = rt.nearestSample(x, z);
        const stems = 3 + Math.floor(rnd() * 4);
        for (let k = 0; k < stems; k++) {
          const px = x + (rnd() - 0.5) * 2.4;
          const pz = z + (rnd() - 0.5) * 2.4;
          const py = rt.heightFast(px, pz);
          if (py < lake.level - 0.45 || py > lake.level + 0.5 || built(px, pz, 0.6)) continue;
          chunks[Math.min(n - 1, Math.floor((i * rt.spacing) / CHUNK))].push({ x: px, y: Math.max(py, lake.level - 0.2), z: pz, kind: PLANT.reed, size: 1.2 + 0.9 * rnd(), turn: rnd() * 6.2832 });
        }
        made++;
        break;
      }
    }
  }
  return chunks;
}

// ── the plants ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

class ScrubBuf {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  /** The plant's foot (the vertex shrinks toward it with distance), and how much the vertex sways. */
  root: number[] = [];
  idx: number[] = [];
  count = 0;
  private rx = 0;
  private ry = 0;
  private rz = 0;
  at(x: number, y: number, z: number): void {
    this.rx = x;
    this.ry = y;
    this.rz = z;
  }
  /** A vertex at (dx, dy, dz) from the plant's foot. */
  v(dx: number, dy: number, dz: number, c: RGB, sway: number): number {
    this.pos.push(this.rx + dx, this.ry + dy, this.rz + dz);
    // (lit as the ground is: the light comes straight down here, and a blade seen from the side must not be black)
    const l = Math.hypot(dx, dz) || 1;
    this.nor.push((dx / l) * 0.3, 0.954, (dz / l) * 0.3);
    this.col.push(c[0], c[1], c[2]);
    this.root.push(this.rx, this.ry, this.rz, sway);
    return this.count++;
  }
  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }
  get triangles(): number {
    return this.idx.length / 3;
  }
}

const mixc = (a: RGB, b: RGB, t: number, k = 1): RGB => [(a[0] + (b[0] - a[0]) * t) * k, (a[1] + (b[1] - a[1]) * t) * k, (a[2] + (b[2] - a[2]) * t) * k];
// (linear colours: the sage's grey-green, straw, the yucca's deep green, the reeds)
const SAGE_A: RGB = [0.075, 0.1, 0.065];
const SAGE_B: RGB = [0.22, 0.27, 0.19];
const STRAW_A: RGB = [0.3, 0.24, 0.11];
const STRAW_B: RGB = [0.62, 0.5, 0.24];
const YUCCA_A: RGB = [0.07, 0.13, 0.055];
const YUCCA_B: RGB = [0.2, 0.28, 0.12];
const BLOOM: RGB = [0.74, 0.7, 0.52];
const REED_A: RGB = [0.1, 0.17, 0.06];
const REED_B: RGB = [0.34, 0.36, 0.14];
const REED_HEAD: RGB = [0.19, 0.11, 0.05];

function addPlant(buf: ScrubBuf, p: Plant, k: number): void {
  const h = p.size;
  const tone = 0.82 + 0.36 * hash(k * 31 + 7);
  buf.at(p.x, p.y, p.z);
  if (p.kind === PLANT.sage) {
    // a rounded bush of sprays: broad short blades from one foot, up and out all round, the inner ones nearly upright
    const sprays = 11;
    for (let i = 0; i < sprays; i++) {
      const an = p.turn + i * 2.39996;
      const up = 0.35 + 1.1 * ((i + 0.5) / sprays) * (0.8 + 0.4 * hash(k * 17 + i));
      const len = h * (0.75 + 0.4 * hash(k * 19 + i));
      const cx = Math.cos(an);
      const cz = Math.sin(an);
      const w = 0.09 + 0.1 * h;
      const pale = 0.35 + 0.65 * hash(k * 23 + i);
      const b0 = buf.v(-cz * w * 0.4, 0.02, cx * w * 0.4, mixc(SAGE_A, SAGE_B, 0, tone), 0);
      const tx = cx * len * Math.cos(up);
      const ty = len * Math.sin(up);
      const tz = cz * len * Math.cos(up);
      // (a spray widens to two thirds of its length and comes to a blunt point)
      const m0 = buf.v(tx * 0.66 - cz * w, ty * 0.66, tz * 0.66 + cx * w, mixc(SAGE_A, SAGE_B, pale * 0.7, tone), 0.3);
      const m1 = buf.v(tx * 0.66 + cz * w, ty * 0.66, tz * 0.66 - cx * w, mixc(SAGE_A, SAGE_B, pale * 0.7, tone), 0.3);
      const tip = buf.v(tx, ty, tz, mixc(SAGE_A, SAGE_B, pale, tone), 0.5);
      buf.tri(b0, m1, m0);
      buf.tri(m0, m1, tip);
    }
    return;
  }
  if (p.kind === PLANT.grass || p.kind === PLANT.reed) {
    const reed = p.kind === PLANT.reed;
    const blades = reed ? 5 : 8;
    const a0 = reed ? REED_A : STRAW_A;
    const a1 = reed ? REED_B : STRAW_B;
    for (let i = 0; i < blades; i++) {
      const a = p.turn + (i / blades) * 6.2832 + hash(k * 29 + i);
      const lean = (reed ? 0.1 : 0.42) * (0.4 + hash(k * 37 + i));
      const bh = h * (0.6 + 0.4 * hash(k * 41 + i));
      const w = reed ? 0.05 : 0.065;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const b0 = buf.v(cx * 0.05 - cz * w, 0, cz * 0.05 + cx * w, mixc(a0, a1, 0.1, tone), 0);
      const b1 = buf.v(cx * 0.05 + cz * w, 0, cz * 0.05 - cx * w, mixc(a0, a1, 0.1, tone), 0);
      const tip = buf.v(cx * (0.05 + bh * lean), bh, cz * (0.05 + bh * lean), mixc(a0, a1, 1, tone), 1);
      buf.tri(b0, b1, tip);
      if (reed && i < 2) {
        // a brown head near the top of two of them
        const hx = cx * (0.05 + bh * lean * 0.9);
        const hz = cz * (0.05 + bh * lean * 0.9);
        const q0 = buf.v(hx - cz * 0.035, bh * 0.8, hz + cx * 0.035, REED_HEAD, 0.8);
        const q1 = buf.v(hx + cz * 0.035, bh * 0.8, hz - cx * 0.035, REED_HEAD, 0.8);
        const q2 = buf.v(hx, bh * 1.02, hz, REED_HEAD, 1);
        const q3 = buf.v(hx, bh * 0.66, hz, REED_HEAD, 0.7);
        buf.tri(q0, q1, q2);
        buf.tri(q1, q0, q3);
      }
    }
    return;
  }
  // a yucca: a rosette of swords, and now and then the stalk of its flowers
  const leaves = 9;
  for (let i = 0; i < leaves; i++) {
    const a = p.turn + (i / leaves) * 6.2832 * 2.4;
    const up = 0.3 + 1.1 * hash(k * 43 + i);
    const len = h * (0.75 + 0.35 * hash(k * 47 + i));
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const b0 = buf.v(-cz * 0.035, 0.04, cx * 0.035, mixc(YUCCA_A, YUCCA_B, 0, tone), 0);
    const b1 = buf.v(cz * 0.035, 0.04, -cx * 0.035, mixc(YUCCA_A, YUCCA_B, 0, tone), 0);
    const tip = buf.v(cx * len * Math.cos(up), 0.04 + len * Math.sin(up), cz * len * Math.cos(up), mixc(YUCCA_A, YUCCA_B, 1, tone), 0.25);
    buf.tri(b0, b1, tip);
  }
  if (hash(k * 53 + 3) < 0.3) {
    const sh = h * 2.3;
    const s0 = buf.v(-0.02, 0, 0, YUCCA_B, 0);
    const s1 = buf.v(0.02, 0, 0, YUCCA_B, 0);
    const s2 = buf.v(0, sh * 0.72, 0, YUCCA_B, 0.6);
    buf.tri(s0, s1, s2);
    const f0 = buf.v(-0.11, sh * 0.82, 0, BLOOM, 0.8);
    const f1 = buf.v(0.11, sh * 0.82, 0, BLOOM, 0.8);
    const f2 = buf.v(0, sh, 0, BLOOM, 1);
    const f3 = buf.v(0, sh * 0.62, 0, BLOOM, 0.6);
    const f4 = buf.v(0, sh * 0.82, 0.11, BLOOM, 0.8);
    const f5 = buf.v(0, sh * 0.82, -0.11, BLOOM, 0.8);
    buf.tri(f0, f1, f2);
    buf.tri(f1, f0, f3);
    buf.tri(f4, f5, f2);
    buf.tri(f5, f4, f3);
  }
}

/** The triangles of a plan (what the meshes will hold). */
export function scrubTriangles(chunks: Plant[][]): number {
  const buf = new ScrubBuf();
  let k = 0;
  for (const c of chunks) for (const p of c) addPlant(buf, p, k++);
  return buf.triangles;
}

function scrubMaterial(shared: { value: THREE.Vector4 }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  m.name = 'oasisScrub';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uScrub = shared;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uScrub; // the clock (s), where the plants begin to shrink and where they are gone (m), -\nattribute vec4 aRoot;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
  {
    // smaller with distance until it is not there; and it sways, the tips most
    float keep = 1.0 - smoothstep(uScrub.y, uScrub.z, distance(cameraPosition, aRoot.xyz));
    float ph = aRoot.x * 0.37 + aRoot.z * 0.29;
    vec3 off = position - aRoot.xyz;
    off.xz += aRoot.w * length(off) * 0.07 * vec2(sin(uScrub.x * 1.3 + ph), cos(uScrub.x * 1.1 + ph * 1.7));
    transformed = aRoot.xyz + off * keep;
  }`,
      );
  };
  m.customProgramCacheKey = () => 'xr-oasis-scrub-v1';
  return m;
}

export interface ScrubBuilt {
  group: THREE.Group;
  triangles: number;
  plants: number;
}

export function buildScrub(ctx: Ctx, def: ScrubDef, seed: number): ScrubBuilt | null {
  const chunks = planScrub(ctx.rt, def, ctx.q.tier, seed, (x, z, margin) => ctx.reserved.some((r) => r(x, z, margin)));
  const shared = { value: new THREE.Vector4(0, FADE[0], FADE[1], 0) };
  const mat = scrubMaterial(shared);
  const group = new THREE.Group();
  group.name = 'oasis_scrub';
  let triangles = 0;
  let plants = 0;
  let k = 0;
  chunks.forEach((chunk, ci) => {
    if (!chunk.length) return;
    const buf = new ScrubBuf();
    for (const p of chunk) addPlant(buf, p, k++);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
    geo.setAttribute('aRoot', new THREE.Float32BufferAttribute(buf.root, 4));
    geo.setIndex(buf.count > 65535 ? new THREE.Uint32BufferAttribute(buf.idx, 1) : new THREE.Uint16BufferAttribute(buf.idx, 1));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `oasis_scrub_${ci}`;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    ctx.disposables.push(geo);
    triangles += buf.triangles;
    plants += chunk.length;
  });
  if (!plants) return null;
  ctx.disposables.push(mat);
  ctx.updaters.push((dt) => {
    shared.value.x = (shared.value.x + dt) % 3600;
  });
  return { group, triangles, plants };
}
