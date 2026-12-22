/**
 * Alice Ring: a grand-prix circuit on a planet six hundred thousand light years from home, six hundred thousand years from now. The
 * three rings before it were worlds, each greater than the last; this one is a hoop ninety metres across that stands over the start
 * straight with a looking-glass in it (`TrackInfo.alice`). It is the door people came by, and nobody comes through it the same way
 * round: a car that drives into the glass comes out as its own mirror image (physicists do call such a thing an Alice ring, after the
 * book). So the second lap is the same circuit with left and right changed over, and only after two laps is a driver the right way
 * round again. A race here has an even number of laps, so that everyone goes home as they came.
 *
 * The place is the planet of a lone star thrown out of the galaxy long ago: an ordinary horizon, sun, wind and grass, and a night
 * with no stars in it, only one spiral, face on, that holds everyone who ever lived. Light takes as long to cross the distance as
 * the ring is far ahead in time, so the galaxy in that sky is ours as it is tonight. The land is Carroll's chessboard country:
 * downs in squares of white clover and red, hedges between the files and brooks between the ranks. The squares are how two kinds of
 * people eat at one table: a body that has been through the glass once cannot live on ordinary food (its sugars and its proteins are
 * the wrong hand), and some who came through stayed. Everything that stands here has a hand, so that at a glance one can tell
 * which side of the glass one is on. The race is a heritage event, as on the rings before it: asphalt, kerbs, and the cars of six
 * hundred thousand years ago.
 *
 * Clockwise, 5.11 km, 13-15 m of asphalt, 20 m of relief, twelve corners. A lap is Through the Looking-Glass, its twelve chapters in
 * their order: the glass is the first, the line the last, and the ten between them are the corners (two chapters have two corners
 * each). The lap (s from the start line; the pits on the right, the main grandstand on the left):
 *
 *   the Glass   the start straight, 1.18 km; the hoop stands across it 300 m before the line (chapter 1, Looking-Glass House). A car
 *               drives at the pack coming the other way, and at itself in its own lane
 *   Lily        the hairpin (150 degrees, R36) at the end of it: the heaviest braking of the lap (2, The Garden of Live Flowers)
 *   the Red Queen  650 m flat out down a rank of the board: "it takes all the running you can do, to keep in the same place"
 *   Gnat        a fast left (R190) over the first brook (3, Looking-Glass Insects)
 *   Tweedledum and
 *   Tweedledee  a right and a left of the same angle and the same radius (R85): in the glass they change places (4)
 *   Wool        the long right (150 degrees, R130) round the lake (5, Wool and Water)
 *   Humpty      a left kink (R220) over a blind crest, the highest place of the lap, with a great fall behind it (6)
 *   Lion and
 *   Unicorn     a right and a left (R300) down the fall, flat if one is brave (7)
 *   Knight      a square right (90 degrees, R42) at the foot of it, two squares along and one across: the best place to pass (8, "It's
 *               My Own Invention")
 *   Queen       a right (R95) on the eighth square, where the wood closes over the road (9, Queen Alice)
 *   Shaking     a left of 90 degrees (R70) in the wood (10) and
 *   Waking      the last right (R85), out into the light with the glass ahead (11). The line is chapter 12: "Which Dreamed It?"
 *
 * Authored with the turtle layout (corner deflections and edge lengths; the edges before Wool and before Knight are solved so that the
 * loop closes), then turned so that the start straight runs away from the sunset: at dusk the sun goes down in the glass, and at
 * night the galaxy stands there. The board lies along the Red Queen and the two legs of the Knight, thirty degrees off the start
 * straight. The map frame: east = -x, north = +z.
 */
import type { LayoutReport, TStep } from '../layout';
import { polyLayout, turtleVerts } from '../layout';
import { DEG } from '../math';
import type { Band, BarrierKind, BoardDef, Key, Pvi, SideStyle, TerrainParams, TrackDef, Zone } from '../types';
import { aliceCountry } from './aliceCountry';
import { aliceTwine } from './aliceTwine';
import { band, m } from './dsl';

const g = (w: number): Band => band('grass', w);
const gravel = (w: number): Band => band('gravel', w);
const side = (bands: Band[], barrier?: BarrierKind): SideStyle => ({ bands, barrier });
/** The outside of a braking zone: a strip of asphalt, a gravel trap and a tyre wall. */
const trap = (w: number): SideStyle => side([band('asphalt', 3), gravel(w)], 'tires');

// clockwise: right turns are negative. `len` is the distance from the previous vertex; two edges (free) close the loop.
const steps: TStep[] = [
  { name: 'Lily', defl: -150, r: 36, zoneBefore: 300, zoneAfter: 60, outside: trap(28), inside: side([g(10)]) },
  { name: 'Gnat', defl: 40, r: 190, len: 900, zoneBefore: 60, zoneAfter: 30, outside: side([band('asphalt', 2.5), gravel(10)], 'tires') },
  { name: 'Tweedledum', defl: -60, r: 85, len: 380, zoneBefore: 120, zoneAfter: 20, outside: trap(14), inside: side([g(9)]) },
  { name: 'Tweedledee', defl: 60, r: 85, len: 220, zoneBefore: 20, zoneAfter: 50, outside: trap(14), inside: side([g(9)]) },
  { name: 'Wool', defl: -150, r: 130, free: true, zoneBefore: 150, zoneAfter: 50, outside: trap(18), inside: side([g(8)]) },
  { name: 'Humpty', defl: 20, r: 220, len: 760, zoneBefore: 30, zoneAfter: 30, outside: side([band('asphalt', 2.5), gravel(9)], 'tires') },
  { name: 'Lion', defl: -30, r: 300, len: 250, zoneBefore: 20, zoneAfter: 10, outside: side([band('asphalt', 2.5), gravel(10)], 'tires') },
  { name: 'Unicorn', defl: 30, r: 300, len: 240, zoneBefore: 10, zoneAfter: 20, outside: side([band('asphalt', 2.5), gravel(10)], 'tires') },
  { name: 'Knight', defl: -90, r: 42, free: true, zoneBefore: 280, zoneAfter: 50, outside: trap(26), inside: side([g(10)]) },
  { name: 'Queen', defl: -60, r: 95, len: 210, zoneBefore: 40, zoneAfter: 30, outside: trap(12), inside: side([g(8)]) },
  { name: 'Shaking', defl: 90, r: 70, len: 220, zoneBefore: 40, zoneAfter: 30, outside: trap(12), inside: side([g(8)]) },
  { name: 'Waking', defl: 'auto', r: 85, len: 200, zoneBefore: 30, zoneAfter: 40, outside: trap(12), inside: side([g(8)]) },
];

/**
 * The turn of the map (degrees, counter-clockwise): the turtle's start straight runs east, the circuit's runs five degrees south of
 * the game's west, which is straight away from where the sun goes down (azimuth 275: between the golden hour's and dusk's).
 */
const TURN = 185;
/** The heading the sunset and the galaxy stand at: straight astern of the start straight, so that the glass shows them (degrees). */
export const ALICE_ASTERN = 275;
const cosT = Math.cos(TURN * DEG);
const sinT = Math.sin(TURN * DEG);
const verts = turtleVerts(steps, { mainLen: 1400, origin: { e: 0, n: 0 }, dir: -1 }).map((v) => ({ ...v, e: v.e * cosT - v.n * sinT, n: v.e * sinT + v.n * cosT }));
export const aliceLayout: LayoutReport = polyLayout(verts, { sfAfterLastCorner: 650 });

/**
 * The board. A place's square is found from `u = x ux + z uz` and `v = x vx + z vz` (world x and z): its file is
 * `floor((u - u0) / square)`, its rank `floor((v - v0) / square)`, and it is a white square where file + rank is even. The Red Queen
 * runs along the line v = 0 (the heading of u is hers, -55 degrees), the leg after the Knight along v = 4 squares, the leg before
 * the Knight along a line between two files: `square` is a quarter of the distance between the two parallel legs, and `u0` puts a
 * line under the third. A brook runs along every line between two ranks (v a whole number of squares) and a hedge along every line
 * between two files, as in the book; where the road lies on a line it has taken the hedge's place, or runs beside the brook.
 */
export const ALICE_BOARD: BoardDef = {
  square: 197.64,
  ux: Math.sin(-55 * DEG),
  uz: Math.cos(-55 * DEG),
  vx: Math.sin(-145 * DEG),
  vz: Math.cos(-145 * DEG),
  u0: 124.61,
  v0: 0,
};

/** The glass: metres before the start line at which it stands across the road. */
export const ALICE_GLASS_BEFORE = 300;

/** Bank for one corner: ramps in over the entry clothoid, constant on the arc, ramps out (right turns positive). */
function cornerBank(name: string, deg: number): Key[] {
  return [{ at: m(name), v: 0 }, { at: m(name + '/a'), v: deg }, { at: m(name + '/b'), v: deg }, { at: m(name + '/e'), v: 0 }];
}
const bank: Key[] = [
  ...cornerBank('Lily', 3),
  ...cornerBank('Gnat', -2),
  ...cornerBank('Tweedledum', 3),
  ...cornerBank('Tweedledee', -3),
  ...cornerBank('Wool', 4),
  ...cornerBank('Humpty', -1.5),
  ...cornerBank('Lion', 2),
  ...cornerBank('Unicorn', -2),
  ...cornerBank('Knight', 2.5),
  ...cornerBank('Queen', 3),
  ...cornerBank('Shaking', -3),
  ...cornerBank('Waking', 2.5),
];

// asphalt half-widths: 7.5 m (15 m) from Waking's exit to Lily's, 6.75 m round the board, 7 m round the lake, 6.5 m in the wood
const widths = (): Key[] => [
  { at: m('main0', 40), v: 7.5 },
  { at: m('Lily/e'), v: 7.5 },
  { at: m('S1', 120), v: 6.75 },
  { at: m('Tweedledee/e'), v: 6.75 },
  { at: m('Wool'), v: 7 },
  { at: m('Wool/e'), v: 7 },
  { at: m('Humpty'), v: 6.75 },
  { at: m('Knight/e'), v: 6.75 },
  { at: m('Queen'), v: 6.5 },
  { at: m('Waking/b'), v: 6.5 },
];

// elevation: the start straight level at 24 m (dead level under the glass), up a little to Lily, down the Red Queen to the first
// brook, on down to the lake (8 m, the lowest place of the lap), the climb to Humpty's crest (28.7 m), the fall through Lion and
// Unicorn to the Knight, and the climb back through the wood
const pvi: Pvi[] = [
  { at: m('main0', 80), y: 24.0, vc: 80 },
  { at: m('main', 140), y: 24.0, vc: 120 },
  { at: m('Lily/a'), y: 26.8, vc: 80 },
  { at: m('Lily/e', 20), y: 27.0, vc: 80 },
  { at: m('S1/m'), y: 22.6, vc: 160 },
  { at: m('Gnat'), y: 17.4, vc: 100 },
  { at: m('Gnat/m'), y: 15.2, vc: 80 },
  { at: m('S2/m'), y: 15.2, vc: 80 },
  { at: m('Tweedledum/m'), y: 14.0, vc: 60 },
  { at: m('Tweedledee/m'), y: 12.6, vc: 60 },
  { at: m('S4/m'), y: 10.0, vc: 100 },
  { at: m('Wool/a'), y: 8.2, vc: 80 },
  { at: m('Wool/b', -40), y: 8.2, vc: 80 },
  { at: m('Humpty/m'), y: 31.0, vc: 150 },
  { at: m('Lion/m'), y: 16.8, vc: 120 },
  { at: m('Unicorn/m'), y: 12.4, vc: 120 },
  { at: m('S8/m'), y: 10.4, vc: 100 },
  { at: m('Knight/m'), y: 9.8, vc: 60 },
  { at: m('Queen/m'), y: 11.6, vc: 70 },
  { at: m('Shaking/m'), y: 16.6, vc: 70 },
  { at: m('Waking/m'), y: 21.8, vc: 70 },
];

const zones: Zone[] = [
  // the start straight beyond the glass: the pit wall on the right (the pit lane and the garages behind it), a concrete apron and the
  // catch fence in front of the main grandstand on the left
  { side: 'R', from: m('main0', 400), to: m('main', 330), bands: [band('asphalt', 3.5)], barrier: 'concrete' },
  { side: 'L', from: m('main0', 400), to: m('main', 380), bands: [band('concrete', 5)], barrier: 'fence' },
  // under the glass: the same on both sides, a strip of asphalt and a wall
  { side: 'B', from: m('main0', 300), to: m('main0', 400), bands: [band('asphalt', 3.5)], barrier: 'concrete' },
];

const terrain: TerrainParams = {
  seed: 600012,
  board: ALICE_BOARD,
  base: 15,
  // downland: long swells of chalk under the turf
  hillAmp: 11,
  hillScale: 560,
  detailAmp: 0.5,
  detailScale: 44,
  // the lake that Wool goes round, open to the south between the road's two legs (world x = -east)
  lake: { x: -1280, z: 1272, rx: 104, rz: 130, rot: 0, level: 6.4, depth: 4, shore: 12 },
  // the far downs: the board goes up their flanks, and a square on a hillside can be seen from anywhere
  mountains: { start: 1050, full: 2900, amp: 330, scale: 2300 },
  // a shallow vale along the right of the Red Queen, for her brook to lie in: from the cockpit the water is then a ribbon, not a line
  bumpsAt: [60, 130, 200, 270, 340, 410, 480, 550, 620].map((d) => ({ at: m('S1', d), d: -36, r: 52, h: -2.8 })),
  reach: 100,
  falloff: 70,
};

export const alice: TrackDef = {
  info: {
    id: 'alice',
    name: 'Alice Ring',
    location: 'The Wabe, 600 000 light years out',
    description:
      'A heritage circuit on a chessboard of downland six hundred thousand light years from home, under a night with no stars in it and one galaxy. A looking-glass stands across the start straight: drive into it and the next lap is the same circuit with left and right changed over. Two laps make a driver the right way round again.',
    difficulty: 4,
    defaultLaps: 4,
    defaultTimeOfDay: 'dusk',
    lengthHint: 5115,
    color: '#dde6f3',
    floodlit: true,
    alice: { before: ALICE_GLASS_BEFORE, radius: 45, centre: 30 },
    // (its disc is 9.5 degrees wide from there; it is drawn larger, as this game draws its suns and its moons)
    home: { azDeg: ALICE_ASTERN, elDeg: 16, spanDeg: 17, winding: 1 },
  },
  seed: 600120,
  dir: -1,
  plan: aliceLayout.plan,
  start: aliceLayout.start,
  pvi,
  bank,
  widthL: widths(),
  widthR: widths(),
  crown: 0.015,
  defaults: { bandsL: [g(10)], bandsR: [g(10)], barrierL: 'armco', barrierR: 'armco', cross: -0.03 },
  zones,
  sectors: [m('Gnat/e'), m('Unicorn/e')],
  terrain,
  scenery: {
    stands: [
      { at: m('main', 40), length: 340, side: 'L', gap: 13, rows: 22, roof: true },
      { at: m('main0', 190), length: 170, side: 'L', gap: 16, rows: 14, roof: false },
      // (on the inside of Lily: the outside is the gravel trap)
      { at: m('Lily', -50), length: 130, side: 'R', gap: 24, rows: 14, roof: false },
      { at: m('Wool/m'), length: 160, side: 'L', gap: 40, rows: 14, roof: false },
      { at: m('Knight', -70), length: 130, side: 'L', gap: 44, rows: 12, roof: false },
    ],
    pits: { from: m('main0', 410), to: m('main', 320), side: 'R' },
    gantry: m('main'),
    marshals: ['Lily', 'Gnat', 'Tweedledum', 'Tweedledee', 'Wool', 'Humpty', 'Lion', 'Unicorn', 'Knight', 'Queen', 'Shaking', 'Waking'],
    lamps: [
      { from: m('main0', 420), to: m('Lily', -30), spacing: 38, side: 'L' },
      { from: m('Lily', -20), to: m('Queen', -40), spacing: 46, side: 'B', stagger: true },
      // (closer together in the wood: the crowns keep the galaxy's light off the road)
      { from: m('Queen', -40), to: m('Waking/e', 20), spacing: 28, side: 'B', stagger: true },
      { from: m('Waking/e', 20), to: m('main0', 250), spacing: 46, side: 'B', stagger: true },
    ],
    boards: [
      // (none before Lily: the poem's boards stand there)
      { at: m('Wool', 40), side: 'L', gap: 34, brand: 5 },
      { at: m('Knight', 40), side: 'L', gap: 36, brand: 7 },
    ],
    brakeBoards: [
      { corner: 'Lily', dist: [300, 200, 150, 100, 50] },
      { corner: 'Tweedledum', dist: [100, 50] },
      { corner: 'Wool', dist: [150, 100, 50] },
      { corner: 'Knight', dist: [300, 200, 150, 100, 50] },
      { corner: 'Shaking', dist: [100, 50] },
    ],
    // downland: a few oaks and birches in the folds, poplars where the brooks run; the wood on the eighth square is its own
    twine: aliceTwine(ALICE_BOARD),
    vegetation: { species: [['oak', 0.5], ['poplar', 0.3], ['birch', 0.2]], density: 0.5, forestThreshold: 0.14, forestScale: 170, clearance: 9, ramp: 30, reach: 380, slopeMax: 0.5, scale: 12 },
    // what the farmers put on the board (aliceCountry.ts)
    country: aliceCountry(ALICE_BOARD),
  },
};
