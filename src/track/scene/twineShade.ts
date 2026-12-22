/**
 * The shade of the Twine (headless: arrays only). The scheme is the old wood's of Halcyon Ring (giantsShade.ts says why): the crowns
 * are far above anything the sun's cascades hold, so the ground, the road and the cars take the wood's shadow from stand-in casters
 * slid down the sun's own ray to twenty metres above the ground, and the trees themselves, above that, carry a share of the sun for
 * every vertex. Two things are different here, because the point of these trees is the light between their two trunks:
 *
 *  - A ray is tested against the two trunks where they are at each height, not against a cylinder round both: it goes through the
 *    openings of the spiral, and one trunk of a pair shades the other.
 *  - The stand-ins of the trunks are ribbons that follow the spiral, turned broadside to the sun each time the light moves: the
 *    shadow on the road is a chain, with the light in its links.
 */
import { COIL, type Twin } from './twinePlace';

/** A vertex with this probe takes its light as it comes (the shadow maps shade it). */
export const NO_PROBE = -1;
/** The hand of the winding: +1 is a right-handed screw (see twineTree.ts). */
export const HAND = 1;

/** The texture the pads' stand-ins are cut with (sprayPixels) is this many texels square; the corner at the origin is solid (the trunks'). */
export const SPRAY = 128;

/** The shadow of a pad of leaves, as alpha: a ragged round with holes in it that the light comes through (headless). */
export function sprayPixels(noise: (x: number, y: number, px: number, py: number, seed: number) => number): Uint8Array {
  const out = new Uint8Array(SPRAY * SPRAY * 4).fill(255);
  for (let j = 0; j < SPRAY; j++) {
    for (let i = 0; i < SPRAY; i++) {
      const r = Math.hypot(i + 0.5 - SPRAY / 2, j + 0.5 - SPRAY / 2) / (SPRAY / 2);
      const n = noise(i / 9, j / 9, 16, 16, 31) * 0.55 + noise(i / 4, j / 4, 32, 32, 32) * 0.45;
      // (solid in the middle but for a hole here and there, and gone well before the edge of the square)
      out[(j * SPRAY + i) * 4 + 3] = i < 5 && j < 5 ? 255 : Math.min(255, Math.max(0, (n * 1.15 + 0.32 - 0.62 * Math.pow(Math.min(1.2, r), 2.4)) * 255));
    }
  }
  return out;
}
/** Light lost per metre of the way through a pad of foliage (as an optical depth). */
const PAD_DENSITY = 0.05;
const CELL = 24;
/** The sun's half width in the sky (radians), and how high over the road an arch is, more or less (m). */
const SUN_RADIUS = 0.00465;
const ARCH_UP = 28;

/** Where the two trunks of a tree are, metre by metre, and how thick. */
export class TwinShape {
  /** From -3 m up, `per` times a metre: the white trunk's axis x, z, the other's x, z (from the tree's own axis), the radius. */
  private readonly tab: Float32Array;
  private readonly n: number;
  private readonly per: number;
  /** First bough and the end of the trunks (m above the foot). */
  readonly first: number;
  readonly top: number;
  /** The cosine of the winding's slope from the vertical: a level cut through a trunk is an ellipse, this much narrower than long. */
  readonly cos: number;
  /** The furthest any part of the trunks is from the axis. */
  readonly reach: number;
  private readonly leanX: number;
  private readonly leanZ: number;

  constructor(readonly t: Twin) {
    const young = t.kind === 'young';
    const q = (t.seed % 1000) / 1000;
    const leanA = t.seed % 6.28;
    const lean = young ? 0.03 : 0.012 * q;
    this.leanX = Math.cos(leanA) * lean;
    this.leanZ = Math.sin(leanA) * lean;
    this.first = young ? t.h * 0.5 : t.h * (0.33 + 0.07 * q);
    this.top = t.h * 0.94;
    this.cos = Math.cos(Math.atan((2 * Math.PI * COIL * t.r) / t.pitch));
    // (once a metre is twenty-odd times a turn of an old tree; a sapling's turns are shorter)
    this.per = Math.max(1, Math.ceil(18 / t.pitch));
    this.n = (Math.ceil(t.h) + 5) * this.per;
    this.tab = new Float32Array(this.n * 5);
    let reach = 0;
    for (let i = 0; i < this.n; i++) {
      const h = i / this.per - 3;
      const r = this.radius(h);
      const a = this.coil(h);
      const th = this.angle(h);
      const [ax, az] = this.axis(h);
      const c = Math.cos(th) * a;
      const s = Math.sin(th) * a;
      this.tab.set([ax + c, az + s, ax - c, az - s, r], i * 5);
      if (h >= 0) reach = Math.max(reach, Math.hypot(ax, az) + a + r / this.cos);
    }
    this.reach = reach;
  }

  axis(h: number): [number, number] {
    const k = (Math.max(0, h) * Math.max(0, h)) / this.t.h;
    return [this.leanX * k, this.leanZ * k];
  }
  /** The radius of one trunk (no flare, no flutes): a slow taper, then a quick one to the tip. */
  radius(h: number): number {
    const u = Math.min(1, Math.max(0, h / this.t.h));
    const tip = Math.min(1, Math.max(0, (u - 0.72) / 0.22));
    return this.t.r * (1 - 0.42 * Math.pow(u, 1.1)) * (1 - 0.86 * tip * tip * (3 - 2 * tip));
  }
  /** How far each trunk's axis stands from the tree's: the feet are set apart, and the coils close up a little toward the crown. */
  coil(h: number): number {
    const u = Math.min(1, Math.max(0, h / this.t.h));
    return this.t.r * COIL * (1 - 0.5 * u) + this.t.r * 0.45 * Math.exp(-Math.max(0, h) / (1.6 * this.t.r));
  }
  /** The angle of the white trunk round the axis at a height. (x is east-negative and z north: with y up the frame is right-handed, and a right-handed screw is one whose angle from +x toward +z falls as it climbs.) */
  angle(h: number): number {
    const u = Math.max(0, h) / this.t.h;
    return this.t.phase - HAND * ((2 * Math.PI * h) / this.t.pitch) * (1 + 0.16 * u);
  }

  /** The white trunk's axis (k = 0) or the red one's (1) at a height, from the tree's foot. */
  at(k: number, h: number, out: { x: number; z: number; r: number }): void {
    const f = Math.min(this.n - 1.001, Math.max(0, (h + 3) * this.per));
    const i = Math.floor(f);
    const w = f - i;
    const o = i * 5;
    const T = this.tab;
    out.x = T[o + k * 2] * (1 - w) + T[o + 5 + k * 2] * w;
    out.z = T[o + k * 2 + 1] * (1 - w) + T[o + 6 + k * 2] * w;
    out.r = T[o + 4] * (1 - w) + T[o + 9] * w;
  }

  /** How near a point (from the foot of the tree) is to trunk `k`: under 1 it is inside it. */
  near(k: number, x: number, h: number, z: number): number {
    const f = (h + 3) * this.per;
    if (f < 0 || f >= this.n - 1.001) return 9;
    const i = Math.floor(f);
    const w = f - i;
    const o = i * 5;
    const T = this.tab;
    const cx = T[o + k * 2] * (1 - w) + T[o + 5 + k * 2] * w;
    const cz = T[o + k * 2 + 1] * (1 - w) + T[o + 6 + k * 2] * w;
    const r = T[o + 4] * (1 - w) + T[o + 9] * w;
    const dx = x - cx;
    const dz = z - cz;
    // along the way out from the axis, and square to it (where the slope of the trunk makes the level cut longer)
    const [ax, az] = this.axis(h);
    const ox = cx - ax;
    const oz = cz - az;
    const ol = Math.hypot(ox, oz) || 1;
    const dr = (dx * ox + dz * oz) / ol;
    const dt = ((dz * ox - dx * oz) / ol) * this.cos;
    return Math.hypot(dr, dt) / Math.max(0.05, r);
  }
}

/** A thing the sun is seen past and lit by: a chain of points with a radius (a limb, an arch's strand), for the casters only. */
export interface Strand {
  /** x, y, z, radius per point. */
  pts: number[];
}

export class TwineShade {
  readonly shapes: TwinShape[] = [];
  /** Pads of foliage: x, y, z, horizontal radius, vertical radius, tree. */
  pads: number[] = [];
  /** Probes: x, y, z, tree, trunk (0, 1; -1: not on one), its own pad (or -1). */
  probes: number[] = [];
  strands: Strand[] = [];
  private grid: Map<number, number[]> | null = null;
  private tgrid: Map<number, number[]> | null = null;
  private top = 0;

  addTree(s: TwinShape): number {
    this.grid = null;
    return this.shapes.push(s) - 1;
  }
  addPad(x: number, y: number, z: number, rh: number, rv: number, tree: number): number {
    this.grid = null;
    this.pads.push(x, y, z, rh, rv, tree);
    return this.pads.length / 6 - 1;
  }
  addProbe(x: number, y: number, z: number, tree: number, trunk: number, pad: number): number {
    this.probes.push(x, y, z, tree, trunk, pad);
    return this.probes.length / 6 - 1;
  }
  get probeCount(): number {
    return this.probes.length / 6;
  }

  private key(ix: number, iz: number): number {
    return ix * 73856093 + iz * 19349663;
  }

  private index(): void {
    const grid = new Map<number, number[]>();
    const tgrid = new Map<number, number[]>();
    const put = (m: Map<number, number[]>, x: number, z: number, r: number, i: number): void => {
      for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) {
        for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
          const k = this.key(ix, iz);
          const l = m.get(k);
          if (l) l.push(i);
          else m.set(k, [i]);
        }
      }
    };
    let top = 0;
    for (let i = 0; i < this.pads.length; i += 6) {
      put(grid, this.pads[i], this.pads[i + 2], this.pads[i + 3], i);
      top = Math.max(top, this.pads[i + 1] + this.pads[i + 4]);
    }
    this.shapes.forEach((s, i) => {
      put(tgrid, s.t.x, s.t.z, s.reach, i);
      top = Math.max(top, s.t.y + s.t.h);
    });
    this.grid = grid;
    this.tgrid = tgrid;
    this.top = top;
  }

  /** What of the sun a ray that passes tree `s` keeps: 0 where it meets a trunk, 1 where it goes by or through an opening. */
  private past(s: TwinShape, px: number, py: number, pz: number, sx: number, sy: number, sz: number, sh: number, tMax: number, own: number): number {
    const x = px - s.t.x;
    const y = py - s.t.y;
    const z = pz - s.t.z;
    // where the ray is inside the cylinder round both trunks
    const a = sh * sh;
    if (a < 1e-9) return 1;
    const b = x * sx + z * sz;
    const c = x * x + z * z - s.reach * s.reach;
    const disc = b * b - a * c;
    if (disc <= 0) return 1;
    const sq = Math.sqrt(disc);
    let t0 = Math.max(0, (-b - sq) / a);
    const t1 = Math.min(tMax, (-b + sq) / a, sy > 1e-4 ? (s.t.h - y) / sy : 1e9);
    if (t1 <= t0 || y + sy * t0 > s.t.h) return 1;
    const step = Math.max(0.45, s.t.r * 0.38);
    let least = 9;
    for (t0 += step * 0.5; t0 < t1; t0 += step) {
      const qx = x + sx * t0;
      const qy = y + sy * t0;
      const qz = z + sz * t0;
      for (let k = 0; k < 2; k++) {
        // (the trunk the ray starts from is not in its own way until the ray is clear of it)
        if (k === own && t0 < s.t.r * 2.3) continue;
        const d = s.near(k, qx, qy, qz);
        if (d < least) least = d;
      }
      if (least < 0.8) return 0;
    }
    const w = Math.min(1, Math.max(0, (least - 0.84) / 0.3));
    return w * w * (3 - 2 * w);
  }

  /** The share of the sun (unit vector toward it) seen from a point, past the trunks and through the pads. */
  seen(px: number, py: number, pz: number, sx: number, sy: number, sz: number, tree = -1, trunk = -1, self = -1): number {
    if (!this.grid) this.index();
    const grid = this.grid!;
    const tgrid = this.tgrid!;
    const pads = this.pads;
    const id = ++this.ray;
    if (this.stamp.length !== pads.length / 6) this.stamp = new Int32Array(pads.length / 6);
    if (this.tstamp.length !== this.shapes.length) this.tstamp = new Int32Array(this.shapes.length);
    const stamp = this.stamp;
    const tstamp = this.tstamp;
    const sh = Math.hypot(sx, sz);
    const tMax = Math.min(1000, sy > 1e-4 ? (this.top - py) / sy : 1000);
    if (tMax <= 0) return 1;
    let tau = 0;
    let open = 1;
    const steps = Math.max(1, Math.ceil((tMax * sh) / (CELL * 0.5)));
    let lastKey = NaN;
    for (let k = 0; k <= steps; k++) {
      const t = (tMax * k) / steps;
      const key = this.key(Math.floor((px + sx * t) / CELL), Math.floor((pz + sz * t) / CELL));
      if (key === lastKey) continue;
      lastKey = key;
      const tl = tgrid.get(key);
      if (tl) {
        for (let n = 0; n < tl.length; n++) {
          const i = tl[n];
          if (tstamp[i] === id) continue;
          tstamp[i] = id;
          open *= this.past(this.shapes[i], px, py, pz, sx, sy, sz, sh, tMax, i === tree ? trunk : -1);
          if (open < 0.01) return 0;
        }
      }
      const pl = grid.get(key);
      if (pl) {
        for (let n = 0; n < pl.length; n++) {
          const i = pl[n];
          if (stamp[i / 6] === id) continue;
          stamp[i / 6] = id;
          if (i === self * 6) continue;
          const rh = pads[i + 3];
          const f = rh / pads[i + 4];
          const ox = px - pads[i];
          const oy = (py - pads[i + 1]) * f;
          const oz = pz - pads[i + 2];
          const dy = sy * f;
          const a = sx * sx + dy * dy + sz * sz;
          const b = ox * sx + oy * dy + oz * sz;
          const c = ox * ox + oy * oy + oz * oz - rh * rh;
          const disc = b * b - a * c;
          if (disc <= 0) continue;
          const sq = Math.sqrt(disc);
          const t1 = Math.max(0, (-b - sq) / a);
          const t2 = (-b + sq) / a;
          if (t2 > t1) tau += (t2 - t1) * PAD_DENSITY;
        }
      }
      if (tau > 5) return 0;
    }
    return open * Math.exp(-tau);
  }
  private ray = 0;
  private stamp = new Int32Array(0);
  private tstamp = new Int32Array(0);

  /** The share of the sun at every probe. */
  solve(sx: number, sy: number, sz: number, out?: Float32Array): Float32Array {
    const n = this.probeCount;
    const res = out && out.length === n ? out : new Float32Array(n);
    const P = this.probes;
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      res[i] = this.seen(P[o], P[o + 1], P[o + 2], sx, sy, sz, P[o + 3], P[o + 4], P[o + 5]);
    }
    return res;
  }

  /** The number of vertices, the triangles and the holes of the stand-in casters: the same whatever the light (casterPositions). */
  casters(): { count: number; uv: Float32Array; idx: Uint32Array } {
    const uv: number[] = [];
    const idx: number[] = [];
    let n = 0;
    const ribbon = (nodes: number): void => {
      for (let i = 0; i < nodes; i++) {
        uv.push(1.5 / SPRAY, 1.5 / SPRAY, 1.5 / SPRAY, 1.5 / SPRAY);
        if (i > 0) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
        n += 2;
      }
    };
    for (const s of this.shapes) for (let k = 0; k < 2; k++) ribbon(ribbonNodes(s));
    for (const s of this.strands) ribbon(s.pts.length / 4);
    const P = this.pads;
    for (let i = 0; i < P.length; i += 6) {
      if (!casts(i)) continue;
      for (let k = 0; k < 4; k++) uv.push(k === 0 || k === 3 ? 0.05 : 0.95, k < 2 ? 0.05 : 0.95);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      n += 4;
    }
    return { count: n, uv: new Float32Array(uv), idx: new Uint32Array(idx) };
  }

  /** Where the stand-ins are for a sun (unit vector toward it), before they are slid down its ray: ribbons broadside to it, and a crooked square for each pad. */
  casterPositions(sx: number, sy: number, sz: number, out: Float32Array): void {
    let o = 0;
    // the sun is a disc: a shadow has no dark middle left where it is thrown further than its caster is wide by a couple of hundred times,
    // so what is `up` metres over the ground is taken to be that much thinner (under a low sun the tops of the trees cast nothing half a mile off)
    const thin = SUN_RADIUS / Math.max(0.05, sy);
    const umbra = (r: number, up: number): number => Math.max(0, r - thin * Math.max(0, up));
    const edge = (x: number, y: number, z: number, tx: number, ty: number, tz: number, r: number): void => {
      // square to the way of the ribbon and to the sun's ray
      let ex = ty * sz - tz * sy;
      let ey = tz * sx - tx * sz;
      let ez = tx * sy - ty * sx;
      const l = Math.hypot(ex, ey, ez);
      if (l < 1e-4) {
        ex = 1;
        ey = ez = 0;
      } else {
        ex /= l;
        ey /= l;
        ez /= l;
      }
      out[o++] = x - ex * r;
      out[o++] = y - ey * r;
      out[o++] = z - ez * r;
      out[o++] = x + ex * r;
      out[o++] = y + ey * r;
      out[o++] = z + ez * r;
    };
    const p = { x: 0, z: 0, r: 0 };
    const q = { x: 0, z: 0, r: 0 };
    for (const s of this.shapes) {
      const n = ribbonNodes(s);
      const dh = (s.top + 1) / (n - 1);
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < n; i++) {
          const h = -1 + dh * i;
          s.at(k, h - 0.5, p);
          s.at(k, h + 0.5, q);
          edge(s.t.x + (p.x + q.x) / 2, s.t.y + h, s.t.z + (p.z + q.z) / 2, q.x - p.x, 1, q.z - p.z, umbra(p.r, h));
        }
      }
    }
    for (const s of this.strands) {
      const n = s.pts.length / 4;
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1) * 4;
        const b = Math.min(n - 1, i + 1) * 4;
        edge(s.pts[i * 4], s.pts[i * 4 + 1], s.pts[i * 4 + 2], s.pts[b] - s.pts[a], s.pts[b + 1] - s.pts[a + 1], s.pts[b + 2] - s.pts[a + 2], umbra(s.pts[i * 4 + 3], ARCH_UP));
      }
    }
    const P = this.pads;
    for (let i = 0; i < P.length; i += 6) {
      if (!casts(i)) continue;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + i;
        const rh = umbra(P[i + 3], P[i + 5] < 0 ? ARCH_UP : P[i + 1] - this.shapes[P[i + 5]].t.y) * (0.95 + 0.4 * (((i + k * 7) * 0.7548777) % 1));
        out[o++] = P[i] + Math.cos(a) * rh;
        out[o++] = P[i + 1] + P[i + 4] * (k % 2 ? 0.25 : -0.25);
        out[o++] = P[i + 2] + Math.sin(a) * rh;
      }
    }
  }
}

/**
 * Two pads of foliage in five cast a shadow: broad leaves let a good deal of the light
 * through, and the road and the floor of the wood are dappled.
 */
function casts(i: number): boolean {
  return (i / 6) % 5 < 2;
}

/** Points along a trunk's stand-in: an eleventh of a turn apart near the road, a fifth of one or so deep in the wood. */
function ribbonNodes(s: TwinShape): number {
  return Math.max(4, Math.ceil((s.top + 1) / (s.t.pitch / (s.t.road < 60 ? 11 : 4.6))) + 1);
}
