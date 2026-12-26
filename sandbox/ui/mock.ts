/**
 * Mock data for the UI sandbox: fictional tracks, a procedural circuit for the minimap, and an animated
 * HudState driven by a curvature-based speed profile (so speed, gears, g-forces and tire load look right).
 */
import type { AlbumSong, HudState, HudStanding, JukeboxInfo, KeyboardHalf, MinimapTrack, PlayersInfo, RaceResultEntry, RaceResults, Seat, SeatDevice, TrackInfo, UIIntent } from '../../src/core/contracts';
import { SEAT_COLOR } from '../../src/core/split';

export const MOCK_TRACKS: TrackInfo[] = [
  {
    id: 'azure-coast', name: 'Azure Coast GP', location: 'Costa Azura', difficulty: 3, defaultLaps: 5, defaultTimeOfDay: 'golden', lengthHint: 5210, color: '#2bb3ff',
    description: 'A flowing seaside circuit: a long flat-out main straight, a sweeping esses section through the dunes, and a tight hairpin that rewards late braking.',
  },
  {
    id: 'ridgeline', name: 'Ridgeline Circuit', location: 'Ridgeline Pass', difficulty: 4, defaultLaps: 4, defaultTimeOfDay: 'morning', lengthHint: 3920, color: '#ffb020',
    description: 'A technical mountain circuit with blind crests, elevation changes and very little room for error. Smooth inputs only.',
  },
  {
    id: 'meridian', name: 'Meridian Speedway', location: 'Meridian Flats', difficulty: 2, defaultLaps: 8, defaultTimeOfDay: 'noon', lengthHint: 4400, color: '#ff6a3d',
    description: 'A fast, wide, high-speed oval-style loop with a banked final turn. Slipstreams and bravery decide it.',
  },
  {
    id: 'nordhavn', name: 'Nordhavn Street Circuit', location: 'Nordhavn Harbour', difficulty: 5, defaultLaps: 3, defaultTimeOfDay: 'night', lengthHint: 3380, color: '#b57bff',
    description: 'Walls on both sides, harbour lights and a lap you drive with your heart in your mouth. Night racing at its most unforgiving.',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// The Paddock: a full calendar, a player's best laps, the albums
// ─────────────────────────────────────────────────────────────────────────────

/** As many circuits as the game has, by the game's names (the Records table has to fit them). */
export const MOCK_CALENDAR: TrackInfo[] = ['Aurelia Ring', 'Kuroyama Pass', 'Brennwald Ring', 'Porto Vela', 'Isvik Circuit', 'Xenon Ring', 'Hyperion Ring', 'Halcyon Ring', 'Solstice Ring', 'Alice Ring'].map((name) => ({
  ...MOCK_TRACKS[0], id: name.split(' ')[0].toLowerCase(), name, winter: name.startsWith('Isvik'),
}));

/** Best laps on a mock calendar: `some` leaves gaps, as a real player's table has; 'all' fills every cell, dry and wet; 'none' is a new save. */
export function mockBestLaps(tracks: readonly TrackInfo[], carIds: readonly string[], fill: 'some' | 'all' | 'none'): Record<string, number> {
  const best: Record<string, number> = {};
  if (fill === 'none') return best;
  tracks.forEach((t, i) => {
    carIds.forEach((id, k) => {
      const lap = 84.137 + i * 9.713 - k * 2.291 + ((i * 7 + k * 5) % 6) * 0.417;
      if (fill === 'all' || (i * 3 + k * 5) % 7 < 3) best[`${t.id}/${id}`] = lap;
      if (fill === 'all' || (i * 5 + k * 3) % 11 < 2) best[`${t.id}~wet/${id}`] = lap * 1.13;
    });
  });
  return best;
}

const SIDES: [album: string, side: 'A' | 'B', titles: string[]][] = [
  ['Vol. 1', 'A', ['Redline Protocol', 'Slipstream', 'Third Eye Highway', 'Gumdrop Grand Prix', 'Flat Out', 'Sodium Rain', 'Black Ice Circuit', 'Storm Chaser', 'Solar Chariot', 'Victory Lap']],
  ['Vol. 1', 'B', ['Neon Overdrive', 'Harbour Chicane', 'Switchback Sutra', 'Blue Hour', 'Mammoth', 'Late Braker', 'Orbital Resonance', 'Ghost Lap', 'Home Straight', 'Photo Finish']],
  ['Vol. 2', 'A', ['Radio Check', 'Raga for a Rolling Start', 'Stop-Go Penalty', 'Lantern District', 'Rubber Duck Rally', 'Sârba Turbo', 'Campfire at Turn Six', 'Safety Car', 'Paddock Kids', 'Champagne Shower']],
  ['Vol. 2', 'B', ['Seventh Gear', "Marshals' Jig", 'Empty Grandstands', 'Trading Paint', 'Five-Minute Day', 'Stomp the Kerbs', 'Halcyon Tide', 'Twelve Cylinders', 'Nine Shades', 'Edge of the World']],
];
const GENRES = ['Cyberpunk', 'Goa trance', 'Melodic dubstep', 'Punk'];
export const MOCK_SONGS: AlbumSong[] = SIDES.flatMap(([album, side, titles]) =>
  titles.map((title, i) => ({ id: title.toLowerCase().replace(/[^a-z]+/g, '-'), title, genre: GENRES[i % 4], seconds: 171 + ((i * 37) % 80), album, side, track: i + 1 })),
);

/** The game's side of the Music tab, silent: it answers the pane's asks as the game does. */
export class MockJukebox {
  info: JukeboxInfo;
  constructor(state: JukeboxInfo['state'], playing: string | null) {
    this.info = { state, songs: state === 'ready' ? MOCK_SONGS : [], playing };
  }
  intent(i: Extract<UIIntent, { type: 'jukebox' }>): void {
    if (i.action !== 'open') this.info = { ...this.info, playing: i.action === 'play' ? i.id : null };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Procedural circuit
// ─────────────────────────────────────────────────────────────────────────────

interface Seed { a: number[]; p: number[]; sx: number; sz: number; scale: number }
const SEEDS: Record<string, Seed> = {
  'azure-coast': { a: [0.34, 0.22, 0.12, 0.07], p: [0.4, 1.9, 3.1, 0.5], sx: 1.45, sz: 0.85, scale: 520 },
  ridgeline: { a: [0.18, 0.3, 0.2, 0.12], p: [2.2, 0.3, 1.1, 2.6], sx: 1.1, sz: 1.0, scale: 400 },
  meridian: { a: [0.42, 0.1, 0.06, 0.03], p: [0.1, 0.8, 1.6, 2.4], sx: 1.6, sz: 0.8, scale: 560 },
  nordhavn: { a: [0.2, 0.26, 0.24, 0.16], p: [1.3, 2.9, 0.2, 1.7], sx: 1.0, sz: 1.2, scale: 360 },
};

export function mockMinimap(id: string): MinimapTrack | null {
  const seed = SEEDS[id];
  if (!seed) return null;
  // dense polar curve first, then resample at ~5 m
  const N = 4000;
  const dense: { x: number; z: number }[] = [];
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2;
    let r = 1;
    seed.a.forEach((a, k) => (r += a * Math.cos((k + 2) * th + seed.p[k])));
    dense.push({ x: Math.cos(th) * r * seed.scale * seed.sx, z: Math.sin(th) * r * seed.scale * seed.sz });
  }
  const pts: { x: number; z: number }[] = [dense[0]];
  let acc = 0;
  for (let i = 1; i <= N; i++) {
    const a = dense[i - 1];
    const b = dense[i % N];
    acc += Math.hypot(b.x - a.x, b.z - a.z);
    if (acc >= 5) {
      pts.push(b);
      acc = 0;
    }
  }
  if (Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].z - pts[0].z) < 2.5) pts.pop();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  const n = pts.length;
  return { points: pts, width: 13, startIndex: 0, sectorIndices: [Math.floor(n / 3), Math.floor((2 * n) / 3)], bounds: { minX, maxX, minZ, maxZ } };
}

// ─────────────────────────────────────────────────────────────────────────────
// Animated HudState
// ─────────────────────────────────────────────────────────────────────────────

const NAMES = ['AYALA', 'BRANDT', 'CHEN', 'DUFOUR', 'EZE', 'FONTAINE', 'ALEX', 'HART', 'IVANOV', 'JANSEN', 'KOVACS', 'LINDQVIST'];
const COLORS = ['#ff6a1a', '#2bb3ff', '#ffd12b', '#c34bff', '#ff2e63', '#16e0bd', '#16e0bd', '#e8e8ee', '#7cff4b', '#ff8fb3', '#4b6bff', '#b0b6c4'];
/** The humans' cars' paint (two cars' default liveries): their minimap markers, while their tower chips are the seats' colours. */
const PLAYER_PAINT: readonly [string, string] = ['#1c2c5a', '#f2c200'];
const GEARS = [3.13, 2.12, 1.63, 1.3, 1.07, 0.88, 0.71];
const FINAL = 3.7;
const WHEEL_R = 0.34;

export interface MockOptions {
  units: 'kmh' | 'mph';
  telemetry: boolean;
  /** Seconds of the start sequence before the car moves. */
  startDelay: number;
  totalLaps: number;
  carCount: number;
  mode: 'race' | 'timeTrial' | 'freeRoam';
  hudVisible: boolean;
  /** Overrides for screenshots. */
  override: Partial<HudState>;
  limiter: boolean;
}

export class MockRace {
  private readonly n: number;
  private readonly v: Float32Array; // m/s at each sample
  private readonly kappa: Float32Array; // dh/ds, + = left
  private readonly T: Float32Array; // cumulative time
  private readonly heading: Float32Array;
  readonly lapTime: number;

  constructor(private readonly map: MinimapTrack, readonly o: MockOptions) {
    const p = map.points;
    const n = (this.n = p.length);
    const ds = 5;
    const heading = (this.heading = new Float32Array(n));
    for (let i = 0; i < n; i++) {
      const a = p[i];
      const b = p[(i + 1) % n];
      heading[i] = Math.atan2(b.x - a.x, b.z - a.z);
    }
    // curvature, lightly smoothed
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let d = heading[(i + 1) % n] - heading[i];
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      raw[i] = d / ds;
    }
    const kappa = (this.kappa = new Float32Array(n));
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let k = -6; k <= 6; k++) s += raw[(i + k + n) % n];
      kappa[i] = s / 13;
    }
    // speed profile: corner limit, then forward (accel) and backward (brake) passes, twice around the loop
    const vmax = 95; // m/s ~ 340 km/h
    const v = (this.v = new Float32Array(n));
    for (let i = 0; i < n; i++) v[i] = Math.min(vmax, Math.sqrt(26 / Math.max(1e-4, Math.abs(kappa[i]))));
    const accel = 7.5;
    const brake = 13;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * accel * ds));
      }
      for (let i = n - 1; i >= 0; i--) {
        const j = (i + 1) % n;
        v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * brake * ds));
      }
    }
    for (let i = 0; i < n; i++) v[i] = Math.max(22, v[i]);
    const T = (this.T = new Float32Array(n + 1));
    for (let i = 0; i < n; i++) T[i + 1] = T[i] + ds / (0.5 * (v[i] + v[(i + 1) % n]));
    this.lapTime = T[n];
  }

  /** Index (fractional) along the lap for a time into the lap. */
  private at(tLap: number): { i: number; f: number } {
    const t = ((tLap % this.lapTime) + this.lapTime) % this.lapTime;
    let lo = 0;
    let hi = this.n;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.T[mid] <= t) lo = mid;
      else hi = mid;
    }
    const f = (t - this.T[lo]) / Math.max(1e-6, this.T[lo + 1] - this.T[lo]);
    return { i: lo, f };
  }

  private speedAt(tLap: number): number {
    const { i, f } = this.at(tLap);
    const v = this.v[i] + (this.v[(i + 1) % this.n] - this.v[i]) * f;
    // standing start on the first lap: a plausible launch instead of a flying start
    return tLap >= 0 && tLap < this.lapTime ? Math.min(v, 9.5 * tLap + 0.5) : v;
  }

  state(t: number): HudState {
    const o = this.o;
    const raceT = Math.max(0, t - o.startDelay);
    const moving = t >= o.startDelay;
    const { i, f } = this.at(raceT + 0.0);
    const speed = moving ? this.speedAt(raceT) : 0;
    const a = moving ? (this.speedAt(raceT + 0.06) - this.speedAt(raceT - 0.06)) / 0.12 : 0;
    const k = this.kappa[i];
    const gLat = (speed * speed * k) / 9.81;
    const gLong = a / 9.81;

    // drivetrain
    const idle = 900;
    const redline = 7800;
    const limiter = 8000;
    let gear = 1;
    let rpm = idle;
    if (moving) {
      for (let g = GEARS.length; g >= 1; g--) {
        const r = ((speed / (2 * Math.PI * WHEEL_R)) * 60 * GEARS[g - 1] * FINAL);
        if (r >= 3900) {
          gear = g;
          break;
        }
      }
      rpm = Math.min(limiter, Math.max(idle + 300, (speed / (2 * Math.PI * WHEEL_R)) * 60 * GEARS[gear - 1] * FINAL));
    } else {
      rpm = t > o.startDelay - 1.2 ? 3200 + Math.sin(t * 40) * 120 : idle + Math.sin(t * 6) * 30;
    }
    if (o.limiter) rpm = limiter - 5;
    const throttle = moving ? Math.max(0, Math.min(1, a > 0.3 ? 0.55 + a / 9 : a > -2 ? 0.28 : 0)) : t > o.startDelay - 1.2 ? 1 : 0;
    const brake = moving ? Math.max(0, Math.min(1, -a / 11)) : 0;
    const shiftLight = Math.max(0, Math.min(1, (rpm - 0.86 * redline) / (limiter - 0.86 * redline)));

    // lap timing
    const lap = Math.floor(raceT / this.lapTime) + 1;
    const lapTime = raceT % this.lapTime;
    const sector = i < this.map.sectorIndices[0] ? 0 : i < this.map.sectorIndices[1] ? 1 : 2;
    const delta = moving ? Math.sin(raceT * 0.31) * 0.9 + Math.sin(raceT * 0.07) * 0.5 : null;
    const sectorDeltas: (number | null)[] = [sector > 0 ? -0.118 : null, sector > 1 ? 0.307 : null, null];

    // field
    const total = o.carCount;
    const myPos = o.mode === 'race' ? 3 + Math.round(Math.sin(raceT * 0.05) * 0.6 + 0.6) : 1;
    const order = NAMES.slice(0, total).filter((n) => n !== 'ALEX');
    const standings: HudStanding[] = [];
    let oi = 0;
    for (let p = 1; p <= total; p++) {
      const me = p === myPos;
      const name = me ? 'ALEX' : order[oi++];
      const idx = NAMES.indexOf(name);
      standings.push({ position: p, name, gap: p === 1 ? 'LEADER' : '+' + (p * 0.74 + (p % 3) * 0.21).toFixed(3), isPlayer: me, color: COLORS[idx] });
    }
    // cars on the minimap
    const p = this.map.points;
    const cars: HudState['cars'] = [];
    for (let c = 0; c < total; c++) {
      const std = standings[c];
      const offset = (myPos - std.position) * 11; // samples ahead (+) of the player
      const j = (((Math.floor(i + offset)) % this.n) + this.n) % this.n;
      cars.push({ x: p[j].x, z: p[j].z, heading: this.heading[j], color: std.isPlayer ? PLAYER_PAINT[0] : std.color, isPlayer: std.isPlayer });
    }
    void f;

    // tires: FL FR RL RR. Left turn (gLat > 0) loads the right-hand tires; braking loads the front.
    const lat = Math.max(-1.6, Math.min(1.6, gLat));
    const lon = Math.max(-1.6, Math.min(1.6, gLong));
    const front = 1 - lon * 0.22;
    const rear = 1 + lon * 0.22;
    const left = 1 - lat * 0.26;
    const right = 1 + lat * 0.26;
    const slipBase = Math.min(1.1, Math.abs(lat) / 1.5 + brake * 0.35 + (throttle > 0.9 && speed < 25 ? 0.4 : 0));
    const mk = (load: number, slipK: number, ti: number): { slip: number; tempC: number; load: number } => ({
      slip: Math.max(0, Math.min(1.2, slipBase * slipK + (load > 1.15 ? 0.12 : 0))),
      tempC: 72 + ti * 6 + Math.sin(t * 0.09 + ti) * 6 + slipBase * 26 + (load - 1) * 12,
      load,
    });
    const tires = [mk(front * left, 1.0, 0), mk(front * right, 1.0, 1), mk(rear * left, 0.9, 2), mk(rear * right, 0.9, 3)];

    // start sequence
    let countdown: number | null = null;
    if (t < o.startDelay - 1.0) countdown = Math.min(5, Math.max(0, Math.floor(t)));
    else if (t < o.startDelay + 0.9) countdown = t < o.startDelay ? 5 : 6;

    const base: HudState = {
      mode: o.mode,
      units: o.units,
      speed,
      rpm,
      idleRpm: idle,
      redlineRpm: redline,
      limiterRpm: limiter,
      gear: moving ? gear : 1,
      throttle,
      brake,
      steer: Math.max(-1, Math.min(1, -k * 55)),
      shiftLight,
      absActive: brake > 0.85 && Math.sin(t * 45) > 0,
      tcsActive: throttle > 0.9 && speed < 28,
      escActive: Math.abs(lat) > 1.25 && Math.sin(t * 18) > 0,
      lap: Math.min(lap, o.totalLaps || 99),
      totalLaps: o.mode === 'race' ? o.totalLaps : 0,
      position: myPos,
      totalCars: total,
      raceTime: raceT,
      lapTime,
      lastLap: lap > 1 ? 93.012 : null,
      bestLap: 91.874,
      delta,
      sector,
      sectorDeltas,
      standings: o.mode === 'race' ? standings : [],
      cars,
      gLat: lat,
      gLong: lon,
      tires,
      countdown,
      wrongWay: false,
      banner: null,
      toast: null,
      showTelemetry: o.telemetry,
      hudVisible: o.hudVisible,
    };
    return { ...base, ...o.override };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Results
// ─────────────────────────────────────────────────────────────────────────────

export function mockResults(carIds: string[], personalBest: boolean, position = 3): RaceResults {
  const names = NAMES.slice(0, 12);
  const order = names.filter((n) => n !== 'ALEX');
  order.splice(position - 1, 0, 'ALEX');
  const entries: RaceResultEntry[] = order.map((name, i) => ({
    position: i + 1,
    name,
    carId: carIds[i % carIds.length],
    isPlayer: name === 'ALEX',
    totalTime: i === 11 ? null : 480.5 + i * 1.7 + (i % 3) * 0.4,
    bestLap: i === 11 ? null : 91.9 + i * 0.21 + (i === 4 ? -0.4 : 0),
    gap: i === 0 ? 'WINNER' : i === 11 ? 'DNF' : i < 8 ? '+' + (i * 1.7 + (i % 3) * 0.4).toFixed(3) : '+1 LAP',
    laps: i === 11 ? 3 : 5,
  }));
  return {
    config: { mode: 'race', trackId: 'azure-coast', carId: carIds[0], laps: 5, opponents: 11, difficulty: 'amateur', environment: { timeOfDay: 'golden', weather: 'clear' }, startPosition: 'back' },
    entries,
    playerLapTimes: [95.4, 93.012, 92.481, 92.9, 93.77],
    personalBest,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Split screen
// ─────────────────────────────────────────────────────────────────────────────

export const SPLIT_NAMES: readonly [string, string] = ['ALEX', 'SAM'];

/**
 * The view of one seat in a split race: `base` (a MockRace state) with the two humans in the standings at places `pos` (both rows
 * are `isPlayer`, with their seat), on the map, and the viewer's own place/lap numbers. `keep` limits the standings the way the game
 * does (leader, the cars around the viewer and both humans: 6 rows at most); 0 keeps all of them.
 */
export function splitState(base: HudState, seat: Seat, pos: readonly [number, number], keep = 6): HudState {
  const total = base.totalCars;
  const humans = [clampPos(pos[0], total), clampPos(pos[1], total)];
  if (humans[0] === humans[1]) humans[1] = humans[1] === total ? total - 1 : humans[1] + 1;
  const names = NAMES.filter((n) => n !== 'ALEX' && n !== 'SAM');
  let ai = 0;
  const standings: HudStanding[] = [];
  const cars: HudState['cars'] = [];
  for (let p = 1; p <= total; p++) {
    const hs = humans.indexOf(p);
    const std = base.standings[p - 1] ?? base.standings[base.standings.length - 1];
    const name = hs >= 0 ? SPLIT_NAMES[hs] : names[ai++ % names.length];
    const color = hs >= 0 ? SEAT_COLOR[hs] : COLORS[NAMES.indexOf(name) % COLORS.length];
    const gap = p === 1 ? 'LEADER' : '+' + (p * 0.74 + (p % 3) * 0.21).toFixed(3);
    standings.push({ position: p, name, gap, isPlayer: hs >= 0, color, ...(hs >= 0 ? { seat: hs as Seat } : {}) });
    const c = base.cars[Math.min(base.cars.length - 1, p - 1)];
    cars.push({ x: c.x, z: c.z, heading: c.heading, color: hs >= 0 ? PLAYER_PAINT[hs] : color, isPlayer: hs >= 0, ...(hs >= 0 ? { seat: hs as Seat } : {}) });
    void std;
  }
  let shown = standings;
  if (keep > 0 && total > keep) {
    // what the game sends: the leader and both humans first, then the cars around the viewer until `keep` rows are chosen
    const me = humans[seat] - 1;
    const want: number[] = [0, me, humans[1 - seat] - 1];
    for (let d = 1; want.length < keep && d < total; d++) for (const i of [me - d, me + d]) if (i >= 0 && i < total && !want.includes(i) && want.length < keep) want.push(i);
    shown = standings.filter((_, i) => want.includes(i));
  }
  return { ...base, position: humans[seat], standings: shown, cars };
}

function clampPos(p: number, total: number): number {
  return Math.max(1, Math.min(total, Math.round(p)));
}

// ─────────────────────────────────────────────────────────────────────────────
// The players step: a stand-in for the game's answers about who plays on what
// ─────────────────────────────────────────────────────────────────────────────

/** What a seat holds: a half of the keyboard, the controller at an index, nothing by choice ('off'), or nothing yet (null). */
export type MockSeat = KeyboardHalf | 'off' | number | null;

/**
 * The seats of a two-player setup as the game keeps them, answering the `split` intents of the UI the way the game does:
 * 'join' deals a device to each seat that has none (player 1 the device the menus are driven with, player 2 a controller nobody
 * holds, else the keyboard half that is free), 'device' steps a seat through the list (keyboard left, keyboard right, each
 * controller, off) and swaps with the other seat when it lands on what that one holds, and a controller nobody holds takes a
 * seat with A while the step is on show.
 */
export class MockPlayers {
  seats: [MockSeat, MockSeat] = [null, null];
  /** The players step is on show. */
  listening = false;
  /** Seats still on the keyboard half they were dealt (a controller pressing A may take those). */
  private dealt: [boolean, boolean] = [false, false];

  /** `pads`: the names of the controllers connected; `menu`: what drives the menus (a controller's index, or the keyboard). */
  constructor(public pads: string[], private readonly menu: number | 'keyboard') {}

  /** Apply an intent of the UI. */
  intent(i: Extract<UIIntent, { type: 'split' }>): void {
    if (i.action === 'device') this.step(i.seat, i.step);
    else if (i.action === 'join') this.join();
    else if (i.action === 'cancel') this.listening = false;
    else if (i.action === 'swap') {
      this.seats = [this.seats[1], this.seats[0]];
      this.dealt = [this.dealt[1], this.dealt[0]];
    } else {
      this.seats = [null, null];
      this.dealt = [false, false];
      this.listening = false;
    }
  }

  private join(): void {
    this.listening = true;
    if (this.seats[0] === null) {
      this.seats[0] = this.menu === 'keyboard' ? 'left' : this.menu;
      this.dealt[0] = this.menu === 'keyboard';
    }
    if (this.seats[1] === null) {
      const free = this.pads.findIndex((_, i) => this.seats[0] !== i);
      if (free >= 0) this.seats[1] = free;
      else {
        this.seats[1] = typeof this.seats[0] === 'number' ? 'left' : this.seats[0] === 'left' ? 'right' : 'left';
        this.dealt[1] = true;
      }
    }
  }

  private step(seat: Seat, dir: -1 | 1): void {
    const list: MockSeat[] = ['left', 'right', ...this.pads.map((_, i) => i), 'off'];
    const cur = this.seats[seat] ?? 'off';
    const other = (seat === 0 ? 1 : 0) as Seat;
    // (as src/input/seats.ts stepSeatPick: a seat that is off has nothing to give, and passes over what the other holds)
    let at = list.indexOf(cur);
    let next: MockSeat = 'off';
    for (let n = 0; n < list.length; n++) {
      at = (at + dir + list.length) % list.length;
      next = list[at];
      if (next === 'off' || cur !== 'off' || this.seats[other] !== next) break;
    }
    if (next !== 'off' && this.seats[other] === next) {
      this.seats[other] = cur;
      this.dealt[other] = false;
    }
    this.seats[seat] = next;
    this.dealt[seat] = false;
  }

  /** A on controller `index`: it takes a seat if nobody holds it (a seat that is off first, else one still on the keyboard half it was dealt; player 2 first). */
  pressA(index: number): boolean {
    if (!this.listening || index >= this.pads.length || this.seats.includes(index)) return false;
    const order: Seat[] = [1, 0];
    const to = order.find((s) => this.seats[s] === 'off' || this.seats[s] === null) ?? order.find((s) => this.dealt[s]);
    if (to === undefined) return false;
    this.seats[to] = index;
    this.dealt[to] = false;
    return true;
  }

  info(): PlayersInfo {
    const held = this.seats.map((s) => (s === null ? 'off' : s));
    const keyboards = held.filter((s) => s === 'left' || s === 'right').length;
    const device = (s: MockSeat): SeatDevice =>
      s === 'left' || s === 'right' ? { kind: 'keyboard', half: s, whole: keyboards < 2 } : typeof s === 'number' ? { kind: 'pad', name: this.pads[s] ?? 'Controller', present: s < this.pads.length, index: s } : { kind: 'off' };
    const name = (d: SeatDevice): string | null => (d.kind === 'off' ? null : d.kind === 'pad' ? d.name : d.whole ? 'Keyboard' : d.half === 'left' ? 'Keyboard, left side' : 'Keyboard, right side');
    const seats: [SeatDevice, SeatDevice] = [device(held[0]), device(held[1])];
    return { devices: [name(seats[0]), name(seats[1])], seats, pads: this.pads.length, joined: seats[0].kind !== 'off' && seats[1].kind !== 'off', owner: null, missing: null };
  }
}
