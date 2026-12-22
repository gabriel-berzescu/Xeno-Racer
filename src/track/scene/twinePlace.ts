/**
 * Where the trees of the Twine stand (headless: no textures, no scene). Every tree is two trunks wound round each other
 * (twineTree.ts says how); here they are only places, sizes and a phase. Four kinds:
 *
 *  - `gate`: pairs of trees that face each other across the road, each pair holding an arch over it (two of their limbs, wound round
 *    each other as the trunks are): where the arches stand is written in the definition;
 *  - `row`: close behind the barriers between the gates, so that the road runs between pillars;
 *  - `wood`: the rest, scattered at an even spacing inside the wood's edge;
 *  - `young`: saplings of ten to twenty-four metres in the gaps near the road: thin enough and tightly enough wound for several turns
 *    of the spiral to be seen at once from a car, where of the old trees only the lowest turn is.
 *
 * No trunk stands on the road or its run-off, in a TV camera's line of sight, on a lamp mast or on anything another builder has
 * claimed (`blocked`), and the feet keep clear of the barrier's face.
 */
import { mulberry32, smoothstep } from '../math';
import { resolveMark } from '../plan';
import type { TrackRuntimeImpl } from '../runtime';
import type { TwineDef } from '../types';
import { lampMasts, roadSide, type Blocked } from './giantsPlace';

export interface Twin {
  x: number;
  /** The ground at its foot. */
  y: number;
  z: number;
  /** Height (m) and the radius of one trunk above the flare of its foot (m). */
  h: number;
  r: number;
  /** How far the feet reach from the axis at the ground (m). */
  root: number;
  /** Metres of height in which the two go once round each other, near the ground (they wind a little tighter further up). */
  pitch: number;
  /** The angle at which the white trunk leaves the ground. */
  phase: number;
  seed: number;
  /** Metres from the axis to the nearest barrier's face (behind it), and to the centre line of the road. */
  back: number;
  road: number;
  /** The unit vector toward the road, on the map. */
  rx: number;
  rz: number;
  kind: 'gate' | 'row' | 'wood' | 'young';
}

/** An arch over the road: from tree `a` (on the left) to tree `b`, leaving them `ha` and `hb` metres above their feet; `y`: the road under it. */
export interface Arch {
  a: Twin;
  b: Twin;
  ha: number;
  hb: number;
  rise: number;
  y: number;
  seed: number;
}

/** Something small on the ground: a fern, a clump of bluebells, a round of their carpet, a snail. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  s: number;
  yaw: number;
}

/** The distance from the axis at which the trunks' own axes stand, in trunk radii: more than one, so that there is light between them. */
export const COIL = 1.62;
/** How far the feet of a pair reach from its axis, in trunk radii. */
export const FOOT = COIL + 1.75;

/** Metres inside the wood's edge (negative: outside): a box with round corners in the board's own frame. */
export function twineInside(d: TwineDef, x: number, z: number): number {
  const a = d.area;
  const u = x * a.ux + z * a.uz;
  const v = x * a.vx + z * a.vz;
  const cu = (a.u0 + a.u1) / 2;
  const cv = (a.v0 + a.v1) / 2;
  const qu = Math.abs(u - cu) - (a.u1 - a.u0) / 2 + a.round;
  const qv = Math.abs(v - cv) - (a.v1 - a.v0) / 2 + a.round;
  return a.round - Math.hypot(Math.max(0, qu), Math.max(0, qv)) - Math.min(0, Math.max(qu, qv));
}

/**
 * What of the TV cameras' sight the wood keeps clear: each camera's own corner, from `BEFORE` metres before it to `AFTER` past it. The
 * trees at large keep out of 450 m of every camera's road (`Ctx.viewReserved`), and in a wood of three corners with a camera outside
 * each that would be the whole inside of all three.
 */
const BEFORE = 84;
const AFTER = 66;
export function cameraViews(rt: TrackRuntimeImpl, cams: { position: { x: number; z: number }; s: number }[]): Blocked['view'] {
  const lines: number[] = [];
  for (const c of cams) {
    for (let ds = -BEFORE; ds <= AFTER; ds += 10) {
      const i = ((Math.round((c.s + ds) / rt.spacing) % rt.count) + rt.count) % rt.count;
      if (Math.hypot(rt.X[i] - c.position.x, rt.Z[i] - c.position.z) < 200) lines.push(c.position.x, c.position.z, rt.X[i], rt.Z[i]);
    }
  }
  return (x, z, m) => {
    const r = 1.4 + m;
    for (let i = 0; i < lines.length; i += 4) {
      const ex = lines[i + 2] - lines[i];
      const ez = lines[i + 3] - lines[i + 1];
      const t = Math.max(0, Math.min(1, ((x - lines[i]) * ex + (z - lines[i + 1]) * ez) / (ex * ex + ez * ez || 1)));
      const dx = x - lines[i] - ex * t;
      const dz = z - lines[i + 1] - ez * t;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  };
}

/** A grid over points on the map, for "is anything within reach of here". */
class Near {
  private readonly cells = new Map<number, number[]>();
  constructor(private readonly cell: number) {}
  private key(ix: number, iz: number): number {
    return ix * 73856093 + iz * 19349663;
  }
  add(x: number, z: number, r: number): void {
    const k = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell));
    const l = this.cells.get(k);
    if (l) l.push(x, z, r);
    else this.cells.set(k, [x, z, r]);
  }
  hit(x: number, z: number, r: number, reach: number): boolean {
    const n = Math.ceil(reach / this.cell);
    const cx = Math.floor(x / this.cell);
    const cz = Math.floor(z / this.cell);
    for (let ix = cx - n; ix <= cx + n; ix++) {
      for (let iz = cz - n; iz <= cz + n; iz++) {
        const l = this.cells.get(this.key(ix, iz));
        if (!l) continue;
        for (let i = 0; i < l.length; i += 3) {
          const d = r + l[i + 2];
          if ((x - l[i]) * (x - l[i]) + (z - l[i + 1]) * (z - l[i + 1]) < d * d) return true;
        }
      }
    }
    return false;
  }
}

/** The trees and the arches. `share` (0..1) thins what stands away from the road on the lower quality tiers. */
export function placeTwins(rt: TrackRuntimeImpl, def: TwineDef, blocked: Blocked, share = 1): { twins: Twin[]; arches: Arch[] } {
  const twins: Twin[] = [];
  const arches: Arch[] = [];
  const seed = def.seed ?? 1;
  const rnd = mulberry32(seed ^ 0x51ed270b);
  const [h0, h1] = def.height ?? [86, 116];
  const [g0, g1] = def.girth ?? [3.9, 5.6];
  const near = new Near(32);
  const masts = lampMasts(rt);
  const mastNear = new Near(32);
  for (let i = 0; i < masts.length; i += 2) mastNear.add(masts[i], masts[i + 1], 0.3);

  const size = (bias: number): { h: number; r: number } => {
    const t = Math.pow(rnd(), bias);
    return { h: h0 + (h1 - h0) * Math.min(1, Math.max(0, 0.55 * t + 0.45 * rnd())), r: (g0 + (g1 - g0) * t) / 2 };
  };
  const make = (x: number, z: number, h: number, r: number, kind: Twin['kind']): Twin => {
    const side = roadSide(rt, x, z);
    const i = rt.nearestSample(x, z);
    const dx = rt.X[i] - x;
    const dz = rt.Z[i] - z;
    const l = Math.hypot(dx, dz) || 1;
    // the slope of the winding is what the eye reads: the same for a thick pair and a thin one, forty degrees or so off the vertical
    const pitch = r * (kind === 'young' ? 13.5 : 11) * (0.94 + 0.14 * rnd());
    return { x, y: rt.heightFast(x, z), z, h, r, root: r * FOOT, pitch, phase: rnd() * Math.PI * 2, seed: Math.floor(rnd() * 0x7fffffff), back: side.back, road: side.road, rx: dx / l, rz: dz / l, kind };
  };
  const stand = (t: Twin): Twin => {
    twins.push(t);
    near.add(t.x, t.z, t.root);
    return t;
  };
  /** May a pair of trunks of radius r stand here, its feet `gap` metres or more behind the barrier? */
  const free = (x: number, z: number, r: number, gap: number, air: number): boolean => {
    const root = r * FOOT;
    if (twineInside(def, x, z) < 0) return false;
    if (roadSide(rt, x, z).back < root + gap) return false;
    if (mastNear.hit(x, z, root + 0.6, root + 4)) return false;
    if (near.hit(x, z, root + air, 48)) return false;
    return !blocked.ground(x, z, root * 0.8 + 1) && !blocked.view(x, z, r * (COIL + 1) + 0.4);
  };

  // ── the gates: a tree on each side of the road, and an arch between them ───────────────────────────────────────────────────────────
  for (const g of def.arches ?? []) {
    const s0 = resolveMark(rt.plan.marks, rt.length, g);
    // (each side looks for its own place, up to a few metres either way along the road, nearest first)
    const find = (sgn: number): Twin | null => {
      const S = sgn > 0 ? rt.L : rt.R;
      const { h, r } = size(0.5);
      for (let k = 0; k < 30; k++) {
        const s = s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5;
        const i = ((Math.round(s / rt.spacing) % rt.count) + rt.count) % rt.count;
        const d = S.wall[i] + 1.6 + r * FOOT;
        const x = rt.X[i] + sgn * rt.HLX[i] * d;
        const z = rt.Z[i] + sgn * rt.HLZ[i] * d;
        if (free(x, z, r, 1.2, 2)) return make(x, z, Math.max(h, (h0 + h1) / 2), r, 'gate');
      }
      return null;
    };
    const a = find(1);
    const b = find(-1);
    const seedA = Math.floor(rnd() * 0x7fffffff);
    if (!a || !b) continue;
    stand(a);
    stand(b);
    const i = ((Math.round(s0 / rt.spacing) % rt.count) + rt.count) % rt.count;
    const y = rt.py[i];
    // both ends leave their trees at the same height over the road, more or less
    const top = 21 + 3 * rnd();
    arches.push({ a, b, ha: y + top - a.y + rnd() * 2, hb: y + top - b.y + rnd() * 2, rise: 8 + 2 * rnd(), y, seed: seedA });
  }

  // ── the rows ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const [q0, q1] = def.rowSpacing ?? [27, 40];
  for (const sgn of [1, -1]) {
    const S = sgn > 0 ? rt.L : rt.R;
    let s = rnd() * q1;
    while (s < rt.length) {
      const k = Math.round(s / rt.spacing) % rt.count;
      const x0 = rt.X[k] + sgn * rt.HLX[k] * S.wall[k];
      const z0 = rt.Z[k] + sgn * rt.HLZ[k] * S.wall[k];
      if (twineInside(def, x0, z0) < 0) {
        s += 8;
        continue;
      }
      const { h, r } = size(0.8);
      const d = 1.4 + 4 * rnd() + r * FOOT;
      const x = x0 + sgn * rt.HLX[k] * d;
      const z = z0 + sgn * rt.HLZ[k] * d;
      if (!free(x, z, r, 1.0, 5)) {
        s += 3;
        continue;
      }
      stand(make(x, z, h, r, 'row'));
      s += q0 + (q1 - q0) * rnd();
    }
  }

  // ── the wood: darts thrown in a shuffled order; the first to land keeps its place ─────────────────────────────────────────────────
  const a = def.area;
  const cand: [number, number][] = [];
  const C = 7;
  // (the box in the world: the frame's axes are square to each other and of unit length)
  for (let v0 = a.v0; v0 <= a.v1; v0 += C) {
    for (let u0 = a.u0; u0 <= a.u1; u0 += C) {
      const u = u0 + (rnd() - 0.5) * C;
      const v = v0 + (rnd() - 0.5) * C;
      cand.push([u * a.ux + v * a.vx, u * a.uz + v * a.vz]);
    }
  }
  for (let i = cand.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = cand[i];
    cand[i] = cand[j];
    cand[j] = t;
  }
  const spacing = def.spacing ?? 31;
  const kept = new Near(32);
  for (const t of twins) kept.add(t.x, t.z, 0);
  for (const [x, z] of cand) {
    const { h, r } = size(1.4);
    const jitter = 0.84 + 0.32 * rnd();
    if (twineInside(def, x, z) < 3) continue;
    const far = roadSide(rt, x, z).road;
    // (thinner on the lower tiers, the more so the further from the road)
    const here = share + (1 - share) * smoothstep(120, 45, far);
    if (kept.hit(x, z, (spacing / Math.sqrt(here)) * jitter, 72)) continue;
    if (!free(x, z, r, 5, 4)) continue;
    const e = 3;
    const sx = (rt.heightFast(x + e, z) - rt.heightFast(x - e, z)) / (2 * e);
    const sz = (rt.heightFast(x, z + e) - rt.heightFast(x, z - e)) / (2 * e);
    if (Math.hypot(sx, sz) > 0.7) continue;
    stand(make(x, z, h, r, 'wood'));
    kept.add(x, z, 0);
  }

  // ── the young ones ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const young = Math.round((def.young ?? 90) * (0.4 + 0.6 * share));
  for (let tries = 0, n = 0; tries < young * 60 && n < young; tries++) {
    const s = rnd() * rt.length;
    const sgn = rnd() < 0.5 ? 1 : -1;
    const h = 9 + 15 * Math.pow(rnd(), 1.4);
    const r = (h / 24) * (0.42 + 0.14 * rnd()) + 0.08;
    const k = Math.round(s / rt.spacing) % rt.count;
    const d = (sgn > 0 ? rt.L : rt.R).wall[k] + 2.2 + h * 0.16 + 30 * rnd() * rnd();
    const x = rt.X[k] + sgn * rt.HLX[k] * d;
    const z = rt.Z[k] + sgn * rt.HLZ[k] * d;
    if (!free(x, z, r, 1.2 + h * 0.13, 3.2)) continue;
    stand(make(x, z, h, r, 'young'));
    n++;
  }
  return { twins, arches };
}

/**
 * What grows on the floor within sight of the road: rounds of the bluebells' carpet and standing clumps of them, ferns at the feet of
 * the trees and along the back of the barriers.
 */
export function placeFloor(rt: TrackRuntimeImpl, def: TwineDef, twins: Twin[], blocked: Blocked, share = 1): { carpet: Spot[]; bells: Spot[]; ferns: Spot[] } {
  const rnd = mulberry32((def.seed ?? 1) ^ 0x3c6ef372);
  const carpet: Spot[] = [];
  const bells: Spot[] = [];
  const ferns: Spot[] = [];
  const feet = new Near(32);
  for (const t of twins) feet.add(t.x, t.z, t.root);
  const spot = (x: number, z: number, s: number): Spot => ({ x, y: rt.heightFast(x, z), z, s, yaw: rnd() * Math.PI * 2 });
  const ok = (x: number, z: number, back: number, m: number): boolean => twineInside(def, x, z) > 2 && roadSide(rt, x, z).back > back && !blocked.ground(x, z, m);
  // the carpet: along both sides of the road, thick near it and thinning over sixty metres
  const laid = new Near(16);
  for (const sgn of [1, -1]) {
    const S = sgn > 0 ? rt.L : rt.R;
    for (let s = 0; s < rt.length; s += 2.6 / Math.max(0.25, share)) {
      const k = Math.round(s / rt.spacing) % rt.count;
      if (twineInside(def, rt.X[k], rt.Z[k]) < -30) continue;
      const r = 4.5 + 3.5 * rnd();
      const d = S.wall[k] + r * 0.95 + 0.6 + 55 * Math.pow(rnd(), 1.8);
      const x = rt.X[k] + sgn * rt.HLX[k] * d;
      const z = rt.Z[k] + sgn * rt.HLZ[k] * d;
      if (!ok(x, z, r * 0.9 + 0.5, r * 0.9) || laid.hit(x, z, r * 0.62, 12)) continue;
      laid.add(x, z, r * 0.62);
      carpet.push(spot(x, z, r));
      const n = Math.floor((5 + 6 * rnd()) * share * (d < 45 ? 1 : 0.4));
      for (let i = 0; i < n; i++) {
        const an = rnd() * Math.PI * 2;
        const dd = r * 0.85 * Math.sqrt(rnd());
        const bx = x + Math.cos(an) * dd;
        const bz = z + Math.sin(an) * dd;
        if (roadSide(rt, bx, bz).back > 0.9 && !blocked.ground(bx, bz, 0.4) && !feet.hit(bx, bz, -0.4, 16)) bells.push(spot(bx, bz, 0.65 + 0.45 * rnd()));
      }
    }
  }
  for (const t of twins) {
    if (t.road > 90) continue;
    const n = Math.floor((t.kind === 'young' ? 1.2 : 6) * share + rnd());
    for (let i = 0; i < n; i++) {
      const an = rnd() * Math.PI * 2;
      const d = t.root * (0.8 + 0.5 * rnd()) + rnd() * 2;
      const x = t.x + Math.cos(an) * d;
      const z = t.z + Math.sin(an) * d;
      if (ok(x, z, 1.4, 0.8)) ferns.push(spot(x, z, 1.0 + 1.3 * rnd()));
    }
  }
  return { carpet, bells, ferns };
}
