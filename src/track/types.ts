/**
 * Track definition types (headless). A track is authored as:
 *   - a PLAN made of straights and turns (clothoid transitions => curvature-continuous centerline),
 *     closed exactly by solving the lengths of a few "free" straights,
 *   - an ELEVATION profile (PVIs with parabolic vertical curves),
 *   - bank / width keys (smoothly interpolated),
 *   - ZONES painting curbs, runoff bands and barriers per side along s,
 *   - terrain parameters and scenery lists (consumed by the visual builders).
 */
import type { TrackInfo } from '../core/contracts';

export type Surf = 'asphalt' | 'curb' | 'concrete' | 'grass' | 'gravel' | 'sand' | 'dirt' | 'snow' | 'ice' | 'deepsnow';
export const SURF_CODE: Record<Surf, number> = { asphalt: 0, curb: 1, concrete: 2, grass: 3, gravel: 4, sand: 5, dirt: 6, snow: 7, ice: 8, deepsnow: 9 };
export const SURF_NAME: Surf[] = ['asphalt', 'curb', 'concrete', 'grass', 'gravel', 'sand', 'dirt', 'snow', 'ice', 'deepsnow'];

export type BarrierKind = 'none' | 'armco' | 'tires' | 'concrete' | 'fence' | 'guardrail' | 'rock' | 'cable' | 'hedge' | 'tunnel' | 'snowbank';
export const BAR_CODE: Record<BarrierKind, number> = {
  none: 0,
  armco: 1,
  tires: 2,
  concrete: 3,
  fence: 4, // concrete wall topped with catch fencing
  guardrail: 5,
  rock: 6,
  cable: 7,
  hedge: 8,
  tunnel: 9,
  snowbank: 10, // a heap of ploughed snow: a soft barrier that slows a car and does not bounce it
};
export const BAR_NAME: BarrierKind[] = ['none', 'armco', 'tires', 'concrete', 'fence', 'guardrail', 'rock', 'cable', 'hedge', 'tunnel', 'snowbank'];
/** How soft a barrier is by kind code (TrackPoint.softLeft / softRight): 0 = a wall, 1 = a snowbank. */
export const BAR_SOFT: readonly number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];

export type CurbKind = 'none' | 'apex' | 'exit' | 'chicane';
export const CURB_CODE: Record<CurbKind, number> = { none: 0, apex: 1, exit: 2, chicane: 3 };
/** Curb relief by kind code (0 none, 1 apex ridged, 2 exit shallow, 3 chicane serrated): base ramp height and ridge amplitude (m). Sum <= 0.04. */
export const CURB_BASE = [0, 0.01, 0.008, 0.012];
export const CURB_AMP = [0, 0.016, 0.008, 0.016];
/** Ridge period along s (m) and maximum lateral ramp width (m) of a curb. */
export const RIDGE_PERIOD = 0.6;
export const CURB_RAMP_MAX = 0.5;
/** Lateral ramp width for a curb of width cw. */
export function curbRamp(cw: number): number {
  return Math.min(CURB_RAMP_MAX, cw * 0.4);
}

/** A mark in plan coordinates: 'T1' (start of element), 'T1/a' (arc start), 'T1/m', 'T1/b' (arc end), 'T1/e' (end), or [mark, offsetMeters]. */
export type Mark = string | readonly [string, number];

export interface Band {
  surf: Surf;
  w: number;
}

export type SideSel = 'L' | 'R' | 'B';

export interface StraightEl {
  k: 'S';
  n: string;
  len: number;
  /** The loop is closed by solving the length of the free straights (need at least two, non parallel). */
  free?: boolean;
}

export interface TurnEl {
  k: 'T';
  n: string;
  /** Signed degrees, + = left. 'auto' takes whatever closes the loop to +-360. */
  a: number | 'auto';
  r: number;
  /** Optional exit radius (compound / decreasing-radius corner). */
  r2?: number;
  /** Clothoid length at each end (m). Default depends on radius. */
  ls?: number;
  /** Per-end overrides (0 = no transition, to join two arcs of equal radius seamlessly). */
  lsIn?: number;
  lsOut?: number;
  /** Curb overrides ('none' to suppress). Defaults: apex on the inside, exit on the outside. */
  curbIn?: CurbKind;
  curbOut?: CurbKind;
  /** Where the corner "zone" (curbs, runoff styling) starts/ends relative to the turn's start/end. */
  zoneBefore?: number;
  zoneAfter?: number;
  /** Runoff styling for the corner zone: sides relative to the corner (inside/outside). */
  inside?: SideStyle;
  outside?: SideStyle;
}
export type PlanEl = StraightEl | TurnEl;

export interface SideStyle {
  bands?: Band[];
  barrier?: BarrierKind;
  cross?: number;
}

export interface Zone {
  side: SideSel;
  from: Mark;
  to: Mark;
  curb?: CurbKind;
  curbW?: number;
  bands?: Band[];
  barrier?: BarrierKind;
  cross?: number;
}

export interface Pvi {
  at: Mark;
  /** Elevation of the vertex (m). Omit when `grade` is given. */
  y?: number;
  /** Alternative to `y`: constant grade (rise/run) from the previous PVI (sorted by s) to this one. */
  grade?: number;
  /** Vertical curve length (m), centered on the vertex. */
  vc?: number;
}
export interface Key {
  at: Mark;
  v: number;
}

export interface TerrainBump {
  x: number;
  z: number;
  r: number;
  h: number;
}

export interface LakeDef {
  x: number;
  z: number;
  rx: number;
  rz: number;
  rot: number; // radians
  /** Water surface elevation. */
  level: number;
  /** Maximum depth below the water surface. */
  depth: number;
  /** Shore softness (m). */
  shore: number;
}

/**
 * A frozen lake: a flat plateau at `level` (the ice) in an ellipse laid along the road at a mark; the ground blends into it over
 * `shore` metres. The road that crosses it is at `level` too (the elevation of the lake stretch is flat), and its surface is ice
 * (`WinterDef.patches`).
 */
export interface FrozenLakeDef {
  /** The middle of the lake: this mark of the circuit, `d` m to its left. */
  at: Mark;
  d?: number;
  /** Half-axes (m) of the ellipse along the road at the mark, and across it. */
  along: number;
  across: number;
  /** Ice surface elevation (m). */
  level: number;
  /** Shore softness (m). */
  shore: number;
}

/**
 * A winter circuit: the road is packed snow with stretches of something else (the ice of a frozen lake), the ground beyond the
 * barriers is deep snow. The physics reads the surfaces; the scene builds snow, ice and snowbanks (src/track/scene/winter.ts).
 */
export interface WinterDef {
  /** The surface of the road (default packed snow). */
  road?: Surf;
  /** Stretches of the road with another surface (ice). */
  patches?: { from: Mark; to: Mark; surf: Surf }[];
  /** The ground beyond the barriers (default deep snow). */
  ground?: Surf;
}

/** Linear tilt with soft floor/ceiling: contributes smoothClamp(h0 + gx (x - x0) + gz (z - z0), lo, hi). */
export interface Tilt {
  x0: number;
  z0: number;
  h0: number;
  gx: number;
  gz: number;
  lo: number;
  hi: number;
  soft: number;
}

/** An axis-aligned rectangle on the harbour map (east, north in metres): [east0, north0, east1, north1]. */
export type MapRect = readonly [number, number, number, number];

/**
 * A harbour: the sea as rectangles on the map (east, north; the map frame of the layout: east = -x, north = +z), with the land that
 * stands in it (piers, moles). The terrain drops into water inside and is levelled to the quay height around it.
 */
export interface SeaDef {
  /** Water surface and quay top elevation (m). */
  level: number;
  quay: number;
  water: MapRect[];
  land: MapRect[];
  /** How far from the water's edge the ground is levelled to the quay (m). */
  levelled: number;
}

/**
 * The floor of an orbital ring (see `OrbitalRing` in the contracts): the ground rises along world z as the inside of a cylinder
 * does, flat under the circuit (within `flat` metres of the lowest line) and the true circle from `full` metres on, and it ends at
 * the two rims in a bank `berm` metres high and `bermW` wide.
 */
export interface RingFloor {
  radius: number;
  z: number;
  flat: number;
  full: number;
  rims: [number, number];
  berm: number;
  bermW: number;
}

/**
 * The sea of an island circuit: everything below `level` is water (src/track/scene/water.ts draws it), and the land is the circuit's
 * own, the ground beside its road: as far as `left` / `right` metres from the centreline (keys along the lap), with a coast that
 * noise pulls in and out. Where the widths are small the road runs on a causeway. Off the coast the bed falls away: to a shallow
 * lagoon on one side of the road and to the open sea on the other. See src/track/coast.ts and makeTerrain.
 */
export interface OceanDef {
  /** Water surface elevation (m). */
  level: number;
  /** How far the land reaches from the centreline on each side of the road (m), keyed along the lap. */
  left: Key[];
  right: Key[];
  /** How steeply the land rises from the waterline on each side (rise/run), keyed along the lap: 0.06 a beach, 1 a cliff. Default 0.07 all round. */
  rise?: { left?: Key[]; right?: Key[] };
  /** The sea bed off the shore on each side of the road: [its depth far out (m below the level), how fast it gets there (rise/run)]. */
  bed: { left: [number, number]; right: [number, number] };
  /** Which side of the road the open sea is on (the other side is the inside of the circuit): the sea far from the map is this one's. */
  outside: 'L' | 'R';
  /** The coast is pulled in and out by noise: amplitude (m) and wavelength (m). Default [34, 300]. */
  warp?: [number, number];
  /** Islets and stacks standing in the sea: world x and z, the radius of the shore (m), the height (m), and how sheer the sides are (0..1, default 0.5). */
  islets?: { x: number; z: number; r: number; h: number; sheer?: number }[];
}

/**
 * Canyon country: the land is flat-topped rock (the terrain's own base, hills and tilts), and wherever the road runs lower than
 * the land it runs in a canyon of its own (src/track/canyon.ts): a floor beside the road, then a wall of cliffs and benches up to
 * the land. Where the road is as high as the land there is no canyon, only the land.
 */
export interface CanyonDef {
  /** How far the floor of the canyon reaches from the centreline on each side (m), keyed along the lap: the wall begins there. */
  left: Key[];
  right: Key[];
  /** The wall from its foot outward: [the height of a cliff (m), the width of the bench above it (m)], one after another. */
  steps: [number, number][];
  /** How sheer the wall is on each side (0..1), keyed along the lap: its benches are that much narrower. Default 0.3 all round. */
  sheer?: { left?: Key[]; right?: Key[] };
  /** Past the last cliff the ground goes on rising by this much (rise/run) until it meets the land. Default 0.15. */
  beyond?: number;
  /** The wall's line is pushed out by noise, in alcoves (never in: the floor keeps its keyed width): how far at most (m), and the wavelength (m). Default [9, 150]. */
  warp?: [number, number];
  /** The scree at the foot of the wall: [its height (m), its width (m)]. Default [1.6, 11]. */
  skirt?: [number, number];
  /**
   * The edge of the land: a straight line on the world's map (x, z) from one point through another, the land on its left, and
   * beyond it the same wall going down to a plain at this elevation. The line wanders as the walls do: amplitude and wavelength (m).
   */
  scarp?: { from: [number, number]; to: [number, number]; plain: number; warp?: [number, number] };
  /** Buttes standing on the floor or on the land: world x and z, the radius (m), the height (m), how sheer the sides are (0..1, default 0.8). */
  stacks?: { x: number; z: number; r: number; h: number; sheer?: number }[];
  /** Stacks placed by track mark: lateral offset d (m, + = left of the road). */
  stacksAt?: { at: Mark; d: number; r: number; h: number; sheer?: number }[];
}

/**
 * A chessboard country: the land is sown in squares. A place's square is found from `u = x ux + z uz` and `v = x vx + z vz` (world
 * x and z; u and v are unit vectors at right angles): its file is `floor((u - u0) / square)`, its rank `floor((v - v0) / square)`,
 * and it is a white square where file + rank is even.
 */
export interface BoardDef {
  /** The side of a square (m). */
  square: number;
  ux: number;
  uz: number;
  vx: number;
  vz: number;
  u0: number;
  v0: number;
}

export interface TerrainParams {
  seed: number;
  /** A chessboard country: the meadow is sown in squares of two colours (the terrain material's XR_BOARD). */
  board?: BoardDef;
  /** Canyon country: the road's own canyons, cut into the land. */
  canyon?: CanyonDef;
  /** An island circuit: the sea, and the land beside the road. */
  ocean?: OceanDef;
  /** The circuit lies inside an orbital ring: the ground curls up to the north and south, and ends at the rims. */
  ring?: RingFloor;
  sea?: SeaDef;
  /** Large-scale slopes (mountain flanks, ridges). */
  tilts?: Tilt[];
  /** Mean ground level near the track (m). */
  base: number;
  /** Rolling hills. */
  hillAmp: number;
  hillScale: number;
  /** Small-scale roughness amplitude (m) and wavelength (m). */
  detailAmp: number;
  detailScale: number;
  lake?: LakeDef;
  /** A frozen lake (see FrozenLakeDef), placed by mark. */
  frozen?: FrozenLakeDef;
  bumps?: TerrainBump[];
  /** Bumps placed by track mark (resolved after the plan is built): lateral offset d, radius r, height h. */
  bumpsAt?: { at: Mark; d?: number; r: number; h: number }[];
  /** Far mountains: begin rising beyond `start` metres from the track bounds center. */
  mountains?: { start: number; full: number; amp: number; scale: number };
  /** Carve smoothing: how far the road's elevation influences the surrounding ground (m), and how far the effect is tracked. */
  reach: number;
  /** Optional lower-bound for the road cut/fill falloff (smaller = steeper embankments). */
  falloff?: number;
  /** Metres beyond the barrier where the profile finishes blending into the terrain (default 5.5; use more on steep ground). */
  xfade?: number;
}

export interface TunnelDef {
  from: Mark;
  to: Mark;
  /** Colour the lining is multiplied by (default white: the grey tiled lining under cold lamps). */
  lining?: number;
  /** Portal concrete colour (default a sooty grey). A portal of its own colour is floodlit: it keeps a glow after dark. */
  portal?: number;
  /**
   * The ground over the tube is at least this high above the road (m) with a gently varying crown, instead of the rough crown that
   * stands out of the ground (default): for a hill the terrain already makes (trees and a castle stand on it).
   */
  cover?: number;
  /**
   * A dark lining with no lamps painted into it: the tunnel is lit by what the scene hangs in it (a megacity circuit's hoops of
   * light, `NeonDef.hoops`).
   */
  dark?: boolean;
  /**
   * No portal of concrete is built at either end: the mouths are holes in the rock, dressed by the circuit's own stone
   * (`SceneryDef.mesa`, src/track/scene/mesaPortal.ts).
   */
  rockMouths?: boolean;
}

export interface TrackDef {
  info: TrackInfo;
  seed: number;
  /** +1 = counter-clockwise overall (net left turn), -1 = clockwise. */
  dir: 1 | -1;
  plan: PlanEl[];
  /** World position / heading of the start-finish line (the plan is built from there). Default: origin, heading +Z. */
  start?: { x: number; z: number; phi: number };
  pvi: Pvi[];
  /** Bank keys in degrees (+ = left edge higher). Interpolated with smootherstep between keys. */
  bank: Key[];
  /** Asphalt half-width keys (m). */
  widthL: Key[];
  widthR: Key[];
  /** Crown: edge cross-fall as a fraction (0.015 = 1.5 %). */
  crown?: number;
  defaults: { bandsL: Band[]; bandsR: Band[]; barrierL: BarrierKind; barrierR: BarrierKind; cross: number };
  /** Minimum width of runoff between the asphalt (incl. curb) and the barrier face (m). Default 3; mountain roads use 2. */
  minRunoff?: number;
  /** Painted curbs on corners (default true). */
  curbs?: boolean;
  /** Dashed centre line on the asphalt (mountain roads). */
  centerLine?: boolean;
  /** Mown stripes in the grass beside the track (default true). */
  mowing?: boolean;
  /** Pavement instead of grass beyond the barriers (a city: the sidewalks). */
  paved?: boolean;
  tunnels?: TunnelDef[];
  /** A winter circuit: snow, ice and snowbanks (the info says so too: `TrackInfo.winter`). */
  winter?: WinterDef;
  zones: Zone[];
  sectors: [Mark, Mark];
  terrain: TerrainParams;
  /** Visual-only configuration consumed by the scene builder. */
  scenery?: SceneryDef;
}

// ─────────────────────────────────────────────────────────────────────────────
// Scenery (visual only; no effect on the physics)
// ─────────────────────────────────────────────────────────────────────────────

export type SpeciesId = 'oak' | 'poplar' | 'pine' | 'birch' | 'palm' | 'spruce' | 'snowbirch';

export interface VegetationDef {
  species: [SpeciesId, number][];
  /** Maximum trees per 100 m^2 inside forests (before the quality / user scale). */
  density: number;
  /** Forest patches: noise threshold (lower = more forest) and patch size (m). */
  forestThreshold: number;
  forestScale: number;
  /** Keep this far (m) beyond the strip meshes, then ramp up over `ramp` metres. */
  clearance: number;
  ramp: number;
  /** Only place trees within this distance (m) of the strip meshes. */
  reach: number;
  /** Maximum ground slope (rise/run). */
  slopeMax: number;
  /** Tree height range (m) for the base species scale. */
  scale: number;
  /** No tree stands on ground higher than this (m): in canyon country the trees keep to the floors, where the water is. */
  maxY?: number;
}

export interface StandDef {
  /** Where along the track (centre of the stand) and how long. */
  at: Mark;
  length: number;
  side: 'L' | 'R';
  /** Gap (m) between the barrier face and the stand's front row. */
  gap: number;
  rows: number;
  roof?: boolean;
  /** Advertising panels on the back wall (a stand seen from the other side, on a quay). */
  rearAds?: boolean;
  /** Seat tier height/depth (m). */
  rise?: number;
  depth?: number;
}

/**
 * A hand-placed landmark on the harbour map (east, north in metres; yaw in degrees, 0 = facing north): see scene/landmarks.ts. A
 * megacity's (scene/megaLandmarks.ts): 'spire', its tallest tower, beside the road at a mark, `d` metres to the left; 'arcology', a
 * megastructure built over a tunnel (the one `at` is in, or the first).
 */
export interface LandmarkDef {
  kind: 'cathedral' | 'castle' | 'lighthouse' | 'spire' | 'arcology';
  /** On the map (east, north): `yaw` is then the compass direction the front faces. */
  e?: number;
  n?: number;
  /** Or on the road by mark, `d` metres to the left: `yaw` then turns the front away from the direction of travel (default 90). */
  at?: Mark;
  d?: number;
  yaw?: number;
  /** Uniform scale (default 1). */
  scale?: number;
  /** A megacity's landmark: its height (m; the spire 400, the arcology 96) and, for the arcology, its width across the tunnel (160). */
  height?: number;
  width?: number;
}

/** A city lining the circuit: building rows along the streets, a skyline of blocks on the hillsides, palms and street furniture. */
export interface CityDef {
  seed?: number;
  /**
   * The look of the city: Mediterranean plaster and tile roofs (the default), or 'neon': a megacity of concrete and glass towers, lit
   * signs and holograms after dark (src/track/scene/megacity.ts).
   */
  style?: 'neon';
  /** Stretches of the circuit with no buildings beside the road (the quay, the tunnel hill ...). */
  open?: { from: Mark; to: Mark; side: SideSel }[];
  /** Pavement between the barrier and the facades (m): min, max. Default [3.2, 6]. */
  sidewalk?: [number, number];
  /** Storeys by stretch (default 3 to 6, in neighbourhoods). */
  floors?: { from: Mark; to: Mark; min: number; max: number; side?: SideSel }[];
  /** Rows of buildings behind the front row (default 2). */
  rows?: number;
  /**
   * Distant blocks on the hillsides: how far from the circuit they reach (m) and how dense (0..1). A megacity's megatowers, beyond
   * the rows and in the middle of the circuit: `top` is the height of the tallest (m, default 320).
   */
  skyline?: { reach: number; density: number; top?: number };
  /** A megacity's street rows: the lowest and the tallest tower (m, default [25, 110]); `floors` (at 4 m a storey) overrides it by stretch. */
  heights?: [number, number];
  /** A megacity's skyways: glazed bridges from tower to tower high over the road, each as near its mark as two tall towers face each other. */
  skyways?: Mark[];
  /** Bunting strung across the road between two poles at these marks. */
  bunting?: Mark[];
  /** Palms along the streets. */
  palms?: { from: Mark; to: Mark; side: SideSel; spacing: number; /** Distance behind the barrier (m). */ gap?: number }[];
  /** Clumps of trees on open hillsides: an ellipse centred on the road at a mark, `along` the road and `across` it (half-extents, m). */
  groves?: { at: Mark; along: number; across: number; count: number; species: [SpeciesId, number][]; /** Ground this far above the road or more (m). */ minRise?: number }[];
  /** Stone arches across the street (a passage between two blocks) at these marks, `depth` m along the road (default 5.5). */
  arches?: { at: Mark; depth?: number }[];
  landmarks?: LandmarkDef[];
}

/** The harbour's dressing: boats at the quays, cranes, a lighthouse (positions on the map, see TerrainParams.sea). */
export interface HarbourDef {
  boats?: number;
  /** Cranes on the quays: map position and heading (degrees). */
  cranes?: { e: number; n: number; yaw?: number; scale?: number }[];
}

/** City road markings painted by the road shader (see makeRoadMaterial). Positions are marks along the circuit; `d` is the lateral offset (m, + = left). */
export type MarkingDef =
  | { kind: 'zebra'; at: Mark }
  | { kind: 'box'; at: Mark; len?: number }
  | { kind: 'arrow'; at: Mark; d: number; turn?: -1 | 0 | 1 }
  | { kind: 'manhole'; at: Mark; d: number };

/** The dressing of a winter circuit (src/track/scene/winter.ts): cabins, a paddock, spectators, the poles across the ice, the reeds of the shore. */
export interface WinterSceneryDef {
  /** A cluster of red wooden cabins at a mark, `gap` m behind the snowbank, spread `along` the road (half-length, m), in `rows` rows. */
  cabins?: { at: Mark; side: 'L' | 'R'; gap: number; along: number; count: number; rows?: number; seed?: number }[];
  /** The paddock: garages, tents, containers and a timing tower in a row behind the bank, `gap` m behind it. */
  paddock?: { from: Mark; to: Mark; side: 'L' | 'R'; gap: number };
  /** Spectators bundled up in their parkas, standing behind the snowbank. */
  crowds?: { at: Mark; side: 'L' | 'R'; along: number; count: number; gap?: number }[];
  /** Marker poles on the bank across the ice, every this many metres (default 22). */
  poleEvery?: number;
  /** Clumps of reeds along the shore of the lake. */
  reeds?: number;
}

/**
 * The night dressing of a megacity circuit (src/track/scene/neon.ts): light strips along the walls, rings of light over the road, hoops
 * in the tunnels, traffic in the sky. Colours are sRGB hex.
 */
export interface NeonDef {
  /** The colours of the light strips along the top of the barriers: [left of the road, right of the road]. A darker colour is a fainter light. */
  strips?: [number, number];
  /** The strips run along these stretches only (default: all the way round, on every barrier that can carry one). */
  stripSpans?: { from: Mark; to: Mark; side: 'L' | 'R' }[];
  /** Rings of light standing over the road (the cars drive through them) at these marks; `inner` is the colour of the tube inside (default: the ring's). */
  rings?: { at: Mark; color?: number; inner?: number }[];
  /** The colour of the rings' frames and plinths (default: dark steel). */
  frame?: number;
  /** Metres of lap per merged mesh of strips and rings (default 320; a whole number). */
  chunk?: number;
  /** Hoops of light inside the tunnels, every this many metres (default 24), in these colours in turn. */
  hoops?: { every?: number; colors?: number[]; /** The arch of light round each mouth (default a cold white). */ portal?: number };
  /**
   * A hologram hovering over a stretch of the road (a carousel: a ring of light the cars drive round under): two bands of light, one
   * over each edge of the asphalt, slowly turning against each other, the lower one `height` m over the road (default 13).
   */
  hologram?: { from: Mark; to: Mark; height?: number; colors?: [number, number] };
  /** Lanes of flying traffic between the towers (how many; default none). */
  skyLanes?: number;
  /** The colour the street lamps shine (default: the warm white of the other circuits). */
  lampTint?: number;
}

/**
 * A hovering grandstand (src/track/scene/hoverTerrace.ts): a shallow hull with tiers of spectators under a canopy that floats over
 * it, beside the road at a mark. It is moved further out, and up, until it hangs clear of the run-off, the TV cameras and the ground.
 */
export interface HoverTerraceDef {
  at: Mark;
  side: 'L' | 'R';
  /** From the barrier to the hull's front edge (m). */
  gap: number;
  /** The hull's length along the road (m, 30 to 60). */
  length: number;
  /** The deck above the road at the mark (m). */
  height: number;
  /** Tiers of seats (default 3) and rows in a tier (default 2). */
  tiers?: number;
  rows?: number;
  /** The hull is bent round a centre this far in front of it (m): it wraps the outside of a corner. Default: straight. */
  curve?: number;
  /** Turned by this much from the road's direction (degrees, counter-clockwise seen from above). */
  yaw?: number;
}

/**
 * A lane of flying traffic in the sky of an orbital circuit (src/track/scene/hoverSky.ts), from one point of the map to another
 * (east, north in metres) at a height over the floor (m). Inside a ring a lane follows the floor: one that runs north or south
 * climbs into the sky with the land.
 */
export interface SkyLaneDef {
  from: [number, number];
  to: [number, number];
  height: number;
  /** Metres between two craft, on average (default 520), and their speed (m/s, default 24). */
  gap?: number;
  speed?: number;
}

/**
 * The future at the trackside of an orbital circuit (src/track/scene/hover.ts): hovering grandstands, camera drones, traffic in the
 * sky, the event's name in the air. Nothing of it is physical.
 */
export interface HoverDef {
  terraces?: HoverTerraceDef[];
  /**
   * Camera drones holding station over the outside of the corners and along the straights, one every `every` m of straight (default
   * 150), and a larger marshal drone with an amber beacon over the marshal post of each of these corners.
   */
  drones?: { every?: number; marshals?: string[] };
  lanes?: SkyLaneDef[];
  /** A banner of light across the road at a mark, `height` m over it (default 16), `width` m wide (default 46). */
  banner?: { at: Mark; text: string; height?: number; width?: number };
  /** The colour of the lights that are not white (default: the circuit's own). sRGB hex. */
  accent?: number;
}

export interface SceneryDef {
  /** A megacity circuit's light strips, rings, tunnel hoops and sky traffic. */
  neon?: NeonDef;
  /** An orbital circuit's hovering grandstands, drones and sky traffic. */
  hover?: HoverDef;
  /** A winter circuit's cabins, paddock, crowds, poles and reeds. */
  winter?: WinterSceneryDef;
  /** Pedestrian crossings, yellow box junctions, lane arrows and manhole covers on the road. */
  markings?: MarkingDef[];
  city?: CityDef;
  harbour?: HarbourDef;
  vegetation?: VegetationDef;
  /** Stand rock faces on the uphill side of the road. */
  rockCuts?: boolean;
  stands?: StandDef[];
  /** Pit building along the start straight. */
  pits?: { from: Mark; to: Mark; side: 'L' | 'R' };
  /** Start-light gantry across the track at this mark. */
  gantry?: Mark;
  /** Corners that get a marshal post on the outside. */
  marshals?: string[];
  /** Lamp posts along the pit straight / at corners. */
  lamps?: {
    from: Mark;
    to: Mark;
    spacing: number;
    side: 'L' | 'R' | 'B';
    /** Pole height (m, default 13: a floodlight mast; city lamps are about 9) and arm length (default 2.2). All stretches share the first one's. */
    height?: number;
    arm?: number;
    /** Distance of the pole behind the barrier (m, default 1.6). */
    gap?: number;
    /** On both sides: alternate between them instead of facing pairs. */
    stagger?: boolean;
  }[];
  /** Large advertising boards [corner name, side, offset]. */
  boards?: { at: Mark; side: 'L' | 'R'; gap: number; brand: number }[];
  /** Braking-distance boards before corners (metres before the corner start). */
  brakeBoards?: { corner: string; dist: number[] }[];
  /** Extra TV camera platforms at these marks, beside the automatic ones (the corners, the start straight, long gaps): outside of a bend, else on the side with more room. */
  tvMarks?: Mark[];
  /**
   * Mountain-road signage. `chevrons`: yellow alignment boards on the outside of these corners (joined hairpin pairs
   * are named by their prefix, e.g. 'H1' for H1a + H1b); `warn`: hairpin warning triangles `dist` m before a corner;
   * `mirrors`: curve mirrors at the apex of these corners.
   */
  roadSigns?: { chevrons?: string[]; warn?: { corner: string; dist: number }[]; mirrors?: string[] };
  /** Pedestrian footbridges across the track (columns outside the barriers, advertising on both faces). */
  bridges?: { at: Mark; brand: number }[];
  /** The built world of an orbital habitat beyond the circuit: the works at the foot of the rim's glass, the stalks, the settlements. */
  habitat?: HabitatDef;
  /** An island circuit's old wood: colossal trees, thousands of years old, and the rocks that stand in its sea (src/track/scene/giants.ts). */
  giants?: GiantsDef;
  /** Who came to watch an island circuit: the boats at anchor and under sail, and the great ship in the sky (src/track/scene/fleet.ts). */
  fleet?: FleetDef;
  /** A canyon circuit's rock that a height field cannot make: a needle, an arch over the road, fallen and standing stone (src/track/scene/mesa.ts). */
  mesa?: MesaDef;
  /** What lives in a canyon circuit: the birds of its walls, the shade its people sit under, the night inside its tunnel (src/track/scene/oasis.ts). */
  oasis?: OasisDef;
  /** What the farmers of a chessboard put on it: its hedges and brooks, their mills and farms, a poem on boards, a clock (src/track/scene/country.ts). */
  country?: CountryDef;
  /** A board circuit's wood: every tree two trunks wound round each other, all with one hand (src/track/scene/twine.ts). */
  twine?: TwineDef;
}

/**
 * The built world of a circuit inside an orbital ring (src/track/scene/habitat.ts; the ring itself is `TrackInfo.orbital`). Positions
 * are world x and z (x = -east), heights in metres.
 */
export interface HabitatDef {
  /**
   * The works at the foot of a rim's wall of glass: a plinth on the crest of the bank, a pier under each of the wall's ribs (one every
   * `pitch` m of the ring's turn, counted from its lowest line; the sky draws the ribs from `pier` m above the ground) and a slimmer
   * one between, as far as `reach` m of the turn each way. `galleries`: a glazed gallery on top of the plinth, centred at this
   * distance along the turn (m, north positive) and this long; `lawn`: a meadow in front of it where no tree grows,
   * this deep (m) from the plinth toward the circuit, so that the gallery and the foot of the glass are seen from the road.
   */
  rim?: { side: 0 | 1; reach: number; pitch?: number; pier?: number; galleries?: { at: number; length: number; lawn?: number }[] };
  /** The stalks: very tall, slender towers standing on the floor of the ring, each leaning with the floor it stands on. */
  stalks?: StalkDef[];
  /** Clusters of low white shells, domes and terraced pavilions among the trees. */
  settlements?: SettlementDef[];
  /** Slender white viaducts far out on the land. */
  viaducts?: ViaductDef[];
}

export interface StalkDef {
  x: number;
  z: number;
  /** The top of the stem (m above the ground); the mast stands on it. */
  height: number;
  /** The radius of the stem above the flare of its foot, and of the foot on the ground (m; defaults from the height). */
  stem?: number;
  foot?: number;
  /**
   * What the stem carries, from the bottom: `at` is the share of the height, `r` the radius (m). A `dish` is a wide garden held up
   * like a cup, with trees on it; a `collar` a glazed ring of rooms round the stem; a `halo` a ring standing off the stem on struts.
   */
  tiers: { kind: 'dish' | 'collar' | 'halo'; at: number; r: number }[];
  /** The tallest and the most elaborate: more sides, a terraced foot, a longer mast. */
  landmark?: boolean;
  seed?: number;
}

export interface SettlementDef {
  x: number;
  z: number;
  /** How far from its centre the settlement spreads (m) and how many buildings it has. */
  r: number;
  count: number;
  /** The height of its spire (m; none when 0, default 38) and whether a great hall stands at its centre (default yes). */
  spire?: number;
  hall?: boolean;
  seed?: number;
}

export interface ViaductDef {
  /** The line it follows on the map (world x, z), eased into a curve. */
  pts: [number, number][];
  /** The deck's height over the ground under its lowest point (m) and the span of an arch (m). */
  height: number;
  span: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// The old wood and the sea rocks of an island circuit (src/track/scene/giants*.ts)
// ─────────────────────────────────────────────────────────────────────────────

/** The old wood of an island circuit and the rocks in its sea. Positions are world x and z (x = -east), heights in metres. */
export interface GiantsDef {
  /** Fixes what is random about it. */
  seed?: number;
  /** The old wood: where the giants stand and how big they are. */
  wood?: GiantWoodDef;
  /** Giants that stand alone, as landmarks: placed by hand (height and girth as in the wood when left out). */
  lone?: { x: number; z: number; height?: number; girth?: number }[];
  /** A natural arch of rock standing in the sea. */
  arch?: SeaArchDef;
  /** Boulders where a cliff meets the sea, and round the feet of the stacks. */
  boulders?: BoulderFieldDef[];
}

export interface GiantWoodDef {
  /**
   * The groves: discs on the map inside which giants stand, `density` (0..1, default 1) of the full wood at the centre of each and
   * thinning out over the outer third. Where a road runs through a grove, a row of trunks stands close behind its barriers.
   */
  groves: { x: number; z: number; r: number; density?: number }[];
  /** Glades: discs where no giant stands, nor any other tree of the island (a view kept open, a place where the light comes down). */
  glades?: { x: number; z: number; r: number }[];
  /** Metres between trunks deep in the wood (default 30). */
  spacing?: number;
  /** Heights (m, default 90 to 130) and girths (the diameter of the trunk above the flare of its roots, m; default 6 to 11). */
  height?: [number, number];
  girth?: [number, number];
  /** The rows behind the barriers: metres from trunk to trunk along the road (default 24 to 38) and from the barrier's face to the tips of the roots (default 1.2 to 4). */
  rowSpacing?: [number, number];
  rowGap?: [number, number];
  /** Young trees and ferns under the giants, per giant (default 1.6 and 9). */
  young?: number;
  ferns?: number;
  /** Giants that fell long ago and lie in the wood within sight of the road (default 6). */
  logs?: number;
}

export interface SeaArchDef {
  /** The middle of its opening on the map, and the bearing of the line of sight through it (degrees east of north; 0: looking north). */
  x: number;
  z: number;
  bearing?: number;
  /** The opening: width at the water and height of its crown over the sea (m). */
  span: number;
  rise: number;
  /** The rock over the opening (m, default 14), the length of the whole fin (default 2.6 spans) and its thickness at the water (default 0.45 span). */
  cap?: number;
  length?: number;
  thick?: number;
}

export interface BoulderFieldDef {
  /** A disc on the map: `n` boulders of about `size` metres in it, standing in the shallows and on the shore (none on high ground). */
  x: number;
  z: number;
  r: number;
  n: number;
  size: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// The fleet of an island circuit (src/track/scene/fleet*.ts)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The kinds of boat, from the smallest: an outrigger canoe under a crab-claw sail, a catamaran, a sloop, a two-masted ketch and a
 * three-masted ship.
 */
export type BoatKind = 'proa' | 'cat' | 'sloop' | 'ketch' | 'tall';

/**
 * Who came to watch an island circuit. Positions are world x and z (x = -east), heights in metres, headings compass degrees (0 is
 * the north, 90 the east).
 */
export interface FleetDef {
  /** Fixes what is random about it. */
  seed?: number;
  /** Where the wind comes from (default 90). A boat at anchor lies head to it; one under sail trims to it. */
  wind?: number;
  /** Boats at anchor, a stretch of water at a time. */
  moorings?: MooringDef[];
  /** Boats at anchor placed one by one (the big ships). */
  berths?: BerthDef[];
  /** Boats under sail. */
  courses?: CourseDef[];
  /** The great ship in the sky. */
  ship?: GreatShipDef;
}

export interface MooringDef {
  /** The line the boats lie along, and how far to either side of it they are scattered (m). */
  line: [number, number][];
  spread: number;
  /** How many boats (at High quality: fewer below it), and the share of each kind among them. A boat that draws too much for the water it would lie in gives way to a smaller one. */
  count: number;
  kinds: Partial<Record<BoatKind, number>>;
  /** They lie in groups of about this many (default 1: each on its own). */
  group?: number;
}

export interface BerthDef {
  x: number;
  z: number;
  kind: BoatKind;
  /** Where its bow points (default: into the wind). */
  heading?: number;
}

export interface CourseDef {
  kind: BoatKind;
  /** The marks it rounds, in order: a closed course, every corner as wide a turn as its two legs allow. */
  marks: [number, number][];
  /** How many boats sail it (default 1) and how fast on a reach (m/s, default 2.4). */
  boats?: number;
  speed?: number;
}

export interface GreatShipDef {
  /** The middle of it, and the height of its keel over the sea. */
  x: number;
  z: number;
  altitude: number;
  /** Its length, and where its bow points. */
  length: number;
  heading: number;
  /** How many sails stand on its back (default 3; 0: none). */
  masts?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// The rock of a canyon circuit that a height field cannot make (src/track/scene/mesa*.ts)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The hero rock of a circuit in canyon country: all of it the stone of the canyon's own walls (the same beds at the same heights),
 * left standing or lying where the rest wore away. Positions are world x and z (x = -east), heights in metres.
 */
export interface MesaDef {
  /** Fixes what is random about it. */
  seed?: number;
  /** Needles of rock, each a column of its own or several grown together (the first is the tallest). */
  needles?: MesaNeedleDef[];
  /** A natural arch across the road, grown out of the two walls of the canyon. */
  arch?: MesaArchDef;
  /** Fallen rock at the feet of the canyon's walls, all round the lap. */
  talus?: MesaTalusDef;
  /** Fallen rock in a disc on the map: `n` stones of about `size` metres, none nearer its middle than `inner`. */
  fields?: { x: number; z: number; r: number; inner?: number; n: number; size: number }[];
  /** Rock that stands alone: fins, hoodoos, balanced rocks. `size` is its height (m), `yaw` the bearing of its long side (degrees). */
  standing?: MesaStandingDef[];
}

export interface MesaNeedleDef {
  x: number;
  z: number;
  /** Its height over the ground at its foot (m), and the radius its foot must stay within (m). */
  height: number;
  radius: number;
  /** Columns grown onto its side: offsets from its axis (m), each as tall as this share of it and as wide as this share of its foot. */
  spurs?: { dx: number; dz: number; height: number; girth: number }[];
  /** The bearing of the long side of its section (degrees east of north; default 0: it shows its broad side to the east and the west). */
  yaw?: number;
}

export interface MesaArchDef {
  /** Where its middle crosses the road, and how far it is turned from square to the road (degrees, + = its left end further along the lap). */
  at: Mark;
  skew?: number;
  /** The crown of the opening over the road (m), the rock over the crown (m) and its thickness along the road there (m). */
  rise: number;
  cap: number;
  thick: number;
  /** Nothing of it is lower than this over the road, from barrier to barrier and `margin` metres more on each side (m; default 14 and 2). */
  clear?: number;
  margin?: number;
}

export interface MesaTalusDef {
  /** Stones per hundred metres of wall, where they lie thickest (default 26). */
  density?: number;
  /** The largest of them (m, default 5). */
  size?: number;
  /** Stretches of the lap that have none (the paddock, a place kept clear for the cameras): from mark to mark. */
  bare?: [Mark, Mark][];
}

export interface MesaStandingDef {
  kind: 'fin' | 'hoodoo' | 'balanced';
  x: number;
  z: number;
  size: number;
  yaw?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// The life of a canyon circuit (src/track/scene/oasis*.ts)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * What lives in a canyon circuit: a colony of jackdaws on its walls, the cloth its people sit under, the night sky on the vault of its
 * tunnel, the scrub of its floors. Positions are world x and z (x = -east), heights in metres above the world's zero.
 */
export interface OasisDef {
  /** Fixes what is random about it. */
  seed?: number;
  birds?: ColonyDef;
  vault?: VaultDef;
  shade?: ShadeDef;
  scrub?: ScrubDef;
}

/** A circle in the air that birds wheel round: its centre, and the least and the most of its radius and of its height (m). */
export interface WheelDef {
  x: number;
  z: number;
  r: [number, number];
  y: [number, number];
  /** The cliffs (indices in `ColonyDef.cliffs`) whose birds wheel here (default: all of them). */
  cliffs?: number[];
}

/**
 * A colony of jackdaws. Each bird has a place of its own on a ledge or on the rim of a cliff; it leaves it, flies a while in the
 * company of the others and comes back. By day about half of them are in the air; toward dusk nearly all, gathered in one place;
 * at night, and in the rain, they roost.
 */
export interface ColonyDef {
  /** How many birds at High quality (a few fewer below it). */
  count: number;
  /** Drawn this many times life size (default 1: a wingspan of 0.7 m). */
  scale?: number;
  /**
   * The cliffs the colony lives on: the wall beyond the canyon's floor on one side of a stretch of the lap (or on both), and the
   * share of the colony that lives there. `slot`: the canyon there is too narrow to turn in below its rim, and the birds leave and
   * come home along it.
   */
  cliffs: { from: Mark; to: Mark; side: SideSel; share: number; slot?: boolean }[];
  /** Where they wheel by day. */
  wheels: WheelDef[];
  /** Where the colony gathers toward dusk. */
  gather: WheelDef;
  /** Rock that is not in the ground's own height (a needle, an arch): upright cylinders no bird flies into, `top` m above zero. */
  keepOut?: { x: number; z: number; r: number; top: number }[];
  /** How many pairs fly wingtip to wingtip (default 4). */
  pairs?: number;
  /** No bird flies lower than this over the road (m, default 12). */
  overRoad?: number;
}

/**
 * The night sky on the vault of a tunnel: the lining is dark (`TunnelDef.dark`), and the old Earth's stars are set in it, the whole
 * sky once round from one mouth to the other, with a glow along the foot of each wall that shows where the road goes.
 */
export interface VaultDef {
  /** Which tunnel (an index in `TrackDef.tunnels`, default 0). */
  tunnel?: number;
  /** The right ascension over the mouth the cars come in by (hours): the sky runs eastward from it, 24 hours to the other mouth. */
  ra0: number;
  /** The declination along the crown of the vault (degrees): north of it is the left wall. */
  crown: number;
  /** How many stars besides the ones a person would know by name (at High quality). */
  field: number;
  /** The colour of the glow along the foot of the walls, and what it turns to toward the mouth the cars come in by (the evening) and toward the far one (the morning). sRGB hex. */
  horizon?: number;
  dusk?: number;
  dawn?: number;
}

/**
 * Cloth against a sun that stands overhead: sails on masts over the open stands, sails and parasols in the paddock, parasols over
 * the people who watch from a bench of the canyon's wall.
 */
export interface ShadeDef {
  /** The colours of the cloth (sRGB hex): each sail takes one. */
  cloth: number[];
  /** The stands that get sails (indices in `SceneryDef.stands`; a roofed stand needs none). */
  stands?: number[];
  /** The paddock behind the pit building: a stretch of the lap on the pits' side, from `gap` m behind the barrier, `depth` m deep. */
  paddock?: { from: Mark; to: Mark; gap: number; depth: number };
  /** People on a bench of the canyon's wall, under parasols: the stretch of the lap they look down on, the side, how many parasols. */
  ledges?: { from: Mark; to: Mark; side: 'L' | 'R'; parasols: number }[];
}

/** The scrub of a canyon's floors: sage, dry grass and yucca on the sand, reeds at the water. */
export interface ScrubDef {
  /** Plants per 100 m2 of sand where it is thickest. */
  density: number;
  /** How far from the road it is planted (m). */
  reach: number;
  /** Clumps of reeds round the pool. */
  reeds?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// The country of a chessboard (src/track/scene/country*.ts)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * What the farmers of a chessboard put on it. A place is given on the board, as [file, rank] in squares: [2.5, 0.5] is the middle of the
 * square of file 2 and rank 0, whole files are the lines the hedges stand on and whole ranks the lines the brooks run along. A square is
 * white where its file and its rank make an even sum, and what stands on a white square is white, what stands on a red one red and the
 * mirror image of the white.
 */
export interface CountryDef {
  /** Fixes what is random about it. */
  seed?: number;
  /** The board: the one the land is sown in (`TerrainParams.board`). */
  board: BoardDef;
  /** How far from the road the hedges and the brooks run (m). */
  reach: number;
  /** Ground left to others, on the board: no line of the country enters it, nothing stands on it. */
  keep?: { files: [number, number]; ranks: [number, number] }[];
  brooks: {
    /** The water's width (m). */
    width: number;
    /**
     * Where the road lies on a brook's line, the brook runs beside it: between two files the brook of this rank is moved toward the
     * ranks above (side 1) or below (-1) as far as the road's own ground asks.
     */
    beside?: { rank: number; files: [number, number]; side: 1 | -1 }[];
    /** Becks: short waters along a file from one brook to another, which the road crosses. */
    becks?: { file: number; ranks: [number, number] }[];
  };
  /** The mills. Each is turned to the road by itself, so that nobody who drives sees one from behind. */
  mills: [number, number][];
  /** The farmsteads: where the yard is, and where its front looks (degrees from the direction of the files, + toward the ranks). */
  farms: { at: [number, number]; yaw: number }[];
  /** A poem on boards beside the road, a line to a board (each in two halves, one over the other), in mirror writing. */
  poem?: { from: Mark; every: number; side: 'L' | 'R'; gap: number; lines: [string, string][] };
  /** A clock on the roof of a stand (its number in `SceneryDef.stands`), at a mark. */
  clock?: { stand: number; at: Mark };
  /** Finger-posts with two hands, one written each way round. */
  posts?: { at: Mark; side: 'L' | 'R'; gap: number; hands: [string, string] }[];
  /** An egg on a wall, beside the road at a mark. */
  egg?: { at: Mark; side: 'L' | 'R'; gap: number };
}

// ─────────────────────────────────────────────────────────────────────────────
// The wood of wound trees on a chessboard (src/track/scene/twine*.ts)
// ─────────────────────────────────────────────────────────────────────────────

/** The wood of wound trees on a board circuit (src/track/scene/twine*.ts). Positions are world x and z (x = -east), sizes in metres. */
export interface TwineDef {
  /** Fixes what is random about it. */
  seed?: number;
  /**
   * The wood's edge: a box with corners rounded to `round`, in a frame of its own (`u = x ux + z uz`, `v = x vx + z vz`, the axes
   * square to each other and of unit length), so that its sides can lie on the lines of the board.
   */
  area: { ux: number; uz: number; vx: number; vz: number; u0: number; u1: number; v0: number; v1: number; round: number };
  /** Where the ground's own material shows a wood's floor (the terrain's XR_WOOD, up to eight discs), and little grass grows. */
  floor: { x: number; z: number; r: number; density?: number }[];
  /** Arches over the road, each between two trees that face each other across it. */
  arches?: Mark[];
  /** Metres between trees deep in the wood (default 31), their heights (default 86 to 116) and the thickness of one trunk (default 3.9 to 5.6). */
  spacing?: number;
  height?: [number, number];
  girth?: [number, number];
  /** Metres from tree to tree along the road in the rows behind its barriers (default 27 to 40). */
  rowSpacing?: [number, number];
  /** Saplings near the road (default 90) and great snails on the trunks beside it (default 14). */
  young?: number;
  snails?: number;
}
