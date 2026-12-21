/**
 * A column of sandstone (headless): the needle of `MesaDef.needles`, and the stems of the hoodoos and balanced rocks.
 *
 * A column is rings round a plumb axis: at each height a section that is a block with rounded corners (sandstone parts along its
 * joints, which are upright and square to each other), as wide as a profile says, cut the way the stone is bedded: the hard beds
 * stand proud in ledges, the soft ones have weathered back under them (`bedRelief`: the world's own beds where the column stands
 * in its place, beds of its own for a shape that is set down in many places). Down its faces run the joints, and here and there a
 * scallop where a slab has come away.
 */
import { clamp, mulberry32, Noise2, smoothstep, TAU } from '../math';
import { bedRelief, keyed, type StoneBuf } from './mesaStone';

export interface SpireSpec {
  x: number;
  z: number;
  /** The ground at its foot (the column starts a little under it). */
  y: number;
  height: number;
  /** Half its width along its broad side, by height: keys [share of the height, metres]. */
  profile: readonly (readonly [number, number])[];
  /** Its narrow side over its broad one: up the column, and at its foot (default the same). */
  aspect: number;
  aspectFoot?: number;
  /** Which way its broad side runs on the map (radians from +x toward +z). */
  yaw: number;
  /** How square its section is: 2 is an ellipse, 4 a block with rounded corners. */
  square: number;
  seed: number;
  segs: number;
  rings: number;
  /** How far its beds stand proud at most (m). */
  relief: number;
  /** Its beds are the world's (it stands where it is built), or its own. */
  inPlace: boolean;
  /** How far its axis wanders from plumb on the way up (m; default 0), and how many joints run down it (default 4). */
  wander?: number;
  joints?: number;
  /**
   * How much of its taper is taken in steps (0..1, default 0): each of its four faces then goes up plumb, slab over slab, and
   * steps in where a slab ends, at heights of its own. And how far its top slants (m, default 0): a broken summit, not a point.
   */
  stairs?: number;
  slant?: number;
  /** x, z, r: no part of it is further than r from that point of the map. */
  within?: readonly [number, number, number];
  /** The ground under it, for the sand at its foot (default: level at `y`). */
  ground?: (x: number, z: number) => number;
}

interface Column {
  /** The axis at a height over the foot. */
  axis: (h: number, out: [number, number]) => [number, number];
  /** The radius toward `theta` at a height over the foot, and how open the stone lies there (1 .. 0 in a crack). */
  radius: (theta: number, h: number, out: [number, number]) => [number, number];
}

function column(s: SpireSpec): Column {
  const n1 = new Noise2(s.seed);
  const n2 = new Noise2(s.seed + 17);
  const rnd = mulberry32(s.seed ^ 0x51ed27);
  const joints = Array.from({ length: s.joints ?? 4 }, (_, i) => ({ a: ((i + 0.2 + 0.6 * rnd()) / (s.joints ?? 4)) * TAU, w: 0.06 + 0.07 * rnd(), d: 0.5 + 0.5 * rnd(), p: rnd() * 40 }));
  const H = s.height;
  const wander = s.wander ?? 0;
  const foot = s.aspectFoot ?? s.aspect;
  // the slabs of each face: where each ends (shares of the height: short ones low down, long ones higher) and how far it stands out
  const stairs = s.stairs ?? 0;
  const faces: { at: number[]; out: number[] }[] = [];
  for (let k = 0; k < 4 && stairs > 0; k++) {
    const at = [0];
    const out = [1];
    let v = 0.02 + 0.05 * rnd();
    while (v < 1) {
      at.push(v);
      out.push(0.86 + 0.26 * rnd());
      v += (0.03 + 0.1 * rnd()) * (0.55 + 1.3 * v);
    }
    faces.push({ at, out });
  }
  /** The half-width of face k at a share t of the height: the profile's where its slab began, until the slab ends. */
  const slabWidth = (k: number, t: number): number => {
    const f = faces[k];
    let i = 0;
    while (i + 1 < f.at.length && f.at[i + 1] <= t) i++;
    const w0 = keyed(s.profile, f.at[i]) * f.out[i];
    if (i + 1 >= f.at.length) return Math.min(w0, keyed(s.profile, t) * 1.15);
    // (the last half metre of a slab is the ledge it ends in)
    const edge = smoothstep(f.at[i + 1] - 0.35 / H, f.at[i + 1], t);
    return w0 + (keyed(s.profile, f.at[i + 1]) * f.out[i + 1] - w0) * edge;
  };
  const ax: [number, number] = [0, 0];
  const axis = (h: number, out: [number, number]): [number, number] => {
    const k = wander * smoothstep(0.08, 0.9, h / H);
    out[0] = s.x + k * n1.noise(h * 0.021 + 5.1, 3.3);
    out[1] = s.z + k * n1.noise(h * 0.021 + 5.1, 9.1);
    return out;
  };
  const radius = (theta: number, h: number, out: [number, number]): [number, number] => {
    const t = clamp(h / H, 0, 1);
    let W = Math.max(0.05, keyed(s.profile, t));
    const a = theta - s.yaw;
    if (stairs > 0) {
      // each face has its own slabs; a corner is between two faces
      let sum = 0;
      let wsum = 0;
      for (let k = 0; k < 4; k++) {
        const c = Math.max(0, Math.cos(a - (k * Math.PI) / 2));
        const w = c * c * c * c * c;
        if (w <= 0) continue;
        sum += w * slabWidth(k, t);
        wsum += w;
      }
      W += (Math.max(0.05, sum / wsum) - W) * stairs;
    }
    const asp = foot + (s.aspect - foot) * smoothstep(0.03, 0.14, t);
    const sec = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), s.square) + Math.pow(Math.abs(Math.sin(a)) / asp, s.square), 1 / s.square);
    let R = W * sec;
    const cx = Math.cos(theta);
    const cz = Math.sin(theta);
    // the weather's work at large: no two sides of it alike
    R *= 1 + 0.13 * n1.fbm(cx * 1.2 + h * 0.05, cz * 1.2 - h * 0.037, 3);
    // (a thin part of it is cut less deep than a thick one)
    const thin = Math.min(1, R / 3.2);
    let led: number;
    if (s.inPlace) {
      axis(h, ax);
      led = bedRelief(ax[0] + R * cx, s.y + h, ax[1] + R * cz);
    } else {
      // beds of its own: a thick one every few metres, thin ones within
      const b = 0.5 + 0.5 * n2.noise(h * 0.31 + 11.3, 4.4) + 0.2 * n1.noise(cx * 0.7 + 2.2, cz * 0.7 + h * 0.3);
      led = smoothstep(0.36, 0.46, b) + smoothstep(0.56, 0.66, b) - 1 + 0.25 * n2.noise(h * 2.3, 8.8);
    }
    R += s.relief * led * thin;
    // the joints: upright grooves, deeper here and shallower there on the way up
    let jd = 0;
    for (const j of joints) {
      let da = (theta - j.a) % TAU;
      if (da > Math.PI) da -= TAU;
      if (da < -Math.PI) da += TAU;
      jd += j.d * Math.exp(-(da * da) / (j.w * j.w)) * (0.55 + 0.45 * n2.noise(h * 0.07 + j.p, 1.3));
    }
    R -= 0.62 * thin * jd;
    // where a slab has come away
    const scallop = Math.max(0, n2.noise(cx * 2.1 + h * 0.11, cz * 2.1 + h * 0.07) - 0.34);
    R -= 1.3 * scallop * thin;
    out[0] = Math.max(R, 0.12);
    out[1] = clamp(1 - 0.4 * Math.max(0, -led) - 0.55 * Math.min(1, jd) - 0.7 * scallop, 0.2, 1);
    return out;
  };
  return { axis, radius };
}

/** The heights of the rings: one under the ground, then even to the top. */
function ringHeight(s: SpireSpec, j: number): number {
  return j === 0 ? -1.6 : (s.height * (j - 1)) / (s.rings - 1);
}

/** The column as a mesh: rings of `segs` vertices, closed over the top. */
export function emitSpire(b: StoneBuf, s: SpireSpec): void {
  const col = column(s);
  const base = b.n;
  const c: [number, number] = [0, 0];
  const r: [number, number] = [0, 0];
  const ground = s.ground;
  for (let j = 0; j <= s.rings; j++) {
    const h = ringHeight(s, j);
    col.axis(Math.max(0, h), c);
    for (let i = 0; i < s.segs; i++) {
      const th = (i / s.segs) * TAU;
      col.radius(th, Math.max(0, h), r);
      let x = c[0] + r[0] * Math.cos(th);
      let z = c[1] + r[0] * Math.sin(th);
      if (s.within) {
        const d = Math.hypot(x - s.within[0], z - s.within[1]);
        if (d > s.within[2]) {
          x = s.within[0] + ((x - s.within[0]) * s.within[2]) / d;
          z = s.within[1] + ((z - s.within[1]) * s.within[2]) / d;
        }
      }
      const y = s.y + h - (s.slant ?? 0) * (0.5 + 0.5 * Math.cos(th - s.yaw - 0.9)) * smoothstep(0.82, 1, h / s.height);
      const over = y - (ground ? ground(x, z) : s.y);
      b.v(x, y, z, r[1], 1 - smoothstep(0.15, 2.2, over));
    }
  }
  for (let j = 0; j < s.rings; j++) {
    for (let i = 0; i < s.segs; i++) {
      const p = base + j * s.segs + i;
      const q = base + j * s.segs + ((i + 1) % s.segs);
      // (theta runs from +x toward +z: seen from outside that is clockwise, so the quad goes up first)
      b.quad(p, p + s.segs, q + s.segs, q);
    }
  }
  col.axis(s.height, c);
  const apex = b.v(c[0], s.y + s.height + 0.25 - (s.slant ?? 0) * 0.5, c[1]);
  const top = base + s.rings * s.segs;
  for (let i = 0; i < s.segs; i++) b.tri(top + i, apex, top + ((i + 1) % s.segs));
}

/**
 * The column without its weather, a little slimmer: `segs` by `rings` of plain triangles that fit inside the mesh. What stands in
 * for it where its shadow is cast (mesa.ts). Positions (x, y, z) and indices.
 */
export function spireHull(s: SpireSpec, segs: number, rings: number, slim = 0.8): { pos: number[]; idx: number[] } {
  const pos: number[] = [];
  const idx: number[] = [];
  const foot = s.aspectFoot ?? s.aspect;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const W = Math.max(0.05, keyed(s.profile, t)) * slim;
    const asp = foot + (s.aspect - foot) * smoothstep(0.03, 0.14, t);
    for (let i = 0; i < segs; i++) {
      const th = (i / segs) * TAU;
      const a = th - s.yaw;
      const sec = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), s.square) + Math.pow(Math.abs(Math.sin(a)) / asp, s.square), 1 / s.square);
      pos.push(s.x + W * sec * Math.cos(th), s.y + s.height * t, s.z + W * sec * Math.sin(th));
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const p = j * segs + i;
      const q = j * segs + ((i + 1) % segs);
      idx.push(p, p + segs, q + segs, p, q + segs, q);
    }
  }
  return { pos, idx };
}

/** How wide the column is at a height over its foot: the least and the greatest radius round it (m). */
export function spireGirth(s: SpireSpec, h: number): [number, number] {
  const col = column(s);
  const r: [number, number] = [0, 0];
  let lo = Infinity;
  let hi = 0;
  for (let i = 0; i < 48; i++) {
    col.radius((i / 48) * TAU, h, r);
    lo = Math.min(lo, r[0]);
    hi = Math.max(hi, r[0]);
  }
  return [lo, hi];
}

// ── a needle ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * What a needle is, for one 88 m tall within 13 m of its axis (others are this, scaled): a foot of ledges and scree, a shaft that
 * narrows to a waist half way up and swells again where a hard bed runs through it, a neck, and a cap of harder rock over the neck.
 */
const NEEDLE: [number, number][] = [
  [0, 10.6],
  [0.02, 9.9],
  [0.05, 8.6],
  [0.09, 7.2],
  [0.18, 6.4],
  [0.33, 5.5],
  [0.47, 4.6],
  [0.56, 4.8],
  [0.68, 4.0],
  [0.79, 3.2],
  [0.86, 2.5],
  [0.9, 2.9],
  [0.95, 2.6],
  [1, 1.7],
];
/** A column grown onto a needle's side: a plain taper to a blunt top. */
const SPUR: [number, number][] = [
  [0, 1],
  [0.1, 0.82],
  [0.45, 0.66],
  [0.75, 0.5],
  [0.9, 0.42],
  [1, 0.3],
];

/** The columns of a needle (`MesaNeedleDef`): itself, then its spurs. `detail` scales how finely they are built. */
export function needleSpires(
  def: { x: number; z: number; height: number; radius: number; spurs?: { dx: number; dz: number; height: number; girth: number }[]; yaw?: number },
  ground: (x: number, z: number) => number,
  seed: number,
  detail: number,
): SpireSpec[] {
  const bearing = ((def.yaw ?? 0) * Math.PI) / 180;
  // (east of north on a map whose x runs west)
  const yaw = Math.atan2(Math.cos(bearing), -Math.sin(bearing));
  const y = ground(def.x, def.z);
  const k = def.radius / 13;
  const within: [number, number, number] = [def.x, def.z, def.radius - 0.15];
  const out: SpireSpec[] = [
    {
      x: def.x,
      z: def.z,
      y,
      height: def.height,
      profile: NEEDLE.map(([t, w]) => [t, w * k] as [number, number]),
      aspect: 0.7,
      aspectFoot: 0.9,
      yaw,
      square: 3.4,
      seed,
      segs: Math.round(60 * detail),
      rings: Math.round(150 * detail),
      relief: 0.36,
      inPlace: true,
      wander: 0.9,
      joints: 5,
      stairs: 0.85,
      slant: 3.2,
      within,
      ground,
    },
  ];
  (def.spurs ?? []).forEach((sp, i) => {
    const w = def.radius * sp.girth;
    out.push({
      x: def.x + sp.dx,
      z: def.z + sp.dz,
      y,
      height: def.height * sp.height,
      profile: SPUR.map(([t, v]) => [t, v * w] as [number, number]),
      aspect: 0.8,
      yaw: yaw + 0.5 + i * 1.3,
      square: 3,
      seed: seed + 101 * (i + 1),
      segs: Math.round(36 * detail),
      rings: Math.round(def.height * sp.height * 1.5 * detail),
      relief: 0.3,
      inPlace: true,
      wander: 0.5,
      joints: 3,
      stairs: 0.8,
      slant: 2,
      within,
      ground,
    });
  });
  return out;
}
