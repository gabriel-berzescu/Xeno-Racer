/**
 * Solstice Ring: a grand-prix circuit in the canyon country of a ring that goes round its star, sixty thousand years from now. The
 * ring is 300 million kilometres across and turns once in nine days, which is what makes its floor weigh 1 g (the same sum that
 * gives Hyperion Ring a day of five minutes and Halcyon Ring one of twenty-four hours); the star is at its centre, so the sun
 * stands at the zenith and never moves, and the day is made by nine shades that the ring turns under (`OrbitalRing.shades`). The
 * name is the place: a solstice is the sun standing still. The race is a heritage event, as on the two rings before it: asphalt,
 * kerbs, and the cars of sixty thousand years ago.
 *
 * A land of red rock under a light that falls straight down. Clockwise, 5.03 km, 12.5-15 m of asphalt, 63 m of relief, twelve
 * corners. Eight of them are named for the hours of the old day, in their order, so that a lap is a day (the people of a world whose
 * sun stands still keep the hours all the same); the others for the sundial that would not work here. The lap (s from the start
 * line; the pits on the right, the main grandstand on the left with the edge of the plateau and the plain behind it):
 *
 *   the Table   the start straight, due south along the top of the plateau, 70 m above the canyons
 *   Lauds       a right of 85 degrees (R50) where the plateau runs out toward its edge: the heaviest braking of the lap
 *   Prime       a left kink (R150) down through the notch, the road falling at seven in a hundred between walls that grow
 *   Terce       the long right (95 degrees, R70) at the foot of the descent, into the canyon
 *   the Narrows three bends flat out in a slot thirty-eight metres wide and fifty deep: Umbra (right), Sext (left: noon, the hour
 *               when the light reaches the floor) and Penumbra (right)
 *   None        a left of 80 degrees (R85) out into the Amphitheatre, a bowl of rock half a kilometre across with a pool in it
 *   Gnomon      the hairpin (150 degrees, R32) round the needle of rock that stands in the bowl: a gnomon that casts no shadow
 *   Vespers     a left (R150) and
 *   Dial        a right (R160): the esses out of the bowl into the Wash, under the cottonwoods
 *   the Wash    600 m flat out up the broad valley
 *   Compline    a right of 100 degrees (R55) at the end of it: the best place to pass
 *   Vigil       the climb back to the plateau, 440 m in a tunnel through the rock, bending right (R280) in the dark: the night of
 *               the lap. It comes out into the light on the Table.
 *
 * Authored with the turtle layout (corner deflections and edge lengths; the Wash and the climb are solved so that the loop closes),
 * then turned a quarter to the right: the turtle's start straight runs east, the circuit's runs south. The map frame: east = -x,
 * north = +z; the ring's axis is east-west, so north and south are the two ways round the ring, and the arch stands there. The near
 * edge of the band, and its wall, are to the east.
 */
import type { OrbitalRing } from '../../core/contracts';
import type { LayoutReport, TStep } from '../layout';
import { polyLayout, turtleVerts } from '../layout';
import type { Band, BarrierKind, CanyonDef, Key, Pvi, SideStyle, TerrainParams, TrackDef, Zone } from '../types';
import { band, m } from './dsl';
import { solsticeMesa } from './solsticeMesa';
import { solsticeOasis } from './solsticeOasis';

const dirt = (w: number): Band => band('dirt', w);
const sand = (w: number): Band => band('sand', w);
const gravel = (w: number): Band => band('gravel', w);
const side = (bands: Band[], barrier?: BarrierKind): SideStyle => ({ bands, barrier });
/** The outside of a braking zone: a strip of asphalt, a gravel trap and a tyre wall. */
const trap = (w: number): SideStyle => side([band('asphalt', 3), gravel(w)], 'tires');

// clockwise: right turns are negative. `len` is the distance from the previous vertex; two edges (free) close the loop.
const steps: TStep[] = [
  { name: 'Lauds', defl: -85, r: 50, zoneBefore: 280, zoneAfter: 50, outside: trap(26), inside: side([dirt(3), sand(8)]) },
  { name: 'Prime', defl: 30, r: 150, len: 250, zoneBefore: 20, zoneAfter: 20 },
  { name: 'Terce', defl: -95, r: 70, len: 240, zoneBefore: 90, zoneAfter: 40, outside: side([band('asphalt', 3), gravel(11)], 'tires'), inside: side([dirt(2.5)], 'concrete') },
  { name: 'Umbra', defl: -30, r: 130, len: 340, curbOut: 'none', zoneBefore: 20, zoneAfter: 10 },
  { name: 'Sext', defl: 50, r: 105, len: 200, curbOut: 'none', zoneBefore: 10, zoneAfter: 10 },
  { name: 'Penumbra', defl: -35, r: 130, len: 220, curbOut: 'none', zoneBefore: 10, zoneAfter: 20 },
  { name: 'None', defl: 80, r: 85, len: 330, zoneBefore: 100, zoneAfter: 40, outside: trap(15), inside: side([dirt(3), sand(7)]) },
  { name: 'Gnomon', defl: -150, r: 32, len: 460, zoneBefore: 190, zoneAfter: 50, outside: trap(18), inside: side([band('asphalt', 2.5), dirt(3)]) },
  { name: 'Vespers', defl: 55, r: 150, len: 430, zoneBefore: 40, zoneAfter: 20, outside: side([band('asphalt', 2.5), gravel(9)], 'tires') },
  { name: 'Dial', defl: -60, r: 160, len: 300, zoneBefore: 20, zoneAfter: 30, outside: side([band('asphalt', 2.5), gravel(9)], 'tires') },
  { name: 'Compline', defl: -100, r: 55, free: true, zoneBefore: 290, zoneAfter: 50, outside: trap(26), inside: side([dirt(3), sand(8)]) },
  { name: 'Vigil', defl: 'auto', r: 280, free: true, curbIn: 'none', curbOut: 'none', zoneBefore: 0, zoneAfter: 0 },
];

/** The turtle's map turned a quarter to the right: its east is the circuit's south, its north the circuit's east. */
const verts = turtleVerts(steps, { mainLen: 1000, origin: { e: 0, n: 0 }, dir: -1 }).map((v) => ({ ...v, e: v.n, n: -v.e }));
export const solsticeLayout: LayoutReport = polyLayout(verts, { sfAfterLastCorner: 450 });

// ── the ring ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// A floor that turns once in nine days weighs 1 g at 150.2 million km from the axis (g = w^2 r): the Earth's distance from the Sun
// and half a part in a hundred more. The star is 18 Scorpii, a twin of the Sun, so the light is the light people were born under.
// Nine shades stand still round it, three tenths of the way out, and the ring turns under them: nine days to a turn, a night to
// each. The band of land is 1.5 million km wide; the circuit lies 6000 km from its eastern edge, whose wall (a thousand kilometres
// high, to hold the air) stands along the eastern horizon. World x = -east.
/** Seconds the ring takes to turn once: nine days. */
export const SOLSTICE_TURN = 9 * 86400;
/** The radius at which that turn weighs 1 g (m). */
export const SOLSTICE_RADIUS = 9.80665 * (SOLSTICE_TURN / (2 * Math.PI)) ** 2;
export const solsticeRing: OrbitalRing = {
  radius: SOLSTICE_RADIUS,
  z: 0,
  y: 0,
  rims: [-6.0e6, 1.494e9],
  canopy: 0,
  great: true,
  shades: { count: 9, orbit: 0.3, wall: 1.0e6 },
};

/** The land the canyons are cut into: the top of the plateau (m), and the plain at the foot of its edge. */
export const SOLSTICE_PLATEAU = 70;
export const SOLSTICE_PLAIN = -8;

/** Bank for one corner: ramps in over the entry clothoid, constant on the arc, ramps out (right turns positive). */
function cornerBank(name: string, deg: number): Key[] {
  return [{ at: m(name), v: 0 }, { at: m(name + '/a'), v: deg }, { at: m(name + '/b'), v: deg }, { at: m(name + '/e'), v: 0 }];
}
const bank: Key[] = [
  ...cornerBank('Lauds', 2),
  ...cornerBank('Prime', -1.5),
  ...cornerBank('Terce', 3),
  ...cornerBank('Umbra', 2),
  ...cornerBank('Sext', -2.5),
  ...cornerBank('Penumbra', 2),
  ...cornerBank('None', -3),
  ...cornerBank('Gnomon', 4),
  ...cornerBank('Vespers', -3),
  ...cornerBank('Dial', 3),
  ...cornerBank('Compline', 3),
  ...cornerBank('Vigil', 2),
];

// asphalt half-widths: 7.5 m (15 m) on the Table and into Lauds, 6.5 m down the notch, 6.25 m in the Narrows, 7 m round the bowl
// and up the Wash, 6.25 m in the tunnel
const widths = (): Key[] => [
  { at: m('main0', 230), v: 7.5 },
  { at: m('Lauds/e'), v: 7.5 },
  { at: m('S1', 80), v: 6.5 },
  { at: m('Terce/e'), v: 6.5 },
  { at: m('Umbra', -40), v: 6.25 },
  { at: m('Penumbra/e'), v: 6.25 },
  { at: m('None'), v: 7 },
  { at: m('Compline/e'), v: 7 },
  { at: m('S11', 260), v: 6.25 },
  { at: m('main0', 60), v: 6.25 },
];

// elevation: the Table at 70 m, down the notch and the canyon to the floor of the Amphitheatre (7 m at the Gnomon, the lowest
// place of the lap), up the Wash to 22 m at Compline, and the climb through the rock at five in a hundred back to the Table
const pvi: Pvi[] = [
  { at: m('main0', 215), y: 70.0, vc: 90 },
  { at: m('main', 200), y: 69.8, vc: 120 },
  { at: m('Lauds'), y: 69.2, vc: 80 },
  { at: m('Lauds/e', 10), y: 67.4, vc: 60 },
  { at: m('Prime/m'), y: 55.6, vc: 70 },
  { at: m('Terce/a'), y: 43.6, vc: 60 },
  { at: m('Terce/e'), y: 34.6, vc: 70 },
  { at: m('S3/m'), y: 28.2, vc: 80 },
  { at: m('Umbra/m'), y: 19.6, vc: 80 },
  { at: m('Sext/m'), y: 13.2, vc: 90 },
  { at: m('Penumbra/m'), y: 9.6, vc: 90 },
  { at: m('None/a'), y: 8.0, vc: 80 },
  { at: m('S7/m'), y: 7.4, vc: 100 },
  { at: m('Gnomon/m'), y: 7.2, vc: 60 },
  { at: m('Vespers/m'), y: 8.6, vc: 100 },
  { at: m('Dial/m'), y: 11.2, vc: 100 },
  { at: m('S10/m'), y: 16.4, vc: 160 },
  { at: m('Compline/m'), y: 22.0, vc: 80 },
  { at: m('S11', 60), y: 24.4, vc: 70 },
  { at: m('Vigil/m'), y: 55.6, vc: 120 },
];

const zones: Zone[] = [
  // the Table: the pit wall on the right (the pit lane and the garages behind it), a concrete apron and the catch fence in front
  // of the main grandstand on the left
  { side: 'R', from: m('main0', 230), to: m('main', 290), bands: [band('asphalt', 3.5)], barrier: 'concrete' },
  { side: 'L', from: m('main0', 230), to: m('main', 330), bands: [band('concrete', 5)], barrier: 'fence' },
  // the notch and the descent: rock on both sides, a low wall of concrete at its foot
  { side: 'B', from: m('Lauds/e', 60), to: m('Terce', -30), bands: [dirt(2.4)], barrier: 'concrete' },
  // the Narrows: paved from wall to wall
  { side: 'B', from: m('Terce/e', 60), to: m('Penumbra/e', 40), bands: [band('asphalt', 2.2)], barrier: 'concrete' },
  // the climb: into the rock and out of it
  { side: 'B', from: m('S11', 250), to: m('main0', 215), bands: [band('asphalt', 1.6)], barrier: 'concrete' },
];

// The canyons. The floor beside the road (from the centreline; the right of the road is the inside of the circuit), keyed along the
// lap: a levelled paddock on the Table, a notch hardly wider than the road, the slot of the Narrows, the bowl of the Amphitheatre
// (wide enough on the right to take in all the ground between the two legs of the hairpin) and the broad floor of the Wash.
const canyon: CanyonDef = {
  left: [
    { at: m('main0', 215), v: 120 },
    { at: m('main', 380), v: 120 },
    { at: m('Lauds/m'), v: 64 },
    { at: m('Lauds/e', 30), v: 48 },
    { at: m('Lauds/e', 110), v: 32 },
    { at: m('Lauds/e', 160), v: 20 },
    { at: m('Prime/m'), v: 20 },
    { at: m('Terce/a'), v: 26 },
    { at: m('Terce/m'), v: 44 },
    { at: m('Terce/e', 20), v: 36 },
    { at: m('Terce/e', 80), v: 20 },
    { at: m('Umbra', -30), v: 20 },
    { at: m('Penumbra/e'), v: 20 },
    { at: m('None', -40), v: 60 },
    { at: m('None/e'), v: 110 },
    { at: m('S7/m'), v: 130 },
    { at: m('Gnomon/m'), v: 96 },
    { at: m('S8/m'), v: 150 },
    { at: m('Vespers/m'), v: 110 },
    { at: m('Dial/m'), v: 170 },
    { at: m('S10/m'), v: 270 },
    { at: m('Compline/m'), v: 150 },
    { at: m('S11', 100), v: 210 },
    { at: m('S11', 230), v: 60 },
    { at: m('S11', 316), v: 20 },
    { at: m('Vigil/e', 20), v: 20 },
    { at: m('main0', 190), v: 20 },
  ],
  right: [
    { at: m('main0', 215), v: 120 },
    { at: m('main', 380), v: 120 },
    { at: m('Lauds/m'), v: 30 },
    { at: m('Lauds/e', 70), v: 27 },
    { at: m('Lauds/e', 130), v: 20 },
    { at: m('Prime/m'), v: 20 },
    { at: m('Terce/m'), v: 20 },
    { at: m('Terce/e', 40), v: 20 },
    { at: m('Umbra', -30), v: 20 },
    { at: m('Penumbra/e'), v: 20 },
    { at: m('None', -40), v: 40 },
    { at: m('None/m'), v: 90 },
    { at: m('S7/m'), v: 210 },
    { at: m('Gnomon/m'), v: 210 },
    { at: m('S8/m'), v: 210 },
    { at: m('Vespers/m'), v: 200 },
    { at: m('Dial/m'), v: 150 },
    { at: m('S10/m'), v: 150 },
    { at: m('Compline/m'), v: 80 },
    { at: m('S11', 100), v: 120 },
    { at: m('S11', 230), v: 60 },
    { at: m('S11', 316), v: 20 },
    { at: m('Vigil/e', 20), v: 20 },
    { at: m('main0', 190), v: 20 },
  ],
  // four cliffs and the benches between them: sixty-seven metres, the last of them the caprock under the rim
  steps: [
    [24, 10],
    [20, 8],
    [14, 6],
    [9, 0],
  ],
  sheer: {
    left: [
      { at: m('main'), v: 0.5 },
      { at: m('Lauds/e', 55), v: 0.9 },
      { at: m('Terce/a'), v: 0.7 },
      { at: m('Umbra', -30), v: 1 },
      { at: m('Penumbra/e'), v: 1 },
      { at: m('None/e'), v: 0.3 },
      { at: m('Dial/m'), v: 0.2 },
      { at: m('Compline/m'), v: 0.15 },
      { at: m('S11', 300), v: 0.8 },
      { at: m('main0', 190), v: 0.9 },
    ],
    right: [
      { at: m('main'), v: 0.5 },
      { at: m('Lauds/e', 55), v: 0.9 },
      { at: m('Umbra', -30), v: 1 },
      { at: m('Penumbra/e'), v: 1 },
      { at: m('None/e'), v: 0.35 },
      { at: m('Dial/m'), v: 0.3 },
      { at: m('Compline/m'), v: 0.3 },
      { at: m('S11', 300), v: 0.8 },
      { at: m('main0', 190), v: 0.9 },
    ],
  },
  beyond: 0.12,
  warp: [14, 150],
  skirt: [1.6, 11],
  // the edge of the plateau: from south of Lauds north-north-east past the grandstand, the plain at its foot
  scarp: { from: [-40, -130], to: [-250, 900], plain: SOLSTICE_PLAIN, warp: [46, 520] },
  // buttes out on the plain, to the east and the south-east (world x = -east), and one north of the Wash
  stacks: [
    { x: -1150, z: 420, r: 150, h: 96, sheer: 0.86 },
    { x: -1560, z: 1280, r: 110, h: 118, sheer: 0.9 },
    { x: -2100, z: -260, r: 230, h: 104, sheer: 0.84 },
    { x: -960, z: -820, r: 95, h: 74, sheer: 0.9 },
    { x: -2700, z: 900, r: 170, h: 132, sheer: 0.88 },
    { x: -1900, z: 2300, r: 200, h: 110, sheer: 0.86 },
    { x: -3300, z: -1200, r: 260, h: 126, sheer: 0.85 },
    { x: -640, z: 2260, r: 120, h: 88, sheer: 0.9 },
  ],
};

const terrain: TerrainParams = {
  seed: 60018,
  canyon,
  base: SOLSTICE_PLATEAU,
  // slickrock: long swells, hardly a wrinkle
  hillAmp: 2.6,
  hillScale: 420,
  detailAmp: 0.3,
  detailScale: 40,
  // the pool in the Amphitheatre, between the two legs of the hairpin
  lake: { x: 1070, z: 846, rx: 78, rz: 30, rot: 0.3, level: 5.4, depth: 2.6, shore: 12 },
  // (the canyons are the land's own shape here: the road's carving has only its own shoulders to settle)
  reach: 20,
  falloff: 10,
  // (the cross-fade from the road's profile to the land begins 1.5 m beyond the barrier: it ends a metre further on)
  xfade: 2.5,
};

export const solstice: TrackDef = {
  info: {
    id: 'solstice',
    name: 'Solstice Ring',
    location: 'Solstice, 18 Scorpii',
    description:
      'A heritage circuit in the canyon country of a ring that goes round its star, sixty thousand years from now, where the sun stands at the zenith and never moves: a straight on top of a plateau, a plunge through a notch into a slot canyon fifty metres deep, a hairpin round a needle of rock, and a climb back through the dark of a tunnel.',
    difficulty: 4,
    defaultLaps: 3,
    defaultTimeOfDay: 'golden',
    lengthHint: 5030,
    color: '#ff9a3c',
    floodlit: true,
    orbital: solsticeRing,
  },
  seed: 60180,
  dir: -1,
  plan: solsticeLayout.plan,
  start: solsticeLayout.start,
  pvi,
  bank,
  widthL: widths(),
  widthR: widths(),
  crown: 0.015,
  mowing: false,
  defaults: { bandsL: [dirt(2.5), sand(4)], bandsR: [dirt(2.5), sand(4)], barrierL: 'armco', barrierR: 'armco', cross: -0.03 },
  zones,
  // Vigil: a dark vault with the old Earth's night sky set in it (the oasis: scene/oasisVault.ts), its mouths of rock
  tunnels: [{ from: m('S11', 330), to: m('Vigil/e', 8), cover: 9, dark: true, lining: 0x0b0d16, portal: 0xa97a5c, rockMouths: true }],
  sectors: [m('Penumbra/e'), m('S10', 280)],
  terrain,
  scenery: {
    oasis: solsticeOasis,
    stands: [
      { at: m('main', 60), length: 330, side: 'L', gap: 13, rows: 22, roof: true },
      // (on the inside of Lauds: the outside is the gravel trap, and beyond it the plateau's edge)
      { at: m('Lauds', -40), length: 120, side: 'R', gap: 22, rows: 14, roof: false },
      { at: m('Gnomon/m'), length: 120, side: 'L', gap: 34, rows: 16, roof: false },
      { at: m('Compline', -70), length: 130, side: 'L', gap: 44, rows: 12, roof: false },
    ],
    pits: { from: m('main0', 240), to: m('main', 280), side: 'R' },
    gantry: m('main'),
    bridges: [{ at: m('main', 350), brand: 2 }],
    marshals: ['Lauds', 'Terce', 'Umbra', 'Penumbra', 'None', 'Gnomon', 'Vespers', 'Dial', 'Compline'],
    boards: [
      { at: m('Lauds', -150), side: 'L', gap: 34, brand: 0 },
      { at: m('Gnomon', 40), side: 'L', gap: 30, brand: 5 },
      { at: m('Compline', 40), side: 'L', gap: 36, brand: 7 },
    ],
    brakeBoards: [
      { corner: 'Lauds', dist: [300, 200, 150, 100, 50] },
      { corner: 'Terce', dist: [100, 50] },
      { corner: 'None', dist: [100, 50] },
      { corner: 'Gnomon', dist: [200, 150, 100, 50] },
      { corner: 'Compline', dist: [300, 200, 150, 100, 50] },
    ],
    // floodlight masts all the way round, from the Table to the mouth of the tunnel (the nights of this ring are bright, but a race
    // in the rain is not, least of all at the bottom of a slot); on the Table the grandstand side only (the pit side carries the
    // start-straight TV camera), staggered from side to side everywhere else
    lamps: [
      { from: m('main0', 240), to: m('Lauds', -30), spacing: 38, side: 'L' },
      { from: m('Lauds', -20), to: m('S11', 240), spacing: 46, side: 'B', stagger: true },
    ],
    // cottonwoods wherever there is water under the ground (the floors of the canyons, the Wash, the bowl), a few palms by the
    // pool, pines here and there; nothing on the rock of the plateau
    vegetation: {
      species: [['poplar', 0.64], ['palm', 0.2], ['pine', 0.16]],
      density: 0.9,
      forestThreshold: 0.02,
      forestScale: 190,
      clearance: 3,
      ramp: 12,
      reach: 250,
      slopeMax: 0.3,
      scale: 15,
      maxY: 32,
    },
    mesa: solsticeMesa,
  },
};
