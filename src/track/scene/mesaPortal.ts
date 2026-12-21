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

/** How far the boss reaches from the tube's side on the map (m), and above the road (m), before its outline wanders. */
export const MOUTH_REACH = 15.5;
export const MOUTH_OVER = 5;

/**
 * A mouth as a mesh. `over(x, z)` is the top of whatever ground there is at a point (the land, or what is laid over the tube):
 * the boss ends under it. `ground(x, z)` is the land in front of the hill.
 */
export function emitMouth(b: StoneBuf, m: MouthSpec, over: (x: number, z: number) => number, ground: (x: number, z: number) => number, detail: number): void {
  const n1 = new Noise2(m.seed + 1);
  const n2 = new Noise2(m.seed + 13);
  const rnd = mulberry32(m.seed ^ 0x3c6ef372);
  const NA = Math.max(20, Math.round(44 * detail));
  const NF = Math.max(5, Math.round(9 * detail));
  const joints = Array.from({ length: 7 }, () => ({ x: (rnd() * 2 - 1) * (m.a + MOUTH_REACH), w: 0.5 + 0.6 * rnd(), d: 0.4 + 0.5 * rnd() }));
  const p: [number, number] = [0, 0];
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
    const wob = n1.noise(ang * 1.9 + 3.3, 7.7);
    // the outline: so far out to the sides, so far up, never the same twice
    const X = m.a + MOUTH_REACH + 2.5 * wob;
    const Y = m.cover + MOUTH_OVER + 2.6 * n1.noise(ang * 2.3 + 11.1, 2.2);
    const lip = 1.5 + 0.9 * n2.noise(ang * 2.1, 5.5);
    for (let j = 0; j < rings; j++) {
      const rho = j === 0 ? 0.02 : j === 1 ? 0.06 : j === 2 ? 0.55 : j === 3 ? 1.35 : 0;
      mouthArch(m, ang, j < 4 ? rho : 1.35, p);
      if (bottom) p[1] = -0.6;
      let x = p[0];
      let y = p[1];
      let z: number;
      let openness = 1;
      // how far along the spoke the outline is from here
      const G = Math.max(1, Math.min(Math.abs(dx) > 1e-3 ? (X - Math.abs(x)) / Math.abs(dx) : 1e9, dy > 1e-3 ? (Y - y) / dy : 1e9));
      if (j < 4) {
        z = j === 0 ? -0.5 : j === 1 ? lip * 0.55 : j === 2 ? lip : lip - 0.12;
        if (j < 2) openness = 0.5;
      } else {
        const t = Math.min(1, (j - 3) / NF);
        const back = j - 3 - NF;
        const far = G * t + (back > 0 ? back * 0.8 : 0);
        x += dx * far;
        y += dy * far;
        // the face: leaning back as the walls do, with the beds standing out of it and the joints cut into it
        const wx = m.cx + m.lx * x;
        const wz = m.cz + m.lz * x;
        const face = smoothstep(0, 0.25, t);
        let jd = 0;
        for (const jt of joints) jd += jt.d * Math.exp(-((x - jt.x) * (x - jt.x)) / (jt.w * jt.w)) * (0.5 + 0.5 * n2.noise(y * 0.13, jt.x));
        const led = bedRelief(wx, m.cy + y, wz);
        z = lip - 0.12 - 0.16 * Math.max(0, y - p[1]) * face - 0.07 * Math.abs(dx * far) + face * (0.45 * led + 0.9 * n1.fbm(x * 0.07 + 1.7, y * 0.09, 3) - 0.8 * jd);
        openness = Math.min(1, 1 - 0.4 * face * Math.max(0, -led) - 0.5 * face * Math.min(1, jd));
        if (back > 0) z -= back === 1 ? 3.2 : 9.5;
      }
      let wx = m.cx + m.lx * x + m.fx * z;
      let wz = m.cz + m.lz * x + m.fz * z;
      let wy = m.cy + y;
      if (j >= 4) {
        const back = j - 3 - NF;
        if (bottom) {
          // along the ground: where the land falls away beside the road, the boss goes down with it
          wy = Math.min(wy, ground(wx, wz) - 1);
        } else if (back === 2) {
          // the last ring is under the ground behind it
          wy = Math.min(wy, over(wx, wz) - 0.9);
        }
      }
      if (!Number.isFinite(wx + wy + wz)) {
        wx = m.cx;
        wy = m.cy;
        wz = m.cz;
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
  return along > -12 - margin && along < 4 + margin && Math.abs(across) < m.a + MOUTH_REACH + 3 + margin;
}
