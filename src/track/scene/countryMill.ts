/**
 * The mills of a chessboard's country (country.ts). A mill has a hand in everything a driver can see of it from half a mile:
 *   - six curved sails that go with the clock, their tips trailing: a pinwheel, or a little spiral galaxy;
 *   - a stair that climbs round the tower to the right, its parapet painted against the wall: a stripe that slants one way wherever one
 *     stands (a rotor seen edge-on says nothing; the stripe does);
 *   - a cap that curls over to one side, like a nightcap.
 * After dark lamps stand all the way up the stair and five along every sail, so the hand can be read when nothing else can.
 *
 * On white squares a tower is limewashed with a red stair and carries white sails; on red squares it is the other way about. They all
 * turn alike: the hand of the land is one.
 */
import * as THREE from 'three';
import type { Ctx } from './ctx';
import { CountryBuf, type CountryShared, Frame, KIND, type RGB, type Rig, type V3, WINDOW, hash, lin, scaled, solid } from './countryKit';
import { MILL, type MillPlace } from './countryPlan';

export const MILL_SAILS = 6;
/** How fast a mill goes (rad/s, on a dry day); below 0: with the clock, seen from in front. */
export const MILL_TURN = -1.15;
/** How far a sail's tip lags behind its root (rad). */
const SWEEP = 0.98;
/** Turns the stair makes on its way up; above 0: it climbs to the right (a right-handed screw). */
export const STAIR_TURNS = 2.35;

const LIME: RGB = lin(0xe9e4d6);
const RED: RGB = lin(0x9a4234);
const STONE: RGB = lin(0x8d877b);
const WOOD: RGB = lin(0x6b5238);
const DARK: RGB = lin(0x1a1c20);
const LAMP: RGB = lin(0xffc070);

/** The height of the tower under its cap (m). */
const TOP = MILL.hub - 3;
/** The tower's radius at a height. */
function girth(y: number): number {
  const t = Math.min(1, Math.max(0, y / TOP));
  return 5.2 - 2.3 * t + 0.35 * (1 - t) * (1 - t) * (1 - t);
}

/** The tower, its stair and its cap, looking to its own +z. */
export function emitTower(f: Frame, white: boolean, seed: number): void {
  const wall = white ? LIME : RED;
  const trim = white ? RED : LIME;
  const top = TOP;
  // the foot stands in the ground
  const rings: [number, number][] = [[girth(0) + 0.5, -2.5], [girth(0) + 0.45, 0.7], [girth(0.7), 0.75]];
  for (let y = 4; y < top; y += 4) rings.push([girth(y), y]);
  rings.push([girth(top), top], [girth(top) + 0.5, top + 0.35], [girth(top) + 0.5, top + 0.75]);
  f.lathe(0, 0, rings, 16, (j) => (j < 2 ? STONE : j >= rings.length - 3 ? trim : wall), solid(0.6, 0.62));

  // the stair: treads from the tower's wall outward, a parapet that is the stripe, and a lamp at every fifth of a turn
  const N = 56;
  const a0 = 0.5;
  const at = (t: number): { a: number; y: number; r: number } => {
    const y = 0.6 + t * (top - 2.4);
    return { a: a0 + STAIR_TURNS * Math.PI * 2 * t, y, r: girth(y) };
  };
  const p = (r: number, a: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
  const W = 1.0;
  const PAR = 1.35;
  const paint = solid(0.35);
  for (let i = 0; i < N; i++) {
    const q = at(i / N);
    const n = at((i + 1) / N);
    const o0 = q.r + W;
    const o1 = n.r + W;
    // the parapet, outside and in, its cap, the tread, and the stair's underside
    f.quad(p(o0, q.a, q.y - 0.45), p(o1, n.a, n.y - 0.45), p(o1, n.a, n.y + PAR), p(o0, q.a, q.y + PAR), trim, paint);
    f.quad(p(o1 - 0.2, n.a, n.y), p(o0 - 0.2, q.a, q.y), p(o0 - 0.2, q.a, q.y + PAR), p(o1 - 0.2, n.a, n.y + PAR), trim, paint);
    f.quad(p(o0, q.a, q.y + PAR), p(o1, n.a, n.y + PAR), p(o1 - 0.2, n.a, n.y + PAR), p(o0 - 0.2, q.a, q.y + PAR), trim, paint);
    f.quad(p(o0 - 0.1, q.a, q.y), p(o1 - 0.1, n.a, n.y), p(n.r - 0.1, n.a, n.y), p(q.r - 0.1, q.a, q.y), STONE, paint);
    f.quad(p(q.r - 0.1, q.a, q.y - 0.45), p(n.r - 0.1, n.a, n.y - 0.45), p(o1, n.a, n.y - 0.45), p(o0, q.a, q.y - 0.45), scaled(STONE, 0.6), paint);
  }
  const lamps = 13;
  for (let i = 0; i <= lamps; i++) {
    const q = at(i / lamps);
    f.lamp(p(q.r + W + 0.05, q.a, q.y + PAR + 0.35), 0.46, LAMP);
  }
  // doors and windows: beside the stair, a storey up from it
  const pane = (a: number, y: number, w: number, h: number, rig: Rig, col: RGB): void => {
    const r = girth(y + h / 2) + 0.09;
    const sx = Math.cos(a) * w;
    const sz = -Math.sin(a) * w;
    const c = p(r, a, y);
    const lean = (girth(y) - girth(y + h)) * 0.6;
    f.quad([c[0] - sx, y, c[2] - sz], [c[0] + sx, y, c[2] + sz], [c[0] + sx - Math.sin(a) * lean, y + h, c[2] + sz - Math.cos(a) * lean], [c[0] - sx - Math.sin(a) * lean, y + h, c[2] - sz - Math.cos(a) * lean], col, rig);
  };
  pane(a0 - 0.45, 0.8, 0.75, 2.5, solid(0.4), WOOD);
  for (let i = 0; i < 6; i++) {
    const q = at(0.12 + i * 0.155);
    pane(q.a + 0.2, q.y + 1.55, 0.42, 1.25, hash(seed * 31 + i) < 0.8 ? WINDOW : solid(0), DARK);
  }

  // the cap: a bell of lead that curls over to one side, a lamp at its tip; and the shaft it carries the sails on
  const cap = white ? lin(0x4d565c) : lin(0x54483f);
  const K = 9;
  const ring = (k: number): { c: V3; r: number } => {
    const t = k / K;
    const y = top + 0.7 + 7.2 * t - 2.3 * t * t * t;
    const bend = 3.4 * t * t * t;
    return { c: [bend, y, 0.25 * t], r: (girth(top) + 0.42) * (1 - t) ** 0.72 * (1 + 0.22 * Math.sin(t * Math.PI)) };
  };
  const sides = 14;
  for (let k = 0; k < K; k++) {
    const a = ring(k);
    const b = ring(k + 1);
    for (let s = 0; s < sides; s++) {
      const g0 = (s / sides) * Math.PI * 2;
      const g1 = ((s + 1) / sides) * Math.PI * 2;
      const q = (c: { c: V3; r: number }, g: number): V3 => [c.c[0] + Math.sin(g) * c.r, c.c[1], c.c[2] + Math.cos(g) * c.r];
      if (k === K - 1) f.tri(q(a, g0), q(a, g1), b.c, cap, solid(0.5));
      else f.quad(q(a, g0), q(a, g1), q(b, g1), q(b, g0), cap, solid(0.5));
    }
  }
  const tip = ring(K).c;
  f.lamp([tip[0], tip[1] + 0.2, tip[2]], 0.6, LAMP);
  f.beam([0, MILL.hub, 1.5], [0, MILL.hub, HUB_OUT - 0.2], 0.42, WOOD, solid(0.4));
  f.box(0, MILL.hub - 1.1, 2.6, 1.15, 2.2, 0.9, scaled(cap, 1.15), solid(0.4));
}
/** How far in front of the tower's axis the sails turn (m). */
export const HUB_OUT = 7;

/** A mill nearer the camera than this casts the shadow of its sails (m: as far as the sun's cascades reach, and a sail's length). */
const CAST = 260;

/** One mill's six sails, about the origin, looking to +z. */
export function emitSails(f: Frame, tier: number): void {
  const R = MILL.sail;
  const N = tier === 0 ? 5 : 7;
  // the spar runs out and bends back against the way it goes; the cloth is behind it, broadest two thirds of the way out, and twisted
  const spar = (t: number, k: number): { a: number; r: number } => ({ r: 1 + (R - 1) * t, a: (k / MILL_SAILS) * Math.PI * 2 + SWEEP * t ** 1.4 });
  const at = (r: number, a: number, z: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, z];
  const chord = (t: number): number => 6.2 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92) ** 1.35) ** 0.8;
  const cloth: Rig = [KIND.cloth, 0.1, 0, 0];
  // (the cloth next the spar is of the other colour: it says which edge goes first)
  const band: Rig = [KIND.cloth, 0.1, 1, 0];
  const clothCol: RGB = [0.86, 0.84, 0.78];
  const edge: RGB = [0.34, 0.3, 0.25];
  const lee = (t: number, k: number, q: number): V3 => {
    const s = spar(t, k);
    const c = chord(t) * q;
    // (behind the spar is where the clock has been: the angle grows)
    return at(Math.hypot(s.r, c * 0.25), s.a + c / Math.max(s.r, 3.2), -(0.5 - 0.32 * t) * c * 0.62 + 0.35 * Math.sin(Math.PI * q) * Math.sin(Math.PI * t));
  };
  for (let k = 0; k < MILL_SAILS; k++) {
    for (let i = 0; i < N; i++) {
      const t0 = i / N;
      const t1 = (i + 1) / N;
      for (const [q0, q1] of [[0, 0.24], [0.24, 1]]) {
        const a = lee(t0, k, q0);
        const b = lee(t1, k, q0);
        const c = lee(t1, k, q1);
        const d = lee(t0, k, q1);
        // (a batten of shade at every second cell: the cloth is laced to its bars)
        const col = i % 2 ? scaled(clothCol, 0.9) : clothCol;
        f.sheet(a, b, c, d, col, q0 === 0 ? band : cloth);
      }
      const s0 = spar(t0, k);
      const s1 = spar(t1, k);
      // (the spar: a flat one, seen from no nearer than a hundred paces)
      const w0 = 0.26 - 0.13 * t0;
      const w1 = 0.26 - 0.13 * t1;
      f.sheet(at(s0.r, s0.a - w0 / s0.r, 0.08), at(s1.r, s1.a - w1 / s1.r, 0.08), at(s1.r, s1.a + w1 / s1.r, 0.08), at(s0.r, s0.a + w0 / s0.r, 0.08), edge, solid(0.2));
    }
    for (const t of [0.24, 0.43, 0.62, 0.81, 1]) {
      const s = spar(t, k);
      f.lamp(at(s.r, s.a, 0.3), 0.34 + 0.16 * t, LAMP, 0.9);
    }
  }
  f.lathe(0, 0, [[0.9, -0.5], [0.95, 0.2]], 8, edge, solid(0.2));
  f.quad([-0.8, -0.8, 0.45], [0.8, -0.8, 0.45], [0.8, 0.8, 0.45], [-0.8, 0.8, 0.45], edge, solid(0.2));
}

export interface MillsBuilt {
  mesh: THREE.InstancedMesh;
  triangles: number;
  /** Where each mill's sails are in their turn (rad), for the tests and the frame. */
  phase: Float32Array;
}

/** The sails of all the mills: one instanced mesh, turned by the frame. The towers go into the country's own buffer. */
export function buildSails(ctx: Ctx, mills: MillPlace[], mat: THREE.Material, shared: CountryShared, seed: number): MillsBuilt {
  const buf = new CountryBuf();
  emitSails(new Frame(buf, 0, 0, 0, 0), ctx.q.tier);
  const geo = buf.build();
  ctx.disposables.push(geo);
  const mesh = new THREE.InstancedMesh(geo, mat, mills.length);
  mesh.name = 'country_sails';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const phase = new Float32Array(mills.length);
  const pace = new Float32Array(mills.length);
  const base: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  const r = new THREE.Matrix4();
  const col = new THREE.Color();
  mills.forEach((w, i) => {
    phase[i] = hash(seed * 7 + i) * Math.PI * 2;
    pace[i] = 0.9 + 0.2 * hash(seed * 13 + i);
    const b = new THREE.Matrix4().makeRotationY(w.yaw);
    b.setPosition(w.x + Math.sin(w.yaw) * HUB_OUT, w.y + MILL.hub, w.z + Math.cos(w.yaw) * HUB_OUT);
    base.push(b);
    if (w.white) col.setRGB(1, 1, 1);
    else col.setRGB(0.5, 0.105, 0.075);
    mesh.setColorAt(i, col);
    mesh.setMatrixAt(i, m.copy(b).multiply(r.makeRotationZ(phase[i])));
  });
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.computeBoundingSphere();
  // (they cast while the camera is near a mill, and the warm-up frame knows their kind though it is not: see render/casters.ts)
  mesh.userData.xrNearCaster = true;
  ctx.updaters.push((dt, camera) => {
    if (camera && !mesh.userData.xrWarming) {
      let near = Infinity;
      for (const w of mills) near = Math.min(near, Math.hypot(w.x - camera.position.x, w.z - camera.position.z));
      mesh.castShadow = near < CAST;
    }
    for (let i = 0; i < mills.length; i++) {
      // (harder in the rain: the wind is up)
      phase[i] = (phase[i] + dt * MILL_TURN * pace[i] * (0.4 + 0.6 * shared.wind.value)) % (Math.PI * 2);
      mesh.setMatrixAt(i, m.copy(base[i]).multiply(r.makeRotationZ(phase[i])));
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return { mesh, triangles: buf.triangles * mills.length, phase };
}
