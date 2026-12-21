/**
 * A natural arch across the road of a canyon circuit (`MesaDef.arch`; headless): the lowest cliff of the canyon's two walls, left
 * spanning the slot where the rest of it fell. Its back is level with the first bench of the walls it grows out of, its underside
 * is the curve a slab leaves when it comes away, and it is thinnest over the road.
 *
 * The mesh is sections across the span, one after another from inside one wall to inside the other: each a closed loop (a block
 * with rounded edges) from the underside to the back, cut by the world's beds on its two faces as the walls are.
 */
import { mulberry32, Noise2, smoothstep } from '../math';
import { resolveMark } from '../plan';
import type { TrackRuntimeImpl } from '../runtime';
import type { MesaArchDef } from '../types';
import { bedRelief, orientOutward, type StoneBuf } from './mesaStone';

export interface ArchSpec {
  /** The road's centre under the arch, and its elevation there. */
  x: number;
  z: number;
  roadY: number;
  /** The span's axis on the map (unit; toward the left of the road) and the axis through the arch (unit; along the lap). */
  ux: number;
  uz: number;
  wx: number;
  wz: number;
  /** The feet of the two walls along the span (m from the road's centre; left and right), and where each end of the rock is, inside its wall. */
  footL: number;
  footR: number;
  endL: number;
  endR: number;
  /** The middle of the opening along the span, and half its width where it springs. */
  mid: number;
  half: number;
  rise: number;
  cap: number;
  thick: number;
  clear: number;
  margin: number;
  seed: number;
}

/** Where the arch of a def stands: its axes, and the walls it grows out of (found in the ground). */
export function archSpec(rt: TrackRuntimeImpl, def: MesaArchDef, seed: number): ArchSpec {
  const s = resolveMark(rt.plan.marks, rt.length, def.at);
  const i = Math.round(s / rt.spacing) % rt.count;
  const sk = ((def.skew ?? 0) * Math.PI) / 180;
  const ux = rt.HLX[i] * Math.cos(sk) + rt.HTX[i] * Math.sin(sk);
  const uz = rt.HLZ[i] * Math.cos(sk) + rt.HTZ[i] * Math.sin(sk);
  const wx = rt.HTX[i] * Math.cos(sk) - rt.HLX[i] * Math.sin(sk);
  const wz = rt.HTZ[i] * Math.cos(sk) - rt.HLZ[i] * Math.sin(sk);
  const x = rt.X[i];
  const z = rt.Z[i];
  const roadY = rt.py[i];
  const top = roadY + def.rise + def.cap;
  const scan = (sgn: number): [number, number] => {
    let foot = 60;
    let end = 0;
    for (let d = 8; d < 90; d += 0.5) {
      const h = rt.heightFast(x + ux * d * sgn, z + uz * d * sgn);
      if (foot === 60 && h > roadY + 4) foot = d;
      if (h > top + 2) {
        end = d + 5;
        break;
      }
    }
    return [foot, Math.min(end || foot + 24, foot + 24)];
  };
  const [footL, endL] = scan(1);
  const [footR, endR] = scan(-1);
  return { x, z, roadY, ux, uz, wx, wz, footL, footR, endL, endR, mid: (footL - footR) / 2, half: (footL + footR) / 2 + 2, rise: def.rise, cap: def.cap, thick: def.thick, clear: def.clear ?? 14, margin: def.margin ?? 2, seed };
}

/** The underside over a point of the span (world y), as it is meant (the mesh's is this, a little rough, and never lower than `clear` over the road). */
export function archUnder(a: ArchSpec, u: number): number {
  const xi = Math.abs(u - a.mid) / a.half;
  if (xi >= 1) return a.roadY - 3;
  return a.roadY + 3 + (a.rise - 3) * Math.sqrt(1 - Math.pow(xi, 2.5));
}

/** Half the thickness of the rock through the arch at a point of the span (m): least over the road, twice that where it joins a wall. */
export function archHalfThick(a: ArchSpec, u: number): number {
  return (a.thick / 2) * (1 + 1.1 * smoothstep(0.45, 1.15, Math.abs(u - a.mid) / a.half));
}

/**
 * The arch as a mesh. `ground` is the land (for the sand at the feet of its piers); `overRoad(x, z)` says how high the road is under
 * a point that is over the road or within the margin beside its barriers, and null elsewhere: no vertex there is lower than
 * `clear` over it.
 */
export function emitArch(b: StoneBuf, a: ArchSpec, ground: (x: number, z: number) => number, overRoad: (x: number, z: number) => number | null, detail: number): void {
  const n1 = new Noise2(a.seed + 3);
  const n2 = new Noise2(a.seed + 29);
  const rnd = mulberry32(a.seed ^ 0x2f0b4a1);
  const M = Math.max(28, Math.round(72 * detail));
  const step = 1.25 / detail;
  const st: number[] = [];
  for (let u = -a.endR; u < a.endL; u += step) st.push(u);
  st.push(a.endL);
  // (a section just inside and just outside each springing: the abutment is a step, not a slope)
  for (const sg of [-1, 1]) st.push(a.mid + sg * (a.half - 0.05), a.mid + sg * (a.half + 0.05));
  st.sort((p, q) => p - q);
  // the joints: upright cracks down the two faces, here and there along the span
  const joints = Array.from({ length: 9 }, () => ({ u: -a.endR + (a.endL + a.endR) * rnd(), w: 0.5 + 0.7 * rnd(), d: 0.35 + 0.5 * rnd(), side: rnd() < 0.5 ? -1 : 1 }));
  const top0 = a.roadY + a.rise + a.cap;
  const base = b.n;
  let rows = 0;
  let last = -1e9;
  for (const u of st) {
    if (u - last < 0.02) continue;
    last = u;
    const xi = Math.abs(u - a.mid) / a.half;
    const yb = archUnder(a, u);
    // the back: level with the bench, a little hollow over the road, rising a little into the walls
    // (and inside each wall it comes to an end: the last of it is under the wall's own rock)
    const endIn = u > 0 ? smoothstep(a.endL - 7, a.endL, u) : smoothstep(a.endR - 7, a.endR, -u);
    const yt = top0 + 0.9 * smoothstep(0.7, 1.3, xi) - 0.5 * (1 - smoothstep(0, 0.6, xi)) + 1.1 * n1.noise(u * 0.09, 6.1) + 0.022 * (u - a.mid) - 9 * endIn;
    const hw = Math.max(1.2, (archHalfThick(a, u) + 0.9 * n1.noise(u * 0.07 + 3.1, 1.7)) * (1 - 0.8 * endIn));
    const wc = 1.3 * n2.noise(u * 0.045, 8.3);
    const hh = (yt - yb) / 2;
    const cy = (yt + yb) / 2;
    const rT = Math.min(3.0, 0.8 * Math.min(hw, hh));
    const rB = Math.min(2.2, 0.6 * Math.min(hw, hh));
    // the loop, by its length: half the underside, a corner, a face, a corner, the back, and the same down the other face
    const sB = hw - rB;
    const sS = 2 * hh - rB - rT;
    const sT = 2 * (hw - rT);
    const cB = (Math.PI / 2) * rB;
    const cT = (Math.PI / 2) * rT;
    const per = 2 * (sB + cB + sS + cT) + sT;
    for (let m = 0; m < M; m++) {
      let q = (m / M) * per;
      let w: number;
      let y: number;
      let nw: number;
      let ny: number;
      // (the second half of the loop is the first, mirrored)
      const mirror = q > per / 2;
      if (mirror) q = per - q;
      if (q < sB) {
        w = q;
        y = -hh;
        nw = 0;
        ny = -1;
      } else if (q < sB + cB) {
        const t = (q - sB) / rB;
        w = sB + rB * Math.sin(t);
        y = -hh + rB * (1 - Math.cos(t));
        nw = Math.sin(t);
        ny = -Math.cos(t);
      } else if (q < sB + cB + sS) {
        w = hw;
        y = -hh + rB + (q - sB - cB);
        nw = 1;
        ny = 0;
      } else if (q < sB + cB + sS + cT) {
        const t = (q - sB - cB - sS) / rT;
        w = hw - rT * (1 - Math.cos(t));
        y = hh - rT + rT * Math.sin(t);
        nw = Math.cos(t);
        ny = Math.sin(t);
      } else {
        w = hw - rT - (q - sB - cB - sS - cT);
        y = hh;
        nw = 0;
        ny = 1;
      }
      if (mirror) {
        w = -w;
        nw = -nw;
      }
      const side = nw * nw;
      const yw = cy + y;
      const px = a.x + a.ux * u + a.wx * (wc + w);
      const pz = a.z + a.uz * u + a.wz * (wc + w);
      // the weather's work: the beds on the faces (a thin part is cut less deep), swells on the back, scallops under
      const led = bedRelief(px, yw, pz);
      let jd = 0;
      for (const j of joints) if (j.side * nw > 0.3) jd += j.d * Math.exp(-((u - j.u) * (u - j.u)) / (j.w * j.w)) * (0.5 + 0.5 * n2.noise(yw * 0.09, j.u));
      const face = n1.fbm(u * 0.06 + (nw > 0 ? 0 : 17.3), yw * 0.07, 3);
      const dSide = (0.6 * led + 1.1 * face - 1.0 * jd) * Math.min(1, hh / 4);
      const dTop = 0.5 * n2.fbm(u * 0.11, (wc + w) * 0.11, 2);
      const dBot = 0.4 * n2.noise(u * 0.13 + 4.4, (wc + w) * 0.13);
      const d = side * dSide + (1 - side) * (ny > 0 ? dTop : dBot);
      const x = px + a.wx * nw * d;
      const z = pz + a.wz * nw * d;
      let yy = yw + ny * d;
      const road = overRoad(x, z);
      if (road !== null && yy < road + a.clear + 0.25) yy = road + a.clear + 0.25;
      const g = ground(x, z);
      // (sand at the feet of its piers, and blown into the hollows of its back)
      const sand = side * (1 - smoothstep(0.2, 2.6, yy - g)) + (ny > 0.6 ? (1 - side) * smoothstep(-0.3, 0.5, n1.noise(u * 0.21 + 9.9, (wc + w) * 0.21)) * 0.7 : 0);
      b.v(x, yy, z, Math.min(1, 1 - 0.4 * side * Math.max(0, -led) - 0.5 * side * Math.min(1, jd)) * (ny < -0.5 ? 0.8 : 1), Math.min(1, sand));
    }
    rows++;
  }
  for (let r = 0; r + 1 < rows; r++) {
    for (let m = 0; m < M; m++) {
      const p = base + r * M + m;
      const q = base + r * M + ((m + 1) % M);
      b.quad(p, q, q + M, p + M);
    }
  }
  // the two ends, closed
  for (const r of [0, rows - 1]) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let m = 0; m < M; m++) {
      cx += b.pos[(base + r * M + m) * 3] / M;
      cy += b.pos[(base + r * M + m) * 3 + 1] / M;
      cz += b.pos[(base + r * M + m) * 3 + 2] / M;
    }
    const c = b.v(cx, cy, cz);
    for (let m = 0; m < M; m++) {
      const p = base + r * M + m;
      const q = base + r * M + ((m + 1) % M);
      if (r === 0) b.tri(c, q, p);
      else b.tri(c, p, q);
    }
  }
  orientOutward(b, base);
}

/** Is (x, z) within `margin` of the arch's rock where it stands on the ground (its two piers and the walls they grow out of)? */
export function inArch(a: ArchSpec, x: number, z: number, margin: number): boolean {
  const u = (x - a.x) * a.ux + (z - a.z) * a.uz;
  const w = (x - a.x) * a.wx + (z - a.z) * a.wz;
  if (u > a.endL || u < -a.endR) return false;
  if (Math.abs(u - a.mid) < a.half - 3 - margin) return false;
  return Math.abs(w) < archHalfThick(a, u) + 2.5 + margin;
}

/**
 * The plan of the span as a strip of plain triangles just over its underside: what stands in for the arch where its shadow is cast
 * (mesa.ts). Positions (x, y, z) and indices.
 */
export function archRibbon(a: ArchSpec): { pos: number[]; idx: number[] } {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const u = a.mid + a.half * 0.98 * ((i / n) * 2 - 1);
    const hw = archHalfThick(a, u) * 0.9;
    const y = Math.max(archUnder(a, u), a.roadY + 6) + 0.6;
    for (const sg of [-1, 1]) pos.push(a.x + a.ux * u + a.wx * hw * sg, y, a.z + a.uz * u + a.wz * hw * sg);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  return { pos, idx };
}
