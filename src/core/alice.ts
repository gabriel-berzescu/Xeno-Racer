/**
 * The looking-glass of a circuit that has one (`TrackInfo.alice`): a disc standing across the road that every car drives through once a
 * lap. Who has gone through it an odd number of times is the other way round, and sees the world the other way round. This is the
 * arithmetic of it (pure, no GL): where the glass stands, when a car goes through it, which hand a camera is on, and how many laps a
 * race has to have for everybody to go home the right way round.
 *
 * Nothing here moves a car. The physics, the collisions and the AI drive one track, the one that is built; the glass is in the picture,
 * the sound and the steering of whoever has been through it (ARCHITECTURE.md, "The looking-glass").
 */
import type { AliceGlass, TrackFrame, TrackInfo, TrackRuntime } from './contracts';
import { Vector3 } from 'three';

/** The glass where it stands in the world: an upright disc, square to the road. */
export interface GlassPlane {
  /** Distance along the lap (m). */
  s: number;
  /** The middle of the disc. */
  x: number;
  y: number;
  z: number;
  /** Elevation of the road under it. */
  road: number;
  /** Unit normal on the ground plane: the direction of travel through it. */
  nx: number;
  nz: number;
  radius: number;
}

/** Stand the glass of `def` on a track. */
export function glassPlane(track: Pick<TrackRuntime, 'length' | 'frameAt' | 'wrapS'>, def: AliceGlass): GlassPlane {
  const f: TrackFrame = { position: new Vector3(), tangent: new Vector3(), normal: new Vector3(), left: new Vector3(), widthLeft: 0, widthRight: 0, wallLeft: 0, wallRight: 0, curvature: 0, bank: 0 };
  const s = track.wrapS(track.length - def.before);
  track.frameAt(s, f);
  const l = Math.hypot(f.tangent.x, f.tangent.z) || 1;
  return { s, x: f.position.x, y: f.position.y + def.centre, z: f.position.z, road: f.position.y, nx: f.tangent.x / l, nz: f.tangent.z / l, radius: def.radius };
}

/** How far past the glass a point is (m, in the direction of travel; negative = still before it). */
export function pastGlass(g: GlassPlane, x: number, z: number): number {
  return (x - g.x) * g.nx + (z - g.z) * g.nz;
}

/**
 * Does the straight line from a camera to its car go through the glass? Then the two are on different hands: the car has gone through
 * and the camera that follows it has not yet (or, looking back from in front of the car, the camera has and the car has not).
 */
export function throughGlass(g: GlassPlane, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  const a = pastGlass(g, ax, az);
  const b = pastGlass(g, bx, bz);
  if (a >= 0 === b >= 0) return false;
  const t = a / (a - b);
  const dx = ax + (bx - ax) * t - g.x;
  const dy = ay + (by - ay) * t - g.y;
  const dz = az + (bz - az) * t - g.z;
  return dx * dx + dy * dy + dz * dz < g.radius * g.radius;
}

/** A step longer than this (m) is not one a car drove: it was put somewhere else. */
const STEP_MAX = 60;

/**
 * A car moved from one place to another between two frames: +1 when that took it through the glass in the direction of travel, -1 when it
 * came back out of it, 0 otherwise. It goes by the glass itself and not by the distance along the lap, so that a car is counted through
 * on the very frame it passes behind it, and nobody sees it change.
 */
export function glassCrossing(g: GlassPlane, ax: number, az: number, bx: number, bz: number): -1 | 0 | 1 {
  const a = pastGlass(g, ax, az);
  const b = pastGlass(g, bx, bz);
  if (a >= 0 === b >= 0 || Math.abs(a - b) > STEP_MAX) return 0;
  // (the plane goes on for ever, over other parts of the circuit; the glass does not)
  const t = a / (a - b);
  const side = (ax + (bx - ax) * t - g.x) * g.nz - (az + (bz - az) * t - g.z) * g.nx;
  if (Math.abs(side) >= g.radius) return 0;
  return b >= 0 ? 1 : -1;
}

/** The hand of somebody who has been through the glass this many times (net): true = the other way round. */
export const isMirrored = (times: number): boolean => (times & 1) !== 0;

/** Something with a side (the stick), as the track has it: what is right for a driver who is the other way round is left there. */
export const handed = (x: number, mirrored: boolean): number => (mirrored ? -x : x);

/** Laps of a race on this circuit go up by this many: two where there is a glass, so that everybody goes home the right way round. */
export const lapStep = (info: Pick<TrackInfo, 'alice'> | null | undefined): 1 | 2 => (info?.alice ? 2 : 1);

/** The laps a race on this circuit really has: as asked, but even (rounded up, two at least) where there is a glass. `max` must be even. */
export function fitLaps(info: Pick<TrackInfo, 'alice'> | null | undefined, laps: number, max = Infinity): number {
  if (lapStep(info) === 1) return laps;
  return Math.min(max, Math.max(2, Math.ceil(laps / 2) * 2));
}
