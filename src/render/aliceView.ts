/**
 * What of a looking-glass a camera can see (pure maths, no GL): the part of the disc inside the picture, as a rectangle on the glass.
 * The reflection is drawn through that rectangle as through a window (mirrorMath.ts), so far away it is a narrow view of a few pixels
 * and, close by, where the glass is wider than the screen, it is never more than a screenful.
 */
import type { Matrix4, Vector3 } from 'three';

/** A rectangle on the glass in its own metres (a across, b up, from the middle of the disc), and how much of the picture it covers (0..1 each way). */
export interface GlassWindow {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
  /** Width and height of it on the screen, as shares of the picture. */
  sw: number;
  sh: number;
}

export const makeWindow = (): GlassWindow => ({ a0: 0, a1: 0, b0: 0, b1: 0, sw: 0, sh: 0 });

const MAX = 16;
let pa = new Float64Array(MAX);
let pb = new Float64Array(MAX);
let qa = new Float64Array(MAX);
let qb = new Float64Array(MAX);

/** Keep the side of the polygon (pa, pb)[n] where k0 + ka a + kb b >= 0. Returns how many corners are left. */
function clip(n: number, k0: number, ka: number, kb: number): number {
  let m = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const di = k0 + ka * pa[i] + kb * pb[i];
    const dj = k0 + ka * pa[j] + kb * pb[j];
    if (di >= 0) {
      qa[m] = pa[i];
      qb[m++] = pb[i];
    }
    if (di >= 0 !== dj >= 0) {
      const t = di / (di - dj);
      qa[m] = pa[i] + (pa[j] - pa[i]) * t;
      qb[m++] = pb[i] + (pb[j] - pb[i]) * t;
    }
  }
  [pa, qa] = [qa, pa];
  [pb, qb] = [qb, pb];
  return m;
}

/**
 * The part of the glass inside the picture of a camera with the view-projection matrix `vp`, with a `margin` (a share of half the
 * picture) all round it, since what is drawn now is shown on the next frame. The glass is the rectangle round its disc: `radius` to
 * each side and up, down to `bottom` (negative: the ground cuts it). False when none of it is.
 */
export function glassWindow(vp: Matrix4, c: Vector3, right: Vector3, up: Vector3, radius: number, bottom: number, margin: number, out: GlassWindow): boolean {
  const e = vp.elements;
  // the clip coordinates of the point C + a right + b up are linear in a and b
  const row = (r: number, v: Vector3): number => e[r] * v.x + e[r + 4] * v.y + e[r + 8] * v.z;
  const x0 = row(0, c) + e[12];
  const y0 = row(1, c) + e[13];
  const w0 = row(3, c) + e[15];
  const xa = row(0, right);
  const ya = row(1, right);
  const wa = row(3, right);
  const xb = row(0, up);
  const yb = row(1, up);
  const wb = row(3, up);
  pa[0] = pa[3] = -radius;
  pa[1] = pa[2] = radius;
  pb[0] = pb[1] = Math.max(-radius, bottom);
  pb[2] = pb[3] = radius;
  const k = 1 + margin;
  let n = clip(4, w0 - 0.05, wa, wb);
  if (n) n = clip(n, k * w0 + x0, k * wa + xa, k * wb + xb);
  if (n) n = clip(n, k * w0 - x0, k * wa - xa, k * wb - xb);
  if (n) n = clip(n, k * w0 + y0, k * wa + ya, k * wb + yb);
  if (n) n = clip(n, k * w0 - y0, k * wa - ya, k * wb - yb);
  if (n < 3) return false;
  let a0 = Infinity;
  let a1 = -Infinity;
  let b0 = Infinity;
  let b1 = -Infinity;
  let sx0 = Infinity;
  let sx1 = -Infinity;
  let sy0 = Infinity;
  let sy1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const a = pa[i];
    const b = pb[i];
    a0 = Math.min(a0, a);
    a1 = Math.max(a1, a);
    b0 = Math.min(b0, b);
    b1 = Math.max(b1, b);
    const w = w0 + wa * a + wb * b;
    const x = (x0 + xa * a + xb * b) / w;
    const y = (y0 + ya * a + yb * b) / w;
    sx0 = Math.min(sx0, x);
    sx1 = Math.max(sx1, x);
    sy0 = Math.min(sy0, y);
    sy1 = Math.max(sy1, y);
  }
  if (!(a1 - a0 > 1e-3) || !(b1 - b0 > 1e-3)) return false;
  out.a0 = a0;
  out.a1 = a1;
  out.b0 = b0;
  out.b1 = b1;
  out.sw = (sx1 - sx0) / 2;
  out.sh = (sy1 - sy0) / 2;
  return true;
}

/** From this far away the glass shows the sky's own colour and no reflection (m), and it takes this long to come in. */
export const GLASS_FAR = 1000;
const GLASS_FADE = 150;
/** Seen at a slant flatter than this (the cosine from straight on) there is no reflection either. */
const GLASS_SLANT = 0.3;

/**
 * How much of a reflection there is for an eye `d` metres in front of the glass and `side` metres off its axis: 1 on the road
 * toward it, 0 from far away or from the side, where it shows a plain silver sky.
 */
export function glassLive(d: number, side: number): number {
  const r = Math.hypot(d, side);
  if (!(r > 0) || r >= GLASS_FAR) return 0;
  const k = Math.min(1, (GLASS_FAR - r) / GLASS_FADE) * Math.min(1, Math.max(0, (Math.abs(d) / r - GLASS_SLANT) / 0.15));
  return k;
}

/**
 * Draw the reflection every how many frames: each one for whoever is about to drive into it, fewer from afar or from beside the road. In a
 * split screen never more than every other one, the two views in turn, so that no frame draws the circuit four times.
 */
export function glassRate(d: number, side: number, radius: number, split = false): number {
  if (d < 140 && side < radius && !split) return 1;
  return d < 600 ? 2 : 3;
}
