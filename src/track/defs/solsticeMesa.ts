/**
 * The rock of Solstice Ring that a height field cannot make (`SceneryDef.mesa`; world x = -east, z = north: see solstice.ts for
 * the lap). All of it is the stone of the canyon's walls, bed for bed.
 *
 * The Gnomon stands at the centre of the hairpin that is named for it: a needle 88 m tall, plumb, under a sun that stands at the
 * zenith. It is the pointer of a sundial that tells no hour: by day it has no shadow at all. (By night it has one, short, to the
 * north: the light of the arch leans from the south.) Its top is 25 m higher than the plateau, so it is seen from the Table.
 */
import type { MesaDef } from '../types';

export const solsticeMesa: MesaDef = {
  seed: 60021,
  needles: [
    // the Gnomon: the centre of the hairpin's arc (the inside barrier is 18 m from it); a lesser column grown onto its north side
    { x: 1210, z: 798, height: 88, radius: 13, spurs: [{ dx: -1.5, dz: 5.2, height: 0.52, girth: 0.36 }] },
  ],
  // the mouth of the Narrows: turned a little from square to the road, so that it meets both walls where they still face each other
  // (the left one has begun to open into the Amphitheatre)
  arch: { at: ['Penumbra/e', 29], skew: -12, rise: 18.5, cap: 8, thick: 10 },
  // rock falls at the feet of the walls wherever the road runs under one: the notch, the descent, the Narrows, the way up to the tunnel
  talus: { density: 26, size: 5 },
  fields: [
    // round the foot of the Gnomon, inside the barrier
    { x: 1210, z: 798, r: 15.4, inner: 10.4, n: 26, size: 1.5 },
    // with the hoodoos of the bowl and of the Wash, and under the balanced rocks
    { x: 1130, z: 698, r: 22, n: 14, size: 1.6 },
    { x: 1012, z: 704, r: 20, n: 9, size: 1.5 },
    { x: 690, z: 1432, r: 22, n: 14, size: 1.6 },
    { x: 708, z: 1518, r: 18, n: 10, size: 1.4 },
    { x: 492, z: 1502, r: 22, n: 10, size: 1.6 },
    { x: 36, z: -100, r: 44, n: 16, size: 1.8 },
    // the shore of the pool
    { x: 1070, z: 846, r: 62, inner: 30, n: 18, size: 1.2 },
  ],
  standing: [
    // the Amphitheatre: a family of hoodoos south of the straight that runs to the Gnomon, a fin east of them, two small ones in
    // the ground between the legs of the hairpin, a balanced rock north-west of it, and a fin where the Narrows open
    { kind: 'hoodoo', x: 1128, z: 706, size: 11 },
    { kind: 'hoodoo', x: 1146, z: 690, size: 7.5 },
    { kind: 'fin', x: 1012, z: 706, size: 13, yaw: 75 },
    { kind: 'hoodoo', x: 1152, z: 834, size: 7 },
    { kind: 'balanced', x: 1300, z: 925, size: 13 },
    { kind: 'fin', x: 905, z: 700, size: 12, yaw: 10 },
    // the Wash: hoodoos on both sides of the road, a fin along the foot of the plateau, a balanced rock before Compline
    { kind: 'hoodoo', x: 688, z: 1432, size: 11 },
    { kind: 'hoodoo', x: 706, z: 1416, size: 7.5 },
    { kind: 'hoodoo', x: 702, z: 1524, size: 9 },
    { kind: 'hoodoo', x: 664, z: 1452, size: 6 },
    { kind: 'fin', x: 492, z: 1502, size: 13, yaw: 54 },
    { kind: 'balanced', x: 500, z: 1660, size: 12 },
    // the Table: at the brink of the plateau beyond Lauds, dead ahead of the grid and against the sky
    { kind: 'balanced', x: 26, z: -86, size: 18 },
    { kind: 'balanced', x: 62, z: -116, size: 15 },
    { kind: 'balanced', x: 12, z: -124, size: 12.5 },
    { kind: 'hoodoo', x: 44, z: -96, size: 9 },
  ],
};
