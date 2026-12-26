/**
 * The values that go with the types of contracts.ts: what every system has to agree on that is a number or a formula, not a shape.
 *
 * They are apart from contracts.ts so that it holds types only. A file of types is not there at run time: nothing imports it once the
 * code is built, a change to it cannot change what the game does, and the type check is what covers it. So `vitest --changed`, which
 * the build server runs (.github/workflows/pages.yml), re-runs no test for it, where it used to re-run nearly all of them.
 */
import type { Weather } from './contracts';

/**
 * Where the center of mass sits along the body, from the body origin (the middle of the wheelbase), +z forward. `cgToFrontAxle` is
 * measured back from the front axle, so a car heavier at the front has its center of mass ahead of the middle. Every conversion between
 * the physics frame (centred on the center of mass, the wheels at +cgToFrontAxle and -(wheelbase - cgToFrontAxle)) and the body frame
 * goes through this.
 */
export function bodyCgZ(v: { wheelbase: number; cgToFrontAxle: number }): number {
  return v.wheelbase / 2 - v.cgToFrontAxle;
}

/** Rain and track water per weather preset (shared by render, physics, AI and audio). */
export const WEATHER_WATER: Record<Weather, { rain: number; wetness: number }> = {
  clear: { rain: 0, wetness: 0 },
  cloudy: { rain: 0, wetness: 0 },
  overcast: { rain: 0, wetness: 0 },
  rain: { rain: 0.55, wetness: 0.75 },
  storm: { rain: 1, wetness: 1 },
};
