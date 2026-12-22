/**
 * Solstice Ring (headless): the layout brief as numbers, the canyon country it lies in (the plateau, the canyons the road cuts in
 * it, the edge of the land and the plain), the ring it is on (its size and its turn, the star at its centre and so the sun at the
 * zenith, the shades that make its day and what their film lets through at each of the game's hours, the arch that is the light of
 * its night), the circuit in the menus, and a pack of twelve racing on it. The generic track checks (closed loop, continuity,
 * widths, grid, design limits) run for it in tests/track.test.ts like for every circuit; this file is what is particular to it.
 */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { TimeOfDay } from '../src/core/contracts';
import { CARS } from '../src/cars';
import { CALENDAR, championshipDef, createChampionship, isPlayable, lapsFor, roundConfig } from '../src/game/championship';
import { envKey, solveEnvironment, solveOrbitalHour } from '../src/render/environment';
import { GREAT, SHADE_PHASE, SOLAR, shadeFilm, shadeHour, shadeLight, shadeSun, shadeSunPhase } from '../src/render/orbital';
import { SUN_ANGULAR_RADIUS } from '../src/render/sky';
import { TRACKS, loadTrackRuntime } from '../src/track';
import { CANYON_BATTER, canyonRun, canyonWall } from '../src/track/canyon';
import { SOLSTICE_PLAIN, SOLSTICE_PLATEAU, SOLSTICE_RADIUS, SOLSTICE_TURN } from '../src/track/defs/solstice';
import type { TrackRuntimeImpl } from '../src/track/runtime';
import { trackCode } from '../src/ui/format';
import { runPack } from './probes/pack-race';

const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
rt.ensureField();
const info = TRACKS.find((t) => t.info.id === 'solstice')!.info;
const ring = info.orbital!;
const shades = ring.shades!;
const canyon = rt.def.terrain.canyon!;
const L = rt.length;
const N = rt.count;
const h = rt.spacing;
const DEG = Math.PI / 180;
const HOURS: TimeOfDay[] = ['dawn', 'morning', 'noon', 'golden', 'dusk', 'night'];
const DAY: TimeOfDay[] = ['dawn', 'morning', 'noon', 'golden', 'dusk'];
const at = (s: number): number => Math.round((((s % L) + L) % L) / h) % N;
const yAt = (s: number): number => rt.py[at(s)];
const mark = (name: string, off = 0): number => {
  const s = rt.plan.marks.get(name);
  expect(s, `mark ${name} exists`).toBeDefined();
  return (((s! + off) % L) + L) % L;
};
const corner = (name: string) => {
  const c = rt.corners.find((k) => k.name === name);
  expect(c, `corner ${name} exists`).toBeDefined();
  return c!;
};
const lum = (c: ArrayLike<number>, o = 0): number => 0.2126 * c[o] + 0.7152 * c[o + 1] + 0.0722 * c[o + 2];
const elevation = (v: readonly number[]): number => Math.asin(Math.min(1, v[1])) / DEG;
/** The ground `d` metres to the left of the road at s (negative: to the right), as the scene draws it. */
const _p = new Vector3();
const beside = (s: number, d: number): number => {
  rt.pointAt(((s % L) + L) % L, d, _p);
  return rt.heightFast(_p.x, _p.z);
};
const inTunnel = (s: number): boolean => rt.tunnelMask[at(s)] === 1;

describe('Solstice Ring layout', () => {
  it('is a closed clockwise loop of 4.9-5.15 km whose corners are the hours of the day, in their order, and the parts of a sundial', () => {
    expect(rt.plan.closureError).toBeLessThan(0.01);
    expect(rt.plan.totalTurn / DEG).toBeCloseTo(-360, 1);
    expect(rt.def.dir).toBe(-1);
    expect(L).toBeGreaterThan(4900);
    expect(L).toBeLessThan(5150);
    const names = rt.corners.map((c) => c.name);
    expect(names).toEqual(['Lauds', 'Prime', 'Terce', 'Umbra', 'Sext', 'Penumbra', 'None', 'Gnomon', 'Vespers', 'Dial', 'Compline', 'Vigil']);
    // a lap is a day: the eight offices in the order they are kept, from the one at dawn to the one in the night
    const offices = ['Lauds', 'Prime', 'Terce', 'Sext', 'None', 'Vespers', 'Compline', 'Vigil'];
    expect(names.filter((n) => offices.includes(n))).toEqual(offices);
    for (let i = 1; i < rt.corners.length; i++) expect(rt.corners[i].sStart).toBeGreaterThan(rt.corners[i - 1].sEnd - 1e-6);
    expect(Math.abs(info.lengthHint - L)).toBeLessThan(6);
  });

  it('starts due south along the plateau, brakes hardest for Lauds, hairpins round the Gnomon and has the Wash to pass on', () => {
    // the start straight runs due south (world +z is north) and is level at the plateau's height
    const i0 = at(0);
    expect(rt.tz[i0]).toBeLessThan(-0.999);
    for (let s = mark('main0', 230); s !== mark('Lauds'); s = (s + 10) % L) {
      expect(Math.abs(yAt(s) - SOLSTICE_PLATEAU), `level at s ${s.toFixed(0)}`).toBeLessThan(1.2);
      if (Math.abs(s - mark('Lauds')) < 10) break;
    }
    const lauds = corner('Lauds');
    expect(lauds.dir).toBe(-1);
    expect(lauds.radius).toBe(50);
    // 850 m of straight before it
    expect(lauds.sStart + (L - corner('Vigil').sEnd)).toBeGreaterThan(820);
    const gnomon = corner('Gnomon');
    expect(gnomon.radius).toBe(32);
    expect(gnomon.angle / DEG).toBeCloseTo(150, 6);
    expect(gnomon.dir).toBe(-1);
    // the slowest corner is the lowest place: the floor of the Amphitheatre
    let low = Infinity;
    let lowAt = 0;
    let high = -Infinity;
    for (let i = 0; i < N; i++) {
      if (rt.py[i] < low) {
        low = rt.py[i];
        lowAt = i * h;
      }
      if (rt.py[i] > high) high = rt.py[i];
    }
    expect(low).toBeGreaterThan(6.5);
    expect(low).toBeLessThan(8);
    expect(lowAt).toBeGreaterThan(gnomon.sStart - 60);
    expect(lowAt).toBeLessThan(gnomon.sEnd + 60);
    expect(high).toBeCloseTo(SOLSTICE_PLATEAU, 0);
    // the Wash: 600 m flat out into Compline
    expect(corner('Compline').sStart - corner('Dial').sEnd).toBeGreaterThan(580);
    expect(corner('Compline').radius).toBeLessThan(60);
    // the three bends of the Narrows are fast: right, left, right
    expect(['Umbra', 'Sext', 'Penumbra'].map((n) => corner(n).dir)).toEqual([-1, 1, -1]);
    for (const n of ['Umbra', 'Sext', 'Penumbra']) expect(corner(n).radius).toBeGreaterThan(100);
  });

  it('goes down from the plateau by the notch and the canyon and climbs back through the rock, never steeper than eight in a hundred', () => {
    // down: Lauds to the Gnomon, falling all the way
    for (let s = mark('Lauds/e', 20); s < mark('Gnomon'); s += 25) expect(yAt(s + 25), `falls at s ${s.toFixed(0)}`).toBeLessThan(yAt(s) + 0.05);
    // up: the Gnomon to the plateau, rising all the way
    for (let s = mark('Gnomon/e'); s < mark('main0', 200); s += 25) expect(yAt(s + 25), `rises at s ${s.toFixed(0)}`).toBeGreaterThan(yAt(s) - 0.05);
    // the climb called Vigil is a tunnel: 400-460 m of it, with the whole of the corner inside
    expect(rt.tunnelSpans.length).toBe(1);
    const [t0, t1] = rt.tunnelSpans[0];
    expect(t1 - t0).toBeGreaterThan(400);
    expect(t1 - t0).toBeLessThan(460);
    const vigil = corner('Vigil');
    expect(t0).toBeLessThan(vigil.sStart);
    expect(t1).toBeGreaterThan(vigil.sEnd);
    // and it comes out before the grid: the last grid slot is in the open
    expect(L - t1).toBeGreaterThan(300);
  });
});

describe('Canyon country', () => {
  it('has a wall of cliffs and benches that only goes up, steeper where it is sheer', () => {
    const total = canyon.steps.reduce((a, s) => a + s[0], 0);
    expect(total).toBeGreaterThan(SOLSTICE_PLATEAU - 8);
    expect(canyonWall(canyon, 0, 0)).toBe(0);
    for (const sheer of [0, 0.5, 1]) {
      let prev = 0;
      for (let d = 0; d < 200; d += 0.5) {
        const y = canyonWall(canyon, d, sheer);
        expect(y).toBeGreaterThanOrEqual(prev - 1e-9);
        // never steeper than a cliff leans (with the rounding of its foot and lip)
        expect(y - prev).toBeLessThan((0.5 / CANYON_BATTER) * 1.5 + 1e-6);
        prev = y;
      }
    }
    // past its last cliff the wall has climbed all its cliffs
    expect(canyonWall(canyon, canyonRun(canyon), 0)).toBeGreaterThan(total);
    // a sheer wall is up sixty metres within twenty of its foot; one with its benches at their widest is not yet at fifty after twenty-five
    expect(canyonWall(canyon, 20, 1)).toBeGreaterThan(60);
    expect(canyonWall(canyon, 25, 0)).toBeLessThan(50);
  });

  it('is a plateau where the start straight runs: level ground for the paddock, the same rock to the west, and to the east an edge and a plain', () => {
    for (let s = mark('main0', 260); s < L; s += 40) {
      for (const d of [-90, -50, 50, 90]) expect(Math.abs(beside(s, d) - yAt(s)), `paddock at s ${s.toFixed(0)} d ${d}`).toBeLessThan(3.2);
    }
    for (let s = 0; s < mark('Lauds', -60); s += 40) {
      // (the right of the road is the west: the plateau goes on)
      expect(Math.abs(beside(s, -300) - SOLSTICE_PLATEAU), `plateau west of s ${s.toFixed(0)}`).toBeLessThan(5);
    }
    // east of the grandstand the land ends: 450 m out it is down on the plain, sixty metres and more below
    for (const s of [100, 250, 400]) expect(beside(s, 450), `plain east of s ${s}`).toBeLessThan(SOLSTICE_PLATEAU - 60);
    expect(SOLSTICE_PLAIN).toBeLessThan(0);
    // and the plain has buttes standing on it, taller than the plateau is high over it
    const buttes = (canyon.stacks ?? []).filter((b) => b.h > 70);
    expect(buttes.length).toBeGreaterThanOrEqual(6);
    for (const b of buttes.filter((k) => k.x < -900)) expect(rt.heightFast(b.x, b.z), `butte at ${b.x}, ${b.z}`).toBeGreaterThan(SOLSTICE_PLAIN + 0.7 * b.h);
  });

  it('has the Narrows: a slot some forty metres wide at its floor between walls forty metres high and more', () => {
    for (let s = mark('Umbra/m'); s <= mark('Penumbra/m'); s += 20) {
      const i = at(s);
      for (const sgn of [1, -1]) {
        const wall = sgn > 0 ? rt.wallLeft[i] : rt.wallRight[i];
        // a floor beside the barrier, a wall beyond it: 50 m from the barrier the rock is forty metres over the road
        expect(Math.abs(beside(s, sgn * (wall + 4)) - yAt(s)), `floor at s ${s.toFixed(0)}`).toBeLessThan(2.5);
        expect(beside(s, sgn * (wall + 50)) - yAt(s), `wall at s ${s.toFixed(0)}`).toBeGreaterThan(40);
        // and the wall's foot is no further than 28 m from the barrier: a slot, not a valley
        expect(beside(s, sgn * (wall + 28)) - yAt(s), `foot at s ${s.toFixed(0)}`).toBeGreaterThan(6);
      }
    }
    // the notch above it: by Prime the road is twelve metres down in the rock
    const sp = mark('Prime/m');
    for (const sgn of [1, -1]) expect(beside(sp, sgn * 45) - yAt(sp)).toBeGreaterThan(12);
  });

  it('keeps every cliff off the strips of ground that the road lays beside its barriers', () => {
    // (the road's own mesh carries the ground out to the barrier, the cross-fade and five metres more: a cliff there is drawn wrong)
    const reach = (rt.def.terrain.xfade ?? 5.5) + 5 + 1;
    for (let s = 0; s < L; s += 10) {
      if (inTunnel(s)) continue;
      const i = at(s);
      for (const sgn of [1, -1]) {
        const wall = sgn > 0 ? rt.wallLeft[i] : rt.wallRight[i];
        for (let u = wall; u <= wall + reach; u += 0.5) expect(beside(s, sgn * u) - rt.py[i], `s ${s} ${sgn > 0 ? 'L' : 'R'} ${u.toFixed(1)} m out`).toBeLessThan(3.2 + 0.2 * (u - wall));
      }
    }
  });

  it('has the Amphitheatre: a floor that takes in all the ground inside the hairpin, a pool in it lower than the road, and a wall round it', () => {
    const lake = rt.def.terrain.lake!;
    const sg = mark('Gnomon/m');
    expect(lake.level).toBeLessThan(yAt(sg) - 1);
    expect(rt.heightFast(lake.x, lake.z)).toBeLessThan(lake.level - 0.5);
    // the pool lies between the two legs of the hairpin: more than forty metres from the road everywhere
    let nearest = Infinity;
    for (let i = 0; i < N; i += 4) nearest = Math.min(nearest, Math.hypot(rt.X[i] - lake.x, rt.Z[i] - lake.z));
    expect(nearest).toBeGreaterThan(40);
    expect(nearest).toBeLessThan(140);
    // the centre of the hairpin's arc is floor (the needle stands there), and so is the ground 150 m inside the leg before it
    rt.pointAt(sg, -32, _p);
    expect(Math.abs(rt.heightFast(_p.x, _p.z) - yAt(sg))).toBeLessThan(2);
    expect(Math.abs(beside(mark('S7/m'), -150) - yAt(mark('S7/m')))).toBeLessThan(3.5);
    // and outside the hairpin the bowl's wall: 200 m out the rock is up on the plateau
    expect(beside(sg, 200)).toBeGreaterThan(SOLSTICE_PLATEAU - 8);
    expect(beside(mark('S7/m'), 220)).toBeGreaterThan(SOLSTICE_PLATEAU - 8);
  });

  it('has the plateau standing whole over the tunnel: no canyon where the road is underground', () => {
    const [t0, t1] = rt.tunnelSpans[0];
    // (the land itself, which the road does not carve where it is in a tunnel: under the road's own mesh the ground is the road's)
    for (let s = t0 + 30; s < t1 - 30; s += 20) {
      rt.pointAt(s % L, 0, _p);
      expect(rt.terrain(_p.x, _p.z) - yAt(s), `rock over the road at s ${s.toFixed(0)}`).toBeGreaterThan(8.5);
    }
    // half way up there are twenty metres of it
    const mid = (t0 + t1) / 2;
    rt.pointAt(mid % L, 0, _p);
    expect(rt.terrain(_p.x, _p.z) - yAt(mid)).toBeGreaterThan(20);
  });
});

describe('The ring that goes round its star', () => {
  it('turns once in nine days for 1 g, which puts its floor at the distance of the Earth from the Sun', () => {
    // g = w^2 r, the sum that gives Hyperion Ring five minutes and Halcyon Ring twenty-four hours
    expect(SOLSTICE_TURN).toBe(9 * 86400);
    expect(2 * Math.PI * Math.sqrt(ring.radius / 9.80665)).toBeCloseTo(SOLSTICE_TURN, 3);
    expect(ring.radius).toBe(SOLSTICE_RADIUS);
    const AU = 1.495978707e11;
    expect(ring.radius / AU).toBeGreaterThan(1.0);
    expect(ring.radius / AU).toBeLessThan(1.005);
    expect(ring.great).toBe(true);
    expect(ring.canopy).toBe(0);
    expect(rt.def.terrain.ring).toBeUndefined();
    // flat as far as the eye can tell: fifty kilometres away the floor has risen by less than a centimetre
    expect(ring.radius - Math.sqrt(ring.radius * ring.radius - 5e4 * 5e4)).toBeLessThan(0.01);
  });

  it('has nine shades standing still round the star, so that a ninth of a turn is a day of twenty-four hours', () => {
    expect(shades.count).toBe(9);
    expect(SOLSTICE_TURN / shades.count).toBe(86400);
    expect(SOLAR.daySeconds).toBe(86400);
    expect(shades.orbit).toBeGreaterThan(0.2);
    expect(shades.orbit).toBeLessThan(0.4);
    // the drawn sun is the sky dome's, and its radius is some sixteen degrees of the day's phase
    expect(SOLAR.sunRadius).toBe(SUN_ANGULAR_RADIUS);
    expect(shadeSunPhase(shades)).toBeCloseTo(SOLAR.sunRadius / DEG / (shades.orbit / ((1 - shades.orbit) * shades.count)), 9);
    expect(shadeSunPhase(shades)).toBeGreaterThan(12);
    expect(shadeSunPhase(shades)).toBeLessThan(20);
  });

  it('is a band a million and a half kilometres wide with the circuit near its eastern edge, whose wall stands ten degrees up the eastern sky', () => {
    expect(ring.rims[1] - ring.rims[0]).toBeCloseTo(1.5e9, -6);
    let nearest = Infinity;
    for (let i = 0; i < N; i += 50) nearest = Math.min(nearest, rt.X[i] - ring.rims[0]);
    // (world x = -east: the lower rim is the eastern one)
    expect(nearest).toBeGreaterThan(5.9e6);
    expect(nearest).toBeLessThan(6.1e6);
    expect(shades.wall).toBe(1.0e6);
    const up = Math.atan(shades.wall / nearest) / DEG;
    expect(up).toBeGreaterThan(8);
    expect(up).toBeLessThan(11);
  });

  it('has its sun at the zenith: over the middle of the band, a third of a degree from straight up, at every hour of the day', () => {
    const s = shadeSun(ring);
    expect(elevation(s)).toBeGreaterThan(89.6);
    expect(elevation(s)).toBeLessThan(90);
    // (toward the middle of the band, which is to the west: +x)
    expect(s[0]).toBeGreaterThan(0);
    expect(s[2]).toBe(0);
    expect(Math.hypot(s[0], s[1], s[2])).toBeCloseTo(1, 12);
    for (const t of DAY) {
      const preset = shadeHour(ring, t);
      expect(preset.moon, t).toBe(false);
      expect(preset.elDeg, t).toBeCloseTo(elevation(s), 9);
      expect(preset.phaseDeg, t).toBe(SHADE_PHASE[t]);
      expect(preset.sunFilter, t).toBeDefined();
    }
    // the hours in their order round the day: dawn just before the foil uncovers the middle of the sun, dusk just after it covers it
    expect(SHADE_PHASE.dawn).toBeGreaterThan(340);
    expect(SHADE_PHASE.morning).toBeGreaterThan(0);
    expect(SHADE_PHASE.morning).toBeLessThan(SHADE_PHASE.noon);
    expect(SHADE_PHASE.noon).toBe(90);
    expect(SHADE_PHASE.golden).toBeGreaterThan(SHADE_PHASE.noon);
    expect(SHADE_PHASE.golden).toBeLessThan(180 - shadeSunPhase(shades));
    expect(SHADE_PHASE.dusk).toBeGreaterThan(180);
    expect(SHADE_PHASE.dusk).toBeLessThan(180 + shadeSunPhase(shades));
    expect(SHADE_PHASE.night).toBe(SOLAR.nightPhase);
    expect(SHADE_PHASE.night).toBeGreaterThan(SHADE_PHASE.dusk + shadeSunPhase(shades));
    expect(SHADE_PHASE.night).toBeLessThan(SHADE_PHASE.dawn - shadeSunPhase(shades));
  });

  it('has shades edged with film: nothing through the foil, everything in the open, amber into crimson before the night and violet into rose after it', () => {
    // under the foil: the half of the day from 180 to 360
    for (let p = 181; p < 360; p += 7) expect(shadeFilm(p)).toEqual([0, 0, 0]);
    // in the open, round noon
    for (let p = SOLAR.morning.width + 1; p < 180 - SOLAR.evening.width; p += 5) expect(shadeFilm(p)).toEqual([1, 1, 1]);
    // the film: deeper toward the foil, on both sides, and never brighter than the open
    for (const [from, to] of [[180 - SOLAR.evening.width, 179.9], [SOLAR.morning.width, 0.1]] as const) {
      let prev = 1;
      for (let k = 0; k <= 40; k++) {
        const f = shadeFilm(from + ((to - from) * k) / 40);
        for (let c = 0; c < 3; c++) expect(f[c]).toBeLessThanOrEqual(1);
        expect(lum(f)).toBeLessThanOrEqual(prev + 1e-9);
        prev = lum(f);
      }
    }
    // the evening side is amber (red over green over blue), and beside the foil crimson (blue over green)
    const amber = shadeFilm(180 - SOLAR.evening.width * 0.6);
    expect(amber[0]).toBeGreaterThan(amber[1]);
    expect(amber[1]).toBeGreaterThan(amber[2]);
    const crimson = shadeFilm(179.5);
    expect(crimson[0]).toBeGreaterThan(crimson[2]);
    expect(crimson[2]).toBeGreaterThan(crimson[1]);
    // the morning side is rose, and beside the foil violet (blue over red)
    const rose = shadeFilm(SOLAR.morning.width * 0.6);
    expect(rose[0]).toBeGreaterThan(rose[1]);
    expect(rose[1]).toBeGreaterThan(rose[2] - 0.2);
    const violet = shadeFilm(0.5);
    expect(violet[2]).toBeGreaterThan(violet[0]);
    expect(violet[0]).toBeGreaterThan(violet[1]);
  });

  it('has the light of each hour: white at noon, hardly less in the morning, gold in the golden hour, an ember at dusk and a first light at dawn', () => {
    const light = (t: TimeOfDay) => shadeLight(shades, SHADE_PHASE[t]);
    expect(light('noon')).toEqual([1, 1, 1]);
    const morning = light('morning');
    for (let c = 0; c < 3; c++) expect(morning[c]).toBeGreaterThan(0.85);
    const golden = light('golden');
    expect(lum(golden)).toBeGreaterThan(0.35);
    expect(lum(golden)).toBeLessThan(0.75);
    expect(golden[0]).toBeGreaterThan(golden[1] * 1.25);
    expect(golden[1]).toBeGreaterThan(golden[2] * 1.4);
    const dusk = light('dusk');
    expect(lum(dusk)).toBeGreaterThan(0.02);
    expect(lum(dusk)).toBeLessThan(0.15);
    expect(dusk[0]).toBeGreaterThan(dusk[2]);
    expect(dusk[2]).toBeGreaterThan(dusk[1]);
    const dawn = light('dawn');
    expect(lum(dawn)).toBeGreaterThan(0.03);
    expect(lum(dawn)).toBeLessThan(0.25);
    expect(dawn[2]).toBeGreaterThan(dawn[1]);
    // and in the night none of it
    expect(shadeLight(shades, SHADE_PHASE.night)).toEqual([0, 0, 0]);
    expect(shadeLight(shades, 270)).toEqual([0, 0, 0]);
    // the sun goes out as the foil's edge crosses its disc: the light only falls from the golden hour to the night
    let prev = Infinity;
    for (let p = SHADE_PHASE.golden; p <= 180 + shadeSunPhase(shades) + 1; p += 1) {
      const l = lum(shadeLight(shades, p));
      expect(l).toBeLessThanOrEqual(prev + 1e-9);
      prev = l;
    }
    expect(prev).toBe(0);
  });

  it('is its own environment at every hour: the sun overhead, the sky and the light the colour of what the shade lets through, dry air, no terrain to hide the sun', async () => {
    const s = shadeSun(ring);
    for (const timeOfDay of HOURS) {
      const plain = await solveEnvironment({ timeOfDay, weather: 'clear' });
      const sol = await solveEnvironment({ timeOfDay, weather: 'clear', orbital: ring });
      expect(envKey(sol.settings)).not.toBe(envKey(plain.settings));
      const look = sol.orbital!;
      expect(look.ring).toEqual(ring);
      expect(look.phase).toBeCloseTo(SHADE_PHASE[timeOfDay], 9);
      expect(look.sunFilter).toEqual(shadeLight(shades, SHADE_PHASE[timeOfDay]));
      expect(look.landSun).toEqual(SOLAR.landSun);
      expect(sol.lutB).toBeNull();
      // the true sun is at the zenith whatever the hour
      for (let c = 0; c < 3; c++) expect(sol.trueSunDir[c], timeOfDay).toBeCloseTo(s[c], 6);
      expect(sol.moonVis).toBe(0);
      expect(sol.aurora).toBe(0);
      expect(sol.city).toEqual([0, 0, 0]);
      expect(plain.fogDensity / sol.fogDensity / (plain.tod.haze / sol.tod.haze)).toBeCloseTo(1 / SOLAR.clarity ** -1, 6);
      // the hour does not turn
      expect(await solveOrbitalHour({ timeOfDay, weather: 'clear', orbital: ring }, 123)).toBe(sol);
      if (timeOfDay !== 'night') {
        for (let c = 0; c < 3; c++) expect(sol.sunDir[c]).toBeCloseTo(s[c], 6);
        expect(lum(sol.sunRadiance), timeOfDay).toBeGreaterThan(0);
      }
    }
    expect(SOLAR.clarity).toBeGreaterThan(GREAT.clarity);
    const noon = await solveEnvironment({ timeOfDay: 'noon', weather: 'clear', orbital: ring });
    const golden = await solveEnvironment({ timeOfDay: 'golden', weather: 'clear', orbital: ring });
    const dusk = await solveEnvironment({ timeOfDay: 'dusk', weather: 'clear', orbital: ring });
    // noon: a white light and a blue sky
    expect(noon.lightColor[2]).toBeGreaterThan(0.8);
    expect(noon.skyAmbient[2]).toBeGreaterThan(noon.skyAmbient[0]);
    // the golden hour: a gold light from straight overhead, half as strong as noon's, and a sky that has lost its blue
    expect(golden.lightColor[0]).toBe(1);
    expect(golden.lightColor[2]).toBeLessThan(0.45);
    expect(golden.lightIntensity).toBeLessThan(noon.lightIntensity * 0.95);
    expect(golden.lightIntensity).toBeGreaterThan(noon.lightIntensity * 0.4);
    expect(golden.skyAmbient[2] / golden.skyAmbient[0]).toBeLessThan((noon.skyAmbient[2] / noon.skyAmbient[0]) * 0.6);
    // dusk: an ember, and the sky gone to plum (blue over red over green)
    expect(dusk.lightIntensity).toBeLessThan(noon.lightIntensity * 0.4);
    expect(dusk.skyAmbient[2]).toBeGreaterThan(dusk.skyAmbient[0]);
    expect(dusk.skyAmbient[0]).toBeGreaterThan(dusk.skyAmbient[1]);
    expect(dusk.stars).toBeGreaterThan(0.2);
    // the sky model under a film is the clear one, colour by colour
    const f = golden.orbital!.sunFilter!;
    for (let c = 0; c < 3; c++) expect(golden.model.zenith[c] / noon.model.zenith[c]).toBeCloseTo(f[c], 5);
    // the ground gives back the red of its rock
    expect(noon.ground[0]).toBeGreaterThan(noon.ground[2] * 1.3);
  }, 90000);

  it('has a night lit by the arch: a pale light from high in the south, brighter than a moon; no sun in the sky, most of the stars', async () => {
    const night = await solveEnvironment({ timeOfDay: 'night', weather: 'clear', orbital: ring });
    const moonlit = await solveEnvironment({ timeOfDay: 'night', weather: 'clear' });
    expect(night.tod.moon).toBe(true);
    expect(elevation(night.sunDir)).toBeCloseTo(90 - SOLAR.archLean, 4);
    // (the nearer stripe of day is to the south, where the evening has gone)
    expect(night.sunDir[2]).toBeLessThan(-0.3);
    expect(Math.abs(night.sunDir[0])).toBeLessThan(1e-6);
    expect(night.lightIntensity).toBeCloseTo(SOLAR.archLight, 6);
    expect(night.lightIntensity).toBeGreaterThan(moonlit.lightIntensity * 1.3);
    expect(lum(night.sunRadiance)).toBe(0);
    expect(night.darkness).toBe(1);
    expect(night.stars).toBeCloseTo(SOLAR.nightStars, 9);
    // and in the rain the deck hides the arch and the night is a night
    const wet = await solveEnvironment({ timeOfDay: 'night', weather: 'rain', orbital: ring });
    expect(wet.deck).toBe(1);
    expect(wet.lightIntensity).toBeLessThan(night.lightIntensity * 0.1);
  }, 60000);
});

describe('Solstice Ring in the menus', () => {
  it('is on the track list with its own name, place and colour: a ring that goes round its star, raced at the golden hour by default, under lights', () => {
    expect(info.name).toBe('Solstice Ring');
    expect(trackCode(info.name)).toBe('SOL');
    expect(info.location).toMatch(/18 Scorpii/);
    expect(info.orbital?.great).toBe(true);
    expect(info.orbital?.shades).toBeDefined();
    expect(info.floodlit).toBe(true);
    expect(info.winter).toBeUndefined();
    expect(info.megacity).toBeUndefined();
    expect(info.defaultTimeOfDay).toBe('golden');
    expect(TRACKS.filter((t) => t.info.orbital?.shades).map((t) => t.info.id)).toEqual(['solstice']);
    expect(TRACKS[TRACKS.length - 2].info.id).toBe('solstice');
    expect(new Set(TRACKS.map((t) => t.info.color.toLowerCase())).size).toBe(TRACKS.length);
    expect(new Set(TRACKS.map((t) => trackCode(t.info.name))).size).toBe(TRACKS.length);
  });

  it('is the last round but one of the Xeno Cup (Alice Ring comes after it): once, at dusk, on a clear day, with nothing in the forecast (the last light of a season that ends in a night)', () => {
    const rounds = CALENDAR.map((c, i) => ({ ...c, i })).filter((c) => c.trackId === 'solstice');
    expect(rounds.map((r) => [r.i, r.environment.timeOfDay, r.environment.weather, r.forecast ?? 'stable'])).toEqual([[CALENDAR.length - 2, 'dusk', 'clear', 'stable']]);
    expect(CALENDAR[0].environment.timeOfDay).toBe('golden');
    // one round at each circuit, and the four off the ground last, each further into the years to come
    expect(CALENDAR.length).toBe(TRACKS.length);
    expect(CALENDAR.slice(-4).map((c) => c.trackId)).toEqual(['hyperion', 'halcyon', 'solstice', 'alice']);
    const tracks = TRACKS.map((t) => t.info);
    const def = championshipDef(tracks);
    const last = def.rounds[def.rounds.length - 2];
    expect(last.trackId).toBe('solstice');
    expect(last.laps.standard).toBe(lapsFor(info.defaultLaps, 'standard'));
    const car = CARS[0];
    const state = createChampionship({
      setup: { carId: car.id, livery: { primary: '#16e0bd', driver: 'Alex' }, difficulty: 'pro', opponents: 7, length: 'standard', startPosition: 'back', grid: 'standings' },
      tracks,
      playerName: 'Alex',
      playerLivery: { ...car.defaultLivery, driver: 'Alex' },
      car,
      seed: 4242,
    });
    expect(isPlayable(state, TRACKS.map((t) => t.info.id), CARS.map((c) => c.id))).toBe(true);
    const cfg = roundConfig(state, def.rounds.length - 2);
    expect(cfg).toMatchObject({ mode: 'race', trackId: 'solstice', environment: { timeOfDay: 'dusk', weather: 'clear' }, championship: { round: 9, rounds: 10 } });
    expect(cfg.forecast).toBeUndefined();
    // at dusk the foil's edge is across the sun: an ember of what noon has, and the floodlights are on
    const ember = shadeLight(shades, SHADE_PHASE.dusk);
    expect(lum(ember)).toBeLessThan(0.15);
    expect(shadeHour(ring, 'dusk').darkness).toBeGreaterThan(0.5);
  });
});

describe('A pack on Solstice Ring', () => {
  it('twelve mixed cars race two laps, dry and in standing water, without a reset and hardly a wall', () => {
    for (const [seed, wetness] of [[0, 0], [1, 1]] as const) {
      const r = runPack('solstice', 'mixed', 'pro', 12, 2, false, { seed, wetness });
      expect(r.finished, `finished, seed ${seed} wet ${wetness}`).toBe(12);
      expect(r.resets, `resets, seed ${seed} wet ${wetness}`).toBe(0);
      expect(r.walls, `wall hits, seed ${seed} wet ${wetness}`).toBeLessThan(8);
      expect(r.offTrack, `seconds off the road, seed ${seed} wet ${wetness}`).toBeLessThan(14);
      // places to pass: the Table into Lauds, the Wash into Compline
      expect(r.overtakes, `overtakes, seed ${seed} wet ${wetness}`).toBeGreaterThan(3);
    }
  }, 600000);
});
