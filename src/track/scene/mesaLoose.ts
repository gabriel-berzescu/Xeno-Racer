/**
 * The loose and the standing rock of a canyon circuit (`MesaDef.talus`, `fields`, `standing`; headless): a handful of shapes, each
 * built once and set down in many places.
 *
 * Fallen stone: three sizes of one kind of block (broken along a few flat faces, its edges worn), lying at the feet of the walls
 * it fell from, thick in places and absent in others, the big ones furthest out. Each keeps the colour of the bed it came from.
 * Standing stone: a hoodoo (a stem under a cap of harder rock), a balanced rock (a boulder on a pedestal) and a fin (a wall of
 * rock three slabs long); these stand where they grew, and take the beds of the place.
 */
import { mulberry32, Noise2, smoothstep, TAU } from '../math';
import { resolveMark } from '../plan';
import type { TrackRuntimeImpl } from '../runtime';
import type { MesaDef, MesaStandingDef } from '../types';
import { emitSpire, type SpireSpec } from './mesaNeedle';
import { StoneBuf } from './mesaStone';

// ── the shapes ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

type V3 = [number, number, number];

/** A sphere of triangles: an octahedron (`octa`) or an icosahedron, each face split in four `subdiv` times. Unit directions and faces. */
function sphere(octa: boolean, subdiv: number): { dirs: V3[]; faces: number[] } {
  const dirs: V3[] = [];
  let faces: number[];
  if (octa) {
    dirs.push([1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]);
    faces = [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5];
  } else {
    const t = (1 + Math.sqrt(5)) / 2;
    for (const v of [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V3[]) dirs.push(v);
    faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  }
  const unit = (v: V3): V3 => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  for (let i = 0; i < dirs.length; i++) dirs[i] = unit(dirs[i]);
  for (let k = 0; k < subdiv; k++) {
    const mid = new Map<number, number>();
    const m = (a: number, b: number): number => {
      const key = a < b ? a * 65536 + b : b * 65536 + a;
      let i = mid.get(key);
      if (i === undefined) {
        i = dirs.length;
        dirs.push(unit([dirs[a][0] + dirs[b][0], dirs[a][1] + dirs[b][1], dirs[a][2] + dirs[b][2]]));
        mid.set(key, i);
      }
      return i;
    };
    const next: number[] = [];
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i];
      const b = faces[i + 1];
      const c = faces[i + 2];
      const ab = m(a, b);
      const bc = m(b, c);
      const ca = m(c, a);
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    faces = next;
  }
  return { dirs, faces };
}

/** The sizes of fallen stone: chips, stones and boulders (the index is `Stone.kind`). How finely each is built. */
const STONE_SPHERES: [boolean, number][] = [
  [true, 1],
  [false, 1],
  [false, 2],
];

/**
 * A fallen block, about a metre from its middle to its faces (set down, it is scaled to its size): a rounded block broken along a
 * few flat faces, lower than it is wide. Appended to `b` about (ox, oy, oz), `scale` times life size.
 */
export function emitStone(b: StoneBuf, kind: number, seed: number, ox = 0, oy = 0, oz = 0, scale: V3 = [1, 1, 1]): void {
  const [octa, subdiv] = STONE_SPHERES[kind];
  const { dirs, faces } = sphere(octa, subdiv);
  const rnd = mulberry32(seed);
  const noise = new Noise2(seed);
  const p = 2.6 + 1.6 * rnd();
  const sx = 0.95 + 0.25 * rnd();
  const sy = 0.6 + 0.22 * rnd();
  const sz = 0.8 + 0.25 * rnd();
  // the faces it broke along: a few planes that cut the round of it off
  const cuts: { n: V3; c: number }[] = [];
  const nc = 6 + Math.floor(rnd() * 4);
  for (let k = 0; k < nc; k++) {
    // (most of them nearly upright or nearly level: it broke along its joints and its beds)
    const a = rnd() * TAU;
    const e = rnd() < 0.3 ? (rnd() < 0.7 ? 1.2 + 0.3 * rnd() : -1.2) : (rnd() - 0.5) * 0.7;
    cuts.push({ n: [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], c: 0.5 + 0.34 * rnd() });
  }
  const base = b.n;
  for (const d of dirs) {
    let r = 1 / Math.pow(Math.pow(Math.abs(d[0]), p) + Math.pow(Math.abs(d[1]), p) + Math.pow(Math.abs(d[2]), p), 1 / p);
    r *= 1.08 + 0.12 * noise.noise(d[0] * 1.7 + d[1] * 1.1, d[2] * 1.7 - d[1] * 0.9);
    for (const c of cuts) {
      const along = d[0] * c.n[0] + d[1] * c.n[1] + d[2] * c.n[2];
      if (along > 0.05) r = Math.min(r, c.c / along);
    }
    const y = d[1] * r * sy;
    b.v(ox + d[0] * r * sx * scale[0], oy + y * scale[1], oz + d[2] * r * sz * scale[2], 1, 1 - smoothstep(-0.5, -0.12, y));
  }
  for (const i of faces) b.idx.push(base + i);
}

/** A standing shape at the size it is built at: set down, it is scaled by its height over `natural`. Its foot is at y = 0. */
export interface StandingShape {
  buf: StoneBuf;
  natural: number;
  /** Its widest part: the radius (m, at its natural size) and the height of it, for the stand-in that casts its shadow. */
  girth: number;
  girthAt: number;
}

const own = (seed: number, height: number, profile: [number, number][], more: Partial<SpireSpec>): SpireSpec => ({
  x: 0,
  z: 0,
  y: 0,
  height,
  profile,
  aspect: 0.9,
  yaw: 0,
  square: 2.5,
  seed,
  segs: 18,
  rings: 22,
  relief: 0.28,
  inPlace: false,
  joints: 2,
  ...more,
});

/** A hoodoo, 10 m tall: a stem that the weather has thinned under a cap of harder rock. */
export function hoodooShape(seed: number, detail: number): StandingShape {
  const b = new StoneBuf();
  emitSpire(
    b,
    own(
      seed,
      10,
      [
        [0, 2.5],
        [0.08, 2.0],
        [0.3, 1.55],
        [0.52, 1.2],
        [0.7, 0.95],
        [0.745, 1.55],
        [0.8, 1.95],
        [0.9, 1.75],
        [0.96, 1.2],
        [1, 0.45],
      ],
      { segs: Math.round(20 * detail), rings: Math.round(30 * detail), wander: 0.9, aspect: 0.78, square: 3, relief: 0.42, stairs: 0.35 },
    ),
  );
  // (never alone: a lesser one grown against it, and the stump of a third)
  emitSpire(
    b,
    own(
      seed + 3,
      6.4,
      [
        [0, 1.9],
        [0.1, 1.5],
        [0.4, 1.1],
        [0.66, 0.8],
        [0.72, 1.3],
        [0.82, 1.5],
        [0.93, 1.2],
        [1, 0.4],
      ],
      { x: 2.9, z: 1.3, segs: Math.round(14 * detail), rings: Math.round(20 * detail), wander: 0.4, aspect: 0.8, yaw: 1.1 },
    ),
  );
  emitSpire(
    b,
    own(
      seed + 7,
      2.9,
      [
        [0, 1.7],
        [0.3, 1.3],
        [0.7, 1.1],
        [1, 0.6],
      ],
      { x: -1.6, z: 3.0, segs: Math.round(12 * detail), rings: Math.round(8 * detail), aspect: 0.7, yaw: 2.3 },
    ),
  );
  return { buf: b, natural: 10, girth: 1.9, girthAt: 8.2 };
}

/** A balanced rock, 14 m tall: a boulder the size of a house on a pedestal of softer beds. */
export function balancedShape(seed: number, detail: number): StandingShape {
  const b = new StoneBuf();
  emitSpire(
    b,
    own(
      seed,
      9.2,
      [
        [0, 3.6],
        [0.1, 2.9],
        [0.35, 2.2],
        [0.65, 1.6],
        [0.88, 1.15],
        [1, 0.9],
      ],
      { segs: Math.round(18 * detail), rings: Math.round(18 * detail), aspect: 0.8, square: 3, relief: 0.34, wander: 0.4, stairs: 0.5 },
    ),
  );
  // the boulder: set down on the pedestal's top, a little into it (its underside is wherever it broke)
  const from = b.n;
  emitStone(b, 2, seed + 5, 0.3, 0, -0.2, [3.3, 3.5, 3.0]);
  let low = Infinity;
  let high = -Infinity;
  for (let i = from; i < b.n; i++) {
    if (Math.hypot(b.pos[i * 3] - 0.3, b.pos[i * 3 + 2] + 0.2) < 1.2) low = Math.min(low, b.pos[i * 3 + 1]);
    high = Math.max(high, b.pos[i * 3 + 1]);
  }
  const lift = 9.2 - 0.35 - low;
  for (let i = from; i < b.n; i++) {
    b.pos[i * 3 + 1] += lift;
    // (it has no sand on it up there)
    b.rock[i * 3 + 2] = 0;
  }
  const top = high + lift;
  return { buf: b, natural: top, girth: 3.4, girthAt: 9.2 - 0.35 + (top - 9.2) * 0.45 };
}

/** A fin, 12 m tall and 24 m long: what is left of a wall of rock between two joints, in three slabs of unequal height. */
export function finShape(seed: number, detail: number): StandingShape {
  const b = new StoneBuf();
  const slabs: [number, number, number][] = [
    [-6.5, 12, 5.6],
    [1.5, 9.4, 5.2],
    [8.6, 6.6, 4.2],
  ];
  slabs.forEach(([x, h, w], i) => {
    emitSpire(
      b,
      own(
        seed + 31 * i,
        h,
        [
          [0, w * 1.12],
          [0.1, w],
          [0.6, w * 0.93],
          [0.9, w * 0.84],
          [1, w * 0.62],
        ],
        { x, z: (i - 1) * 0.5, segs: Math.round(18 * detail), rings: Math.round(13 * detail), aspect: 0.27, aspectFoot: 0.36, square: 3.6, relief: 0.3, stairs: 0.6, slant: 1.6, joints: 3 },
      ),
    );
  });
  return { buf: b, natural: 12, girth: 2.0, girthAt: 6 };
}

// ── where the fallen stone lies ─────────────────────────────────────────────────────────────────────────────────────────────────

export interface Stone {
  x: number;
  y: number;
  z: number;
  /** Metres from its middle to its faces, about. */
  size: number;
  /** 0: a chip, 1: a stone, 2: a boulder. */
  kind: number;
  yaw: number;
  /** How it lies: tilted by this much (radians) about a level axis of this bearing. */
  tilt: number;
  tiltYaw: number;
  /** The height of the bed it came from (m), and its tone. */
  bed: number;
  tone: number;
}

export const stoneKind = (size: number): number => (size < 0.85 ? 0 : size < 1.7 ? 1 : 2);

/** How far a stone of a size reaches from its middle on the map, at most (m). */
export const stoneReach = (size: number): number => size * 1.3;

/** Metres a point of the map lies behind the nearest barrier's face (negative: on the road's side of it). */
export function behindBarrier(rt: TrackRuntimeImpl, x: number, z: number): number {
  const i = rt.nearestSample(x, z);
  const dx = x - rt.X[i];
  const dz = z - rt.Z[i];
  const left = dx * rt.HLX[i] + dz * rt.HLZ[i] >= 0;
  return Math.hypot(dx, dz) - (left ? rt.wallLeft[i] : rt.wallRight[i]);
}

/** The foot of the canyon's wall beside sample `i` on one side (m from the centre line), or 0 where there is none within `reach` of the barrier. */
export function cliffFoot(rt: TrackRuntimeImpl, i: number, sgn: number, reach: number): number {
  const wall = sgn > 0 ? rt.wallLeft[i] : rt.wallRight[i];
  const lx = rt.HLX[i] * sgn;
  const lz = rt.HLZ[i] * sgn;
  for (let u = wall + 1.5; u < wall + reach; u += 1.5) {
    if (rt.heightFast(rt.X[i] + lx * u, rt.Z[i] + lz * u) > rt.py[i] + 3.2 + 0.2 * (u - wall)) return u;
  }
  return 0;
}

/** The least a stone's edge keeps from a barrier's face (m). */
export const STONE_CLEAR = 2;

/**
 * The fallen stone of a def: along the feet of the walls all round the lap, and in its fields. `share` (0..1) thins it for the
 * lower quality tiers; `blocked(x, z, margin)` is ground that something else has.
 */
export function placeStones(rt: TrackRuntimeImpl, def: MesaDef, seed: number, share: number, blocked: (x: number, z: number, margin: number) => boolean): Stone[] {
  const out: Stone[] = [];
  const rnd = mulberry32(seed ^ 0x7f4a7c15);
  const noise = new Noise2(seed + 41);
  const top = def.talus?.size ?? 5;
  const put = (x: number, z: number, size: number, bedOver: number): boolean => {
    const reach = stoneReach(size);
    if (behindBarrier(rt, x, z) < STONE_CLEAR + reach) return false;
    // (none over a tunnel, nor in the rock of its mouths)
    if (rt.tunnelMask[rt.nearestSample(x, z)]) return false;
    if (blocked(x, z, reach)) return false;
    const g = rt.heightFast(x, z);
    // (it lies on the scree, not on the wall: the ground under it is nearly level)
    const lie = Math.max(1, size);
    if (Math.max(Math.abs(rt.heightFast(x + lie, z) - g), Math.abs(rt.heightFast(x - lie, z) - g), Math.abs(rt.heightFast(x, z + lie) - g), Math.abs(rt.heightFast(x, z - lie) - g)) > 0.45 * lie + 0.25) return false;
    // (none in the water of a pool)
    if (rt.terrain.lakeLevel !== null && g < rt.terrain.lakeLevel + 0.15) return false;
    out.push({ x, y: g + size * (0.16 + 0.2 * rnd()), z, size, kind: stoneKind(size), yaw: rnd() * TAU, tilt: 0.32 * rnd(), tiltYaw: rnd() * TAU, bed: g + bedOver, tone: 0.86 + 0.22 * rnd() });
    return true;
  };
  /** Most stones are small; one in thirty is a boulder that came down whole. */
  const sizeOf = (): number => (rnd() < 0.035 ? top * (0.55 + 0.45 * rnd()) : 0.5 + (top * 0.55 - 0.5) * Math.pow(rnd(), 2.6));

  if (def.talus) {
    const density = (def.talus.density ?? 26) * share;
    const bare = (def.talus.bare ?? []).map(([a, b]) => [resolveMark(rt.plan.marks, rt.length, a), resolveMark(rt.plan.marks, rt.length, b)]);
    const SLICE = 7;
    for (let s = 0; s < rt.length; s += SLICE) {
      const i = Math.floor(s / rt.spacing) % rt.count;
      if (rt.tunnelMask[i]) continue;
      if (bare.some(([a, b]) => (a <= b ? s >= a && s <= b : s >= a || s <= b))) continue;
      for (const sgn of [1, -1]) {
        const foot = cliffFoot(rt, i, sgn, 46);
        if (!foot) continue;
        const wall = sgn > 0 ? rt.wallLeft[i] : rt.wallRight[i];
        // rock falls where the wall is rotten: thick for thirty metres, none for the next sixty
        const fall = smoothstep(0.0, 0.5, noise.noise(s / 55 + (sgn > 0 ? 0 : 31.7), 2.3) + 0.25 * noise.noise(s / 13, sgn * 5.1));
        let n = (density / 100) * SLICE * fall * 1.9;
        n = Math.floor(n) + (rnd() < n - Math.floor(n) ? 1 : 0);
        for (let k = 0; k < n; k++) {
          const size = sizeOf();
          const band = foot + 1.5 - (wall + STONE_CLEAR + stoneReach(size));
          if (band < 0.3) continue;
          // (the small ones stay under the wall, the big ones roll)
          const v = rnd();
          const u = foot + 1.5 - band * (size > 1.7 ? 0.25 + 0.75 * v : v * v);
          const at = s + (rnd() - 0.5) * SLICE;
          const j = ((Math.floor(at / rt.spacing) % rt.count) + rt.count) % rt.count;
          // (a place on the wall itself is no place: nearer the road then, a few times)
          for (let back = 0; back < 4; back++) {
            const uu = u - back * 1.6;
            if (uu < wall + STONE_CLEAR + stoneReach(size)) break;
            if (put(rt.X[j] + rt.HLX[j] * sgn * uu, rt.Z[j] + rt.HLZ[j] * sgn * uu, size, 3 + 38 * rnd())) break;
          }
        }
      }
    }
  }
  for (const f of def.fields ?? []) {
    const n = Math.round(f.n * share);
    for (let tries = 0, made = 0; tries < n * 12 && made < n; tries++) {
      const a = rnd() * TAU;
      const d = Math.sqrt((f.inner ?? 0) ** 2 + rnd() * (f.r * f.r - (f.inner ?? 0) ** 2));
      const size = Math.max(0.45, f.size * (0.3 + 0.9 * Math.pow(rnd(), 1.8)));
      if (put(f.x + Math.cos(a) * d, f.z + Math.sin(a) * d, size, 3 + 30 * rnd())) made++;
    }
  }
  return out;
}

/** The least a standing rock's foot keeps from a barrier's face (m). */
export const STANDING_CLEAR = 4;

/** How far a standing rock of a def reaches from its middle on the map, at most (m). */
export function standingReach(d: MesaStandingDef): number {
  return d.size * (d.kind === 'fin' ? 1.25 : d.kind === 'balanced' ? 0.3 : 0.5);
}
