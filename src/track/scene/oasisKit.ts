/**
 * What the parts of an oasis share (oasis.ts): the ground of the place read once into a grid, a stretch of the lap, small numbers.
 */
import * as THREE from 'three';
import { resolveMark } from '../plan';
import type { TrackRuntimeImpl } from '../runtime';
import type { Mark } from '../types';

/** Linear RGB. */
export type RGB = readonly [number, number, number];

const _c = new THREE.Color();
/** An sRGB hex colour as linear rgb, times k. */
export function lin(hex: number, k = 1): [number, number, number] {
  _c.set(hex);
  return [_c.r * k, _c.g * k, _c.b * k];
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
export function smooth(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
/** A number in 0..1 from a whole number: the same one every time. */
export function hash(n: number): number {
  let h = (n | 0) * 0x27d4eb2d;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** A stretch of the lap as two distances from the line, the second after the first (it may run over the line: then it is more than the lap's length). */
export function stretch(rt: TrackRuntimeImpl, from: Mark, to: Mark): [number, number] {
  const a = resolveMark(rt.plan.marks, rt.length, from);
  let b = resolveMark(rt.plan.marks, rt.length, to);
  if (b <= a) b += rt.length;
  return [a, b];
}

/** The sample of the centre line at a distance from the line. */
export function sampleAt(rt: TrackRuntimeImpl, s: number): number {
  const n = rt.count;
  return ((Math.round(s / rt.spacing) % n) + n) % n;
}

/**
 * The ground of a rectangle of the map, read once into a grid: `at` is the height between its nodes, `over` the highest of the four
 * nodes round a point (what something that must clear the ground has to clear), with the rocks that are not in the ground's own
 * height standing in it as cylinders.
 */
export class Ground {
  readonly nx: number;
  readonly nz: number;
  private readonly h: Float32Array;
  private readonly top: Float32Array;
  constructor(
    readonly rt: TrackRuntimeImpl,
    readonly x0: number,
    readonly z0: number,
    x1: number,
    z1: number,
    readonly cell: number,
    rocks: { x: number; z: number; r: number; top: number }[] = [],
  ) {
    this.nx = Math.ceil((x1 - x0) / cell) + 1;
    this.nz = Math.ceil((z1 - z0) / cell) + 1;
    this.h = new Float32Array(this.nx * this.nz);
    this.top = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) {
      for (let i = 0; i < this.nx; i++) {
        const x = x0 + i * cell;
        const z = z0 + j * cell;
        const y = rt.heightFast(x, z);
        let t = y;
        for (const k of rocks) if (Math.hypot(x - k.x, z - k.z) < k.r + cell) t = Math.max(t, k.top);
        this.h[j * this.nx + i] = y;
        this.top[j * this.nx + i] = t;
      }
    }
  }
  inside(x: number, z: number): boolean {
    const fx = (x - this.x0) / this.cell;
    const fz = (z - this.z0) / this.cell;
    return fx >= 0 && fz >= 0 && fx < this.nx - 1 && fz < this.nz - 1;
  }
  /** The ground's height (the rocks left out); beyond the grid, the runtime's own. */
  at(x: number, z: number): number {
    const fx = (x - this.x0) / this.cell;
    const fz = (z - this.z0) / this.cell;
    if (!(fx >= 0 && fz >= 0 && fx < this.nx - 1 && fz < this.nz - 1)) return this.rt.heightFast(x, z);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const tx = fx - i;
    const tz = fz - j;
    const k = j * this.nx + i;
    const h = this.h;
    return (h[k] * (1 - tx) + h[k + 1] * tx) * (1 - tz) + (h[k + this.nx] * (1 - tx) + h[k + this.nx + 1] * tx) * tz;
  }
  /** The highest ground or rock at the four nodes round a point. Beyond the grid: the ground there. */
  over(x: number, z: number): number {
    const fx = (x - this.x0) / this.cell;
    const fz = (z - this.z0) / this.cell;
    if (!(fx >= 0 && fz >= 0 && fx < this.nx - 1 && fz < this.nz - 1)) return this.rt.heightFast(x, z);
    const k = Math.floor(fz) * this.nx + Math.floor(fx);
    const t = this.top;
    return Math.max(t[k], t[k + 1], t[k + this.nx], t[k + this.nx + 1]);
  }
}
