/**
 * Environment solver (owner: render). Pure maths, no three.js: turns (TimeOfDay, Weather) into the
 * numbers the sky shader, light rig, fog and tone mapper consume. Cached per (tod, weather).
 */
import type { EnvironmentSettings, HomeGalaxy, OrbitalRing } from '../core/contracts';
import { WEATHER_WATER } from '../core/values';
import { computeSkyModel, FOG_TABLE_SIZE, type RGB, type SkyModel } from './atmosphere';
import { GREAT, GREAT_PHASE, greatHour, ORBITAL, ORBITAL_PHASE, orbitalHour, orbitalLight, orbitalLook, orbitalRingLight, orbitalSun, orbitalTurn, shadeHour, SHADE_PHASE, SOLAR, type OrbitalLook } from './orbital';
import { directionFromAngles, TOD, TOD_WINTER, WEATHER, WEATHER_WINTER, type TodPreset, type WeatherPreset } from './presets';

const DEG = Math.PI / 180;

export interface EnvSolution {
  settings: EnvironmentSettings;
  tod: TodPreset;
  weather: WeatherPreset;
  model: SkyModel;
  /** Unit direction toward the light-casting body (sun, or moon at night). */
  sunDir: [number, number, number];
  /** Unit direction toward the true sun (differs from sunDir only at night). */
  trueSunDir: [number, number, number];
  sunElevation: number;
  /** Directional light. */
  lightColor: RGB;
  lightIntensity: number;
  /** Multiplier of LUT radiance -> scene radiance. */
  skyScale: number;
  /** Sun disc HDR radiance (colour included). */
  sunRadiance: RGB;
  ground: RGB;
  /** Radiance an up-facing white surface sees from the sky (scene units). */
  skyAmbient: RGB;
  cloudLight: RGB;
  cloudAmbient: RGB;
  haze: RGB;
  hemiSky: RGB;
  hemiGround: RGB;
  fogDensity: number;
  /** Horizon table scaled to scene radiance, already overcast-desaturated. */
  fogTable: Float32Array;
  /** The part of `fogTable` that is the sun's own in-scatter (same scaling): the fog keeps it by the sunlit share of the view ray. */
  fogTableSun: Float32Array;
  fogColor: RGB;
  exposure: number;
  darkness: number;
  /** Image-based light multiplier. */
  envIntensity: number;
  shadowIntensity: number;
  warmth: number;
  stars: number;
  moonLight: RGB;
  /** 1 under a rain-bearing deck (see WeatherPreset.deck), 0 for the dry skies. */
  deck: number;
  deckDark: number;
  scud: number;
  /** Colours of the deck: pale haze toward the horizon and the thick, darker underside overhead. */
  deckLo: RGB;
  deckHi: RGB;
  /** Warm chroma of a low sun / the moon, added under the deck near the horizon. */
  glow: RGB;
  /** Beer-Lambert rain-haze extinction, 1/m (0 when dry). */
  rainFog: number;
  /** How much of the moon shows (0 by day): the full disc in a clear night, a glow behind the deck in the rain. */
  moonVis: number;
  /** Northern lights, 0..1: a winter circuit's clear night (and a hint at the blue hours), none under cloud. */
  aurora: number;
  /**
   * The light of a megacity in its own air (scene radiance; black everywhere else and by day): what the sky shader adds toward the
   * horizon. The fog table, the haze, the deck's colours and the sky's ambient already carry their share of it.
   */
  city: RGB;
  /** How much of the galaxy shows over a circuit far outside it (`EnvironmentSettings.home`): 0 by day and under cloud, 1 in a clear night. */
  home: number;
  /** The horizontal direction (x, z, unit) the bright side of the sky and of the haze is at: the sun's, or at night the moon's. */
  skyAz: [number, number];
  /** Inside an orbital ring: what the sky draws the ring with (null everywhere else). */
  orbital: OrbitalLook | null;
  /**
   * A look between two solved hours of a turning day (`mixHours`): the sky is the blend of two LUTs, `model`'s and this one's
   * (`mix` of the way to it), each at its own share of `skyScale`. Null for a solved look.
   */
  lutB: { model: SkyModel; mix: number; shareA: number; shareB: number } | null;
}

const cache = new Map<string, EnvSolution>();

function lum(c: RGB): number {
  return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
}

function desat(c: RGB, amount: number): RGB {
  const l = lum(c);
  return [c[0] + (l - c[0]) * amount, c[1] + (l - c[1]) * amount, c[2] + (l - c[2]) * amount];
}

function scale(c: RGB, s: number): RGB {
  return [c[0] * s, c[1] * s, c[2] * s];
}

function mul(a: RGB, b: RGB): RGB {
  return [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
}

/** The horizontal direction of a body in the sky (x, z, unit); +x when it stands at the zenith. */
function horizontal(d: { x: number; z: number }): [number, number] {
  const l = Math.hypot(d.x, d.z);
  return l > 1e-5 ? [d.x / l, d.z / l] : [1, 0];
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Flash strength (0..1) for `render.lightning()` from the distance of a strike: a strike 2-3 km away is a hard flash,
 * one 10 km away only a faint flicker on the clouds. (The audio's thunder events lie between 2.5 and 10 km.)
 */
export function lightningStrength(distanceKm: number): number {
  const k = 1 - Math.min(1, Math.max(0, ((Number.isFinite(distanceKm) ? distanceKm : 6) - 2) / 9));
  return 0.18 + 0.82 * k * k;
}

export function envKey(s: EnvironmentSettings): string {
  return `${s.winter ? 'winter/' : s.megacity ? 'megacity/' : s.orbital ? `orbital${s.orbital.radius}/` : s.home ? `home${s.home.azDeg}:${s.home.elDeg}/` : ''}${s.timeOfDay}/${s.weather}`;
}

/**
 * The glow of a megacity after dark, per unit of darkness (scene radiance toward the horizon in a clear night): the violet of a
 * hundred thousand signs in humid air, about as bright again as the night's own haze. `fog` thickens the air (the towers a
 * kilometre away stand in haze): by day a little, after dark a good deal more. Dials, like the presets.
 */
export const MEGACITY = { glow: [0.03, 0.0105, 0.046] as RGB, fogDay: 1.3, fogNight: 2.3, stars: 0.9 };

/**
 * The night of a place far outside the galaxy (`EnvironmentSettings.home`). The galaxy's light is the colour of all its stars
 * together, which is nearly white and a little warm (not the blue of moonlight, which is the sun's own light seen by dark-adapted
 * eyes), and it is drawn far brighter than it would be: the whole of it is as bright as one bright star, and a full moon is a
 * hundred and eighty thousand times that. The picture is exposed for it, as a camera would be, and the ground is lit to match.
 */
export const HOME = {
  /** The light it casts, as a share of a moonlit night's. */
  light: 0.8,
  colour: [0.96, 0.9, 0.8] as RGB,
  /** It comes out as the stars would, twice as early: it is the first thing in the dusk, and the only one. */
  early: 2,
};

/** The hour of a place far outside the galaxy: the game's own, but the light of its night comes from the galaxy, where that stands. */
function homeHour(home: HomeGalaxy, tod: TodPreset): TodPreset {
  return tod.moon ? { ...tod, elDeg: home.elDeg, azDeg: home.azDeg, sunE: tod.sunE * HOME.light, lightRGB: HOME.colour } : tod;
}

/** The ring a circuit's settings put it in, if any (a winter or megacity circuit is not in one). */
function ringOf(settings: EnvironmentSettings): OrbitalRing | null {
  return settings.winter !== true && settings.megacity !== true ? (settings.orbital ?? null) : null;
}

export async function solveEnvironment(settings: EnvironmentSettings, yieldFn?: () => Promise<void>): Promise<EnvSolution> {
  const key = envKey(settings);
  const hit = cache.get(key);
  if (hit) return hit;
  const ring = ringOf(settings);
  const tod = ring ? (ring.shades ? shadeHour(ring, settings.timeOfDay) : ring.great ? greatHour(settings.timeOfDay) : orbitalHour(ring, ORBITAL_PHASE[settings.timeOfDay])) : (settings.winter === true ? TOD_WINTER : TOD)[settings.timeOfDay];
  return solveLook(settings, settings.home && !ring ? homeHour(settings.home, tod) : tod, key, yieldFn);
}

/**
 * The look of a circuit inside an orbital ring at any phase of the ring's day (degrees; see orbital.ts), in the settings' weather.
 * A turning day is a few dozen of these (`orbitalKeyPhases`) and `mixHours` between them.
 */
export async function solveOrbitalHour(settings: EnvironmentSettings, phaseDeg: number, yieldFn?: () => Promise<void>): Promise<EnvSolution> {
  const ring = ringOf(settings);
  // (the hours of a great ring are the game's six: its day does not turn during a race)
  if (!ring || ring.great) return solveEnvironment(settings, yieldFn);
  const key = `${envKey(settings)}@${phaseDeg.toFixed(3)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  return solveLook(settings, orbitalHour(ring, phaseDeg), key, yieldFn);
}

async function solveLook(settings: EnvironmentSettings, tod: TodPreset, key: string, yieldFn?: () => Promise<void>): Promise<EnvSolution> {
  const winter = settings.winter === true;
  const megacity = settings.megacity === true && !winter;
  const ring = ringOf(settings);
  // (a habitat ring's sky is its own: thin air under a canopy, the land for a horizon. A great ring's is an ordinary sky with an arch in it)
  const habitat = ring && !ring.great ? ring : null;
  // (far outside the galaxy: no star, no moon, and home)
  const home = !ring && settings.home ? settings.home : null;
  const weather = (winter ? WEATHER_WINTER : WEATHER)[settings.weather];
  const el = tod.elDeg * DEG;

  // (inside a ring the sky keeps the colours of the true sun's hour when the light comes from the lit side of the ring)
  const clearModel = await computeSkyModel({ sunElevation: (tod.skyElDeg ?? tod.elDeg) * DEG, mieScale: weather.mie * (tod.haze > 1.2 ? 1.25 : 1) }, yieldFn);
  // (a sun seen through a film lights the whole sky with the film's colour: the air scatters what it is given)
  const model = tod.sunFilter ? filteredModel(clearModel, tod.sunFilter) : clearModel;

  const sd = { x: 0, y: 0, z: 0 };
  directionFromAngles(tod.elDeg, tod.azDeg, sd);
  const ts = { x: 0, y: 0, z: 0 };
  if (tod.moon) directionFromAngles(tod.trueSunElDeg ?? -25, tod.trueSunAzDeg ?? 0, ts);
  else ts.x = sd.x, ts.y = sd.y, ts.z = sd.z;

  // Directional light: sunlight attenuated by the atmosphere; at night a cool moonlight.
  let T = model.sunTransmittance;
  const Tsun = T;
  const tMax = Math.max(T[0], T[1], T[2]);
  let lightColor: RGB;
  let lightIntensity: number;
  let moonLight: RGB = [0, 0, 0];
  if (tod.moon) {
    lightColor = tod.lightRGB ?? [0.58, 0.7, 1.0];
    lightIntensity = tod.sunE * weather.sun;
    moonLight = [0.85, 0.9, 1.0];
    T = [1, 1, 1];
  } else if (tMax > 1e-4) {
    lightColor = [T[0] / tMax, T[1] / tMax, T[2] / tMax];
    lightIntensity = tod.sunE * tMax * weather.sun;
  } else {
    lightColor = [1, 0.25, 0.08];
    lightIntensity = 0;
  }

  // under a night rain deck there is no moon and no sky glow: far darker than the dry night
  const nightDim = weather.deck > 0 ? 1 - 0.5 * tod.darkness : 1;
  const skyScale = (tod.skyScale ?? tod.sunE * tod.skyGain) * weather.sky * nightDim;
  const od = weather.overcast;

  // (inside a ring the disc that is drawn is always the true sun's: the land hides it when it is down)
  // (and the disc of a sun behind a film is drawn through the film by the sky, pixel by pixel: it is given the bare sun's)
  const sunRadiance: RGB = habitat ? scale(Tsun, 110 * (1 - od)) : tod.moon ? [0, 0, 0] : scale(tod.sunFilter ? clearModel.sunTransmittance : T, 110 * (1 - od));
  const sinEl = Math.max(0, sd.y);
  // A floodlit circuit under a night rain deck is not pitch black: the lamps and the glow of the track fill the
  // ambient (so cars and trackside things keep their shape). The sky itself stays black above.
  const fill = weather.deck > 0 ? 0.0034 * tod.darkness * tod.darkness : 0;
  const skyBase = desat(scale(model.skyMeanCos, skyScale * (habitat ? ORBITAL.ambient : 1)), od);
  // The light of a megacity: it comes on with the dark (a storm at noon lights the signs too), it is in the air at the horizon, in the
  // haze the towers fade into and on the underside of every cloud, and a share of it comes back down as ambient light.
  const darkness = Math.min(1, tod.darkness + weather.darken * (1 - tod.darkness));
  const cityK = megacity ? smoothstep(0.25, 0.95, darkness) : 0;
  const city: RGB = scale(MEGACITY.glow, cityK);
  const skyCos: RGB = [skyBase[0] + fill + city[0] * 0.3, skyBase[1] + fill * 0.86 + city[1] * 0.3, skyBase[2] + fill * 0.7 + city[2] * 0.3];
  const lightVec = scale(mul(lightColor, [1, 1, 1]), lightIntensity);

  // Ground fill (below the horizon / environment lower hemisphere): grey-green albedo under sun + sky; snow gives most of its light back
  // (and red rock a good deal of it, red: the shade of a canyon is lit by its other wall)
  const albedo: RGB = winter ? [0.74, 0.8, 0.9] : ring?.shades ? SOLAR.ground : [0.16, 0.17, 0.13];
  const ground: RGB = [
    albedo[0] * (skyCos[0] + (lightVec[0] * sinEl) / Math.PI),
    albedo[1] * (skyCos[1] + (lightVec[1] * sinEl) / Math.PI),
    albedo[2] * (skyCos[2] + (lightVec[2] * sinEl) / Math.PI),
  ];

  const cloudLight = scale(lightVec, tod.cloud);
  const cloudAmbient0 = desat(scale(model.skyMeanCos, skyScale * 1.5), od * 0.5);
  const haze0 = desat(scale(model.horizonSide, skyScale), od);
  // (the clouds are lit from below, the haze at the horizon is the glow itself)
  const cloudAmbient: RGB = [cloudAmbient0[0] + city[0] * 0.55, cloudAmbient0[1] + city[1] * 0.55, cloudAmbient0[2] + city[2] * 0.55];
  const haze: RGB = [haze0[0] + city[0], haze0[1] + city[1], haze0[2] + city[2]];

  const hemiSky = scale(skyCos, Math.PI * tod.hemi * 0.45);
  const hemiGround = scale(ground, Math.PI * tod.hemi * 0.45);

  // Visibility -> exp2 fog density.
  const visibility = (9000 * (habitat ? ORBITAL.clarity : ring ? (ring.shades ? SOLAR : GREAT).clarity : 1)) / (tod.haze * weather.fog * (megacity ? MEGACITY.fogDay + (MEGACITY.fogNight - MEGACITY.fogDay) * cityK : 1));
  const fogDensity = 2 / visibility;

  // A low sun still warms the horizon under a rain deck: the fog toward the sun keeps part of its colour.
  const deck = weather.deck;
  const lowSun = tod.moon ? 0 : 1 - smoothstep(0.02, 0.22, el);
  const fogTable = new Float32Array(FOG_TABLE_SIZE * 3);
  const fogTableSun = new Float32Array(FOG_TABLE_SIZE * 3);
  for (let k = 0; k < FOG_TABLE_SIZE; k++) {
    const phi = Math.PI * Math.pow(k / (FOG_TABLE_SIZE - 1), 2);
    const toSun = Math.cos(phi / 2) ** 2;
    const keep = deck > 0 ? Math.min(0.5, weather.glow * 0.4 * lowSun * toSun ** 3) : 0;
    const c = desat([model.fogTable[k * 3], model.fogTable[k * 3 + 1], model.fogTable[k * 3 + 2]], od * (1 - keep));
    fogTable[k * 3] = c[0] * skyScale;
    fogTable[k * 3 + 1] = c[1] * skyScale;
    fogTable[k * 3 + 2] = c[2] * skyScale;
    // (the sun's share of it goes through the very same steps, so that fogTable - fogTableSun is the sky's: never below 0)
    const cs = desat([model.fogTableSun[k * 3], model.fogTableSun[k * 3 + 1], model.fogTableSun[k * 3 + 2]], od * (1 - keep));
    fogTableSun[k * 3] = Math.min(fogTable[k * 3], cs[0] * skyScale);
    fogTableSun[k * 3 + 1] = Math.min(fogTable[k * 3 + 1], cs[1] * skyScale);
    fogTableSun[k * 3 + 2] = Math.min(fogTable[k * 3 + 2], cs[2] * skyScale);
  }
  // the city's glow is in the air on every side (under a rain deck it is added below, after the table is flattened)
  if (cityK > 0 && deck <= 0) for (let k = 0; k < FOG_TABLE_SIZE; k++) for (let c = 0; c < 3; c++) fogTable[k * 3 + c] += city[c];
  // Under a deck the haze has no sun-side glare: flatten the luminance of the horizon table (the colour toward a
  // low sun survives, its blinding brightness does not).
  let deckLo: RGB = haze;
  if (deck > 0) {
    let mean = 0;
    let n = 0;
    for (let k = 2; k < FOG_TABLE_SIZE; k++) {
      mean += lum([fogTable[k * 3], fogTable[k * 3 + 1], fogTable[k * 3 + 2]]);
      n++;
    }
    mean /= n;
    const flat = 0.9;
    const avg: RGB = [0, 0, 0];
    for (let k = 0; k < FOG_TABLE_SIZE; k++) {
      const l = lum([fogTable[k * 3], fogTable[k * 3 + 1], fogTable[k * 3 + 2]]);
      const f = l > 1e-7 ? 1 + (mean / l - 1) * flat : 1;
      for (let c = 0; c < 3; c++) {
        fogTable[k * 3 + c] *= f;
        fogTableSun[k * 3 + c] *= f;
      }
    }
    // (the rain hangs in the light of the signs: the mist the towers dissolve into glows with it)
    if (cityK > 0) for (let k = 0; k < FOG_TABLE_SIZE; k++) for (let c = 0; c < 3; c++) fogTable[k * 3 + c] += city[c] * 0.85;
    for (let k = 2; k < FOG_TABLE_SIZE; k++) for (let c = 0; c < 3; c++) avg[c] += fogTable[k * 3 + c] / (FOG_TABLE_SIZE - 2);
    deckLo = avg;
  }
  const fogColor: RGB = [fogTable[(FOG_TABLE_SIZE - 1) * 3], fogTable[(FOG_TABLE_SIZE - 1) * 3 + 1], fogTable[(FOG_TABLE_SIZE - 1) * 3 + 2]];

  // The thick underside overhead is darker than the horizon haze (much darker in a storm).
  // A night deck is faintly lit from below by the floodlights and the glow of the track.
  if (deck > 0) {
    const pol = 0.0042 * tod.darkness * (1 - 0.35 * weather.deckDark);
    deckLo = [deckLo[0] + pol * 1.0, deckLo[1] + pol * 0.78, deckLo[2] + pol * 0.55];
  }
  // the thick underside is a cool, desaturated grey-blue
  const deckHi0 = mul(scale(deckLo, 0.58 - 0.36 * weather.deckDark), [0.96, 0.995, 1.05]);
  // (the underside of a deck over a megacity is lit from below, overhead too)
  const deckHi: RGB = [deckHi0[0] + city[0] * 0.3, deckHi0[1] + city[1] * 0.3, deckHi0[2] + city[2] * 0.3];
  // chroma of the clear-sky horizon beside the sun, per unit luminance: a faint warm band above the horizon
  const hs = model.horizonSun;
  const hsl = Math.max(lum(hs), 1e-6);
  const glowK = deck > 0 ? weather.glow * 0.5 * lowSun * lum(deckLo) : 0;
  const glow: RGB = [((hs[0] - hsl) / hsl) * glowK, ((hs[1] - hsl) / hsl) * glowK, ((hs[2] - hsl) / hsl) * glowK];

  const sol: EnvSolution = {
    settings: { ...settings },
    tod,
    weather,
    model,
    sunDir: [sd.x, sd.y, sd.z],
    trueSunDir: [ts.x, ts.y, ts.z],
    sunElevation: el,
    lightColor,
    lightIntensity,
    skyScale,
    sunRadiance,
    ground,
    skyAmbient: skyCos,
    cloudLight,
    cloudAmbient,
    haze,
    hemiSky,
    hemiGround,
    fogDensity,
    fogTable,
    fogTableSun,
    fogColor,
    // the exposure compensation of a dim rainy day does not apply once the lights are on
    exposure: tod.exposure * (weather.deck > 0 ? (1 + (weather.exposure - 1) * (1 - tod.darkness)) * (1 - 0.22 * lowSun * (1 - tod.darkness)) : weather.exposure),
    // a storm brings the lamps and headlights on even at noon
    darkness,
    envIntensity: tod.env,
    shadowIntensity: weather.shadow,
    warmth: tod.warmth,
    stars: deck > 0 || home ? 0 : tod.stars * (1 - od) * (1 - MEGACITY.stars * cityK),
    home: home && deck <= 0 ? Math.min(1, tod.stars * HOME.early) * (1 - od) : 0,
    moonLight,
    deck,
    deckDark: weather.deckDark,
    scud: weather.scud,
    deckLo,
    deckHi,
    glow,
    rainFog: weather.rainFog * (0.8 + 0.2 * tod.haze),
    moonVis: tod.moon && !ring && !home ? (deck > 0 ? 0.6 : 1 - weather.overcast * 0.85) : 0,
    aurora: winter ? (tod.aurora ?? 0) * (1 - Math.min(1, weather.overcast * 1.1)) : 0,
    city,
    skyAz: horizontal(habitat ? ts : sd),
    orbital: ring ? orbitalLook(ring, tod.phaseDeg ?? (ring.shades ? SHADE_PHASE : ring.great ? GREAT_PHASE : ORBITAL_PHASE)[settings.timeOfDay], tod.planetLum ?? (ring.great ? 0 : 0.1), skyCos, lightVec) : null,
    lutB: null,
  };
  cache.set(key, sol);
  return sol;
}

/** A sky model under a sun of another colour: every radiance in it, channel by channel (scattering does not mix the colours). */
function filteredModel(m: SkyModel, f: RGB): SkyModel {
  const each = (a: Float32Array, stride: number): Float32Array => {
    const out = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += stride) {
      out[i] = a[i] * f[0];
      out[i + 1] = a[i + 1] * f[1];
      out[i + 2] = a[i + 2] * f[2];
      if (stride === 4) out[i + 3] = a[i + 3];
    }
    return out;
  };
  return {
    ...m,
    lut: each(m.lut, 4),
    sunTransmittance: mul(m.sunTransmittance, f),
    skyMeanCos: mul(m.skyMeanCos, f),
    skyMean: mul(m.skyMean, f),
    zenith: mul(m.zenith, f),
    horizonSun: mul(m.horizonSun, f),
    horizonSide: mul(m.horizonSide, f),
    horizonAway: mul(m.horizonAway, f),
    fogTable: each(m.fogTable, 3),
    fogTableSun: each(m.fogTableSun, 3),
  };
}

export function clearEnvironmentCache(): void {
  cache.clear();
}

// ─────────────────────────────────────────────────────────────────────────────
// Weather that changes
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Rain haze for a rain intensity: the presets' own pairs (rain 0.55 -> 0.0007 1/m, storm 1 -> 0.0016), straight lines between.
 * The haze is made by the rain falling, not by the clouds, so in a changing race it follows the rain and not the sky.
 */
export function rainFogFor(rain: number, winter = false): number {
  const r = Math.min(1, Math.max(0, rain));
  const ra = WEATHER_WATER.rain.rain;
  const rb = WEATHER_WATER.storm.rain;
  const table = winter ? WEATHER_WINTER : WEATHER;
  const fa = table.rain.rainFog;
  const fb = table.storm.rainFog;
  return r <= ra ? (fa * r) / ra : fa + ((fb - fa) * (r - ra)) / (rb - ra);
}

/** How far each family of the look has got when the sky is `s` of the way from its dry weather to its wet one. */
export interface SkyCurves {
  /** Direct sun: its light, the disc, the shadows. The clouds shut it out early. */
  sun: number;
  /** Ambient light, haze, fog and exposure: they follow the sky as a whole. */
  amb: number;
  /** The cumulus layer: more of the sky under cloud, thicker, darker, greyer. */
  cloud: number;
  /** How much of the sky the rain deck has closed over (it replaces the cumulus, in patches, and comes last). Its colours follow `amb`. */
  deck: number;
}

const smooth01 = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function skyCurves(s: number, out: SkyCurves = { sun: 0, amb: 0, cloud: 0, deck: 0 }): SkyCurves {
  const x = Math.min(1, Math.max(0, s));
  out.sun = smooth01(0.05, 0.6, x);
  out.amb = x;
  out.cloud = smooth01(0, 0.7, x);
  out.deck = smooth01(0.3, 0.92, x);
  return out;
}

/** A copy of a solution that owns all of its arrays, to be rewritten by `blendInto`. */
export function cloneSolution(a: EnvSolution): EnvSolution {
  const rgb = (c: RGB): RGB => [c[0], c[1], c[2]];
  return {
    ...a,
    settings: { ...a.settings },
    weather: { ...a.weather },
    sunDir: [a.sunDir[0], a.sunDir[1], a.sunDir[2]],
    trueSunDir: [a.trueSunDir[0], a.trueSunDir[1], a.trueSunDir[2]],
    lightColor: rgb(a.lightColor),
    sunRadiance: rgb(a.sunRadiance),
    ground: rgb(a.ground),
    skyAmbient: rgb(a.skyAmbient),
    cloudLight: rgb(a.cloudLight),
    cloudAmbient: rgb(a.cloudAmbient),
    haze: rgb(a.haze),
    hemiSky: rgb(a.hemiSky),
    hemiGround: rgb(a.hemiGround),
    fogTable: new Float32Array(a.fogTable),
    fogTableSun: new Float32Array(a.fogTableSun),
    fogColor: rgb(a.fogColor),
    moonLight: rgb(a.moonLight),
    deckLo: rgb(a.deckLo),
    deckHi: rgb(a.deckHi),
    glow: rgb(a.glow),
    city: rgb(a.city),
    skyAz: [a.skyAz[0], a.skyAz[1]],
    orbital: a.orbital
      ? { ...a.orbital, rot: [a.orbital.rot[0], a.orbital.rot[1]], planet: [a.orbital.planet[0], a.orbital.planet[1], a.orbital.planet[2]], pole: [a.orbital.pole[0], a.orbital.pole[1], a.orbital.pole[2]], structure: rgb(a.orbital.structure) }
      : null,
    lutB: a.lutB ? { ...a.lutB } : null,
  };
}

const _curves: SkyCurves = { sun: 0, amb: 0, cloud: 0, deck: 0 };

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Interpolate in the log domain (a ratio, like an exposure or a visibility, changes by the same factor per step). */
function mixLog(a: number, b: number, t: number): number {
  return a > 0 && b > 0 ? a * Math.pow(b / a, t) : mix(a, b, t);
}

function mixRgb(a: RGB, b: RGB, t: number, out: RGB): void {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

/**
 * The look of a sky `s` of the way from `dry` to `wet` (the same time of day) with `rain` falling, written into `out` (a
 * `cloneSolution`). Everything that is a number or a colour is blended, nothing is solved again: this runs every frame of a
 * race whose weather changes. The families of the look move at their own pace (`skyCurves`): the sun is shut out early, the
 * cumulus thickens, the rain deck comes last. The sky LUT is the dry weather's (the deck takes the sky over from it in the
 * shader); the haze of the rain follows the rain itself.
 */
export function blendInto(out: EnvSolution, dry: EnvSolution, wet: EnvSolution, s: number, rain: number): EnvSolution {
  const c = skyCurves(s, _curves);
  const o = out;
  o.settings.timeOfDay = dry.settings.timeOfDay;
  o.settings.weather = s < 0.5 ? dry.settings.weather : wet.settings.weather;
  o.tod = dry.tod;
  o.model = dry.model;
  const w = o.weather;
  const dw = dry.weather;
  const ww = wet.weather;
  w.coverage = mix(dw.coverage, ww.coverage, c.cloud);
  w.soft = mix(dw.soft, ww.soft, c.cloud);
  w.cirrus = mix(dw.cirrus, ww.cirrus, c.cloud);
  w.sun = mix(dw.sun, ww.sun, c.sun);
  w.sky = mix(dw.sky, ww.sky, c.amb);
  w.mie = mix(dw.mie, ww.mie, c.amb);
  w.overcast = mix(dw.overcast, ww.overcast, c.cloud);
  w.fog = mixLog(dw.fog, ww.fog, c.amb);
  w.shadow = mix(dw.shadow, ww.shadow, c.sun);
  w.exposure = mixLog(dw.exposure, ww.exposure, c.amb);
  w.dark = mix(dw.dark, ww.dark, c.cloud);
  w.deck = c.deck;
  w.deckDark = mix(dw.deckDark, ww.deckDark, c.amb);
  w.scud = mix(dw.scud, ww.scud, c.amb);
  w.rainFog = rainFogFor(rain, dry.settings.winter === true);
  w.darken = mix(dw.darken, ww.darken, c.amb);
  w.glow = mix(dw.glow, ww.glow, c.amb);

  for (let i = 0; i < 3; i++) o.sunDir[i] = dry.sunDir[i];
  for (let i = 0; i < 3; i++) o.trueSunDir[i] = dry.trueSunDir[i];
  o.sunElevation = dry.sunElevation;
  mixRgb(dry.lightColor, wet.lightColor, c.sun, o.lightColor);
  o.lightIntensity = mix(dry.lightIntensity, wet.lightIntensity, c.sun);
  o.skyScale = mix(dry.skyScale, wet.skyScale, c.amb);
  mixRgb(dry.sunRadiance, wet.sunRadiance, c.sun, o.sunRadiance);
  mixRgb(dry.ground, wet.ground, c.amb, o.ground);
  mixRgb(dry.skyAmbient, wet.skyAmbient, c.amb, o.skyAmbient);
  mixRgb(dry.cloudLight, wet.cloudLight, c.sun, o.cloudLight);
  mixRgb(dry.cloudAmbient, wet.cloudAmbient, c.amb, o.cloudAmbient);
  mixRgb(dry.haze, wet.haze, c.amb, o.haze);
  mixRgb(dry.hemiSky, wet.hemiSky, c.amb, o.hemiSky);
  mixRgb(dry.hemiGround, wet.hemiGround, c.amb, o.hemiGround);
  o.fogDensity = mixLog(dry.fogDensity, wet.fogDensity, c.amb);
  const ft = o.fogTable;
  for (let i = 0; i < ft.length; i++) ft[i] = dry.fogTable[i] + (wet.fogTable[i] - dry.fogTable[i]) * c.amb;
  const fs = o.fogTableSun;
  for (let i = 0; i < fs.length; i++) fs[i] = dry.fogTableSun[i] + (wet.fogTableSun[i] - dry.fogTableSun[i]) * c.amb;
  const last = ft.length - 3;
  o.fogColor[0] = ft[last];
  o.fogColor[1] = ft[last + 1];
  o.fogColor[2] = ft[last + 2];
  o.exposure = mixLog(dry.exposure, wet.exposure, c.amb);
  o.darkness = mix(dry.darkness, wet.darkness, c.amb);
  o.envIntensity = dry.envIntensity;
  o.shadowIntensity = mix(dry.shadowIntensity, wet.shadowIntensity, c.sun);
  o.warmth = dry.warmth;
  o.stars = mix(dry.stars, wet.stars, c.cloud);
  mixRgb(dry.moonLight, wet.moonLight, c.amb, o.moonLight);
  o.deck = c.deck;
  o.deckDark = w.deckDark;
  o.scud = w.scud;
  mixRgb(dry.deckLo, wet.deckLo, c.amb, o.deckLo);
  mixRgb(dry.deckHi, wet.deckHi, c.amb, o.deckHi);
  mixRgb(dry.glow, wet.glow, c.amb, o.glow);
  o.rainFog = rainFogFor(rain, dry.settings.winter === true) * (0.8 + 0.2 * dry.tod.haze);
  o.aurora = mix(dry.aurora, wet.aurora, c.cloud);
  o.home = mix(dry.home, wet.home, c.cloud);
  mixRgb(dry.city, wet.city, c.amb, o.city);
  o.skyAz[0] = dry.skyAz[0];
  o.skyAz[1] = dry.skyAz[1];
  o.orbital = dry.orbital;
  o.lutB = dry.lutB;
  o.moonVis = mix(dry.moonVis, wet.moonVis, c.cloud);
  return o;
}

// ─────────────────────────────────────────────────────────────────────────────
// A day that turns (inside an orbital ring)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The look of a turning day at `phaseDeg`, `t` of the way from the solved hour `a` to the next one `b` (the same weather), written
 * into `out` (a `cloneSolution` of a look of that ring). Like `blendInto`, nothing is solved again: the numbers and colours are
 * blended, the sky is the blend of the two hours' LUTs, and the bodies of the sky are put where they are at that very phase (the
 * sun or the lit side of the ring for the light, the true sun, the planet and its pole, the turn of the stars). Runs every frame.
 */
export function mixHours(out: EnvSolution, a: EnvSolution, b: EnvSolution, t: number, phaseDeg: number): EnvSolution {
  const o = out;
  const look = o.orbital;
  const la = a.orbital;
  const lb = b.orbital;
  if (!look || !la || !lb) return o;
  // whose light it is now: the two hours either side agree, except where one of them is the hand-over itself (no light at all)
  const sunLit = orbitalLight(look.ring, phaseDeg) > 0;
  o.tod = sunLit === !a.tod.moon ? a.tod : b.tod;
  o.model = a.model;
  o.settings.timeOfDay = a.settings.timeOfDay;
  o.settings.weather = a.settings.weather;

  mixRgb(a.lightColor, b.lightColor, t, o.lightColor);
  // (colour and strength go together: an hour with no light has a colour that means nothing)
  const ia = a.lightIntensity;
  const ib = b.lightIntensity;
  o.lightIntensity = mix(ia, ib, t);
  if (ia + ib > 1e-6) {
    const wa = (ia * (1 - t)) / Math.max(o.lightIntensity, 1e-6);
    mixRgb(b.lightColor, a.lightColor, Math.min(1, Math.max(0, wa)), o.lightColor);
  }
  o.skyScale = mix(a.skyScale, b.skyScale, t);
  mixRgb(a.sunRadiance, b.sunRadiance, t, o.sunRadiance);
  mixRgb(a.ground, b.ground, t, o.ground);
  mixRgb(a.skyAmbient, b.skyAmbient, t, o.skyAmbient);
  mixRgb(a.cloudLight, b.cloudLight, t, o.cloudLight);
  mixRgb(a.cloudAmbient, b.cloudAmbient, t, o.cloudAmbient);
  mixRgb(a.haze, b.haze, t, o.haze);
  mixRgb(a.hemiSky, b.hemiSky, t, o.hemiSky);
  mixRgb(a.hemiGround, b.hemiGround, t, o.hemiGround);
  o.fogDensity = mixLog(a.fogDensity, b.fogDensity, t);
  const ft = o.fogTable;
  for (let i = 0; i < ft.length; i++) ft[i] = a.fogTable[i] + (b.fogTable[i] - a.fogTable[i]) * t;
  const fs = o.fogTableSun;
  for (let i = 0; i < fs.length; i++) fs[i] = a.fogTableSun[i] + (b.fogTableSun[i] - a.fogTableSun[i]) * t;
  const last = ft.length - 3;
  o.fogColor[0] = ft[last];
  o.fogColor[1] = ft[last + 1];
  o.fogColor[2] = ft[last + 2];
  o.exposure = mixLog(a.exposure, b.exposure, t);
  o.darkness = mix(a.darkness, b.darkness, t);
  o.envIntensity = mix(a.envIntensity, b.envIntensity, t);
  o.shadowIntensity = a.shadowIntensity;
  o.warmth = mix(a.warmth, b.warmth, t);
  o.stars = mix(a.stars, b.stars, t);
  mixRgb(a.moonLight, b.moonLight, t, o.moonLight);
  o.deck = a.deck;
  o.deckDark = a.deckDark;
  o.scud = a.scud;
  mixRgb(a.deckLo, b.deckLo, t, o.deckLo);
  mixRgb(a.deckHi, b.deckHi, t, o.deckHi);
  mixRgb(a.glow, b.glow, t, o.glow);
  o.rainFog = mix(a.rainFog, b.rainFog, t);
  o.aurora = 0;
  o.moonVis = 0;

  // the sky: two LUTs, each at its own hour's brightness
  const lut = o.lutB ?? (o.lutB = { model: b.model, mix: 0, shareA: 1, shareB: 1 });
  lut.model = b.model;
  lut.mix = t;
  const sc = Math.max(o.skyScale, 1e-9);
  lut.shareA = a.skyScale / sc;
  lut.shareB = b.skyScale / sc;

  // the bodies, where they are at this phase
  if (sunLit) orbitalSun(phaseDeg, o.sunDir);
  else orbitalRingLight(phaseDeg, o.sunDir);
  orbitalSun(phaseDeg, o.trueSunDir);
  o.sunElevation = Math.asin(Math.max(-1, Math.min(1, o.sunDir[1])));
  const hl = Math.hypot(o.trueSunDir[0], o.trueSunDir[2]);
  o.skyAz[0] = hl > 1e-5 ? o.trueSunDir[0] / hl : 1;
  o.skyAz[1] = hl > 1e-5 ? o.trueSunDir[2] / hl : 0;
  orbitalTurn(look, phaseDeg);
  look.planetLum = mix(la.planetLum, lb.planetLum, t);
  mixRgb(la.structure, lb.structure, t, look.structure);
  return o;
}
