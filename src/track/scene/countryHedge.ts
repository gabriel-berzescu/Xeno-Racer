/**
 * The hedges of a chessboard's country, and what is clipped at their ends (country.ts). A hedge stands on every line between two files.
 * It flowers white on the side that looks back down the files and red on the side that looks up them.
 *
 * Where a hedge stops at the road it ends in a clipped piece: a chess knight, or a bishop cut as a corkscrew. A knight is the one piece
 * of a chess set that is not its own mirror image. Every one of them looks to the right of the driver who comes to it (to the left, on
 * the lap in the glass), and every corkscrew winds as the stairs of the mills do.
 */
import { ShapeUtils, Vector2 } from 'three';
import type { TrackRuntimeImpl } from '../runtime';
import { type CountryBuf, Frame, KIND, type RGB, type Rig, type V3, hash, lin, mixed, scaled, solid, unit } from './countryKit';
import type { Hedge, HedgePoint, Land } from './countryPlan';

const HAWTHORN: RGB = lin(0x44602a);
const BEECH: RGB = lin(0x536a30);
const YEW: RGB = lin(0x2a4724);
const GATE: RGB = lin(0xe6e2d6);

/** The height of a hedge (m), and how much taller it stands far off (where nobody lays it, and a pixel is a metre). */
export const HEDGE_H = 1.9;

/** One hedge as a ribbon of leaf: `near` of the road with rounded shoulders, a plain one beyond. */
export function emitHedge(buf: CountryBuf, h: Hedge, nearTo: number, wantNear: boolean, seed: number): void {
  const n = h.pts.length;
  let prev: number[] | null = null;
  const height = (p: HedgePoint): number => {
    const wob = Math.sin(p.t * 0.043 + h.file * 2.3) * 0.14 + Math.sin(p.t * 0.17 + h.file) * 0.07;
    return HEDGE_H + wob + Math.min(1.1, Math.max(0, p.d - 160) * 0.0022);
  };
  for (let i = 0; i < n; i++) {
    const p = h.pts[i];
    const isNear = p.d < nearTo;
    const a = h.pts[Math.max(0, i - 1)];
    const b = h.pts[Math.min(n - 1, i + 1)];
    // (the two meshes share the ring where the one ends and the other begins)
    const here = isNear === wantNear || (i > 0 && a.d < nearTo === wantNear) || (i + 1 < n && b.d < nearTo === wantNear);
    if (!here) {
      prev = null;
      continue;
    }
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const tx = (b.x - a.x) / l;
    const tz = (b.z - a.z) / l;
    // across the hedge, toward the lower files
    const ax = -tz;
    const az = tx;
    const H = height(p);
    const j = (k: number): number => (wantNear ? (hash(seed + i * 11 + k + h.file * 977) - 0.5) * 0.22 : 0);
    // [across, up, how open to the sky]
    const w = 0.78;
    const ring: [number, number, number][] = wantNear
      ? [
          [-w, -0.5, 0.1],
          [-w - 0.18 + j(1), H * 0.5, 0.62],
          [-w + 0.12 + j(2), H * 0.93, 0.95],
          [j(3), H * 1.03, 1],
          [w - 0.12 + j(4), H * 0.93, 0.95],
          [w + 0.18 + j(5), H * 0.5, 0.62],
          [w, -0.5, 0.1],
        ]
      : [
          [-w, -1.2, 0.3],
          [-w * 0.9, H, 0.9],
          [w * 0.9, H, 0.9],
          [w, -1.2, 0.3],
        ];
    const mix = 0.5 + 0.5 * Math.sin(p.t * 0.011 + h.file * 1.7);
    const col = scaled(mixed(HAWTHORN, BEECH, mix), 0.92 + 0.16 * hash(seed + i * 3 + h.file * 31));
    const ids: number[] = [];
    const m = ring.length;
    for (let k = 0; k < m; k++) {
      const q0 = ring[Math.max(0, k - 1)];
      const q1 = ring[Math.min(m - 1, k + 1)];
      // out of the hedge: square to its outline
      let nx = -(q1[1] - q0[1]);
      let ny = q1[0] - q0[0];
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl;
      ny /= nl;
      const flower = k * 2 < m - 1 ? 2 : k * 2 > m - 1 ? 1 : 0;
      const rig: Rig = [KIND.leaf, 0.8, flower, ring[k][2]];
      ids.push(buf.v(p.x + ax * ring[k][0], p.y + ring[k][1], p.z + az * ring[k][0], ax * nx, ny, az * nx, col, rig));
    }
    if (prev && prev.length === ids.length) {
      for (let k = 0; k + 1 < m; k++) {
        buf.tri(prev[k], ids[k + 1], ids[k]);
        buf.tri(prev[k], prev[k + 1], ids[k + 1]);
      }
    }
    // its two ends are closed
    if (i === 0 || i === n - 1) {
      const s = i === 0 ? 1 : -1;
      const rig: Rig = [KIND.leaf, 0.8, 0, 0.6];
      const f = ring.map((q) => buf.v(p.x + ax * q[0], p.y + q[1], p.z + az * q[0], -tx * s, 0.1, -tz * s, col, rig));
      for (let k = 1; k + 1 < m; k++) {
        if (s > 0) buf.tri(f[0], f[k + 1], f[k]);
        else buf.tri(f[0], f[k], f[k + 1]);
      }
    }
    prev = ids;
  }
}

// ── the clipped pieces ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export type PieceKind = 'knight' | 'bishop';
export interface Piece {
  kind: PieceKind;
  x: number;
  y: number;
  z: number;
  /** A knight looks along +x of its frame: the frame's yaw. */
  yaw: number;
  /** The sample of the road it stands at, and the side of it (1 left, -1 right). */
  seg: number;
  side: 1 | -1;
}
/** The height of a clipped piece over the ground, and the ground it needs (m). */
export const PIECE = { knight: 7.8, bishop: 7.2, r: 2.5 } as const;

/** Which way a knight of the road's sample `i` looks: to the right of a driver who comes to it (rad: the frame's yaw). */
export function lookRight(rt: TrackRuntimeImpl, i: number): number {
  // the right of the road is minus its left; the knight looks along its frame's +x: (cos yaw, -sin yaw)
  return Math.atan2(rt.HLZ[i], -rt.HLX[i]);
}

/** A piece at every end of a hedge that the road made. */
export function planPieces(land: Land, hedges: Hedge[], blocked: (x: number, z: number, m: number) => boolean): Piece[] {
  const { rt } = land;
  const out: Piece[] = [];
  for (const h of hedges) {
    for (const e of [0, 1] as const) {
      const p = e === 0 ? h.pts[0] : h.pts[h.pts.length - 1];
      // (or a brook that runs beside the road: the piece stands on its far bank)
      if (h.ends[e] !== 'road' && !(h.ends[e] === 'water' && land.beyond(p.x, p.z) < 26)) continue;
      const q = e === 0 ? h.pts[1] : h.pts[h.pts.length - 2];
      const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      // back along the hedge until it is clear of the cameras' lines and of whatever else stands there
      for (let back = 1.6; back < 22; back += 2) {
        const x = p.x + ((q.x - p.x) / l) * back;
        const z = p.z + ((q.z - p.z) / l) * back;
        if (land.beyond(x, z) < PIECE.r + 0.4 || land.taken(x, z, PIECE.r) || land.kept(x, z, 0.02) || blocked(x, z, PIECE.r)) continue;
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 12)) break;
        const seg = rt.nearestSample(x, z);
        const d = (x - rt.X[seg]) * rt.HLX[seg] + (z - rt.Z[seg]) * rt.HLZ[seg];
        out.push({ kind: (Math.abs(h.file) & 3) === 2 ? 'bishop' : 'knight', x, z, y: land.y(x, z), yaw: lookRight(rt, seg), seg, side: d > 0 ? 1 : -1 });
        break;
      }
    }
  }
  return out;
}

/** The hedges cut back from the pieces at their ends: a piece stands clear, on its own foot. */
export function clearPieces(hedges: Hedge[], pieces: Piece[]): Hedge[] {
  const off = PIECE.r + 1.9;
  return hedges
    .map((h) => {
      const mine = pieces.filter((p) => h.pts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < off + 3));
      return mine.length ? { ...h, pts: h.pts.filter((q) => mine.every((p) => Math.hypot(q.x - p.x, q.z - p.z) > off)) } : h;
    })
    .filter((h) => h.pts.length > 1);
}

/** The outline of a knight, looking along +x: a horse's head on a foot, 1 high. */
const KNIGHT: [number, number][] = [
  [-0.31, 0], [0.31, 0], [0.31, 0.06], [0.245, 0.09], [0.245, 0.13], [0.185, 0.165], [0.165, 0.24], [0.18, 0.33], [0.16, 0.42], [0.105, 0.485], [0.085, 0.54],
  // the jaw, the chin, the nose, the face
  [0.14, 0.56], [0.21, 0.535], [0.285, 0.485], [0.35, 0.44], [0.415, 0.445], [0.46, 0.495], [0.46, 0.555], [0.42, 0.61], [0.35, 0.665], [0.275, 0.735], [0.215, 0.81], [0.185, 0.865],
  // the ear, pricked
  [0.175, 0.92], [0.17, 1.05], [0.065, 0.93], [0.015, 0.905],
  // the mane, clipped in scallops
  [-0.05, 0.9], [-0.085, 0.855], [-0.145, 0.845], [-0.165, 0.79], [-0.22, 0.765], [-0.225, 0.7], [-0.27, 0.66], [-0.255, 0.59], [-0.285, 0.54], [-0.255, 0.475], [-0.265, 0.42], [-0.215, 0.36],
  [-0.18, 0.27], [-0.185, 0.165], [-0.245, 0.13], [-0.245, 0.09], [-0.31, 0.06],
];

/** How far in from its outline a clipped thing is at its full thickness (in its own heights). */
const EDGE = 0.042;
/**
 * A flat outline clipped out of yew: rounded over its edge to `thick` metres (half its thickness). The mane is a second, thinner roll.
 */
function emitOutline(f: Frame, line: [number, number][], H: number, thick: number, col: RGB): void {
  // smooth the outline once (Chaikin), all but the tip of the ear: shears round things
  const pts: [number, number][] = [];
  const m0 = line.length;
  const tip = (p: [number, number]): boolean => p[1] > 1;
  for (let i = 0; i < m0; i++) {
    const a = line[i];
    const b = line[(i + 1) % m0];
    if (tip(a)) pts.push(a);
    else pts.push([a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22]);
    if (!tip(b)) pts.push([a[0] * 0.22 + b[0] * 0.78, a[1] * 0.22 + b[1] * 0.78]);
  }
  // (an ear is thin: less of it is edge)
  const inset = (p: [number, number]): number => (p[1] > 0.9 && p[0] > 0 ? 0.35 : 1);
  const m = pts.length;
  const nor = pts.map((_, i): [number, number] => {
    const a = pts[(i + m - 1) % m];
    const b = pts[(i + 1) % m];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [dy / l, -dx / l];
  });
  // three rolls inward: the edge, the shoulder, the flat
  const rolls: [number, number, number][] = [[0, 0, 1], [0.018, 0.62, 0.75], [EDGE, 1, 0.3]];
  const rig = (sky: number): Rig => [KIND.leaf, 0.25, 0, sky];
  const contour = pts.map((p, i) => new Vector2(p[0] - nor[i][0] * EDGE * inset(p), p[1] - nor[i][1] * EDGE * inset(p)));
  const faces = ShapeUtils.triangulateShape(contour, []);
  for (const side of [1, -1]) {
    const ids: number[][] = rolls.map(([inn, z, out]) =>
      pts.map((p, i) => {
        const y = (p[1] - nor[i][1] * inn * inset(p)) * H;
        const n = unit([nor[i][0] * out, nor[i][1] * out, side * Math.sqrt(Math.max(0.02, 1 - out * out))]);
        return f.vert([(p[0] - nor[i][0] * inn * inset(p)) * H, y - 0.3, side * z * thick], n, col, rig(0.45 + 0.55 * Math.min(1, p[1] * 1.3)));
      }),
    );
    for (let r = 0; r + 1 < rolls.length; r++) {
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m;
        const [a, b, c, d] = [ids[r][i], ids[r][j], ids[r + 1][j], ids[r + 1][i]];
        if (side > 0) {
          f.face(a, b, c);
          f.face(a, c, d);
        } else {
          f.face(a, c, b);
          f.face(a, d, c);
        }
      }
    }
    const last = ids[rolls.length - 1];
    for (const t of faces) {
      if (side > 0) f.face(last[t[0]], last[t[1]], last[t[2]]);
      else f.face(last[t[0]], last[t[2]], last[t[1]]);
    }
  }
}

/** A bishop: a cone cut as a corkscrew that climbs to the right, a ball on top. */
function emitCorkscrew(f: Frame, H: number, col: RGB, tier: number): void {
  const sides = tier === 0 ? 10 : 14;
  const N = tier === 0 ? 20 : 34;
  const turns = 3.5;
  const base = f.buf.count;
  const y0 = 0.5;
  const top = H - 0.9;
  const rad = (t: number, a: number): number => {
    const w = 0.5 + 0.5 * Math.cos(a - turns * Math.PI * 2 * t);
    return (1.9 * (1 - t) ** 0.85 + 0.16) * (0.5 + 0.5 * w ** 0.6);
  };
  const P = (t: number, a: number): V3 => {
    const r = rad(t, a);
    return [Math.sin(a) * r, y0 + (top - y0) * t, Math.cos(a) * r];
  };
  for (let j = 0; j <= N; j++) {
    for (let k = 0; k <= sides; k++) {
      const t = j / N;
      const a = (k / sides) * Math.PI * 2;
      const p = P(t, a);
      const da = P(t, a + 0.05);
      const db = P(t, a - 0.05);
      const ua = P(Math.min(1, t + 0.01), a);
      const ub = P(Math.max(0, t - 0.01), a);
      const e: V3 = [da[0] - db[0], da[1] - db[1], da[2] - db[2]];
      const u: V3 = [ua[0] - ub[0], ua[1] - ub[1], ua[2] - ub[2]];
      const n = unit([e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]]);
      const open = 0.5 + 0.5 * Math.cos(a - turns * Math.PI * 2 * t);
      f.vert(p, n, col, [KIND.leaf, 0.25, 0, 0.15 + 0.85 * open]);
    }
  }
  const row = sides + 1;
  for (let j = 0; j < N; j++) {
    for (let k = 0; k < sides; k++) {
      const a = base + j * row + k;
      f.face(a, a + 1, a + row + 1);
      f.face(a, a + row + 1, a + row);
    }
  }
  const ball: [number, number][] = [];
  for (let k = 0; k <= 6; k++) ball.push([Math.sin((k / 6) * Math.PI) * 0.62, top + 0.45 - Math.cos((k / 6) * Math.PI) * 0.62]);
  f.lathe(0, 0, ball, 10, col, [KIND.leaf, 0.25, 0, 1]);
  f.lathe(0, 0, [[2.1, -0.5], [2.15, 0.35], [1.9, 0.62], [0.2, 0.66]], 14, col, [KIND.leaf, 0.25, 0, 0.8]);
}

export function emitPiece(buf: CountryBuf, p: Piece, tier: number): void {
  const f = new Frame(buf, p.x, p.y, p.z, p.yaw);
  if (p.kind === 'knight') {
    emitOutline(f, KNIGHT, PIECE.knight, 0.8, YEW);
    f.box(0, -0.6, 0, 2.6, 1.05, 1.15, scaled(YEW, 0.9), [KIND.leaf, 0.25, 0, 0.75]);
  } else emitCorkscrew(f, PIECE.bishop, YEW, tier);
}

/** An egg of clipped box that sits on a wall, leaning the way of the drop, with a hedge-flower belt. */
export function emitEgg(buf: CountryBuf, x: number, y: number, z: number, yaw: number): void {
  const f = new Frame(buf, x, y, z, yaw);
  const STONE = lin(0x9a9384);
  // the wall: long, high, and narrow at the top ("such a narrow one that Alice quite wondered how he could keep his balance")
  const L = 11;
  for (const s of [1, -1]) {
    f.quad([-L * s, -0.8, 0.62 * s], [L * s, -0.8, 0.62 * s], [L * s, 3.1, 0.24 * s], [-L * s, 3.1, 0.24 * s], STONE, solid(1, 0.42));
    f.quad([L * s, -0.8, 0.62 * s], [L * s, -0.8, -0.62 * s], [L * s, 3.1, -0.24 * s], [L * s, 3.1, 0.24 * s], STONE, solid(1, 0.42));
  }
  f.box(0, 3.05, 0, L + 0.1, 0.28, 0.4, scaled(STONE, 1.15), solid(0.8));
  // the egg, tipped toward the drop (+x), a cravat round its middle
  const c = Math.cos(-0.2);
  const s = Math.sin(-0.2);
  const N = 12;
  const M = 16;
  const base = f.buf.count;
  const col = mixed(YEW, HAWTHORN, 0.45);
  for (let j = 0; j <= N; j++) {
    const t = (j / N) * Math.PI;
    const yy = -Math.cos(t);
    const r = Math.sin(t) * 1.72 * (1 - 0.13 * yy);
    for (let k = 0; k <= M; k++) {
      const a = (k / M) * Math.PI * 2;
      const px = Math.sin(a) * r;
      const pz = Math.cos(a) * r;
      const py = yy * 2.25 + 2.2;
      const n = unit([Math.sin(a) * Math.sin(t) * 1.3, yy + 0.05, Math.cos(a) * Math.sin(t) * 1.3]);
      const belt = j === 5 || j === 6;
      f.vert([px * c - py * s + 2.2, 3.3 + px * s + py * c, pz], [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]], belt ? lin(0xd9d2bb) : col, [KIND.leaf, 0.2, belt ? 2 : 0, 0.5 + 0.5 * (yy * 0.5 + 0.5)]);
    }
  }
  const row = M + 1;
  for (let j = 0; j < N; j++) {
    for (let k = 0; k < M; k++) {
      const a = base + j * row + k;
      if (j > 0) f.face(a, a + 1, a + row + 1);
      if (j < N - 1) f.face(a, a + row + 1, a + row);
    }
  }
}

/** A field gate across a gap in a hedge: five bars, and one brace that climbs from the hinge. */
export function emitGate(f: Frame, w: number): void {
  const rig = solid(0.3);
  for (const s of [-1, 1]) f.box(s * w, -0.4, 0, 0.13, 1.95, 0.13, GATE, rig);
  for (let i = 0; i < 5; i++) f.box(0, 0.22 + i * 0.25, 0, w - 0.1, 0.09, 0.04, GATE, rig);
  f.beam([-w + 0.15, 0.24, 0.05], [w - 0.2, 1.28, 0.05], 0.05, GATE, rig);
  f.box(-w + 0.3, 0.15, 0, 0.06, 1.4, 0.05, GATE, rig);
}
