/**
 * The farmsteads of a chessboard's country, and what the farmers leave in the fields (country.ts).
 *
 * There is one drawing of a farm. On a white square it is built as drawn, limewashed under thatch; on a red square its mirror image is
 * built, in red under pale thatch: the farm of people who came through the glass once and stayed. The drawing has no plane of symmetry
 * anywhere: a long roof that comes down lower at the back, a wing on one end only, a chimney twisted like barley sugar, a round tower
 * with a stripe that climbs, a stair on one gable. The two stand side by side, across a road or a hedge from each other, and in the
 * glass each turns into the other.
 */
import { type CountryBuf, Frame, KIND, type RGB, type Rig, type V3, WINDOW, hash, lin, mixed, scaled, solid } from './countryKit';
import type { FarmPlace, Land } from './countryPlan';

interface Livery {
  wall: RGB;
  roof: RGB;
  trim: RGB;
  wood: RGB;
}
const LIVERY: Record<'white' | 'red', Livery> = {
  white: { wall: lin(0xe6e0d0), roof: lin(0x7b6a4a), trim: lin(0x3d4a44), wood: lin(0x5a4532) },
  red: { wall: lin(0x9c3f30), roof: lin(0xa8a08c), trim: lin(0xe6e0d0), wood: lin(0x4a3a30) },
};
const STONE: RGB = lin(0x8f887a);
const GLASS: RGB = lin(0x191d22);
const STRAW: RGB = lin(0xc9a95a);
const LAMP: RGB = lin(0xffc070);
const THATCH: Rig = solid(0.9, 0.34);
const PLASTER: Rig = solid(0.7);

/** A ridged roof along x, from x0 to x1: front eave (z1, y1), ridge (zr, yr), back eave (z0, y0), `t` thick, over gables of wall. */
function ridgeHouse(f: Frame, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, zr: number, yr: number, L: Livery, hang = 0.55): void {
  const w = L.wall;
  // walls
  f.quad([x0, -1.2, z1], [x1, -1.2, z1], [x1, y1, z1], [x0, y1, z1], w, PLASTER);
  f.quad([x1, -1.2, z0], [x0, -1.2, z0], [x0, y0, z0], [x1, y0, z0], w, PLASTER);
  for (const [x, s] of [[x1, 1], [x0, -1]] as const) {
    const a: V3 = [x, -1.2, z1];
    const b: V3 = [x, -1.2, z0];
    const c: V3 = [x, y0, z0];
    const d: V3 = [x, yr, zr];
    const e: V3 = [x, y1, z1];
    if (s > 0) {
      f.quad(a, b, c, e, w, PLASTER);
      f.tri(e, c, d, w, PLASTER);
    } else {
      f.quad(b, a, e, c, w, PLASTER);
      f.tri(c, e, d, w, PLASTER);
    }
  }
  // roof: two slopes that overhang, with an edge as thick as thatch is
  const X0 = x0 - hang * 0.7;
  const X1 = x1 + hang * 0.7;
  const T = 0.38;
  const s1 = (yr - y1) / (z1 - zr);
  const s0 = (yr - y0) / (zr - z0);
  const E1: V3 = [0, y1 - s1 * hang, z1 + hang];
  const E0: V3 = [0, y0 - s0 * hang, z0 - hang];
  const up = T;
  const at = (x: number, p: V3, dy: number): V3 => [x, p[1] + dy, p[2]];
  const R: V3 = [0, yr, zr];
  const lite = scaled(L.roof, 1.1);
  f.quad(at(X0, E1, up), at(X1, E1, up), at(X1, R, up + 0.12), at(X0, R, up + 0.12), L.roof, THATCH, lite);
  f.quad(at(X1, E0, up), at(X0, E0, up), at(X0, R, up + 0.12), at(X1, R, up + 0.12), L.roof, THATCH, lite);
  const dark = scaled(L.roof, 0.6);
  f.quad(at(X0, E1, 0), at(X1, E1, 0), at(X1, E1, up), at(X0, E1, up), dark, PLASTER);
  f.quad(at(X1, E0, 0), at(X0, E0, 0), at(X0, E0, up), at(X1, E0, up), dark, PLASTER);
  f.quad(at(X1, E1, 0), at(X0, E1, 0), at(X0, R, 0), at(X1, R, 0), dark, PLASTER);
  f.quad(at(X0, E0, 0), at(X1, E0, 0), at(X1, R, 0), at(X0, R, 0), dark, PLASTER);
  for (const [x, s] of [[X1, 1], [X0, -1]] as const) {
    for (const [p, q] of [[E1, R], [R, E0]] as const) {
      const a = at(x, p, 0);
      const b = at(x, q, 0);
      const c = at(x, q, up + (q === R ? 0.12 : 0));
      const d = at(x, p, up + (p === R ? 0.12 : 0));
      if (s > 0) f.quad(a, b, c, d, dark, PLASTER);
      else f.quad(b, a, d, c, dark, PLASTER);
    }
  }
}

/** A window or a door on a wall that looks along +z or along +x. */
function opening(f: Frame, wallZ: number | null, wallX: number | null, c: number, y: number, w: number, h: number, L: Livery, rig: Rig, col: RGB, s = 1): void {
  const p = (a: number, yy: number, out: number): V3 => (wallZ !== null ? [c + a * s, yy, wallZ + out * s] : [wallX! + out * s, yy, c - a * s]);
  f.quad(p(-w - 0.13, y - 0.13, 0.05), p(w + 0.13, y - 0.13, 0.05), p(w + 0.13, y + h + 0.13, 0.05), p(-w - 0.13, y + h + 0.13, 0.05), L.trim, solid(0.2));
  f.quad(p(-w, y, 0.09), p(w, y, 0.09), p(w, y + h, 0.09), p(-w, y + h, 0.09), col, rig);
  if (rig === WINDOW) {
    // (glazing bars: a window at night is four small lights)
    f.quad(p(-0.05, y, 0.12), p(0.05, y, 0.12), p(0.05, y + h, 0.12), p(-0.05, y + h, 0.12), L.trim, solid(0.2));
    f.quad(p(-w, y + h * 0.55, 0.12), p(w, y + h * 0.55, 0.12), p(w, y + h * 0.55 + 0.09, 0.12), p(-w, y + h * 0.55 + 0.09, 0.12), L.trim, solid(0.2));
  }
}

/** The farmstead, its yard in front of it (+z). The house along x, its wing on the left end (+x is the right of one who looks at it). */
export function emitFarm(buf: CountryBuf, land: Land, p: FarmPlace, seed: number): void {
  const L = LIVERY[p.white ? 'white' : 'red'];
  const base = new Frame(buf, p.x, 0, p.z, p.yaw, !p.white);
  /** A frame at a place of the yard, on the ground there (the lowest corner of `r` metres round). */
  const ground = (x: number, z: number, yaw = 0, r = 0): Frame => {
    let y = Infinity;
    for (const [a, b] of r ? [[-r, -r], [r, -r], [r, r], [-r, r]] : [[0, 0]]) {
      const w = base.at([x + a, 0, z + b]);
      y = Math.min(y, land.y(w[0], w[2]));
    }
    return base.sub([x, y + (r ? 0.25 : 0), z], yaw);
  };
  const lit = (n: number): boolean => hash(seed * 101 + n) < 0.75;
  const window = (n: number): [Rig, RGB] => (lit(n) ? [WINDOW, GLASS] : [solid(0), GLASS]);

  // ── the house: 15 m long, its roof down to a man's height at the back ──
  const h = ground(-2, -9, 0, 6);
  ridgeHouse(h, -7.5, 7.5, -4.6, 3, 2.1, 3.7, 0.4, 7.7, L);
  opening(h, 3, null, 1.7, 0, 0.6, 2.15, L, solid(0.3), L.wood);
  [-6, -3.4, 4.2, 6.2].forEach((x, i) => opening(h, 3, null, x, 1.15, 0.62, 1.35, L, ...window(i)));
  opening(h, null, 7.5, 0.2, 4.4, 0.5, 1.1, L, ...window(5));
  opening(h, null, 7.5, -1.6, 1.1, 0.55, 1.3, L, ...window(6));
  opening(h, -4.6, null, -3, 0.8, 0.5, 0.9, L, ...window(7), -1);
  // a dormer, off the middle
  ridgeHouse(h.sub([-3.6, 3.6, 1.6]), -1.2, 1.2, -1.6, 1.3, 1.5, 1.5, -0.1, 2.75, L, 0.3);
  opening(h.sub([-3.6, 3.6, 1.6]), 1.3, null, 0, 0.35, 0.62, 1.05, L, ...window(8));
  // the chimney: a stack twisted like barley sugar, at the right end
  const c = h.sub([5.4, 5.2, 0.2]);
  c.box(0, 0, 0, 0.75, 2.6, 0.75, scaled(p.white ? lin(0xa4564a) : STONE, 1), solid(0.8, 0.24));
  const twist: [number, number][] = [];
  for (let i = 0; i <= 14; i++) twist.push([0.62, 2.6 + (i / 14) * 3.0]);
  c.lathe(0, 0, twist, 20, p.white ? lin(0xa4564a) : lin(0xd8cdb8), solid(0.3), { turn: 1.9, flutes: 4, depth: 0.24 });
  c.lathe(0, 0, [[0.62, 5.6], [0.85, 5.72], [0.85, 5.98], [0.5, 6.0], [0.5, 5.7]], 12, STONE, solid(0.4));
  // the wing: across the left end, a gable to the yard
  const g = ground(-11.4, -5.4, Math.PI / 2, 4);
  ridgeHouse(g, -5.4, 5.6, -2.7, 2.7, 3, 3, 0, 6.2, L);
  opening(g, null, -5.4, 0, 3.4, 0.5, 1.1, L, ...window(9), -1);
  opening(g, null, -5.4, 0, 0.9, 0.85, 1.5, L, ...window(10), -1);
  opening(g, 2.7, null, -1.5, 1, 0.6, 1.3, L, ...window(11));
  // the lamp over the door
  h.beam([2.7, 2.7, 3], [2.7, 2.8, 3.7], 0.05, L.wood, solid(0.2));
  h.lamp([2.7, 2.6, 3.7], 0.26, LAMP);

  // ── the barn: along the right of the yard, its door toward the back, a lean-to on its far side, a stair on its near gable ──
  const b = ground(14.2, 1.5, -Math.PI / 2, 5.5);
  ridgeHouse(b, -9, 9, -4, 4, 4.4, 4.4, 0, 9.4, L, 0.7);
  opening(b, 4, null, -3.6, 0, 1.9, 3.8, L, solid(0.6, 0), L.wood);
  b.beam([-5.4, 0.15, 4.14], [-1.9, 3.65, 4.14], 0.1, L.trim, solid(0.2));
  opening(b, 4, null, 4.6, 2.3, 0.5, 0.8, L, ...window(12));
  const lean = b.sub([2, 0, -4]);
  lean.quad([6.5, -1.2, -3.4], [-6.5, -1.2, -3.4], [-6.5, 2.1, -3.4], [6.5, 2.1, -3.4], L.wood, PLASTER);
  lean.quad([7, 1.95, -3.9], [-7, 1.95, -3.9], [-7, 4.3, 0.1], [7, 4.3, 0.1], L.roof, THATCH);
  for (const s of [1, -1]) {
    if (s > 0) lean.quad([6.5, -1.2, 0], [6.5, -1.2, -3.4], [6.5, 2.1, -3.4], [6.5, 4.1, 0], L.wood, PLASTER);
    else lean.quad([-6.5, -1.2, -3.4], [-6.5, -1.2, 0], [-6.5, 4.1, 0], [-6.5, 2.1, -3.4], L.wood, PLASTER);
  }
  for (let i = 0; i < 9; i++) b.box(9.45, -0.6, 3.2 - i * 0.55, 0.5, 0.6 + (i + 1) * 0.42, 0.28, STONE, solid(0.7));
  opening(b, null, 9, -1.9, 3.3, 0.55, 1.9, L, solid(0.3), L.wood);
  b.lamp([9.4, 5.6, -1.9], 0.24, LAMP);

  // ── the round tower: a stripe that climbs it as the stairs of the mills climb (or the other way, on a red square) ──
  const t = ground(4.4, -14, 0, 2);
  const R = 2.35;
  const top = 11.5;
  t.lathe(0, 0, [[R + 0.25, -1.4], [R + 0.2, 0.5], [R, 0.6], [R * 0.96, top], [R * 0.96 + 0.35, top + 0.2]], 16, L.wall, solid(0.6, 0.5));
  const cone: [number, number][] = [];
  for (let i = 0; i <= 6; i++) cone.push([(R + 0.55) * (1 - i / 6) ** 1.25, top + 0.1 + i * 0.75]);
  t.lathe(0, 0, cone, 16, L.roof, THATCH, { turn: 0.5, flutes: 8, depth: 0.1 });
  const N = 34;
  for (let i = 0; i < N; i++) {
    const a0 = 0.4 + (i / N) * Math.PI * 2 * 2;
    const a1 = 0.4 + ((i + 1) / N) * Math.PI * 2 * 2;
    const y0 = 0.7 + (i / N) * (top - 2.4);
    const y1 = 0.7 + ((i + 1) / N) * (top - 2.4);
    const r = R + 0.06;
    t.quad([Math.sin(a0) * r, y0, Math.cos(a0) * r], [Math.sin(a1) * r, y1, Math.cos(a1) * r], [Math.sin(a1) * r, y1 + 1.35, Math.cos(a1) * r], [Math.sin(a0) * r, y0 + 1.35, Math.cos(a0) * r], L.trim, solid(0.4));
  }
  opening(t.sub([0, 0, 0], 0.9), R + 0.06, null, 0, 8.6, 0.4, 0.8, L, ...window(13));

  // ── the yard: a low wall along its front with a gap for the gate off the middle, a stack, a row of hives ──
  const wall = (x0: number, z0: number, x1: number, z1: number): void => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 5));
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 - x0) * i) / n;
      const za = z0 + ((z1 - z0) * i) / n;
      const xb = x0 + ((x1 - x0) * (i + 1)) / n;
      const zb = z0 + ((z1 - z0) * (i + 1)) / n;
      const len = Math.hypot(xb - xa, zb - za);
      // (its middle on the ground, its foot well under it)
      ground((xa + xb) / 2, (za + zb) / 2, Math.atan2(-(zb - za), xb - xa)).box(0, -0.7, 0, len / 2 + 0.05, 1.75, 0.24, STONE, solid(1, 0.3), scaled(STONE, 1.2));
    }
  };
  wall(-15.5, 1.5, -15.5, 13);
  wall(-15.5, 13, 0.5, 13);
  wall(5, 13, 10, 13);
  for (const x of [0.5, 5]) {
    const post = ground(x, 13);
    post.box(0, -0.6, 0, 0.32, 2.4, 0.32, STONE, solid(0.8, 0.3));
    if (x === 0.5) post.lamp([0, 2.1, 0], 0.28, LAMP);
  }
  emitStack(ground(-9.5, 7), 1);
  for (let i = 0; i < 4; i++) emitHive(ground(-14.3, 3 + i * 2.1), i);
}

/** A stack of straw on a staddle, thatched with a rope that is wound up it one way. */
export function emitStack(f: Frame, k: number): void {
  const col = scaled(STRAW, 0.85);
  f.lathe(0, 0, [[1.7 * k, -0.6], [2.0 * k, 0.4 * k], [2.35 * k, 2.3 * k], [2.05 * k, 3.0 * k], [0.9 * k, 4.6 * k], [0.12, 5.3 * k]], 14, (j) => (j < 3 ? col : scaled(STRAW, 1.05)), solid(0.9, 0.3));
  const N = 26;
  const R = (y: number): number => (y < 2.3 ? 2.0 + ((y - 0.4) / 1.9) * 0.35 : y < 3 ? 2.35 - ((y - 2.3) / 0.7) * 0.3 : y < 4.6 ? 2.05 - ((y - 3) / 1.6) * 1.15 : 0.9 - ((y - 4.6) / 0.7) * 0.78);
  for (let i = 0; i < N; i++) {
    const at = (n: number): V3 => {
      const y = 1.2 + (n / N) * 3.8;
      const a = (n / N) * Math.PI * 2 * 1.75;
      return [Math.sin(a) * (R(y) + 0.09) * k, y * k, Math.cos(a) * (R(y) + 0.09) * k];
    };
    f.beam(at(i), at(i + 1), 0.11 * k, lin(0x7a3b2c), solid(0.2));
  }
}

/** A hive: a coil of straw, wound upward to the right. */
function emitHive(f: Frame, n: number): void {
  f.box(0, -0.4, 0, 0.5, 0.85, 0.4, lin(0x6b5238), solid(0.4));
  const rings: [number, number][] = [];
  for (let j = 0; j <= 6; j++) rings.push([0.42 * Math.cos((j / 6) * Math.PI * 0.5) ** 0.6 + 0.01, 0.45 + 0.72 * (j / 6)]);
  f.lathe(0, 0, rings, 9, scaled(STRAW, 0.9 + 0.1 * (n % 2)), solid(0.4, 0.12));
  f.quad([-0.09, 0.47, 0.44], [0.09, 0.47, 0.44], [0.09, 0.6, 0.43], [-0.09, 0.6, 0.43], [0.01, 0.01, 0.01], solid(0));
}

/**
 * A scarecrow: a coat on a pole with one arm flung up and the other down, a foot off the ground, as if it had been struck so in the
 * middle of a dance ("those are Anglo-Saxon attitudes"). The arm that is up is its right.
 */
export function emitScarecrow(f: Frame, coat: RGB, seed: number): void {
  const rig = solid(0.8);
  const wood = lin(0x5a4532);
  const tilt = 0.12 + 0.1 * hash(seed);
  f.beam([0, -0.4, 0], [tilt, 2.3, 0], 0.06, wood, rig);
  f.lathe(tilt * 0.6, 0, [[0.52, 0.75], [0.34, 1.35], [0.4, 1.95], [0.16, 2.12]], 8, coat, rig);
  // (it looks along +z, so its right hand is at +x of a left-handed look: at -x)
  f.beam([-0.3 + tilt, 1.95, 0], [-1.05, 2.75, 0.1], 0.13, coat, rig, 0.1);
  f.beam([0.3 + tilt, 1.9, 0], [1.05, 1.35, 0.05], 0.13, coat, rig, 0.1);
  f.lathe(tilt, 0, [[0.02, 2.12], [0.2, 2.25], [0.2, 2.45], [0.05, 2.58]], 7, STRAW, rig);
  f.lathe(tilt, 0, [[0.44, 2.5], [0.42, 2.54], [0.2, 2.56], [0.17, 2.95], [0.01, 2.97]], 9, lin(0x2a2622), rig);
}

/** A round bale lying on its side, its axis along z: the rim is here, the two faces (where the roll shows) are printed (countryPrint.ts). */
export function emitBale(f: Frame, r: number, w: number): void {
  const N = 14;
  const rig = solid(0.9);
  const base = f.buf.count;
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * Math.PI * 2;
    for (const z of [-w, w]) f.vert([Math.cos(a) * r, r * 0.96 + Math.sin(a) * r, z], [Math.cos(a), Math.sin(a), 0], mixed(STRAW, scaled(STRAW, 0.7), k % 2), rig);
  }
  for (let k = 0; k < N; k++) {
    const a = base + k * 2;
    f.face(a, a + 1, a + 3);
    f.face(a, a + 3, a + 2);
  }
}
/** The rig of a thing nobody needs to paint. */
export const PLAIN: Rig = [KIND.solid, 0, 0, 0];
