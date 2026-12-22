/**
 * Alice Ring (headless): the layout brief as numbers, where its looking-glass stands and which way the start straight runs (away from
 * the sunset and from home), the chessboard its legs lie on, the sky of a place outside the galaxy (no star, no moon, one galaxy whose
 * light is the night's), the circuit in the menus and in the cup with its even number of laps, and a pack of twelve racing on it. The
 * generic track checks (closed loop, continuity, widths, grid, design limits) run for it in tests/track.test.ts like for every circuit,
 * and what a looking-glass does on any circuit is in tests/alice.test.ts; this file is what is particular to this one.
 */
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { fitLaps, glassPlane, lapStep, pastGlass } from '../src/core/alice';
import type { EnvironmentSettings, TimeOfDay } from '../src/core/contracts';
import { CARS } from '../src/cars';
import { CALENDAR, championshipDef, createChampionship, isPlayable, LENGTHS, roundConfig } from '../src/game/championship';
import { clearEnvironmentCache, envKey, HOME, solveEnvironment } from '../src/render/environment';
import { TOD } from '../src/render/presets';
import { TRACKS, loadTrackRuntime } from '../src/track';
import { ALICE_ASTERN, ALICE_BOARD, ALICE_GLASS_BEFORE } from '../src/track/defs/alice';
import type { TrackRuntimeImpl } from '../src/track/runtime';
import { trackCode } from '../src/ui/format';
import { applyTrackDefaults, buildRaceConfig, defaultSetup, LAPS_MAX, LAPS_MIN, setupLaps } from '../src/ui/model';
import { runPack } from './probes/pack-race';

const rt = loadTrackRuntime('alice') as TrackRuntimeImpl;
rt.ensureField();
const trackIndex = TRACKS.findIndex((t) => t.info.id === 'alice');
const info = TRACKS[trackIndex].info;
const home = info.home!;
const glass = info.alice!;
const board = ALICE_BOARD;
const L = rt.length;
const N = rt.count;
const h = rt.spacing;
const DEG = Math.PI / 180;
const HOURS: TimeOfDay[] = ['dawn', 'morning', 'noon', 'golden', 'dusk', 'night'];
const at = (s: number): number => Math.round((((s % L) + L) % L) / h) % N;
const yAt = (s: number): number => rt.py[at(s)];
const corner = (name: string) => {
  const c = rt.corners.find((k) => k.name === name);
  expect(c, `corner ${name} exists`).toBeDefined();
  return c!;
};
/** The heading of the road at s, as a sun's azimuth is given: degrees from +z toward +x, 0..360. */
const heading = (s: number): number => (Math.atan2(rt.tx[at(s)], rt.tz[at(s)]) / DEG + 360) % 360;
/** The angle between two headings (degrees, 0..180). */
const apart = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
/** A place on the board, in squares: u counts the files, v the ranks (the comment of ALICE_BOARD). */
const boardAt = (x: number, z: number): { u: number; v: number } => ({
  u: (x * board.ux + z * board.uz - board.u0) / board.square,
  v: (x * board.vx + z * board.vz - board.v0) / board.square,
});
/** A white square is one where file + rank is even. */
const isWhite = (x: number, z: number): boolean => {
  const { u, v } = boardAt(x, z);
  return (Math.floor(u) + Math.floor(v)) % 2 === 0;
};
/** The straight between two corners: its two ends. */
const straight = (from: string, to: string): [number, number] => [corner(from).sEnd, corner(to).sStart];
/** The ground `d` metres to the left of the road at s (negative: to the right). */
const _p = new Vector3();
const beside = (s: number, d: number): number => {
  rt.pointAt(((s % L) + L) % L, d, _p);
  return rt.fieldHeight(_p.x, _p.z);
};

describe('Alice Ring layout', () => {
  it('is a closed clockwise loop of 5.05-5.2 km whose twelve corners are the book, in the order of its chapters', () => {
    expect(rt.plan.closureError).toBeLessThan(0.01);
    expect(rt.plan.totalTurn / DEG).toBeCloseTo(-360, 1);
    expect(rt.def.dir).toBe(-1);
    expect(L).toBeGreaterThan(5050);
    expect(L).toBeLessThan(5200);
    expect(Math.abs(info.lengthHint - L)).toBeLessThan(6);
    expect(rt.corners.map((c) => c.name)).toEqual(['Lily', 'Gnat', 'Tweedledum', 'Tweedledee', 'Wool', 'Humpty', 'Lion', 'Unicorn', 'Knight', 'Queen', 'Shaking', 'Waking']);
    expect(rt.corners.map((c) => c.dir)).toEqual([-1, 1, -1, 1, -1, 1, -1, 1, -1, -1, 1, -1]);
    for (let i = 1; i < rt.corners.length; i++) expect(rt.corners[i].sStart).toBeGreaterThan(rt.corners[i - 1].sEnd - 1e-6);
  });

  it('has 1.18 km of start straight, the longest of the lap, and the tightest corner at the end of it', () => {
    const lily = corner('Lily');
    const start = lily.sStart + (L - corner('Waking').sEnd);
    expect(start).toBeGreaterThan(1100);
    expect(start).toBeLessThan(1250);
    for (let i = 1; i < rt.corners.length; i++) expect(rt.corners[i].sStart - rt.corners[i - 1].sEnd).toBeLessThan(start - 400);
    expect(lily.angle / DEG).toBeCloseTo(150, 6);
    for (const c of rt.corners) expect(c.radius).toBeGreaterThanOrEqual(lily.radius);
    // the Red Queen: 650 m flat out
    const [a, b] = straight('Lily', 'Gnat');
    expect(b - a).toBeGreaterThan(630);
    expect(b - a).toBeLessThan(670);
    // and the Knight is a square corner, the slowest but one
    const knight = corner('Knight');
    expect(knight.angle / DEG).toBeCloseTo(90, 6);
    for (const c of rt.corners) if (c !== lily) expect(c.radius).toBeGreaterThanOrEqual(knight.radius);
  });

  it('has Tweedledum and Tweedledee: the same corner twice, the one the other in a looking-glass', () => {
    const dum = corner('Tweedledum');
    const dee = corner('Tweedledee');
    expect(dum.dir).toBe(-1);
    expect(dee.dir).toBe(1);
    expect(dee.radius).toBe(dum.radius);
    expect(dee.angle).toBeCloseTo(dum.angle, 9);
    expect(dee.sEnd - dee.sStart).toBeCloseTo(dum.sEnd - dum.sStart, 6);
    // (so the road leaves the second on the heading it had before the first)
    expect(apart(heading(dee.sEnd + 5), heading(dum.sStart - 5))).toBeLessThan(0.1);
  });

  it('is lowest on the shore of the lake, in Wool, and highest on the crest of Humpty, twenty metres above it', () => {
    let low = 0;
    let high = 0;
    for (let i = 1; i < N; i++) {
      if (rt.py[i] < rt.py[low]) low = i;
      if (rt.py[i] > rt.py[high]) high = i;
    }
    const wool = corner('Wool');
    const humpty = corner('Humpty');
    expect(low * h).toBeGreaterThan(wool.sStart);
    expect(low * h).toBeLessThan(wool.sEnd);
    expect(high * h).toBeGreaterThan(humpty.sStart);
    expect(high * h).toBeLessThan(humpty.sEnd);
    expect(rt.py[high] - rt.py[low]).toBeGreaterThan(19);
    expect(rt.py[high] - rt.py[low]).toBeLessThan(22);
    // the lake is inside the bend: the road is above its water, and sixty metres to the right the ground is under it
    const lake = rt.def.terrain.lake!;
    expect(wool.dir).toBe(-1);
    for (let s = wool.sArcA; s <= wool.sArcB; s += 20) {
      expect(yAt(s) - lake.level, `road over the water at s ${s.toFixed(0)}`).toBeGreaterThan(1.5);
      expect(beside(s, -60), `water inside the bend at s ${s.toFixed(0)}`).toBeLessThan(lake.level);
    }
    // and behind the crest the great fall: down through Lion and Unicorn, all the way to the Knight, most of what was climbed
    for (let s = humpty.sEnd; s < corner('Knight').sStart - 25; s += 25) expect(yAt(s + 25), `falls at s ${s.toFixed(0)}`).toBeLessThan(yAt(s) + 0.05);
    expect(rt.py[high] - yAt(corner('Knight').sStart)).toBeGreaterThan(17);
  });
});

describe('Where the glass stands', () => {
  const s0 = L - ALICE_GLASS_BEFORE;

  it('stands on a road that is straight, level and unbanked for a hundred metres on either side, and as wide on the left as on the right', () => {
    expect(glass.before).toBe(ALICE_GLASS_BEFORE);
    let lo = Infinity;
    let hi = -Infinity;
    for (let s = s0 - 100; s <= s0 + 100; s += h) {
      const i = at(s);
      expect(Math.abs(rt.curvature[i]), `straight at ${(s - s0).toFixed(0)}`).toBeLessThan(1e-9);
      expect(Math.abs(rt.bank[i]), `unbanked at ${(s - s0).toFixed(0)}`).toBeLessThan(1e-6);
      expect(rt.widthLeft[i], `as wide at ${(s - s0).toFixed(0)}`).toBeCloseTo(rt.widthRight[i], 6);
      lo = Math.min(lo, rt.py[i]);
      hi = Math.max(hi, rt.py[i]);
    }
    expect(hi - lo).toBeLessThan(0.05);
    // the same walls on both sides of it too, up to it and under it
    for (let s = s0 - 100; s <= s0 + 30; s += h) expect(rt.wallLeft[at(s)], `wall at ${(s - s0).toFixed(0)}`).toBeCloseTo(rt.wallRight[at(s)], 6);
  });

  it('is wider at the ground than the road and its walls, and higher than anything that drives through it', () => {
    const half = Math.sqrt(glass.radius ** 2 - glass.centre ** 2);
    expect(half).toBeGreaterThan(rt.wallLeft[at(s0)] + 10);
    expect(half).toBeGreaterThan(rt.wallRight[at(s0)] + 10);
    expect(glass.centre + glass.radius).toBe(75);
  });

  it('is behind everybody at the start: the whole grid, and a time trial that rolls out 250 m before the line', () => {
    const plane = glassPlane(rt, glass);
    expect(plane.s).toBeCloseTo(s0, 6);
    expect(rt.grid.length).toBeGreaterThanOrEqual(12);
    for (const g of rt.grid) expect(pastGlass(plane, g.position.x, g.position.z), `slot at s ${g.s.toFixed(0)}`).toBeGreaterThan(100);
    const roll = rt.pointAt(L - 250, 0, new Vector3());
    expect(pastGlass(plane, roll.x, roll.z)).toBeCloseTo(50, 1);
  });

  it('shows the sunset, and home: the start straight runs away from both', () => {
    for (const s of [corner('Waking').sEnd + 10, s0, L - 5, 100, corner('Lily').sStart - 10]) expect(apart(heading(s) + 180, ALICE_ASTERN), `astern at s ${s.toFixed(0)}`).toBeLessThan(0.1);
    expect(apart(ALICE_ASTERN, TOD.golden.azDeg)).toBeLessThan(15);
    expect(apart(ALICE_ASTERN, TOD.dusk.azDeg)).toBeLessThan(15);
    expect(home.azDeg).toBe(ALICE_ASTERN);
    // above the horizon, and low enough to be in the picture of a driver who looks along the road
    expect(home.elDeg - home.spanDeg / 2).toBeGreaterThan(0);
    expect(home.elDeg + home.spanDeg / 2).toBeLessThan(30);
  });
});

describe('The chessboard', () => {
  it('is the ground of this circuit and of no other: two axes at right angles, squares of two hundred metres', () => {
    expect(rt.def.terrain.board).toBe(ALICE_BOARD);
    for (const t of TRACKS) if (t.info.id !== 'alice') expect((loadTrackRuntime(t.info.id) as TrackRuntimeImpl).def.terrain.board, t.info.id).toBeUndefined();
    expect(Math.hypot(board.ux, board.uz)).toBeCloseTo(1, 12);
    expect(Math.hypot(board.vx, board.vz)).toBeCloseTo(1, 12);
    expect(board.ux * board.vx + board.uz * board.vz).toBeCloseTo(0, 12);
    expect(board.square).toBeGreaterThan(190);
    expect(board.square).toBeLessThan(205);
  });

  it('has the road on its lines: the Red Queen between two ranks, the leg before the Knight between two files, the leg after them four squares up', () => {
    const along = (from: string, to: string, off: (p: { u: number; v: number }) => number, what: string): void => {
      const [a, b] = straight(from, to);
      expect(b - a, what).toBeGreaterThan(50);
      for (let s = a; s <= b; s += 2) {
        const i = at(s);
        expect(Math.abs(off(boardAt(rt.X[i], rt.Z[i]))) * board.square, `${what} at s ${s.toFixed(0)}`).toBeLessThan(2);
      }
    };
    along('Lily', 'Gnat', (p) => p.v, 'the Red Queen');
    along('Unicorn', 'Knight', (p) => p.u - 8, 'the leg before the Knight');
    along('Knight', 'Queen', (p) => p.v - 4, 'the leg after the Knight');
    // u is the way the Red Queen runs, over the lines between the files
    const [a, b] = straight('Lily', 'Gnat');
    expect(rt.tx[at((a + b) / 2)] * board.ux + rt.tz[at((a + b) / 2)] * board.uz).toBeGreaterThan(0.999);
    // she starts on the first file, and the Queen is on the eighth
    expect(Math.floor(boardAt(rt.X[at(a)], rt.Z[at(a)]).u)).toBe(0);
    const [k, q] = straight('Knight', 'Queen');
    for (const s of [k, q]) expect(Math.floor(boardAt(rt.X[at(s)], rt.Z[at(s)]).u)).toBe(7);
  });

  it('is white where file and rank add up to an even number, so that the two sides of the Red Queen are never the same colour', () => {
    // the square at the corner of the board, and its neighbours
    const centre = (file: number, rank: number): [number, number] => {
      const u = board.u0 + (file + 0.5) * board.square;
      const v = board.v0 + (rank + 0.5) * board.square;
      return [u * board.ux + v * board.vx, u * board.uz + v * board.vz];
    };
    expect(isWhite(...centre(0, 0))).toBe(true);
    expect(isWhite(...centre(1, 0))).toBe(false);
    expect(isWhite(...centre(0, 1))).toBe(false);
    expect(isWhite(...centre(1, 1))).toBe(true);
    expect(isWhite(...centre(-1, 0))).toBe(false);
    expect(isWhite(...centre(-1, -1))).toBe(true);
    // she runs down the line between two ranks: white on the right in her first square, red on the left, and they change at every file
    const [a, b] = straight('Lily', 'Gnat');
    const files = new Set<number>();
    for (let s = a; s <= b; s += 5) {
      const { u } = boardAt(rt.X[at(s)], rt.Z[at(s)]);
      if (Math.abs(u - Math.round(u)) * board.square < 3) continue;
      const file = Math.floor(u);
      files.add(file);
      const right = rt.pointAt(s, -50, new Vector3());
      const left = rt.pointAt(s, 50, new Vector3());
      expect(isWhite(right.x, right.z), `right at s ${s.toFixed(0)}`).toBe(file % 2 === 0);
      expect(isWhite(left.x, left.z), `left at s ${s.toFixed(0)}`).toBe(file % 2 !== 0);
    }
    expect([...files]).toEqual([0, 1, 2, 3]);
    // and the ground is painted by that rule (the terrain material's XR_BOARD: the same u and v, 1 where file + rank is even)
    const glsl = readFileSync(new URL('../src/track/scene/terrainMat.ts', import.meta.url), 'utf8').replace(/\s+/g, ' ');
    expect(glsl).toContain('vec2 bp = vec2(dot(vWPos.xz, uBoard.xy) - uBoardS.y, dot(vWPos.xz, uBoard.zw) - uBoardS.z) / uBoardS.x;');
    expect(glsl).toContain('vec2 cell = floor(bp);');
    expect(glsl).toContain('float white = 1.0 - mod(cell.x + cell.y, 2.0);');
  });
});

describe('The sky of a place outside the galaxy', () => {
  /** Everything a solution is made of but the settings it was asked with and the galaxy. */
  const look = (s: Awaited<ReturnType<typeof solveEnvironment>>): object => ({ ...s, settings: null, home: null });
  const solve = (timeOfDay: TimeOfDay, weather: EnvironmentSettings['weather'], own = true) => solveEnvironment(own ? { timeOfDay, weather, home } : { timeOfDay, weather });

  it('has no star at any hour and no moon at night, and one galaxy: whole in a clear night, half come out at dusk, gone by day and in the rain', async () => {
    for (const t of HOURS) {
      const clear = await solve(t, 'clear');
      expect(clear.stars, t).toBe(0);
      expect(clear.moonVis, t).toBe(0);
      const rain = await solve(t, 'rain');
      expect(rain.stars, t).toBe(0);
      expect(rain.moonVis, t).toBe(0);
      expect(rain.home, t).toBe(0);
      expect((await solve(t, 'storm')).home, t).toBe(0);
    }
    expect((await solve('night', 'clear')).home).toBe(1);
    const dusk = (await solve('dusk', 'clear')).home;
    expect(dusk).toBeGreaterThan(0);
    expect(dusk).toBeLessThan(1);
    for (const t of ['morning', 'noon', 'golden'] as const) expect((await solve(t, 'clear')).home, t).toBe(0);
    // cloud hides some of it
    expect((await solve('night', 'cloudy')).home).toBeLessThan(1);
  }, 60000);

  it('is lit at night by the galaxy: from where it stands, in its colour, a little less than a moon would', async () => {
    const night = await solve('night', 'clear');
    const moonlit = await solve('night', 'clear', false);
    const el = home.elDeg * DEG;
    const az = home.azDeg * DEG;
    const toward = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
    for (let c = 0; c < 3; c++) expect(night.sunDir[c]).toBeCloseTo(toward[c], 9);
    expect(night.lightColor).toEqual(HOME.colour);
    expect(night.lightIntensity).toBeCloseTo(moonlit.lightIntensity * HOME.light, 9);
    // (warm, where moonlight is blue; and the sun is as far down as on any night)
    expect(night.lightColor[0]).toBeGreaterThan(night.lightColor[2]);
    expect(moonlit.lightColor[0]).toBeLessThan(moonlit.lightColor[2]);
    expect(night.trueSunDir).toEqual(moonlit.trueSunDir);
    expect(night.darkness).toBe(1);
    // it lights the road from behind, so a car's shadow goes before it down the start straight
    const i = at(0);
    expect(rt.tx[i] * night.sunDir[0] + rt.tz[i] * night.sunDir[2]).toBeCloseTo(-Math.cos(el), 3);
  }, 60000);

  it('is an ordinary sky by day, and is solved apart from an ordinary circuit\'s', async () => {
    for (const t of HOURS) {
      const own = await solve(t, 'clear');
      const plain = await solve(t, 'clear', false);
      expect(envKey(own.settings), t).not.toBe(envKey(plain.settings));
      if (t === 'night') continue;
      expect({ ...look(own), stars: null }, t).toEqual({ ...look(plain), stars: null });
    }
  }, 60000);

  it('changes nothing on a circuit without it: every number is what it is with the field absent', async () => {
    for (const t of HOURS) {
      for (const weather of ['clear', 'cloudy', 'rain'] as const) {
        clearEnvironmentCache();
        const absent = await solveEnvironment({ timeOfDay: t, weather });
        clearEnvironmentCache(); // (the two have one key: without this the second would be the first)
        const none = await solveEnvironment({ timeOfDay: t, weather, home: undefined });
        expect(none).not.toBe(absent);
        expect(envKey(none.settings)).toBe(`${t}/${weather}`);
        expect(none, `${t}/${weather}`).toEqual(absent);
        // the hour is the game's own, not a copy with something changed
        expect(absent.tod).toBe(TOD[t]);
        expect(absent.home).toBe(0);
        if (weather === 'clear') expect(absent.stars).toBe(TOD[t].stars);
      }
    }
    expect((await solve('night', 'clear', false)).moonVis).toBe(1);
  }, 120000);
});

describe('Alice Ring in the menus', () => {
  it('is on the track list with its own name, place and colour: a circuit with a looking-glass, far from home, raced at dusk by default, four laps, under lights', () => {
    expect(info.name).toBe('Alice Ring');
    expect(trackCode(info.name)).toBe('ALI');
    expect(info.location).toMatch(/600 000 light years/);
    expect(info.color).toBe('#dde6f3');
    expect(info.defaultTimeOfDay).toBe('dusk');
    expect(info.defaultLaps).toBe(4);
    expect(info.floodlit).toBe(true);
    expect(glass).toEqual({ before: 300, radius: 45, centre: 30 });
    expect(info.winter).toBeUndefined();
    expect(info.megacity).toBeUndefined();
    expect(info.orbital).toBeUndefined();
    expect(TRACKS.filter((t) => t.info.alice).map((t) => t.info.id)).toEqual(['alice']);
    expect(TRACKS.filter((t) => t.info.home).map((t) => t.info.id)).toEqual(['alice']);
    expect(TRACKS[TRACKS.length - 1].info.id).toBe('alice');
    expect(new Set(TRACKS.map((t) => t.info.color.toLowerCase())).size).toBe(TRACKS.length);
    expect(new Set(TRACKS.map((t) => trackCode(t.info.name))).size).toBe(TRACKS.length);
  });

  it('has an even number of laps in the setup: from two, by twos, four when it is picked', () => {
    expect(lapStep(info)).toBe(2);
    expect([1, 2, 3, 4, 5].map((n) => fitLaps(info, n))).toEqual([2, 2, 4, 4, 6]);
    expect(setupLaps(LAPS_MIN, info)).toBe(2);
    expect(setupLaps(LAPS_MAX, info)).toBe(LAPS_MAX);
    const tracks = TRACKS.map((t) => t.info);
    const s = defaultSetup('race', tracks, CARS, { trackIndex, laps: 3 });
    expect(s.laps).toBe(4);
    applyTrackDefaults(s, info);
    expect([s.laps, s.timeOfDay]).toEqual([4, 'dusk']);
    s.laps = 5;
    expect(buildRaceConfig(s, tracks, CARS, 'Alex', 1)).toMatchObject({ trackId: 'alice', laps: 6 });
    // (and it is the only circuit that asks for it)
    for (const t of tracks) if (t.id !== 'alice') expect(lapStep(t), t.id).toBe(1);
  });

  it('is the last round of the Xeno Cup: once, on a clear night, with nothing in the forecast (a season that began in a golden hour ends with home in the sky)', () => {
    const rounds = CALENDAR.map((c, i) => ({ ...c, i })).filter((c) => c.trackId === 'alice');
    expect(rounds.map((r) => [r.i, r.environment.timeOfDay, r.environment.weather, r.forecast ?? 'stable'])).toEqual([[CALENDAR.length - 1, 'night', 'clear', 'stable']]);
    expect(CALENDAR[0].environment.timeOfDay).toBe('golden');
    const tracks = TRACKS.map((t) => t.info);
    const def = championshipDef(tracks);
    const last = def.rounds[def.rounds.length - 1];
    expect(last).toMatchObject({ trackId: 'alice', laps: { short: 2, standard: 4, long: 8 } });
    const car = CARS[0];
    for (const length of LENGTHS) {
      const state = createChampionship({
        setup: { carId: car.id, livery: { primary: '#16e0bd', driver: 'Alex' }, difficulty: 'pro', opponents: 7, length, startPosition: 'back', grid: 'standings' },
        tracks,
        playerName: 'Alex',
        playerLivery: { ...car.defaultLivery, driver: 'Alex' },
        car,
        seed: 4242,
      });
      expect(isPlayable(state, tracks.map((t) => t.id), CARS.map((c) => c.id))).toBe(true);
      const cfg = roundConfig(state, def.rounds.length - 1);
      expect(cfg).toMatchObject({ mode: 'race', trackId: 'alice', laps: last.laps[length], environment: { timeOfDay: 'night', weather: 'clear' }, championship: { round: 10, rounds: 10 } });
      expect(cfg.forecast).toBeUndefined();
    }
  });
});

describe('A pack on Alice Ring', () => {
  it('twelve mixed cars race two laps, dry and in standing water, without a reset and hardly a wall', () => {
    for (const [seed, wetness] of [[0, 0], [1, 1]] as const) {
      const r = runPack('alice', 'mixed', 'pro', 12, 2, false, { seed, wetness });
      const got = `seed ${seed} wet ${wetness}: walls ${r.walls}, off ${r.offTrack.toFixed(1)}, overtakes ${r.overtakes}`;
      expect(r.finished, `finished, ${got}`).toBe(12);
      expect(r.resets, `resets, ${got}`).toBe(0);
      expect(r.walls, `wall hits, ${got}`).toBeLessThan(6);
      expect(r.offTrack, `seconds off the road, ${got}`).toBeLessThan(12);
      // places to pass: the Glass into Lily, the leg into the Knight
      expect(r.overtakes, `overtakes, ${got}`).toBeGreaterThan(3);
    }
  }, 600000);
});
