/**
 * The canyons of a circuit in canyon country (headless; see `CanyonDef`): how far a point of the map is beyond the foot of the
 * canyon's wall, measured from the road, and how high the road is there.
 *
 * Such a circuit lies in a land of flat-topped rock, and wherever its road runs lower than that land it runs in a canyon: a floor
 * beside the road, as wide as a width keyed along the lap on each side, and beyond it a wall that goes up in cliffs and benches
 * until it meets the land. So the canyon is the road's own: a distance field of the centreline with the road's elevation carried in
 * it, baked once into a grid (a nearest-sample search per node) that the terrain function reads with a bilinear fetch, as the coast
 * of an island circuit is (coast.ts). Where the road is in a tunnel there is no canyon: those samples are left out, and the rock
 * closes over them.
 */
import type { CanyonDef } from './types';

/** What the canyon says about a point. */
export interface CanyonSample {
  /** Metres beyond the foot of the wall (negative: on the floor of the canyon). */
  d: number;
  /** The road's elevation at the nearest of it (m). */
  y: number;
  /** How wide the floor is there, from the centreline (m). */
  width: number;
  /** How sheer the wall is there (0..1): its benches are that much narrower. */
  sheer: number;
}

export type CanyonFn = (x: number, z: number, out: CanyonSample) => CanyonSample;

export interface CanyonInput {
  canyon: CanyonDef;
  /** Centreline samples (0..N), their headings and elevations. */
  X: Float64Array;
  Z: Float64Array;
  PHI: Float64Array;
  Y: Float64Array;
  N: number;
  spacing: number;
  /** Per sample: the floor's width on the left and on the right of the centreline (m), and how sheer the wall beyond it is. */
  left: Float64Array;
  right: Float64Array;
  sheerL: Float64Array;
  sheerR: Float64Array;
  /** Per sample: 1 where the road is underground (those samples make no canyon). */
  skip: Uint8Array;
}

const CELL = 16;

/** How far the wall runs from its foot to the top of its last cliff (m), at its least sheer. */
export function canyonRun(c: CanyonDef): number {
  let run = 0;
  for (const [rise, bench] of c.steps) run += rise * CANYON_BATTER + bench;
  return run;
}

/** A cliff leans back by this much of its height. */
export const CANYON_BATTER = 0.2;
/** A bench between two cliffs rises by this much of its width. */
export const CANYON_BENCH = 0.2;

/** The height of the wall over its foot, `d` metres beyond it (the cliffs and benches of `CanyonDef.steps`, then the slope beyond them). */
export function canyonWall(c: CanyonDef, d: number, sheer: number): number {
  let y = 0;
  let x = d;
  const narrow = 1 - 0.85 * Math.min(1, Math.max(0, sheer));
  for (let i = 0; i < c.steps.length; i++) {
    const rise = c.steps[i][0];
    const cr = rise * CANYON_BATTER;
    if (x < cr) {
      // (a cliff of sandstone is rounded at its foot and at its lip)
      const t = x / cr;
      return y + rise * t * t * (3 - 2 * t);
    }
    y += rise;
    x -= cr;
    const br = c.steps[i][1] * narrow;
    if (x < br) return y + x * CANYON_BENCH;
    y += br * CANYON_BENCH;
    x -= br;
  }
  return y + x * (c.beyond ?? 0.15);
}

export function makeCanyon(c: CanyonInput): CanyonFn {
  const { X, Z, PHI, Y, N } = c;
  const step = Math.max(1, Math.round(8 / c.spacing));
  const sx: number[] = [];
  const sz: number[] = [];
  const si: number[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let widest = 0;
  for (let i = 0; i < N; i += step) {
    if (X[i] < minX) minX = X[i];
    if (X[i] > maxX) maxX = X[i];
    if (Z[i] < minZ) minZ = Z[i];
    if (Z[i] > maxZ) maxZ = Z[i];
    if (c.skip[i]) continue;
    sx.push(X[i]);
    sz.push(Z[i]);
    si.push(i);
    widest = Math.max(widest, c.left[i], c.right[i]);
  }
  const pad = widest + canyonRun(c.canyon) + 240;
  const x0 = minX - pad;
  const z0 = minZ - pad;
  const nx = Math.ceil((maxX + pad - x0) / CELL) + 1;
  const nz = Math.ceil((maxZ + pad - z0) / CELL) + 1;
  const D = new Float32Array(nx * nz);
  const W = new Float32Array(nx * nz);
  const YR = new Float32Array(nx * nz);
  const SH = new Float32Array(nx * nz);
  const ns = sx.length;
  const cosP = si.map((i) => Math.cos(PHI[i]));
  const sinP = si.map((i) => Math.sin(PHI[i]));
  for (let jz = 0; jz < nz; jz++) {
    const pz = z0 + jz * CELL;
    for (let jx = 0; jx < nx; jx++) {
      const px = x0 + jx * CELL;
      // The floor is the union of what every sample of the road keeps clear on the node's side of it: the node is as far beyond
      // the wall's foot as the least of (its distance from a sample, less the floor's width there). The nearest sample alone would
      // do where the width is the same all round; where a slot runs out into a bowl it would put a step along the line between them.
      let best = Infinity;
      let bk = 0;
      let bl = true;
      for (let k = 0; k < ns; k++) {
        const dx = px - sx[k];
        const dz = pz - sz[k];
        const i = si[k];
        // (the left of the road is (cos phi, -sin phi) on the map)
        const left = dx * cosP[k] - dz * sinP[k] >= 0;
        const d = Math.sqrt(dx * dx + dz * dz) - (left ? c.left[i] : c.right[i]);
        if (d < best) {
          best = d;
          bk = k;
          bl = left;
        }
      }
      const i = si[bk];
      const onLeft = bl;
      const k = jz * nx + jx;
      const width = onLeft ? c.left[i] : c.right[i];
      D[k] = best;
      W[k] = width;
      YR[k] = Y[i];
      SH[k] = onLeft ? c.sheerL[i] : c.sheerR[i];
    }
  }
  return (x, z, out) => {
    let fx = (x - x0) / CELL;
    let fz = (z - z0) / CELL;
    // beyond the map the wall carries on from the map's edge, further off by as much as the point is beyond it
    let far = 0;
    if (fx < 0 || fz < 0 || fx > nx - 1.001 || fz > nz - 1.001) {
      const cx = Math.min(nx - 1.001, Math.max(0, fx));
      const cz = Math.min(nz - 1.001, Math.max(0, fz));
      far = Math.hypot(fx - cx, fz - cz) * CELL;
      fx = cx;
      fz = cz;
    }
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const k = iz * nx + ix;
    const w00 = (1 - tx) * (1 - tz);
    const w10 = tx * (1 - tz);
    const w01 = (1 - tx) * tz;
    const w11 = tx * tz;
    out.d = D[k] * w00 + D[k + 1] * w10 + D[k + nx] * w01 + D[k + nx + 1] * w11 + far;
    out.y = YR[k] * w00 + YR[k + 1] * w10 + YR[k + nx] * w01 + YR[k + nx + 1] * w11;
    out.width = W[k] * w00 + W[k + 1] * w10 + W[k + nx] * w01 + W[k + nx + 1] * w11;
    out.sheer = SH[k] * w00 + SH[k + 1] * w10 + SH[k + nx] * w01 + SH[k + nx + 1] * w11;
    return out;
  };
}
