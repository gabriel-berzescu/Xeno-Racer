/**
 * The mouths of a tunnel that goes into the rock of a canyon circuit (`TunnelDef.rockMouths`; headless): where rocks.ts would stand
 * a wall of concrete round each end of the tube, the cliff itself comes forward round the hole. A boss of the wall's own stone, cut
 * by the same beds, thickest in a lip over the mouth (it shades the road there, as the mouth of a cave does), leaning back as the
 * walls do, and going back into the hill on every side: it covers the edge of the ground that rocks.ts lays over the tube.
 *
 * The mesh is spokes from the edge of the tube outward to an outline, ring after ring: the first rings are the reveal and the lip,
 * the last ones turn back into the hill.
 */
import { mulberry32, Noise2, smoothstep } from '../math';
import { resolveMark } from '../plan';
import type { TrackRuntimeImpl } from '../runtime';
import type { TunnelDef } from '../types';
import { bedRelief, orientOutward, type StoneBuf } from './mesaStone';

export interface MouthSpec {
  /** The middle of the tube's floor at the mouth, the road's left there (unit) and the way out of the tube (unit). */
  cx: number;
  cy: number;
  cz: number;
  lx: number;
  lz: number;
  fx: number;
  fz: number;
  /** Half the tube's width. */
  a: number;
  /** The ground over the tube is this high above the road at least (rocks.ts: `TunnelDef.cover`, or its own rough crown). */
  cover: number;
  seed: number;
}

/** The tube's own section (rocks.ts): upright for 2.1 m, then an arch 3.5 m higher; `grow` metres out of it. `ang` from 0 (left) to pi (right). */
export function mouthArch(m: MouthSpec, ang: number, grow: number, out: [number, number]): [number, number] {
  out[0] = Math.cos(ang) * (m.a + grow);
  out[1] = 2.1 + (3.5 + grow) * Math.sin(ang);
  return out;
}

/** The two mouths of a tunnel: where it begins and where it ends. */
export function mouthSpecs(rt: TrackRuntimeImpl, td: TunnelDef, seed: number): MouthSpec[] {
  const out: MouthSpec[] = [];
  [td.from, td.to].forEach((mk, end) => {
    const i = Math.round(resolveMark(rt.plan.marks, rt.length, mk) / rt.spacing);
    const k = ((i % rt.count) + rt.count) % rt.count;
    const dMid = (rt.L.wall[k] - rt.R.wall[k]) / 2;
    const sgn = end ? 1 : -1;
    out.push({
      cx: rt.X[k] + rt.HLX[k] * dMid,
      cy: rt.py[k],
      cz: rt.Z[k] + rt.HLZ[k] * dMid,
      lx: rt.HLX[k],
      lz: rt.HLZ[k],
      fx: rt.HTX[k] * sgn,
      fz: rt.HTZ[k] * sgn,
      a: (rt.L.wall[k] + rt.R.wall[k]) / 2,
      cover: td.cover ?? 12,
      seed: seed + 97 * end,
    });
  });
  return out;
}

/** How far the boss reaches from the tube's side on the map (m), and above the road at most (m), before its outline wanders. */
export const MOUTH_REACH = 16.5;
export const MOUTH_TOP = 40;
/** The boss lies this far in front of the ground it covers (m): the edge of what rocks.ts lays over the tube is behind it. */
const SKIN = 1.6;

/**
 * A mouth as a mesh. `over(x, z)` is the top of whatever ground there is at a point (the land, or what is laid over the tube): the
 * boss is a skin over the front of it, from the tube's edge out to where it goes under, and a buttress of its own over the mouth.
 * `ground(x, z)` is the land in front of the hill.
 */
export function emitMouth(b: StoneBuf, m: MouthSpec, over: (x: number, z: number) => number, ground: (x: number, z: number) => number, detail: number): void {
  const n1 = new Noise2(m.seed + 1);
  const n2 = new Noise2(m.seed + 13);
  const rnd = mulberry32(m.seed ^ 0x3c6ef372);
  const NA = Math.max(22, Math.round(46 * detail));
  const NF = Math.max(8, Math.round(17 * detail));
  const joints = Array.from({ length: 7 }, () => ({ x: (rnd() * 2 - 1) * (m.a + MOUTH_REACH), w: 0.5 + 0.6 * rnd(), d: 0.3 + 0.4 * rnd() }));
  const p: [number, number] = [0, 0];
  const overAt = (x: number, z: number): number => over(m.cx + m.lx * x + m.fx * z, m.cz + m.lz * x + m.fz * z) - m.cy;
  /** The front of the hill in the column at x, at a height y over the road: how far out of the tube's mouth it stands (negative: behind it). */
  const front = (x: number, y: number): number => {
    const z0 = 4;
    if (overAt(x, z0) >= y) return z0;
    for (let z = z0 - 1.5; z > -46; z -= 1.5) {
      if (overAt(x, z) >= y) {
        let lo = z;
        let hi = z + 1.5;
        for (let k = 0; k < 5; k++) {
          const mid = (lo + hi) / 2;
          if (overAt(x, mid) >= y) lo = mid;
          else hi = mid;
        }
        return lo;
      }
    }
    return -46;
  };
  /** How high the hill stands behind the mouth in the column at x (m over the road). */
  const landTop = (x: number): number => {
    let top = -1e9;
    for (let z = 0; z > -40; z -= 2) top = Math.max(top, overAt(x, z));
    return top;
  };
  const base = b.n;
  const spokes = NA + 3;
  // rings: the reveal (two), the crest of the lip, its outer side, the face out to the outline, and two back into the hill
  const rings = 4 + NF + 2;
  for (let k = 0; k < spokes; k++) {
    // the spoke: where it leaves the tube, and which way it runs
    const bottom = k === 0 ? 1 : k === spokes - 1 ? -1 : 0;
    const ang = bottom ? (bottom > 0 ? 0 : Math.PI) : (Math.PI * (k - 1)) / NA;
    const dx = Math.cos(ang);
    const dy = bottom ? 0 : Math.sin(ang);
    // the outline: so far out to the sides, and up to the top of the hill behind (it goes under there)
    const X = m.a + MOUTH_REACH + 2.5 * n1.noise(ang * 1.9 + 3.3, 7.7);
    const lip = 1.6 + 0.8 * n2.noise(ang * 2.1, 5.5);
    mouthArch(m, ang, 1.35, p);
    if (bottom) p[1] = -0.6;
    const ax = p[0];
    const ay = p[1];
    // (how far along the spoke the outline is: the side first, and then no higher than the hill at the place it comes to)
    let G = Math.max(1, Math.min(Math.abs(dx) > 1e-3 ? (X - Math.abs(ax)) / Math.abs(dx) : 1e9, dy > 1e-3 ? (MOUTH_TOP - ay) / dy : 1e9));
    if (dy > 1e-3) {
      for (let it = 0; it < 3; it++) {
        const top = landTop(ax + dx * G) + 0.9 + 0.5 * n1.noise(ang * 3.1, 4.4);
        if (ay + dy * G > top) G = Math.max(1, (top - ay) / dy);
      }
    }
    for (let j = 0; j < rings; j++) {
      const rho = j === 0 ? 0.02 : j === 1 ? 0.06 : j === 2 ? 0.55 : 1.35;
      mouthArch(m, ang, rho, p);
      if (bottom) p[1] = -0.6;
      let x = p[0];
      let y = p[1];
      let z: number;
      let openness = 1;
      const back = j - 3 - NF;
      if (j < 4) {
        z = j === 0 ? -0.5 : j === 1 ? lip * 0.55 : j === 2 ? lip : lip - 0.12;
        if (j < 2) openness = 0.5;
      } else {
        const t = Math.min(1, (j - 3) / NF);
        const far = G * t + (back > 0 ? back * 0.7 : 0);
        x += dx * far;
        y += dy * far;
        // the buttress over the mouth: leaning back, and narrower the further back it goes
        const butt = lip - 0.12 - 0.5 * Math.max(0, y - 6) - 0.75 * Math.max(0, Math.abs(x) - (m.a + 3));
        // the skin over the hill's own front: in front of it out to the outline, and under it there
        const skin = Math.min(front(x, Math.max(y, 0.5)), lip + 0.3) + SKIN * (1 - 1.6 * smoothstep(0.72, 1, t));
        const face = smoothstep(0, 0.2, t);
        let jd = 0;
        for (const jt of joints) jd += jt.d * Math.exp(-((x - jt.x) * (x - jt.x)) / (jt.w * jt.w)) * (0.5 + 0.5 * n2.noise(y * 0.13, jt.x));
        const led = bedRelief(m.cx + m.lx * x, m.cy + y, m.cz + m.lz * x);
        z = Math.max(butt, skin) + face * (1 - smoothstep(0.8, 1, t)) * (0.3 * led + 0.7 * n1.fbm(x * 0.07 + 1.7, y * 0.09, 3) - 0.7 * jd);
        openness = Math.min(1, 1 - 0.3 * face * Math.max(0, -led) - 0.5 * face * Math.min(1, jd));
        if (back > 0) z -= back === 1 ? 2.6 : 8;
      }
      const wx = m.cx + m.lx * x + m.fx * z;
      const wz = m.cz + m.lz * x + m.fz * z;
      let wy = m.cy + y;
      if (j >= 4) {
        if (bottom) {
          // along the ground: where the land falls away beside the road, the boss goes down with it
          wy = Math.min(wy, ground(wx, wz) - 1);
        } else if (back === 2) {
          // the last ring is under the ground behind it
          wy = Math.min(wy, over(wx, wz) - 1.2);
        }
      }
      const g = z > 0 ? ground(wx, wz) : wy - 5;
      b.v(wx, wy, wz, openness, 1 - smoothstep(0.2, 2.4, wy - g));
    }
  }
  for (let k = 0; k + 1 < spokes; k++) {
    for (let j = 0; j + 1 < rings; j++) {
      const q = base + k * rings + j;
      b.quad(q, q + 1, q + rings + 1, q + rings);
    }
  }
  orientOutward(b, base);
}

/**
 * The lip over a mouth as a strip of plain triangles: what stands in for the boss where its shadow is cast (mesa.ts). Positions
 * (x, y, z) and indices.
 */
export function mouthLintel(m: MouthSpec): { pos: number[]; idx: number[] } {
  const pos: number[] = [];
  for (const [x, z] of [[m.a + 2, 0], [-m.a - 2, 0], [-m.a - 2, 1.5], [m.a + 2, 1.5]]) pos.push(m.cx + m.lx * x + m.fx * z, m.cy + 6.4, m.cz + m.lz * x + m.fz * z);
  return { pos, idx: [0, 1, 2, 0, 2, 3] };
}

/** Is (x, z) within `margin` of a mouth's boss on the map? */
export function inMouth(m: MouthSpec, x: number, z: number, margin: number): boolean {
  const along = (x - m.cx) * m.fx + (z - m.cz) * m.fz;
  const across = (x - m.cx) * m.lx + (z - m.cz) * m.lz;
  return along > -14 - margin && along < 5 + margin && Math.abs(across) < m.a + MOUTH_REACH + 3 + margin;
}
