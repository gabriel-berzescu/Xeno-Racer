/**
 * The sky of a circuit inside an orbital ring (owner: render): where the sun and the planet are, the look of every hour of the
 * ring's day, and what the solver hands the sky shader (skyShader.ts, XR_ORBITAL) to draw the rest of the ring with.
 *
 * The ring is a band of land on the inside of a cylinder (`OrbitalRing`): its axis lies along world x, east to west, high overhead.
 * It turns about that axis once in five minutes, which is what makes its floor weigh 1 g, and the whole sky turns with it the other
 * way: the sun, the planet and the stars circle the two ends of the axis, which stay where they are, on the horizon due east and due
 * west. One number says where everything is: the phase of the ring's day, in degrees (0 = sunrise, 90 = noon, 180 = sunset, 270 =
 * midnight), and it goes round once in `ORBITAL.daySeconds`.
 *
 *   the sun     35 degrees from the east end of the axis: it rises in the north-east, stands due east at noon, 35 degrees up and no
 *               higher, and sets in the south-east. Half the ring is in its day and half in its night, always: the land that
 *               climbs to the north is some hours ahead or behind, and at midnight the land overhead is at its noon.
 *   Saturn      16 degrees from the west end, nearly opposite the sun (so nearly full): it comes up over the western rim late in
 *               the ring's afternoon, is highest in the small hours and gone by dawn, and it turns about itself as it goes.
 *
 * Out here the sun is a hundredth of the Earth's; the ring's daylight is gathered by a formation of mirrors that flies with it and
 * stands where the sun stands. (That is the story; the light is the game's ordinary sun.)
 *
 * The light on the circuit is the sun's while the circuit sees it. Near the ends of the day the ring's own land stands in front of
 * the sun (it comes in over the far rim), and while the sun is down the light is the ring's: the half of it that is in its day, to
 * the north in the evening, overhead at midnight, to the south before dawn. One directional light does both: it dims to nothing as
 * the sun goes behind the land and comes up again from the other side.
 */
import type { OrbitalRing, RingShades, TimeOfDay } from '../core/contracts';
import type { RGB } from './atmosphere';
import { TOD, type TodPreset } from './presets';

const DEG = Math.PI / 180;

export const ORBITAL = {
  /** Seconds the ring takes to turn once: a day and a night (2 pi sqrt(r / g) for a floor 22.4 km from the axis). */
  daySeconds: 300,
  /** Degrees between the sun and the east end of the axis: the sun's height at noon. */
  sunAxis: 35,
  /** Degrees between the planet and the west end of the axis, and how far its turn is ahead of the sun's. */
  planetAxis: 16,
  planetLead: 210,
  /** The planet's rings are seen from this many degrees above their plane. */
  ringOpening: 20,
  /** The pole is turned this far about the line of sight from where the sunlight would put it (degrees): the rings lie nearly level at midnight. */
  poleTurn: 50,
  /** The air of the ring is clean: the visibility is this many times an ordinary day's. */
  clarity: 3.2,
  /** The sky's light on the ground, against an ordinary sky's: the air is a few kilometres deep, not a whole atmosphere. */
  ambient: 0.8,
  /** The light of the lit side of the ring on the circuit, when the sun is down (the directional light's strength). */
  ringLight: 0.64,
  /** Sunlight on the ring's land, radiance per unit albedo at normal incidence (the day side of the ring, at any hour here). */
  landSun: [1.06, 1.02, 0.95] as RGB,
  /** The light of the sky on the ring's land (day side; a fifth of it on the night side). */
  landAmb: [0.07, 0.085, 0.11] as RGB,
  /** The lights of the towns on the night side (radiance of a bright one). */
  lights: 0.5,
};

/** The phase of the ring's day at each of the game's times of day (degrees): where a race that starts at that hour starts. */
export const ORBITAL_PHASE: Record<TimeOfDay, number> = { dawn: 8, morning: 32, noon: 90, golden: 164, dusk: 176.6, night: 270 };

const wrap360 = (p: number): number => ((p % 360) + 360) % 360;

/**
 * Unit direction toward the sun at a phase of the day (world axes: east = -x, up = +y, north = +z). `axisDeg`: the angle between
 * the sun and the east end of the ring's axis (a habitat ring's by default; a great ring has its own, `GREAT.sunAxis`).
 */
export function orbitalSun(phaseDeg: number, out: [number, number, number] = [0, 0, 0], axisDeg: number = ORBITAL.sunAxis): [number, number, number] {
  const a = axisDeg * DEG;
  const p = phaseDeg * DEG;
  out[0] = -Math.cos(a);
  out[1] = Math.sin(a) * Math.sin(p);
  out[2] = Math.sin(a) * Math.cos(p);
  return out;
}

/** Unit direction toward the planet at a phase of the day. */
export function orbitalPlanet(phaseDeg: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const a = ORBITAL.planetAxis * DEG;
  const p = (phaseDeg + ORBITAL.planetLead) * DEG;
  out[0] = Math.cos(a);
  out[1] = Math.sin(a) * Math.sin(p);
  out[2] = Math.sin(a) * Math.cos(p);
  return out;
}

/**
 * The planet's north pole, as seen from here: across the line of sight and across the sunlight, turned a little about the line of
 * sight, and tipped toward us by the rings' opening (we look at their sunlit face from a little above their plane). It is made from
 * the two directions, so it turns with the sky. Written into `out`.
 */
export function orbitalPole(planet: readonly number[], sun: readonly number[], out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  let ux = planet[1] * sun[2] - planet[2] * sun[1];
  let uy = planet[2] * sun[0] - planet[0] * sun[2];
  let uz = planet[0] * sun[1] - planet[1] * sun[0];
  const l = Math.hypot(ux, uy, uz) || 1;
  ux /= l;
  uy /= l;
  uz /= l;
  const t = ORBITAL.poleTurn * DEG;
  const vx = planet[1] * uz - planet[2] * uy;
  const vy = planet[2] * ux - planet[0] * uz;
  const vz = planet[0] * uy - planet[1] * ux;
  const ct = Math.cos(t);
  const st = Math.sin(t);
  const wx = ux * ct + vx * st;
  const wy = uy * ct + vy * st;
  const wz = uz * ct + vz * st;
  const c = Math.cos(ORBITAL.ringOpening * DEG);
  const s = Math.sin(ORBITAL.ringOpening * DEG);
  out[0] = c * wx - s * planet[0];
  out[1] = c * wy - s * planet[1];
  out[2] = c * wz - s * planet[2];
  return out;
}

/**
 * How much of the sun's disc a place on the floor sees (0..1): the sun comes in over the rim on its side of the ring, and near the
 * ends of the day the land that climbs toward it is in the way. `x` is the place's world x, `sinEl` the sine of the sun's elevation there.
 */
export function orbitalSunSeen(ring: OrbitalRing, sun: readonly number[], x: number, sinEl: number): number {
  const toRim = sun[0] < 0 ? x - ring.rims[0] : ring.rims[1] - x;
  const thr = (toRim * (1 - sun[0] * sun[0])) / (Math.max(Math.abs(sun[0]), 0.05) * 2 * ring.radius);
  const t = Math.min(1, Math.max(0, (sinEl - thr) / 0.04));
  return t * t * (3 - 2 * t);
}

/** The world x the circuit's light is worked out for: it lies some 700 m inside the higher rim. */
const circuitX = (ring: OrbitalRing): number => ring.rims[1] - 700;

const _sun: [number, number, number] = [0, 0, 0];

/**
 * Whose light the circuit is in at a phase of the day: +1 the sun's in full, -1 the lit side of the ring's in full, and through 0
 * as the sun goes behind the land or comes out from behind it (the light is at its faintest then, and changes hands).
 */
export function orbitalLight(ring: OrbitalRing, phaseDeg: number): number {
  const sun = orbitalSun(phaseDeg, _sun);
  return 2 * orbitalSunSeen(ring, sun, circuitX(ring), sun[1]) - 1;
}

/** The two phases of the day at which the light changes hands (`orbitalLight` is 0): just after sunrise, just before sunset. */
export function orbitalHandovers(ring: OrbitalRing): [number, number] {
  // (the light is the ring's at a and the sun's at b)
  let a = -20;
  let b = 60;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (orbitalLight(ring, m) > 0) b = m;
    else a = m;
  }
  const up = (a + b) / 2;
  return [up, 180 - up];
}

/**
 * Unit direction toward the middle of the lit side of the ring while the sun is down: 54 degrees to the north of the zenith at
 * sunset, overhead at midnight, 54 degrees to the south at sunrise. Written into `out`.
 */
export function orbitalRingLight(phaseDeg: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const psi = wrap360(phaseDeg - 90) - 180; // -90 at sunset, 0 at midnight, +90 at sunrise
  const tilt = Math.max(-58, Math.min(58, -psi * 0.6)) * DEG;
  out[0] = 0;
  out[1] = Math.cos(tilt);
  out[2] = Math.sin(tilt);
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// The look of an hour
// ─────────────────────────────────────────────────────────────────────────────

/** The numbers of the look that are not geometry: dials, like the presets of the other circuits. `sky` is the sky's radiance scale. */
interface HourLook {
  phase: number;
  sunE: number;
  sky: number;
  exposure: number;
  darkness: number;
  stars: number;
  haze: number;
  hemi: number;
  env: number;
  cloud: number;
  warmth: number;
  planetLum: number;
}

/**
 * The hours the look is set at, round the clock: the game's six times of day, and the two ends of the night between them (the sky
 * is dark a quarter of a minute after sunset and until as long before sunrise: the twilight of a ring is short). Between two of them
 * every number is on the straight line (brightnesses in the log domain).
 */
const HOURS: HourLook[] = [
  { phase: 8, sunE: 3.2, sky: 9.6, exposure: 4.2, darkness: 0.22, stars: 0.12, haze: 1.3, hemi: 0.5, env: 1.35, cloud: 0.36, warmth: 0.5, planetLum: 0.2 }, // dawn
  { phase: 32, sunE: 3.5, sky: 9.45, exposure: 1.75, darkness: 0.0, stars: 0.0, haze: 1.1, hemi: 0.4, env: 1.0, cloud: 0.36, warmth: 0.25, planetLum: 0.2 }, // morning
  { phase: 90, sunE: 3.7, sky: 9.62, exposure: 1.4, darkness: 0.0, stars: 0.0, haze: 0.9, hemi: 0.36, env: 1.0, cloud: 0.36, warmth: 0.05, planetLum: 0.25 }, // noon
  { phase: 164, sunE: 3.4, sky: 9.52, exposure: 2.5, darkness: 0.05, stars: 0.06, haze: 1.0, hemi: 0.45, env: 1.4, cloud: 0.36, warmth: 0.45, planetLum: 0.3 }, // golden
  { phase: 176.6, sunE: 3.0, sky: 8.7, exposure: 5.0, darkness: 0.55, stars: 0.5, haze: 1.1, hemi: 0.6, env: 1.3, cloud: 0.3, warmth: 0.25, planetLum: 0.12 }, // dusk
  { phase: 194, sunE: 3.0, sky: 0.5, exposure: 4.6, darkness: 0.92, stars: 0.9, haze: 1.0, hemi: 0.6, env: 1.9, cloud: 0.2, warmth: -0.15, planetLum: 0.1 }, // nightfall
  { phase: 270, sunE: 3.0, sky: 0.145, exposure: 4.4, darkness: 1.0, stars: 1.0, haze: 0.9, hemi: 0.6, env: 2.1, cloud: 0.16, warmth: -0.35, planetLum: 0.1 }, // night
  { phase: 348, sunE: 3.0, sky: 0.5, exposure: 4.6, darkness: 0.9, stars: 0.9, haze: 1.1, hemi: 0.6, env: 1.9, cloud: 0.2, warmth: -0.1, planetLum: 0.1 }, // daybreak
];

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lerpLog = (a: number, b: number, t: number): number => (a > 0 && b > 0 ? a * Math.pow(b / a, t) : lerp(a, b, t));

function hourLook(phaseDeg: number): HourLook {
  const p = wrap360(phaseDeg);
  const n = HOURS.length;
  let i = n - 1;
  for (let k = 0; k < n; k++) if (HOURS[k].phase <= p) i = k;
  const a = HOURS[i];
  const b = HOURS[(i + 1) % n];
  const span = wrap360(b.phase - a.phase) || 360;
  const t = wrap360(p - a.phase) / span;
  return {
    phase: p,
    sunE: lerp(a.sunE, b.sunE, t),
    sky: lerpLog(a.sky, b.sky, t),
    exposure: lerpLog(a.exposure, b.exposure, t),
    darkness: lerp(a.darkness, b.darkness, t),
    stars: lerp(a.stars, b.stars, t),
    haze: lerp(a.haze, b.haze, t),
    hemi: lerp(a.hemi, b.hemi, t),
    env: lerp(a.env, b.env, t),
    cloud: lerp(a.cloud, b.cloud, t),
    warmth: lerp(a.warmth, b.warmth, t),
    planetLum: lerp(a.planetLum, b.planetLum, t),
  };
}

function angles(d: readonly number[]): { el: number; az: number } {
  return { el: Math.asin(Math.max(-1, Math.min(1, d[1]))) / DEG, az: Math.atan2(d[0], d[2]) / DEG };
}

/**
 * The look of the circuit at a phase of the ring's day, as a preset the solver understands: the light-casting body (the sun, or the
 * lit side of the ring), how strong its light is, and the dials of that hour.
 */
export function orbitalHour(ring: OrbitalRing, phaseDeg: number): TodPreset {
  const h = hourLook(phaseDeg);
  const sun = angles(orbitalSun(h.phase));
  const k = orbitalLight(ring, h.phase);
  const common = {
    skyGain: 1,
    skyScale: h.sky,
    exposure: h.exposure,
    darkness: h.darkness,
    stars: h.stars,
    haze: h.haze,
    hemi: h.hemi,
    env: h.env,
    cloud: h.cloud,
    warmth: h.warmth,
    planetLum: h.planetLum,
    // the sky keeps the colours of the true sun's hour (a few degrees under the horizon and it has none left to give)
    skyElDeg: Math.max(sun.el, -3),
    phaseDeg: h.phase,
  };
  if (k > 0) return { ...common, elDeg: sun.el, azDeg: sun.az, sunE: h.sunE * k, moon: false };
  const body = angles(orbitalRingLight(h.phase));
  // warm from the low sun on the land at the ends of the night, the cool white of a noon far overhead in the middle of it
  const deep = Math.min(1, Math.abs(wrap360(h.phase - 90) - 180) / 90);
  const lightRGB: [number, number, number] = [lerp(0.8, 1.0, deep), lerp(0.88, 0.9, deep), lerp(1.0, 0.76, deep)];
  return { ...common, elDeg: body.el, azDeg: body.az, sunE: ORBITAL.ringLight * -k, moon: true, trueSunElDeg: sun.el, trueSunAzDeg: sun.az, lightRGB };
}

/**
 * The phases a turning day is solved at (degrees, ascending): close together where the look changes fast (the ends of the day),
 * far apart at noon and in the night, with the game's six hours and the two hand-overs of the light among them, so that the day
 * passes through exactly the looks a still hour has.
 */
export function orbitalKeyPhases(ring: OrbitalRing): number[] {
  const [up, down] = orbitalHandovers(ring);
  const list = [0, 2.5, 4.5, up, 8, 9.5, 12, 16, 23, 32, 48, 68, 90, 112, 132, 150, 158, 164, 167.5, 170.5, down, 176.6, 179, 182, 186, 194, 212, 240, 270, 300, 328, 348, 354, 357.5];
  return [...new Set(list.map((p) => Math.round(wrap360(p) * 1000) / 1000))].sort((a, b) => a - b);
}

// ─────────────────────────────────────────────────────────────────────────────
// What the sky shader draws the ring with
// ─────────────────────────────────────────────────────────────────────────────

/** What the sky shader draws the ring with (EnvSolution.orbital). */
export interface OrbitalLook {
  ring: OrbitalRing;
  /** The phase of the ring's day (degrees). */
  phase: number;
  /** cos and sin of it: the stars turn by it. */
  rot: [number, number];
  planet: [number, number, number];
  pole: [number, number, number];
  /** Radiance of the planet's sunlit cloud tops (an artistic level per hour: the eye's, not the light meter's). */
  planetLum: number;
  landSun: RGB;
  landAmb: RGB;
  lights: number;
  /** The light on the white structure of the glass (ambient radiance per unit albedo). */
  structure: RGB;
  /** On a ring that goes round its star: what the shade over the sun lets through of its disc as a whole (the phase is the day's). */
  sunFilter: RGB | null;
}

const _planet: [number, number, number] = [0, 0, 0];

/** Put the sky's bodies where they are at a phase of the day (the geometry of the look; the levels are left alone). */
export function orbitalTurn(look: OrbitalLook, phaseDeg: number): OrbitalLook {
  const sun = orbitalSun(phaseDeg, _sun);
  const planet = orbitalPlanet(phaseDeg, _planet);
  look.phase = wrap360(phaseDeg);
  look.rot[0] = Math.cos(phaseDeg * DEG);
  look.rot[1] = Math.sin(phaseDeg * DEG);
  look.planet[0] = planet[0];
  look.planet[1] = planet[1];
  look.planet[2] = planet[2];
  orbitalPole(planet, sun, look.pole);
  return look;
}

export function orbitalLook(ring: OrbitalRing, phaseDeg: number, planetLum: number, skyAmbient: RGB, light: RGB): OrbitalLook {
  const world = ring.shades ? SOLAR : ring.great ? GREAT : ORBITAL;
  return orbitalTurn(
    {
      ring,
      phase: 0,
      rot: [1, 0],
      planet: [1, 0, 0],
      pole: [0, 1, 0],
      planetLum,
      landSun: world.landSun,
      landAmb: world.landAmb,
      lights: world.lights,
      structure: [skyAmbient[0] * 0.5 + light[0] * 0.05, skyAmbient[1] * 0.5 + light[1] * 0.05, skyAmbient[2] * 0.5 + light[2] * 0.05],
      sunFilter: ring.shades ? shadeLight(ring.shades, phaseDeg) : null,
    },
    phaseDeg,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// A great ring (an Orbital): `OrbitalRing.great`
// ─────────────────────────────────────────────────────────────────────────────
//
// The same geometry at another size. A ring 1.855 million km in radius weighs 1 g when it turns once in 24 hours: it is in orbit
// about its star as a planet is (it does not go round the star: the star would stand at its zenith for ever), tilted to its orbit
// as the Earth is to its own, and its day is its turning. Everything above holds, with other numbers: the axis lies along world x,
// the sun circles the east end of it, one phase says where everything is. But the floor is flat (a kilometre of it rises a
// quarter of a millimetre), the air is a whole atmosphere under an open sky, and an hour lasts an hour: the look of a race is one
// of the game's six times of day, as on the ground, with the sun where the ring's geometry puts it.
//
//   the sun    66.6 degrees from the east end of the axis (the ring's midsummer: 90 less the tilt of 23.4): it rises in the
//              north-north-east, stands 66.6 degrees high due east at noon and sets in the south-south-east
//   the arch   the rest of the ring: it stands on the horizon due north and due south and goes over the zenith. Half of it is in
//              its day: the half toward the north in the evening (from the horizon to the zenith at sunset), the half toward the
//              south in the morning, the top of it at midnight. That half is the light of the night: several hundred full moons.

export const GREAT = {
  /** Seconds the ring takes to turn once (2 pi sqrt(r / g) for a floor 1.855 million km from the axis): a day. */
  daySeconds: 86400,
  /** Degrees between the sun and the east end of the axis: the sun's height at noon. */
  sunAxis: 66.6,
  /** The phase of the hour called night (degrees): two hours after sunset, when the lit half of the arch stands from the north over the zenith. */
  nightPhase: 210,
  /** The light of the arch on the circuit at night (the directional light's strength: a little under twice the moon's on the ground). */
  archLight: 0.92,
  /** The night sky's own share of that light, the exposure of the night and how many of the stars it leaves. */
  nightSky: 0.62,
  nightExposure: 3.4,
  nightStars: 0.8,
  /** The air is an island's, far from anything: the visibility is this many times an ordinary day's. */
  clarity: 1.6,
  /** Sunlight on the ring's land, radiance per unit albedo at normal incidence (the half of the arch that is in its day). */
  landSun: [1.0, 0.97, 0.92] as RGB,
  /** The light of its own sky on it. */
  landAmb: [0.06, 0.075, 0.1] as RGB,
  /** The lights of its night side (radiance of a bright stretch of coast). */
  lights: 0.14,
};

/** The phase of a great ring's day at which the sun stands `elDeg` high, before noon or after it. */
function greatPhaseAt(elDeg: number, afternoon: boolean): number {
  const p = Math.asin(Math.min(1, Math.sin(elDeg * DEG) / Math.sin(GREAT.sunAxis * DEG))) / DEG;
  return afternoon ? 180 - p : p;
}

/**
 * The phase of a great ring's day at each of the game's times of day: the sun stands as high as it does at that hour on the
 * ground (noon is its highest: 66.6 degrees), and night is `GREAT.nightPhase`.
 */
export const GREAT_PHASE: Record<TimeOfDay, number> = {
  dawn: greatPhaseAt(TOD.dawn.elDeg, false),
  morning: greatPhaseAt(TOD.morning.elDeg, false),
  noon: 90,
  golden: greatPhaseAt(TOD.golden.elDeg, true),
  dusk: greatPhaseAt(TOD.dusk.elDeg, true),
  night: GREAT.nightPhase,
};

/**
 * Unit direction toward the middle of the lit half of the arch while the sun is down: the lit half runs from the north horizon to
 * the zenith at sunset, lies across the zenith at midnight and runs from the zenith to the south horizon at sunrise, so its middle
 * goes from 45 degrees above the north horizon over the top to 45 degrees above the south. Written into `out`.
 */
export function greatArchLight(phaseDeg: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const psi = wrap360(phaseDeg - 90) - 180; // -90 at sunset, 0 at midnight, +90 at sunrise
  const tilt = (-psi / 2) * DEG;
  out[0] = 0;
  out[1] = Math.cos(tilt);
  out[2] = Math.sin(tilt);
  return out;
}

/**
 * The look of a circuit on a great ring at one of the game's times of day, as a preset the solver understands: the ground's own
 * preset for that hour (the sky is an ordinary sky), with the sun where the ring's geometry puts it; and at night the light of the
 * lit half of the arch in place of the moon's, from where that half stands.
 */
export function greatHour(timeOfDay: TimeOfDay): TodPreset {
  const base = TOD[timeOfDay];
  const phase = GREAT_PHASE[timeOfDay];
  const sun = angles(orbitalSun(phase, _sun, GREAT.sunAxis));
  if (timeOfDay !== 'night') return { ...base, elDeg: sun.el, azDeg: sun.az, phaseDeg: phase };
  const body = angles(greatArchLight(phase));
  return {
    ...base,
    elDeg: body.el,
    azDeg: body.az,
    sunE: GREAT.archLight,
    skyGain: GREAT.nightSky / GREAT.archLight,
    exposure: GREAT.nightExposure,
    stars: GREAT.nightStars,
    moon: true,
    trueSunElDeg: sun.el,
    trueSunAzDeg: sun.az,
    // the daylight of a world, given back: white, a little to the blue of its seas and its air
    lightRGB: [0.84, 0.91, 1.0],
    phaseDeg: phase,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// A ring that goes round its star: `OrbitalRing.shades`
// ─────────────────────────────────────────────────────────────────────────────
//
// The same sum once more. A floor that turns once in nine days weighs 1 g at 150.2 million km from its axis: the size of the Earth's
// orbit, within half a part in a hundred. So this ring does go round its star, with the star at its centre, and three things follow:
//
//   the sun     is at the zenith (the axis is overhead, and the star is on it), at every hour and for ever. It does not rise or set
//               and nothing on the ground ever casts a long shadow by it.
//   the day     is made by shades: nine sheets of foil on a circle three tenths of the way out from the star, each a twentieth of
//               the way round. They stand still (the star's light holds them up against its pull: what they stop is what carries
//               them) and the ring turns under them, so every place passes under one of them once in a ninth of a turn: a day of
//               twenty-four hours, half of it night. One number says where a place is in it, as on the other rings: the phase of
//               its day in degrees (0 = the edge of the foil uncovers the middle of the sun, 90 = noon, 180 = it covers it again,
//               270 = midnight). The land to the north is later in its day (the ring turns northward): 40 degrees of the ring to a
//               day, so the arch has nine days and nine nights along it.
//   the evening is the edge of a shade. A bare edge would only dim a white light for half an hour; the foil is edged with film, a
//               few hours wide, rose on the side that brings the morning and amber on the side that brings the evening, deeper
//               toward the foil. The golden hour of this place is a gold sun straight overhead.
//
// At night the light is the arch's: the stripes of it that are in their day, on both sides, the nearer one to the south (where the
// evening has gone) and low. The game's sun is drawn three times life size, and so the shades are: what is drawn is kept true to
// itself (the phases of the six hours are where the drawn disc is as far behind the drawn film as it should look).

export const SOLAR = {
  /** Seconds of a day: a turn of the ring (2 pi sqrt(r / g)) over the number of its shades. */
  daySeconds: 86400,
  /** The drawn sun's angular radius (radians): the sky dome's own. */
  sunRadius: 0.0135,
  /**
   * The film along a shade's two edges: its colour at depth 1, how deep it is where it meets the foil, its width (degrees of
   * phase), and what its inner half goes over to, which is what it lets through beside the foil itself: amber into crimson on the
   * side that brings the evening (the last light is an ember under a sky gone to plum), rose into violet on the side that brings
   * the morning.
   */
  evening: { tint: [1.0, 0.6, 0.27] as RGB, depth: 2.0, width: 46, deep: [0.5, 0.11, 0.2] as RGB },
  morning: { tint: [1.0, 0.68, 0.6] as RGB, depth: 1.8, width: 44, deep: [0.44, 0.2, 0.5] as RGB },
  /** The phase of the hour called night (degrees): three hours after the sun went out. */
  nightPhase: 225,
  /** The light of the arch on the circuit at night (the directional light's strength), and how far from the zenith it leans to the south (degrees). */
  archLight: 0.92,
  archLean: 20,
  nightSky: 0.62,
  nightExposure: 3.4,
  nightStars: 0.85,
  /** Dry air over rock: the visibility is this many times an ordinary day's. */
  clarity: 2.1,
  /** Sunlight on the ring's land, radiance per unit albedo (the stripes of the arch that are in their day). */
  landSun: [1.0, 0.97, 0.92] as RGB,
  landAmb: [0.06, 0.075, 0.1] as RGB,
  lights: 0.1,
  /** What the ground gives back of the light that falls on it: sandstone, in place of a meadow's grey-green. */
  ground: [0.4, 0.25, 0.17] as RGB,
};

/** The phase of a shaded ring's day at each of the game's times of day (degrees). */
export const SHADE_PHASE: Record<TimeOfDay, number> = { dawn: 356, morning: 46, noon: 90, golden: 156, dusk: 185, night: SOLAR.nightPhase };

/** How many degrees of the phase of the day the drawn sun's radius is, on a ring with these shades. */
export function shadeSunPhase(shades: RingShades): number {
  // (near the zenith a shade's edge crosses f / (1 - f) of a degree of sky for a degree round the star, and a day is 360 / count of those)
  const skyPerPhase = shades.orbit / ((1 - shades.orbit) * shades.count);
  return SOLAR.sunRadius / DEG / skyPerPhase;
}

/** What a shade lets through at a phase of the day, on a line of sight: nothing under the foil, the film's colour beside it. Written into `out`. */
export function shadeFilm(phaseDeg: number, out: RGB = [0, 0, 0]): RGB {
  const e = wrap360(phaseDeg - 90) - 180; // from the middle of the night: negative before it (the evening), positive after (the morning)
  const a = Math.abs(e) - 90;
  if (a < 0) {
    out[0] = out[1] = out[2] = 0;
    return out;
  }
  const film = e < 0 ? SOLAR.evening : SOLAR.morning;
  const u = Math.max(0, 1 - a / film.width);
  const g = film.depth * Math.pow(u, 1.5);
  const t = Math.min(1, Math.max(0, (u - 0.5) / 0.5));
  const k = t * t * (3 - 2 * t);
  out[0] = Math.pow(film.tint[0], g) * (1 - k) + film.deep[0] * k;
  out[1] = Math.pow(film.tint[1], g) * (1 - k) + film.deep[1] * k;
  out[2] = Math.pow(film.tint[2], g) * (1 - k) + film.deep[2] * k;
  return out;
}

const _film: RGB = [0, 0, 0];

/** The light of the sun as a whole at a phase of the day: `shadeFilm` over the disc (the edge of the foil is a straight line across it). */
export function shadeLight(shades: RingShades, phaseDeg: number, out: RGB = [0, 0, 0]): RGB {
  const S = shadeSunPhase(shades);
  const n = 48;
  let r = 0;
  let g = 0;
  let b = 0;
  let w = 0;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * 2 - 1;
    const c = Math.sqrt(1 - x * x);
    shadeFilm(phaseDeg + S * x, _film);
    r += _film[0] * c;
    g += _film[1] * c;
    b += _film[2] * c;
    w += c;
  }
  out[0] = r / w;
  out[1] = g / w;
  out[2] = b / w;
  return out;
}

/** Unit direction toward the star from the circuit: over the middle of the band, so a hair off the zenith. (World x; the circuit is near x = 0.) */
export function shadeSun(ring: OrbitalRing, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const mid = (ring.rims[0] + ring.rims[1]) / 2;
  const l = Math.hypot(mid, ring.radius);
  out[0] = mid / l;
  out[1] = ring.radius / l;
  out[2] = 0;
  return out;
}

/** The dials of each hour that are not the ground's own: exposure for a light that falls straight on the ground, and the mist of a canyon morning. */
const SHADE_DIALS: Record<TimeOfDay, Partial<TodPreset>> = {
  dawn: { sunE: 3.5, skyGain: 2.7, exposure: 3.6, darkness: 0.3, stars: 0.3, haze: 1.5, hemi: 0.75, warmth: 0.25 },
  morning: { sunE: 3.6, skyGain: 2.6, exposure: 1.25, darkness: 0, stars: 0, haze: 1.25, hemi: 0.7, warmth: 0.12 },
  noon: { sunE: 3.7, skyGain: 2.6, exposure: 1.1, darkness: 0, stars: 0, haze: 0.8, hemi: 0.7, warmth: 0 },
  golden: { sunE: 3.7, skyGain: 2.6, exposure: 1.9, darkness: 0.05, stars: 0.04, haze: 1.0, hemi: 0.75, warmth: 0.3 },
  dusk: { sunE: 3.7, skyGain: 2.8, exposure: 6.0, darkness: 0.6, stars: 0.45, haze: 1.1, hemi: 0.8, warmth: 0.15 },
  night: {},
};

/**
 * The look of a circuit on a ring that goes round its star at one of the game's times of day, as a preset the solver understands:
 * the sun at the zenith at every hour, with what the shade lets through of it (`sunFilter`); and at night the light of the arch.
 */
export function shadeHour(ring: OrbitalRing, timeOfDay: TimeOfDay): TodPreset {
  const shades = ring.shades;
  if (!shades) return greatHour(timeOfDay);
  const base = TOD[timeOfDay];
  const phase = SHADE_PHASE[timeOfDay];
  const sun = angles(shadeSun(ring, _sun));
  if (timeOfDay !== 'night') {
    return { ...base, ...SHADE_DIALS[timeOfDay], elDeg: sun.el, azDeg: sun.az, moon: false, sunFilter: shadeLight(shades, phase), phaseDeg: phase };
  }
  return {
    ...base,
    elDeg: 90 - SOLAR.archLean,
    azDeg: 180,
    sunE: SOLAR.archLight,
    skyGain: SOLAR.nightSky / SOLAR.archLight,
    exposure: SOLAR.nightExposure,
    stars: SOLAR.nightStars,
    moon: true,
    trueSunElDeg: sun.el,
    trueSunAzDeg: sun.az,
    skyElDeg: 60,
    lightRGB: [0.86, 0.91, 1.0],
    phaseDeg: phase,
  };
}
