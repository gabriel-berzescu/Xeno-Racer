/**
 * A colony of jackdaws, headless (`OasisDef.birds`; oasisBirds.ts draws it): where each bird sits and where it flies.
 *
 * A bird has a place of its own: the lip of a ledge of the canyon's wall, or its rim, found in the ground itself (a place where the
 * ground is level with a cliff under it, twenty metres or more over the road). It leaves it, flies a while and comes back, over and
 * over: a sortie by day and another toward dusk, each flown once here, at build time, by a small bird that steers (it turns no
 * tighter than a jackdaw does, climbs no faster, looks ahead and goes round the rock or over it, and never comes nearer the ground or
 * the road than it may), and kept as a curve of 128 points. By day a sortie is: off the ledge, out along the slot if the canyon is
 * one, up to one of the wheels of the place, a few turns round it in the company of whoever is there, perhaps on to the next wheel,
 * and home. Toward dusk all the sorties go to one place and wheel there. What the birds do at a given moment is then nothing but
 * where each is on its curve: the vertex shader's work, and this file's `birdAt` (the same sum, for the tests).
 *
 * Pairs: some birds fly the curve of another, a wingspan to its side, from the next place on the same ledge.
 */
import { mulberry32 } from '../math';
import type { TrackRuntimeImpl } from '../runtime';
import type { ColonyDef, WheelDef } from '../types';
import { Ground, hash, sampleAt, smooth, stretch } from './oasisKit';

/** Points to a sortie's curve. */
export const LOOP_K = 128;
/** A jackdaw's wingspan (m, life size). */
export const WINGSPAN = 0.7;
/** How it flies: speed in level flight (m/s), the tightest turn (rad/s), the most it climbs and dives (m/s). */
const SPEED = 12.5;
const TURN = 1.15;
const TURN_AGILE = 2.3;
const CLIMB = 3.2;
const DIVE = 5.5;
/** It keeps this far over the ground and the rock (m), and this much more over the road than the least it may (a tumble drops a bird two metres). */
const CLEAR = 6;
const ROAD_MARGIN = 3.6;
/** The road is "under" a bird within this distance of the centre line (m). */
export const ROAD_NEAR = 40;
/** A place is on a cliff at least this high over the road (m). */
const PERCH_UP = 19;
/** The sum's time step (s). */
const DT = 0.1;
/** Leaving and landing: how long the wings take to open and to fold (s). */
export const TAKE = 0.9;
export const LAND = 1.1;
/** A tumble: how long it lasts (s) and how far the bird drops in it (m, life size). */
export const TUMBLE_TIME = 0.85;
export const TUMBLE_DROP = 1.6;

export interface Perch {
  x: number;
  y: number;
  z: number;
  /** Unit vector on the map from the cliff toward the open air. */
  nx: number;
  nz: number;
  /** Which of the colony's cliffs, where along the lap, which side of the road, and how far from the centre line. */
  cliff: number;
  s: number;
  sgn: 1 | -1;
  d: number;
  /** On the rim (the land's own level) and not on a ledge below it. */
  rim: boolean;
  /** Metres over the road beside it. */
  up: number;
}

export interface Loop {
  /** x, y, z and how hard the bird is working (0 gliding .. 1 climbing), LOOP_K times. */
  pts: Float32Array;
  /** Seconds from leaving to landing. */
  dur: number;
  /** Times the ground pushed the bird up while it was flown (a path that fought the rock: for the tests). */
  pushed: number;
}

export interface Bird {
  perch: Perch;
  /** The company it leaves with, and how long after the company's moment it leaves (s). */
  company: number;
  lag: number;
  /** Times life size. */
  scale: number;
  seed: number;
  /** The bird whose curves it flies (itself, unless it is the second of a pair), and how far to that bird's right (m). */
  lead: number;
  offset: number;
  day: Loop;
  dusk: Loop;
}

/** Birds on neighbouring places: they leave together. */
export interface Company {
  /** How likely it is to leave when it thinks of it, by day. */
  keen: number;
  /** How long it rests between two sorties (s). */
  rest: number;
  /** Its longest sortie by day and toward dusk (s). */
  day: number;
  dusk: number;
}

export interface Colony {
  birds: Bird[];
  companies: Company[];
  perches: Perch[];
  ground: Ground;
  /** The least a bird may be over the road (m). */
  overRoad: number;
}

// ── the places ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Every lip of a ledge and of the rim on the colony's cliffs, a place every couple of metres along each. */
export function findPerches(rt: TrackRuntimeImpl, def: ColonyDef): Perch[] {
  const out: Perch[] = [];
  def.cliffs.forEach((cl, ci) => {
    const [a, b] = stretch(rt, cl.from, cl.to);
    const sides: (1 | -1)[] = cl.side === 'B' ? [1, -1] : [cl.side === 'L' ? 1 : -1];
    for (let s = a; s <= b; s += 2.5) {
      const i = sampleAt(rt, s);
      const roadY = rt.Y[i];
      for (const sgn of sides) {
        const ox = sgn * rt.HLX[i];
        const oz = sgn * rt.HLZ[i];
        const wall = sgn > 0 ? rt.L.wall[i] : rt.R.wall[i];
        const h = (d: number): number => rt.heightFast(rt.X[i] + ox * d, rt.Z[i] + oz * d);
        let risen = false;
        let d = wall + 3;
        let prev = h(d);
        let found = 0;
        while (d < 340 && found < 4) {
          d += 0.5;
          const y = h(d);
          if (y - prev > 1.2) risen = true;
          // the lip: a cliff has just been climbed, and the ground goes on level
          if (risen && y - prev < 0.3 && y - roadY >= PERCH_UP && y - h(d - 2.5) > 4.5 && h(d + 1) - y < 0.6) {
            const far = h(d + 14);
            // (open air in front of it, and to both sides of the way in: a place at the back of an alcove of the wall, or beside
            // a spur of it, is no place to come down to)
            let open = true;
            const room = cl.slot ? 5 : 11;
            for (const back of cl.slot ? [6, 11] : [12, 22, 34]) {
              const bx = rt.X[i] + ox * (d - back);
              const bz = rt.Z[i] + oz * (d - back);
              // (to the sides and outward: behind it is the cliff it stands on)
              for (const a of [-1.6, -0.8, 0, 0.8, 1.6]) {
                const cx = -ox * Math.cos(a) + oz * Math.sin(a);
                const cz = -oz * Math.cos(a) - ox * Math.sin(a);
                if (rt.heightFast(bx + cx * room, bz + cz * room) > y - 7) open = false;
              }
            }
            if (open)
              out.push({ x: rt.X[i] + ox * (d + 0.25), y: h(d + 0.25), z: rt.Z[i] + oz * (d + 0.25), nx: -ox, nz: -oz, cliff: ci, s, sgn, d: d + 0.25, rim: far - y < 3, up: y - roadY });
            found++;
            risen = false;
            if (far - y < 3) break;
          }
          prev = y;
        }
      }
    }
  });
  return out;
}

// ── the bird that steers ────────────────────────────────────────────────────────────────────────────────────────────────────────

interface World {
  rt: TrackRuntimeImpl;
  ground: Ground;
  /** Rock that is not in the ground's height: upright cylinders. */
  rocks: { x: number; z: number; r: number; top: number }[];
  /** The least height at a place, for a bird whose own place is `home`. */
  floor(x: number, z: number, home: Perch): number;
}

interface Flyer {
  x: number;
  y: number;
  z: number;
  psi: number;
  om: number;
  vy: number;
  speed: number;
  pushed: number;
}

const wrapPi = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const clampN = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** One step toward a target. `agile`: near its landing a bird turns twice as tight, and slower. */
function steer(w: World, f: Flyer, home: Perch, tx: number, ty: number, tz: number, agile: boolean, out: number[]): void {
  let want = Math.atan2(tz - f.z, tx - f.x);
  const hx = Math.cos(f.psi);
  const hz = Math.sin(f.psi);
  // what is ahead, as far as where it is going: rock that cannot be climbed over in the distance there is
  const far = Math.hypot(tx - f.x, tz - f.z) + 2;
  let blocked = false;
  for (const L of [12, 24, 38]) {
    if (L > far) break;
    if (w.floor(f.x + hx * L, f.z + hz * L, home) > f.y + 1 + 0.2 * L) {
      blocked = true;
      break;
    }
  }
  let climb = CLIMB;
  if (blocked) {
    let turned = false;
    for (const a of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6]) {
      const cx = Math.cos(f.psi + a);
      const cz = Math.sin(f.psi + a);
      if (Math.max(w.floor(f.x + cx * 14, f.z + cz * 14, home), w.floor(f.x + cx * 30, f.z + cz * 30, home)) <= f.y + 3) {
        want = f.psi + a;
        turned = true;
        break;
      }
    }
    climb = turned ? CLIMB : CLIMB * 1.7;
    ty = Math.max(ty, f.y + (turned ? 2 : 8));
  }
  // a needle or an arch of rock, lower than the bird is not: round it, on the side it is already passing
  for (const k of w.rocks) {
    if (f.y > k.top + CLEAR) continue;
    const dx = k.x - f.x;
    const dz = k.z - f.z;
    const d = Math.hypot(dx, dz);
    const room = d - k.r;
    if (room > 34) continue;
    const to = Math.atan2(dz, dx);
    const off = wrapPi(to - f.psi);
    // (heading within a quarter turn of it: turn until it is abeam, further the nearer it is)
    const need = Math.PI / 2 + 0.5 * clampN(1 - room / 12, 0, 1.6);
    if (Math.abs(off) < need) want = to - (off >= 0 ? 1 : -1) * need;
    if (room < 3) {
      // (as near as it may come: it slides round)
      const out = Math.min(0.5, 3 - room);
      f.x -= (dx / (d || 1)) * out;
      f.z -= (dz / (d || 1)) * out;
      if (room < 1.5) f.pushed++;
    }
  }
  const limit = agile ? TURN_AGILE : TURN;
  const omT = clampN(wrapPi(want - f.psi) / 0.7, -limit, limit);
  f.om += clampN(omT - f.om, -4 * DT, 4 * DT);
  f.psi += f.om * DT;
  const under = Math.max(w.floor(f.x, f.z, home), w.floor(f.x + hx * 8, f.z + hz * 8, home));
  const vyT = clampN((Math.max(ty, under + 0.5) - f.y) / 1.6, -DIVE, climb);
  f.vy += clampN(vyT - f.vy, -6 * DT, 6 * DT);
  const v = clampN((agile ? f.speed * 0.72 : f.speed) - 0.45 * f.vy, 7.5, 15.5);
  f.x += Math.cos(f.psi) * v * DT;
  f.z += Math.sin(f.psi) * v * DT;
  f.y += f.vy * DT;
  const fl = w.floor(f.x, f.z, home);
  if (f.y < fl) {
    // lower than it may be: up again, as fast as a bird that sees the ground coming can go and no faster (the room it keeps is
    // twice what it needs, so that it has the time)
    if (fl - f.y > 0.6) f.pushed++;
    f.y += Math.min(fl - f.y, 0.32);
    if (f.vy < 0) f.vy = 0;
  }
  // how hard it works: climbing and turning tight are work, a descent is a glide
  out.push(f.x, f.y, f.z, clampN(0.55 + 0.2 * f.vy + 0.18 * Math.abs(f.om) + (agile ? 0.2 : 0), 0.04, 1));
}

/** To a point: until within `within` m of it on the map and three metres of its height, or `limit` seconds. */
function goTo(w: World, f: Flyer, home: Perch, x: number, y: number, z: number, within: number, limit: number, out: number[]): void {
  for (let t = 0; t < limit; t += DT) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < within && Math.abs(y - f.y) < 3) return;
    steer(w, f, home, x, y, z, d < 34, out);
  }
}

/** Round a wheel: `turns` times round a centre that drifts, at a radius that breathes, from one height to another. */
function wheel(w: World, f: Flyer, home: Perch, cx: number, cz: number, r: number, y0: number, y1: number, turns: number, sense: 1 | -1, breath: number, out: number[]): void {
  let done = 0;
  let last = Math.atan2(f.z - cz, f.x - cx);
  const total = Math.PI * 2 * turns;
  for (let t = 0; t < 40 + turns * 60 && done < total; t += DT) {
    // (the middle of it wanders a few metres)
    const x0 = cx + 6 * Math.sin(t * 0.05 + breath * 3);
    const z0 = cz + 6 * Math.cos(t * 0.04 + breath * 5);
    const th = Math.atan2(f.z - z0, f.x - x0);
    const dist = Math.hypot(f.x - x0, f.z - z0);
    const rr = r * (1 + 0.1 * Math.sin(t * 0.19 + breath));
    if (dist < rr * 1.6) done += Math.abs(wrapPi(th - last));
    last = th;
    const a = th + sense * 0.7;
    const y = y0 + (y1 - y0) * Math.min(1, done / total) + 2.2 * Math.sin(t * 0.31 + breath * 2);
    steer(w, f, home, x0 + Math.cos(a) * rr, y, z0 + Math.sin(a) * rr, false, out);
  }
}

/**
 * Along the slot of a canyon: from the lap distance the bird is at to `s1`, `d` m to the left of the road's centre line, at a height
 * over the road that goes from `h0` to `h1` over the run (after holding `h0` for `hold` m).
 */
function slotRun(w: World, f: Flyer, home: Perch, s0: number, s1: number, d: number, h0: number, h1: number, hold: number, out: number[]): void {
  const rt = w.rt;
  const dir = s1 > s0 ? 1 : -1;
  const len = Math.abs(s1 - s0);
  let s = s0;
  for (let t = 0; t < len / 6 + 10; t += DT) {
    // where along the road it is now: the nearest sample within a few metres of where it was
    let best = Infinity;
    let bs = s;
    for (let k = -6; k <= 14; k++) {
      const sk = s + dir * k;
      const i = sampleAt(rt, sk);
      const dd = (rt.X[i] - f.x) ** 2 + (rt.Z[i] - f.z) ** 2;
      if (dd < best) {
        best = dd;
        bs = sk;
      }
    }
    s = bs;
    const run = (s - s0) * dir;
    if (run >= len - 4) return;
    const i = sampleAt(rt, s + dir * 16);
    const u = clampN((run + 16 - hold) / Math.max(1, len - hold), 0, 1);
    steer(w, f, home, rt.X[i] + rt.HLX[i] * d, rt.Y[i] + h0 + (h1 - h0) * u, rt.Z[i] + rt.HLZ[i] * d, false, out);
  }
}

// ── the sorties ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Sortie {
  /** The wheels it goes to, in order, with how many turns at each. */
  wheels: { wheel: WheelDef; turns: number; r: number; y0: number; y1: number }[];
  sense: 1 | -1;
  speed: number;
  breath: number;
}

/** The top of the land beside a place on a slot canyon's wall (m): what a bird must be over before it leaves the slot. */
function rimOver(w: World, p: Perch): number {
  const i = sampleAt(w.rt, p.s);
  const ox = p.sgn * w.rt.HLX[i];
  const oz = p.sgn * w.rt.HLZ[i];
  let top = p.y;
  for (let d = p.d; d < p.d + 60; d += 4) top = Math.max(top, w.rt.heightFast(w.rt.X[i] + ox * d, w.rt.Z[i] + oz * d));
  return top;
}

function flySortie(w: World, def: ColonyDef, p: Perch, so: Sortie): Loop {
  const rt = w.rt;
  const cl = def.cliffs[p.cliff];
  const out: number[] = [];
  const gate = { x: p.x + p.nx * 4.5, y: p.y + 1.3, z: p.z + p.nz * 4.5 };
  const f: Flyer = { x: gate.x, y: gate.y, z: gate.z, psi: Math.atan2(p.nz, p.nx), om: 0, vy: 1, speed: so.speed, pushed: 0 };
  out.push(f.x, f.y, f.z, 1);
  const [ca, cb] = stretch(rt, cl.from, cl.to);
  const slot = !!cl.slot && !p.rim;
  const top = slot ? rimOver(w, p) : 0;
  // which way along the slot: toward the middle of the cliff's stretch (there is the most room)
  const dir = p.s < (ca + cb) / 2 ? 1 : -1;
  const lift = slot ? top + CLEAR + 4 - (p.y + 1.3) : 0;
  // (it keeps low in the slot for a while before it climbs: that is where it is seen from the road)
  const climbRun = 30 + lift * 3.6;
  const cruise = 40 + 150 * ((so.breath * 1.618) % 1);
  const run = clampN(climbRun + cruise, 50, Math.max(50, (dir > 0 ? cb - p.s : p.s - ca) - 12));
  if (slot) {
    // out along the slot, climbing, on its own side of the middle, and out over the rim at the end of the run
    slotRun(w, f, p, p.s, p.s + dir * run, p.sgn * 5, p.up + 1.3, top + CLEAR + 4 - rt.Y[sampleAt(rt, p.s + dir * run)], Math.max(0, run - climbRun), out);
  } else {
    goTo(w, f, p, p.x + p.nx * 36, p.y + 4, p.z + p.nz * 36, 8, 6, out);
  }
  let t = 0;
  for (const wh of so.wheels) {
    wheel(w, f, p, wh.wheel.x, wh.wheel.z, wh.r, wh.y0, wh.y1, wh.turns, so.sense, so.breath + t, out);
    t += 1.7;
  }
  if (slot) {
    // home: to the point over the slot where it came out of it, then back down along it
    const s0 = p.s + dir * run;
    const i0 = sampleAt(rt, s0);
    const hi = top + CLEAR + 3;
    goTo(w, f, p, rt.X[i0], hi, rt.Z[i0], 16, 120, out);
    slotRun(w, f, p, s0, p.s + dir * 20, p.sgn * 6, hi - rt.Y[i0], p.up + 5, 30, out);
    goTo(w, f, p, p.x + p.nx * 11, p.y + 3.5, p.z + p.nz * 11, 5, 9, out);
  } else {
    goTo(w, f, p, p.x + p.nx * 34, p.y + 7, p.z + p.nz * 34, 7, 120, out);
  }
  goTo(w, f, p, gate.x, gate.y, gate.z, 3.4, 9, out);
  // the last of it: in to the ledge with its wings braking, a second and a little more
  const n0 = out.length - 4;
  const lx = out[n0];
  const ly = out[n0 + 1];
  const lz = out[n0 + 2];
  const STEPS = 13;
  for (let k = 1; k <= STEPS; k++) {
    const t = k / STEPS;
    const e = t * (2 - t);
    out.push(lx + (p.x + p.nx * 0.5 - lx) * e, ly + (p.y + 0.35 - ly) * e + 0.5 * Math.sin(Math.PI * t), lz + (p.z + p.nz * 0.5 - lz) * e, 1);
  }
  return resample(out, p, f.pushed);
}

/** A flown path (x, y, z, work every DT) as LOOP_K points a constant time apart, three of them the bird's own place at each end. */
function resample(path: number[], p: Perch, pushed: number): Loop {
  const n = path.length / 4;
  const pts = new Float32Array(LOOP_K * 4);
  const inner = LOOP_K - 6;
  for (let k = 0; k < LOOP_K; k++) {
    if (k < 3 || k >= LOOP_K - 3) {
      pts.set([p.x, p.y + 0.09, p.z, 1], k * 4);
      continue;
    }
    const u = ((k - 3) / (inner - 1)) * (n - 1);
    const i = Math.min(n - 2, Math.floor(u));
    const t = u - i;
    for (let c = 0; c < 4; c++) pts[k * 4 + c] = path[i * 4 + c] * (1 - t) + path[(i + 1) * 4 + c] * t;
  }
  // (the flight is the inner points' time and a knot's worth at each end for leaving the ledge and coming down on it)
  const step = ((n - 1) * DT) / (inner - 1);
  return { pts, dur: step * (LOOP_K - 1), pushed };
}

// ── the colony ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** How many birds at a quality tier. */
export function colonySize(def: ColonyDef, tier: number): number {
  return Math.round(def.count * [0.72, 0.86, 1, 1][tier]);
}

export function planColony(rt: TrackRuntimeImpl, def: ColonyDef, tier: number, seed: number): Colony {
  const overRoad = def.overRoad ?? 12;
  const rnd = mulberry32(seed ^ 0x6a61636b);
  const perches = findPerches(rt, def);
  // the ground of the place: round the cliffs and the wheels
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  const grow = (x: number, z: number, r: number): void => {
    x0 = Math.min(x0, x - r);
    x1 = Math.max(x1, x + r);
    z0 = Math.min(z0, z - r);
    z1 = Math.max(z1, z + r);
  };
  for (const p of perches) grow(p.x, p.z, 110);
  for (const wh of [...def.wheels, def.gather]) grow(wh.x, wh.z, wh.r[1] + 90);
  const CELL = 4;
  const ground = new Ground(rt, x0, z0, x1, z1, CELL);
  // the road under it: where a bird is over the road, the least height it may have
  const nx = ground.nx;
  const nz = ground.nz;
  const road = new Float32Array(nx * nz).fill(-1e9);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * CELL;
      const z = z0 + j * CELL;
      const k = rt.nearestSample(x, z);
      if (rt.tunnelMask[k]) continue;
      if (Math.hypot(rt.X[k] - x, rt.Z[k] - z) < ROAD_NEAR + 2 * CELL) road[j * nx + i] = rt.Y[k] + overRoad + ROAD_MARGIN;
    }
  }
  const world: World = {
    rt,
    ground,
    rocks: def.keepOut ?? [],
    floor(x, z, home) {
      const dh = Math.hypot(x - home.x, z - home.z);
      // near its own place a bird knows the rock: the ground itself there, and less room over it the nearer it is
      let y = dh < 16 ? rt.heightFast(x, z) + Math.min(CLEAR, 0.5 + 0.34 * dh) : ground.over(x, z) + CLEAR;
      if (ground.inside(x, z)) {
        const k = Math.floor((z - z0) / CELL) * nx + Math.floor((x - x0) / CELL);
        y = Math.max(y, road[k], road[k + 1], road[k + nx], road[k + nx + 1]);
      }
      return y;
    },
  };

  // who lives where: in small companies on neighbouring places, each cliff its share
  const count = colonySize(def, tier);
  const shares = def.cliffs.map((c) => c.share);
  const sum = shares.reduce((a, b) => a + b, 0);
  const pairs = Math.min(def.pairs ?? 4, Math.floor(count / 6));
  const taken = new Set<number>();
  const chosen: { perch: Perch; company: number }[] = [];
  let company = 0;
  def.cliffs.forEach((_, ci) => {
    const mine = perches.map((p, i) => ({ p, i })).filter((e) => e.p.cliff === ci);
    if (!mine.length) return;
    const want = ci === def.cliffs.length - 1 ? count - pairs - chosen.length : Math.round(((count - pairs) * shares[ci]) / sum);
    let got = 0;
    let onRim = 0;
    let guard = 0;
    while (got < want && guard++ < 4000) {
      const c = mine[Math.floor(rnd() * mine.length)];
      // (a quarter of them at most on the rim: a ledge has a cliff over it, and a jackdaw likes that)
      if (c.p.rim && onRim >= want * 0.25) continue;
      // a company: two to five on the same ledge, a couple of metres apart
      let size = Math.min(want - got, 2 + Math.floor(rnd() * 3));
      const row = mine.filter((e) => e.p.sgn === c.p.sgn && Math.abs(e.p.y - c.p.y) < 2.5 && Math.abs(e.p.s - c.p.s) < 24 && !taken.has(e.i));
      // (a short ledge takes a smaller company)
      if (row.length >= 2) size = Math.min(size, row.length);
      // (no two companies on one stretch of ledge)
      if (row.length < size || mine.some((e) => taken.has(e.i) && e.p.sgn === c.p.sgn && Math.abs(e.p.y - c.p.y) < 2.5 && Math.abs(e.p.s - c.p.s) < 30)) continue;
      row.sort((a, b) => Math.abs(a.p.s - c.p.s) - Math.abs(b.p.s - c.p.s));
      for (let k = 0; k < size; k++) {
        taken.add(row[k].i);
        chosen.push({ perch: row[k].p, company });
        got++;
        if (row[k].p.rim) onRim++;
      }
      company++;
    }
  });

  // what each company does: its wheels and the way it turns
  const birds: Bird[] = [];
  const plans = new Map<number, { wheels: WheelDef[]; sense: 1 | -1 }>();
  const companies: Company[] = [];
  chosen.forEach((c, i) => {
    let co = plans.get(c.company);
    if (!co) {
      const near = def.wheels.filter((wh) => !wh.cliffs || wh.cliffs.includes(c.perch.cliff));
      const first = near[Math.floor(rnd() * near.length)];
      const second = near[Math.floor(rnd() * near.length)];
      co = { wheels: rnd() < 0.45 && second !== first ? [first, second] : [first], sense: rnd() < 0.5 ? 1 : -1 };
      plans.set(c.company, co);
      companies[c.company] = { keen: 0.3 + 0.4 * rnd(), rest: 30 + 40 * rnd(), day: 0, dusk: 0 };
    }
    const two = co.wheels.length > 1;
    const sd = hash(seed * 7919 + i * 31 + 5);
    const pick = (wh: WheelDef, k: number): Sortie['wheels'][number] => ({
      wheel: wh,
      turns: (two ? 1.2 : 1.8) + 1.6 * hash(i * 13 + k * 7 + 3),
      r: wh.r[0] + (wh.r[1] - wh.r[0]) * hash(i * 19 + k * 5 + 4),
      y0: wh.y[0] + (wh.y[1] - wh.y[0]) * hash(i * 17 + k * 3 + 1),
      y1: wh.y[0] + (wh.y[1] - wh.y[0]) * hash(i * 17 + k * 3 + 2),
    });
    const speed = SPEED * (0.93 + 0.14 * hash(i * 23 + 9));
    const day = flySortie(world, def, c.perch, { wheels: co.wheels.map(pick), sense: co.sense, speed, breath: sd * 6.28 });
    const g = def.gather;
    const dusk = flySortie(world, def, c.perch, {
      wheels: [{ wheel: g, turns: 2.6 + 2.2 * hash(i * 29 + 11), r: g.r[0] + (g.r[1] - g.r[0]) * hash(i * 37 + 12), y0: g.y[0] + (g.y[1] - g.y[0]) * hash(i * 41 + 13), y1: g.y[0] + (g.y[1] - g.y[0]) * hash(i * 43 + 14) }],
      sense: 1,
      speed,
      breath: sd * 6.28 + 1,
    });
    const cy = companies[c.company];
    const lag = 3.5 * hash(i * 67 + 18);
    cy.day = Math.max(cy.day, day.dur + lag);
    cy.dusk = Math.max(cy.dusk, dusk.dur + lag);
    birds.push({ perch: c.perch, company: c.company, lag, scale: (def.scale ?? 1) * (0.94 + 0.12 * hash(i * 47 + 15)), seed: sd, lead: i, offset: 0, day, dusk });
  });
  // the pairs: the second flies the first one's curves, a wingspan to its side, from the next place along the ledge
  const firsts = birds.map((_, i) => i).filter((i) => hash(i * 71 + 19) < 0.5);
  for (let k = 0; k < pairs && k < firsts.length; k++) {
    const a = birds[firsts[k]];
    const p = a.perch;
    const side = hash(k * 73 + 20) < 0.5 ? 1 : -1;
    // (along the ledge: square to the way out of it)
    const px = p.x - p.nz * 0.75 * side;
    const pz = p.z + p.nx * 0.75 * side;
    const y = rt.heightFast(px, pz);
    const perch: Perch = { ...p, x: px, z: pz, y: Math.abs(y - p.y) < 0.6 ? y : p.y };
    birds.push({ ...a, perch, seed: hash(k * 79 + 21), scale: a.scale * 0.97, lead: firsts[k], offset: side * WINGSPAN * a.scale * 1.12 });
  }
  return { birds, companies, perches, ground, overRoad };
}

// ── where a bird is ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A point of a sortie's curve (a uniform cubic B-spline through its points, the ends held) at u in 0..1: x, y, z, work. */
export function loopAt(loop: Loop, u: number, out: [number, number, number, number]): void {
  const f = clampN(u, 0, 1) * (LOOP_K - 1);
  const i = Math.min(LOOP_K - 2, Math.floor(f));
  const t = f - i;
  const a = Math.max(0, i - 1) * 4;
  const b = i * 4;
  const c = (i + 1) * 4;
  const d = Math.min(LOOP_K - 1, i + 2) * 4;
  const t2 = t * t;
  const t3 = t2 * t;
  const w0 = (1 - 3 * t + 3 * t2 - t3) / 6;
  const w1 = (3 * t3 - 6 * t2 + 4) / 6;
  const w2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
  const w3 = t3 / 6;
  const p = loop.pts;
  for (let k = 0; k < 4; k++) out[k] = p[a + k] * w0 + p[b + k] * w1 + p[c + k] * w2 + p[d + k] * w3;
}

/** How far off its ledge a bird is, 0..1, `tc` seconds after leaving on a sortie of `dur` seconds. */
export function aloft(tc: number, dur: number): number {
  return smooth(0, TAKE, tc) * (1 - smooth(dur - LAND, dur, tc));
}

const _q: [number, number, number, number] = [0, 0, 0, 0];

/**
 * Where a bird is `tc` seconds after leaving on a sortie (the shader's own sum, less what it adds for show: a pair's second bird is
 * a wingspan to the side of this, and a tumble drops a bird by TUMBLE_DROP times its scale at most). Returns how far off its ledge it is.
 */
export function birdAt(colony: Colony, bird: Bird, loop: Loop, tc: number, out: { x: number; y: number; z: number }): number {
  const a = aloft(tc, loop.dur);
  loopAt(loop, tc / loop.dur, _q);
  const p = bird.perch;
  out.x = p.x + (_q[0] - p.x) * a;
  out.y = p.y + 0.09 + (_q[1] - p.y - 0.09) * a;
  out.z = p.z + (_q[2] - p.z) * a;
  void colony;
  return a;
}

// ── who is out ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** How dark it is when the day's sorties give way to the gathering, and when the colony roosts; and the rain that keeps it in. */
export const DUSK_FROM = 0.45;
export const NIGHT_FROM = 0.82;
export const RAIN_FROM = 0.1;

/** What the colony does at an hour and in a weather: 0 it roosts, 1 the day's sorties, 2 the gathering of dusk. */
export function hourOf(darkness: number, rain: number): 0 | 1 | 2 {
  if (rain > RAIN_FROM || darkness > NIGHT_FROM) return 0;
  return darkness >= DUSK_FROM ? 2 : 1;
}

/**
 * Who is out, as time goes: each company thinks of leaving now and then, leaves or does not, and rests when it is back. A sortie that
 * has begun is flown to its end whatever happens to the light or the weather (a bird that the rain catches out comes home, it does
 * not vanish); what changes is what the next one is.
 */
export class Roster {
  /** Per bird: the sortie it is on (0 none, 1 the day's, 2 the dusk's) and the moment it left on it (s). */
  readonly sortie: Uint8Array;
  readonly left: Float64Array;
  private readonly next: Float64Array;
  private readonly count: Uint32Array;
  /** True when the last `step` changed something. */
  changed = true;

  constructor(
    readonly colony: Colony,
    clock: number,
    darkness: number,
    rain: number,
  ) {
    const n = colony.birds.length;
    this.sortie = new Uint8Array(n);
    this.left = new Float64Array(n);
    this.next = new Float64Array(colony.companies.length);
    this.count = new Uint32Array(colony.companies.length);
    // the scene opens in the middle of things: each company somewhere in a sortie, or in the rest after it
    const hour = hourOf(darkness, rain);
    colony.companies.forEach((co, c) => {
      const u = hash(c * 131 + 7);
      if (hour === 0 || hash(c * 137 + 9) > (hour === 2 ? 0.93 : co.keen + 0.12)) {
        this.next[c] = clock + u * 20;
        return;
      }
      const dur = hour === 2 ? co.dusk : co.day;
      const rest = hour === 2 ? 8 : co.rest;
      const at = u * (dur + rest);
      this.leave(c, clock - at, hour);
      this.next[c] = clock - at + dur + rest;
    });
    this.settle(clock);
  }

  private leave(c: number, when: number, hour: 1 | 2): void {
    const birds = this.colony.birds;
    for (let i = 0; i < birds.length; i++) {
      if (birds[i].company !== c) continue;
      this.sortie[i] = hour;
      this.left[i] = when + birds[i].lag;
    }
    this.changed = true;
  }

  /** A bird whose sortie is over is on its ledge. */
  private settle(clock: number): void {
    const birds = this.colony.birds;
    for (let i = 0; i < birds.length; i++) {
      if (!this.sortie[i]) continue;
      const dur = this.sortie[i] === 2 ? birds[i].dusk.dur : birds[i].day.dur;
      if (clock - this.left[i] > dur) {
        this.sortie[i] = 0;
        this.changed = true;
      }
    }
  }

  step(clock: number, darkness: number, rain: number): void {
    this.changed = false;
    this.settle(clock);
    const hour = hourOf(darkness, rain);
    const cos = this.colony.companies;
    for (let c = 0; c < cos.length; c++) {
      if (clock < this.next[c]) continue;
      const co = cos[c];
      const n = this.count[c]++;
      const h = hash(c * 7919 + n * 104729 + 77);
      const go = hour === 2 ? h < 0.93 : hour === 1 ? h < co.keen : false;
      if (go && hour) {
        this.leave(c, clock, hour);
        this.next[c] = clock + (hour === 2 ? co.dusk + 6 + 8 * hash(n * 31 + c) : co.day + co.rest * (0.6 + 0.8 * hash(n * 37 + c)));
      } else {
        // not this time: it thinks again in a while
        this.next[c] = clock + 9 + 14 * hash(n * 41 + c * 3);
      }
    }
  }

  /** How many birds are off their ledges at a moment. */
  out(clock: number): number {
    const birds = this.colony.birds;
    let n = 0;
    for (let i = 0; i < birds.length; i++) {
      if (!this.sortie[i]) continue;
      const dur = this.sortie[i] === 2 ? birds[i].dusk.dur : birds[i].day.dur;
      const tc = clock - this.left[i];
      if (tc > 0.4 && tc < dur - 0.4) n++;
    }
    return n;
  }
}
