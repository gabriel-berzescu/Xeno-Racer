/**
 * Where the country of a chessboard stands (country.ts builds it): the board's frame, what ground is free, the lines of the hedges and
 * the courses of the brooks, which way each mill looks. No three.js, no picture: the tests read the same plan the scene is built from.
 *
 * Everything is worked out from the ground, the road and the board as they are when the scene is built, so a change of the land moves
 * what stands on it.
 */
import { resolveMark } from '../plan';
import type { TrackRuntimeImpl } from '../runtime';
import type { CountryDef, Mark } from '../types';

export type Board = CountryDef['board'];

/** World x, z of a place on the board, given in squares. */
export function boardXZ(b: Board, file: number, rank: number): [number, number] {
  const u = b.u0 + file * b.square;
  const v = b.v0 + rank * b.square;
  return [u * b.ux + v * b.vx, u * b.uz + v * b.vz];
}
/** The file and the rank of a place in the world. */
export function boardAt(b: Board, x: number, z: number): [number, number] {
  return [(x * b.ux + z * b.uz - b.u0) / b.square, (x * b.vx + z * b.vz - b.v0) / b.square];
}
/** Is the square a place is on a white one? (A red one's things are red, and the mirror image of the white one's.) */
export function isWhite(file: number, rank: number): boolean {
  return ((Math.floor(file) + Math.floor(rank)) & 1) === 0;
}
/** The world yaw (0: north, + toward +x) of a direction on the board, in degrees from the way the files count up, + toward the ranks. */
export function boardYaw(b: Board, deg: number): number {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  return Math.atan2(b.ux * c + b.vx * s, b.uz * c + b.vz * s);
}

export type Taken = (x: number, z: number, margin: number) => boolean;

/** The ground of the country: how far from the road a place is, how high it is, whether anything may stand there. */
export class Land {
  readonly board: Board;
  private readonly x0: number;
  private readonly z0: number;
  private readonly nx: number;
  private readonly nz: number;
  private readonly far: Float32Array;
  private readonly cell = 32;
  constructor(
    readonly rt: TrackRuntimeImpl,
    readonly def: CountryDef,
    /** What the scene's other builders have taken (stands, pits, boards). */
    readonly taken: Taken = () => false,
  ) {
    this.board = def.board;
    rt.ensureField();
    const b = rt.bounds;
    const pad = def.reach + 200;
    const C = this.cell;
    this.x0 = b.minX - pad;
    this.z0 = b.minZ - pad;
    this.nx = Math.ceil((b.maxX - b.minX + 2 * pad) / C) + 1;
    this.nz = Math.ceil((b.maxZ - b.minZ + 2 * pad) / C) + 1;
    this.far = new Float32Array(this.nx * this.nz);
    const pts: number[] = [];
    const step = Math.max(1, Math.round(14 / rt.spacing));
    for (let i = 0; i < rt.count; i += step) pts.push(rt.X[i], rt.Z[i]);
    for (let j = 0; j < this.nz; j++) {
      for (let i = 0; i < this.nx; i++) {
        const x = this.x0 + i * C;
        const z = this.z0 + j * C;
        let best = Infinity;
        for (let k = 0; k < pts.length; k += 2) {
          const dx = pts[k] - x;
          const dz = pts[k + 1] - z;
          const d = dx * dx + dz * dz;
          if (d < best) best = d;
        }
        this.far[j * this.nx + i] = Math.sqrt(best);
      }
    }
  }
  /** Metres to the centre line, to within a dozen or so (a coarse grid; beyond it, a large number). */
  dist(x: number, z: number): number {
    const i = Math.round((x - this.x0) / this.cell);
    const j = Math.round((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return 1e6;
    return this.far[j * this.nx + i];
  }
  /** Metres beyond the road's own ground (its run-offs, its barriers, the strip its mesh lays beyond them). Below 0: on it. */
  beyond(x: number, z: number): number {
    const d = this.dist(x, z);
    return d > this.rt.maxWall + 90 ? d - this.rt.maxWall - 40 : this.rt.stripMargin(x, z);
  }
  /** The ground's height. */
  y(x: number, z: number): number {
    return this.dist(x, z) > this.rt.maxWall + 60 ? this.rt.fieldHeight(x, z) : this.rt.heightFast(x, z);
  }
  /** Is a place in ground left to others? (`grow`: squares to grow it by.) */
  kept(x: number, z: number, grow = 0): boolean {
    const [f, r] = boardAt(this.board, x, z);
    return (this.def.keep ?? []).some((k) => f > k.files[0] - grow && f < k.files[1] + grow && r > k.ranks[0] - grow && r < k.ranks[1] + grow);
  }
  /** Is it the lake, or its wet shore? */
  wet(x: number, z: number): boolean {
    const lake = this.rt.def.terrain.lake;
    if (!lake) return false;
    if (Math.hypot(x - lake.x, z - lake.z) > Math.max(lake.rx, lake.rz) * 2) return false;
    return this.y(x, z) < lake.level + 0.7;
  }
  /** May something `r` metres round stand here, `clear` metres beyond the road's own ground? (`inKept`: also in the ground left to others.) */
  free(x: number, z: number, r: number, clear: number, inKept = false): boolean {
    return this.beyond(x, z) >= clear + r && !(!inKept && this.kept(x, z, r / this.board.square)) && !this.wet(x, z) && !this.taken(x, z, r);
  }
  mark(m: Mark): number {
    return resolveMark(this.rt.plan.marks, this.rt.length, m);
  }
  /** The files and the ranks the country covers. */
  extent(): { files: [number, number]; ranks: [number, number] } {
    let f0 = Infinity;
    let f1 = -Infinity;
    let r0 = Infinity;
    let r1 = -Infinity;
    for (let i = 0; i < this.rt.count; i += 8) {
      const [f, r] = boardAt(this.board, this.rt.X[i], this.rt.Z[i]);
      f0 = Math.min(f0, f);
      f1 = Math.max(f1, f);
      r0 = Math.min(r0, r);
      r1 = Math.max(r1, r);
    }
    const k = this.def.reach / this.board.square;
    return { files: [f0 - k, f1 + k], ranks: [r0 - k, r1 + k] };
  }
}

// ── the brooks ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Water {
  x: number;
  z: number;
  /** The water's level. */
  y: number;
  /** Metres from the start of the course. */
  s: number;
}
/** How a course of water begins or ends: at a head of stone, where the road's ground takes it; or out of sight. */
export interface Course {
  pts: Water[];
  heads: [boolean, boolean];
  /** The rank it runs along, or for a beck its file. */
  rank?: number;
  file?: number;
}

/** Metres between the points of a course near the road and far off. */
const WATER_STEP = 5;
const WATER_FAR = 26;
/** Metres the water lies over the highest ground under it (a brook in a channel of the land lies in the channel). */
const WATER_LIFT = 0.07;
/** Metres of open ground between the road's own and the bank of a brook. */
export const BROOK_CLEAR = 2.2;

export function planBrooks(land: Land): Course[] {
  const { def, board: b } = land;
  const half = def.brooks.width / 2;
  const ext = land.extent();
  const out: Course[] = [];
  const S = b.square;
  /** A line on the board as places a step apart, cut where it may not run, each run a course. */
  const lay = (place: (t: number) => [number, number], t0: number, t1: number, id: { rank?: number; file?: number }, inKept: (t: number) => boolean = () => false, clear = BROOK_CLEAR, step = WATER_STEP): void => {
    const n = Math.floor((t1 - t0) / step);
    let run: { x: number; z: number; d: number }[] = [];
    let head0 = false;
    const flush = (head1: boolean): void => {
      if ((run.length - 1) * step > (id.rank === undefined ? 1.5 : 30)) out.push({ ...course(land, run, half), heads: [head0, head1], ...id });
      run = [];
    };
    for (let i = 0; i <= n; i++) {
      const [x, z] = place(t0 + i * step);
      const d = land.dist(x, z);
      const ok = d < def.reach && land.free(x, z, half, clear, inKept(t0 + i * step));
      if (ok) {
        if (!run.length) head0 = i > 0 && d < 400;
        run.push({ x, z, d });
      } else flush(d < 400);
    }
    flush(false);
  };
  for (let r = Math.ceil(ext.ranks[0]); r <= ext.ranks[1]; r++) {
    const t0 = ext.files[0] * S;
    const t1 = ext.files[1] * S;
    const n = Math.floor((t1 - t0) / WATER_STEP);
    // how far the brook has to move over where the road lies on its line
    const move = new Float32Array(n + 1);
    for (const bs of def.brooks.beside ?? []) {
      if (bs.rank !== r) continue;
      for (let i = 0; i <= n; i++) {
        const f = (t0 + i * WATER_STEP) / S;
        if (f < bs.files[0] || f > bs.files[1]) continue;
        let k = 0;
        for (; k < 80; k += 1) {
          const [x, z] = boardXZ(b, f, r + (bs.side * k) / S);
          if (land.beyond(x, z) >= half + BROOK_CLEAR + 1.6) break;
        }
        if (k < 80) move[i] = Math.max(k, 0.01) * bs.side;
      }
    }
    const eased = ease(move, Math.round(40 / WATER_STEP));
    lay(
      (t) => {
        const i = Math.min(n, Math.max(0, Math.round((t - t0) / WATER_STEP)));
        const f = t / S;
        // a brook is a line on the board and not a ruled one
        const bend = 1.5 * Math.sin(t * 0.021 + r * 2.1) + 0.8 * Math.sin(t * 0.057 + r * 4.7);
        const sgn = eased[i] < 0 ? -1 : 1;
        const off = Math.abs(eased[i]) > 0.5 ? eased[i] + sgn * Math.abs(bend) : bend;
        return boardXZ(b, f, r + off / S);
      },
      t0,
      t1,
      { rank: r },
      // (beside the road it runs at the edge of whatever stands there)
      (t) => (def.brooks.beside ?? []).some((bs) => bs.rank === r && t / S >= bs.files[0] && t / S <= bs.files[1]),
    );
  }
  for (const bk of def.brooks.becks ?? []) {
    // (from the middle of the one water to the middle of the other, wherever that has moved to)
    const end = (rank: number): number => {
      const [px, pz] = boardXZ(b, bk.file, rank);
      let best = Infinity;
      let v = rank;
      for (const c of out) {
        if (c.rank !== rank) continue;
        for (const p of c.pts) {
          const d = Math.hypot(p.x - px, p.z - pz);
          if (d < best) {
            best = d;
            v = boardAt(b, p.x, p.z)[1];
          }
        }
      }
      return best < 90 ? v : rank;
    };
    const a = end(bk.ranks[0]) * S;
    const z = end(bk.ranks[1]) * S;
    lay((t) => boardXZ(b, bk.file + (1.2 * Math.sin(t * 0.05)) / S, t / S), a + half * 0.8, z - half * 0.8, { file: bk.file }, undefined, -half + 0.4, 2);
  }
  return out;
}

/** The farthest any place near by asks for, eased over `w` steps each way. */
function ease(a: Float32Array, w: number): Float32Array {
  const n = a.length;
  const top = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k++) if (Math.abs(a[k]) > Math.abs(top[i])) top[i] = a[k];
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = i - w; k <= i + w; k++) sum += top[Math.min(n - 1, Math.max(0, k))];
    out[i] = sum / (2 * w + 1);
  }
  return out;
}

function course(land: Land, run: { x: number; z: number; d: number }[], half: number): { pts: Water[] } {
  const n = run.length;
  const lev = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = run[Math.max(0, i - 1)];
    const b = run[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = (b.z - a.z) / l;
    const nz = -(b.x - a.x) / l;
    let top = -Infinity;
    for (const k of [-1, -0.5, 0, 0.5, 1]) top = Math.max(top, land.y(run[i].x + nx * half * k, run[i].z + nz * half * k));
    // (far off the ground is drawn in cells of thirty metres: the water stands a little clear of it)
    lev[i] = top + WATER_LIFT + Math.min(0.5, Math.max(0, run[i].d - 200) * 0.0012);
  }
  // level across a few paces, never under the ground (and where the ground falls it falls with it)
  const w = 3;
  const pts: Water[] = [];
  let s = 0;
  let next = 0;
  for (let i = 0; i < n; i++) {
    if (i) s += Math.hypot(run[i].x - run[i - 1].x, run[i].z - run[i - 1].z);
    let sum = 0;
    let m = 0;
    for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k++) {
      sum += lev[k];
      m++;
    }
    if (i < next && i !== n - 1) continue;
    pts.push({ x: run[i].x, z: run[i].z, y: Math.min(Math.max(sum / m, lev[i]), lev[i] + 0.3), s });
    next = i + (run[i].d < 60 ? 1 : run[i].d < 150 ? 2 : run[i].d < 400 ? 4 : Math.round(WATER_FAR / WATER_STEP));
  }
  return { pts };
}

/** Metres from a place to the nearest water of the brooks, exact within `cell` metres of one and large elsewhere: a hash of their points. */
export class WaterNear {
  private readonly cells = new Map<number, number[]>();
  private readonly size = 40;
  constructor(readonly courses: Course[]) {
    courses.forEach((c, ci) => {
      for (let i = 0; i + 1 < c.pts.length; i++) {
        const a = c.pts[i];
        const b = c.pts[i + 1];
        for (const k of this.keys(Math.min(a.x, b.x) - 14, Math.min(a.z, b.z) - 14, Math.max(a.x, b.x) + 14, Math.max(a.z, b.z) + 14)) {
          const l = this.cells.get(k);
          if (l) l.push(ci, i);
          else this.cells.set(k, [ci, i]);
        }
      }
    });
  }
  private keys(x0: number, z0: number, x1: number, z1: number): number[] {
    const out: number[] = [];
    for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++) out.push((i + 4096) * 8192 + (j + 4096));
    return out;
  }
  dist(x: number, z: number): number {
    const l = this.cells.get((Math.floor(x / this.size) + 4096) * 8192 + (Math.floor(z / this.size) + 4096));
    if (!l) return 1e6;
    let best = 1e6;
    for (let k = 0; k < l.length; k += 2) {
      const a = this.courses[l[k]].pts[l[k + 1]];
      const b = this.courses[l[k]].pts[l[k + 1] + 1];
      const ex = b.x - a.x;
      const ez = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
      best = Math.min(best, Math.hypot(x - a.x - ex * t, z - a.z - ez * t));
    }
    return best;
  }
}

// ── the mills ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The tallest thing on the board: the hub over the ground, a sail's length, the radius of the foot (m). */
export const MILL = { hub: 30, sail: 19, foot: 6 } as const;
/** From the road's barrier to a mill's foot: its whole height and half as much again (m). */
export const MILL_CLEAR = (MILL.hub + MILL.sail) * 1.5;

export interface MillPlace {
  x: number;
  z: number;
  y: number;
  /** Where its sails look (rad, world yaw). */
  yaw: number;
  white: boolean;
}

/** A driver sees a mill who has it within this of straight ahead (rad), no farther than this (m). */
export const SEE = { cone: 0.62, far: 1100 } as const;

/**
 * Who sees a place from the road, going the way of the race: calls back with the way from the place to them (unit) and how much it
 * counts (more the nearer they are and the straighter ahead they have it).
 */
export function watchers(rt: TrackRuntimeImpl, x: number, z: number, each: (dx: number, dz: number, w: number, d: number, i: number) => void): void {
  const step = Math.max(1, Math.round(10 / rt.spacing));
  for (let i = 0; i < rt.count; i += step) {
    const dx = rt.X[i] - x;
    const dz = rt.Z[i] - z;
    const d = Math.hypot(dx, dz);
    if (d > SEE.far || d < 1) continue;
    const c = -(dx * rt.HTX[i] + dz * rt.HTZ[i]) / d;
    if (c < Math.cos(SEE.cone)) continue;
    each(dx / d, dz / d, (c - Math.cos(SEE.cone) + 0.1) * Math.min(1, 260 / d), d, i);
  }
}

export function planMills(land: Land): MillPlace[] {
  const out: MillPlace[] = [];
  for (const [f, r] of land.def.mills) {
    const [x, z] = boardXZ(land.board, f, r);
    // it looks to where it is looked at from
    let sx = 0;
    let sz = 0;
    watchers(land.rt, x, z, (dx, dz, w) => {
      sx += dx * w;
      sz += dz * w;
    });
    const yaw = sx || sz ? Math.atan2(sx, sz) : 0;
    let y = Infinity;
    for (let k = 0; k < 8; k++) y = Math.min(y, land.y(x + Math.sin((k * Math.PI) / 4) * MILL.foot, z + Math.cos((k * Math.PI) / 4) * MILL.foot));
    out.push({ x, z, y, yaw, white: isWhite(f, r) });
  }
  return out;
}

// ── the farms ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A farmstead's yard is a disc this large (m): nothing else of the country stands in it. */
export const FARM_R = 27;

export interface FarmPlace {
  x: number;
  z: number;
  yaw: number;
  white: boolean;
}
export function planFarms(land: Land): FarmPlace[] {
  return land.def.farms.map((f) => {
    const [x, z] = boardXZ(land.board, f.at[0], f.at[1]);
    return { x, z, yaw: boardYaw(land.board, f.yaw), white: isWhite(f.at[0], f.at[1]) };
  });
}

// ── the hedges ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface HedgePoint {
  x: number;
  z: number;
  y: number;
  /** Metres to the road, about. */
  d: number;
  /** Metres along the line. */
  t: number;
}
export interface Hedge {
  file: number;
  pts: HedgePoint[];
  /** Why it starts and stops: the road's own ground, a brook, or nothing worth marking. */
  ends: ['road' | 'water' | 'open', 'road' | 'water' | 'open'];
}
/** Metres from the middle of a hedge to the road's own ground. */
export const HEDGE_CLEAR = 2;
const HEDGE_STEP = 3;

export function planHedges(land: Land, water: WaterNear, farms: FarmPlace[], mills: MillPlace[], tier = 2): Hedge[] {
  const { def, board: b } = land;
  const S = b.square;
  const ext = land.extent();
  const out: Hedge[] = [];
  const wide = def.brooks.width / 2 + 2.6;
  for (let f = Math.ceil(ext.files[0]); f <= ext.files[1]; f++) {
    let run: HedgePoint[] = [];
    let first: Hedge['ends'][0] = 'open';
    let next = -Infinity;
    let held: HedgePoint | null = null;
    const flush = (why: Hedge['ends'][0]): void => {
      if (held && run.length && held.t > run[run.length - 1].t) run.push(held);
      if (run.length > 1 && run[run.length - 1].t - run[0].t > 9) out.push({ file: f, pts: run, ends: [first, why] });
      run = [];
      held = null;
      next = -Infinity;
    };
    let why: Hedge['ends'][0] = 'open';
    for (let t = ext.ranks[0] * S; t <= ext.ranks[1] * S; t += HEDGE_STEP) {
      const [x, z] = boardXZ(b, f, t / S);
      const d = land.dist(x, z);
      let stop: Hedge['ends'][0] | null = null;
      if (d > def.reach) stop = 'open';
      else if (land.beyond(x, z) < HEDGE_CLEAR) stop = 'road';
      else if (water.dist(x, z) < wide) stop = 'water';
      else if (land.kept(x, z, 0.02) || land.wet(x, z) || land.taken(x, z, 1.5)) stop = 'open';
      else if (farms.some((q) => Math.hypot(q.x - x, q.z - z) < FARM_R + 3) || mills.some((q) => Math.hypot(q.x - x, q.z - z) < MILL.foot + 5)) stop = 'open';
      if (stop) {
        if (run.length) flush(stop);
        why = stop;
        continue;
      }
      const p: HedgePoint = { x, z, y: land.y(x, z), d, t };
      if (!run.length) {
        first = why;
        next = -Infinity;
      }
      held = p;
      if (t >= next) {
        run.push(p);
        const far = tier === 0 ? 0.6 : 1;
        next = t + (d < 70 * far ? HEDGE_STEP : d < 150 * far ? 6 : d < 330 * far ? 12 : d < 700 ? 24 : 42) - 0.01;
      }
      why = 'open';
    }
    flush('open');
  }
  return out;
}

export interface Gate {
  x: number;
  z: number;
  y: number;
  /** Along the hedge (rad: the yaw of a frame whose x lies in the hedge). */
  yaw: number;
}
/** Half the gap a gate stands in (m). */
export const GATE_HALF = 2.2;

/** A gate in the middle of a square's side, wherever the hedge there is within `near` metres of the road: the hedge is cut in two for it. */
export function cutGates(land: Land, hedges: Hedge[], near: number): { hedges: Hedge[]; gates: Gate[] } {
  const S = land.board.square;
  const out: Hedge[] = [];
  const gates: Gate[] = [];
  for (const h of hedges) {
    let rest = h;
    for (let r = Math.floor(h.pts[0].t / S); r <= h.pts[h.pts.length - 1].t / S; r++) {
      const mid = (r + 0.5) * S;
      const p = rest.pts;
      if (mid - 9 < p[0].t || mid + 9 > p[p.length - 1].t) continue;
      const [x, z] = boardXZ(land.board, h.file, mid / S);
      const d = land.dist(x, z);
      if (d > near) continue;
      const at = (t: number): HedgePoint => {
        const [px, pz] = boardXZ(land.board, h.file, t / S);
        return { x: px, z: pz, y: land.y(px, pz), d, t };
      };
      out.push({ file: h.file, pts: [...p.filter((q) => q.t < mid - GATE_HALF - 0.5), at(mid - GATE_HALF)], ends: [rest.ends[0], 'open'] });
      rest = { file: h.file, pts: [at(mid + GATE_HALF), ...p.filter((q) => q.t > mid + GATE_HALF + 0.5)], ends: ['open', rest.ends[1]] };
      gates.push({ x, z, y: land.y(x, z), yaw: Math.atan2(-land.board.vz, land.board.vx) });
    }
    out.push(rest);
  }
  return { hedges: out, gates };
}

// ── what is left in the fields ──────────────────────────────────────────────────────────────────────────────────────────────────

export interface FieldThing {
  kind: 'bale' | 'stack' | 'scarecrow';
  x: number;
  z: number;
  y: number;
  /** Where its face looks: to the road (rad). */
  yaw: number;
  seed: number;
}

/**
 * What stands in the fields beside the road: round bales in loose rows on the white squares (hay), a stack or a scarecrow on the red
 * ones (they are sown). Each shows its face to the nearest stretch of road.
 */
export function planFields(land: Land, water: WaterNear, farms: FarmPlace[], mills: MillPlace[], hash: (n: number) => number, share: number): FieldThing[] {
  const out: FieldThing[] = [];
  const ext = land.extent();
  const b = land.board;
  const { rt } = land;
  const place = (kind: FieldThing['kind'], f: number, r: number, seed: number, spin: number): void => {
    const [x, z] = boardXZ(b, f, r);
    const size = kind === 'stack' ? 3 : 1.6;
    if (land.dist(x, z) > 200 || !land.free(x, z, size, 5) || water.dist(x, z) < 8) return;
    if (farms.some((q) => Math.hypot(q.x - x, q.z - z) < FARM_R + 6) || mills.some((q) => Math.hypot(q.x - x, q.z - z) < 16)) return;
    const i = rt.nearestSample(x, z);
    // (a little toward where the drivers come from)
    const yaw = Math.atan2(rt.X[i] - rt.HTX[i] * 34 - x, rt.Z[i] - rt.HTZ[i] * 34 - z) + spin;
    out.push({ kind, x, z, y: land.y(x, z), yaw, seed });
  };
  for (let f = Math.floor(ext.files[0]); f <= ext.files[1]; f++) {
    for (let r = Math.floor(ext.ranks[0]); r <= ext.ranks[1]; r++) {
      const [cx, cz] = boardXZ(b, f + 0.5, r + 0.5);
      if (land.dist(cx, cz) > 330) continue;
      const id = (f + 40) * 101 + (r + 40);
      const h = (n: number): number => hash(id * 37 + n);
      if (isWhite(f, r)) {
        const n = Math.round((6 + 6 * h(1)) * share);
        for (let k = 0; k < n; k++) place('bale', f + 0.12 + 0.76 * ((k * 0.382 + h(2)) % 1), r + 0.14 + 0.72 * h(10 + k), id * 64 + k, (h(40 + k) - 0.5) * 0.5);
      } else {
        for (let k = 0; k < 2; k++) place('scarecrow', f + 0.25 + 0.5 * h(3 + k), r + 0.2 + 0.6 * h(5 + k), id * 64 + k, (h(7 + k) - 0.5) * 0.5);
        if (h(8) < 0.6) place('stack', f + 0.2 + 0.6 * h(9), r + 0.2 + 0.6 * h(12), id * 64 + 9, 0);
      }
    }
  }
  return out;
}

// ── the trees ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Tree {
  species: 'poplar' | 'oak';
  x: number;
  z: number;
  /** Its height (m). */
  s: number;
  hue: number;
  tint: number;
  w: number;
}

/** Poplars and willows along the brooks, a standard oak here and there in the hedges, an orchard behind every farm; none close to `keepOff`. */
export function planTrees(land: Land, courses: Course[], hedges: Hedge[], farms: FarmPlace[], mills: MillPlace[], hash: (n: number) => number, keepOff: { x: number; z: number }[] = []): Tree[] {
  const out: Tree[] = [];
  const half = land.def.brooks.width / 2;
  const clear = (x: number, z: number, m: number): boolean =>
    land.free(x, z, m, 3) && !keepOff.some((q) => Math.hypot(q.x - x, q.z - z) < 17) && !farms.some((q) => Math.hypot(q.x - x, q.z - z) < FARM_R + 3) && !mills.some((q) => Math.hypot(q.x - x, q.z - z) < MILL.sail + 6);
  courses.forEach((c, ci) => {
    let last = 0;
    for (let i = 1; i + 1 < c.pts.length; i++) {
      const p = c.pts[i];
      const d = land.dist(p.x, p.z);
      const h = (n: number): number => hash(ci * 7919 + i * 31 + n);
      if (p.s - last < 11 + 7 * h(0) || d > 900) continue;
      last = p.s;
      // in rows of half a dozen, and then none: the water is to be seen
      if (Math.sin(p.s * 0.034 + ci * 2.7) < (d < 120 ? 0.35 : -0.1)) continue;
      const q = c.pts[i + 1];
      const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      const nx = (q.z - p.z) / l;
      const nz = -(q.x - p.x) / l;
      // on the bank that is farther from the road
      const side = land.beyond(p.x + nx * 8, p.z + nz * 8) >= land.beyond(p.x - nx * 8, p.z - nz * 8) ? 1 : -1;
      const off = side * (half + 2.6 + h(1) * 1.2);
      const x = p.x + nx * off;
      const z = p.z + nz * off;
      if (!clear(x, z, 1.5)) continue;
      if (h(2) < 0.74) out.push({ species: 'poplar', x, z, s: 15 + 7 * h(3), hue: 0.05 + 0.1 * h(4), tint: 0.92 + 0.2 * h(5), w: 0.8 + 0.2 * h(6) });
      // (a willow: low, broad, silver)
      else out.push({ species: 'oak', x, z, s: 7 + 2.5 * h(3), hue: 0.1, tint: 1.3 + 0.2 * h(5), w: 1.15 + 0.3 * h(6) });
    }
  });
  hedges.forEach((g, gi) => {
    let last = -60;
    for (let i = 1; i + 1 < g.pts.length; i++) {
      const p = g.pts[i];
      const h = (n: number): number => hash(gi * 6101 + i * 17 + n);
      if (p.d > 800 || p.d < 60 || p.t - last < 62 + 90 * h(0)) continue;
      if (!clear(p.x, p.z, 2)) continue;
      last = p.t;
      out.push({ species: 'oak', x: p.x, z: p.z, s: 9 + 5 * h(1), hue: (h(2) - 0.5) * 0.2, tint: 0.86 + 0.2 * h(3), w: 0.9 + 0.4 * h(4) });
    }
  });
  farms.forEach((f, fi) => {
    const m = f.white ? 1 : -1;
    const cs = Math.cos(f.yaw);
    const sn = Math.sin(f.yaw);
    for (let a = 0; a < 3; a++) {
      for (let b = 0; b < 4; b++) {
        const lx = (-12 + b * 7.5 + a * 1.6) * m;
        const lz = -32 - a * 7;
        const x = f.x + lx * cs + lz * sn;
        const z = f.z - lx * sn + lz * cs;
        const h = (n: number): number => hash(fi * 411 + a * 13 + b * 5 + n);
        if (land.free(x, z, 2, 3) && !mills.some((q) => Math.hypot(q.x - x, q.z - z) < MILL.sail + 4)) out.push({ species: 'oak', x, z, s: 4.6 + 1.2 * h(0), hue: 0.12, tint: 1.05 + 0.15 * h(1), w: 1.1 });
      }
    }
  });
  return out;
}

/** One side of the bridge by which the road goes over a beck: its middle, on the ground, and the way it faces (the road's own side). */
export interface Parapet {
  x: number;
  z: number;
  y: number;
  yaw: number;
  /** The end of it (its frame's x) that a driver comes to first. */
  first: 1 | -1;
}
/** Metres from the barrier's face to the middle of the parapet's wall. */
const PARAPET_GAP = 2.4;
export function planBridges(land: Land): Parapet[] {
  const { rt, def, board: b } = land;
  const out: Parapet[] = [];
  for (const bk of def.brooks.becks ?? []) {
    let last: number | null = null;
    // where the beck's line meets the centre line
    for (let i = 0; i <= rt.count; i++) {
      const [f, r] = boardAt(b, rt.X[i], rt.Z[i]);
      if (r < bk.ranks[0] || r > bk.ranks[1]) {
        last = null;
        continue;
      }
      const d = f - bk.file;
      if (last !== null && last < 0 !== d < 0) {
        const k = i % rt.count;
        for (const sgn of [1, -1] as const) {
          const w = (sgn > 0 ? rt.L : rt.R).wall[k] + PARAPET_GAP;
          const x = rt.X[k] + rt.HLX[k] * sgn * w;
          const z = rt.Z[k] + rt.HLZ[k] * sgn * w;
          // (it faces the road; its x is then along the road one way or the other)
          const yaw = Math.atan2(-rt.HLX[k] * sgn, -rt.HLZ[k] * sgn);
          const along = Math.cos(yaw) * rt.HTX[k] - Math.sin(yaw) * rt.HTZ[k];
          out.push({ x, z, y: land.y(x, z), yaw, first: along > 0 ? -1 : 1 });
        }
      }
      last = d;
    }
  }
  return out;
}
