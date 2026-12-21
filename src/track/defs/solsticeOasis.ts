/**
 * What lives at Solstice Ring (src/track/scene/oasis*.ts): the jackdaws of the Narrows and of the Amphitheatre, the cloth its people
 * sit under, and the old Earth's sky on the vault of Vigil. The numbers; the scene files say what is made of them.
 *
 * World x = -east, z = north. The Narrows run from x 610, z 136 by x 627, z 330 to x 802, z 543, a slot 38 m wide whose rim is the
 * plateau at 70 m; the Amphitheatre's floor is at 7 m, its pool at x 1070, z 846, and the Gnomon (a needle of rock 88 m tall:
 * solsticeMesa.ts) stands at x 1210, z 798 inside the hairpin.
 */
import type { OasisDef } from '../types';
import { m } from './dsl';

export const solsticeOasis: OasisDef = {
  seed: 18,
  birds: {
    count: 60,
    scale: 1.6,
    cliffs: [
      // the two walls of the Narrows: a slot
      { from: m('Umbra', 30), to: m('Penumbra/e', -70), side: 'B', share: 0.5, slot: true },
      // the wall of the Amphitheatre outside the hairpin, and round to where the road leaves the bowl
      { from: m('S7', 120), to: m('Vespers', 40), side: 'L', share: 0.5 },
    ],
    wheels: [
      // over the Narrows, above the rim: seen from the road as birds crossing the strip of sky
      { x: 624, z: 250, r: [26, 52], y: [77, 96], cliffs: [0] },
      { x: 716, z: 436, r: [24, 48], y: [77, 94], cliffs: [0] },
      // round the Gnomon
      { x: 1210, z: 798, r: [42, 66], y: [44, 112], cliffs: [1] },
      // over the pool
      { x: 1076, z: 846, r: [34, 68], y: [32, 72], cliffs: [1] },
      // over the top of the bowl's wall
      { x: 1352, z: 748, r: [26, 46], y: [82, 106], cliffs: [1] },
    ],
    gather: { x: 1288, z: 770, r: [22, 54], y: [104, 128] },
    keepOut: [
      // the rock that is not in the ground's height (solsticeMesa.ts): the Gnomon (a foot of 13 m, its top at 95 m), and the arch
      // over the road at the mouth of the Narrows (from wall to wall, its back 27 m over a road that is at 9 m there)
      { x: 1210, z: 798, r: 20, top: 98 },
      { x: 810, z: 571, r: 34, top: 42 },
    ],
    pairs: 5,
    overRoad: 12,
  },
  vault: {
    tunnel: 0,
    // where the Sun stands at the winter solstice: 18 hours
    ra0: 18,
    crown: 5,
    field: 4200,
    horizon: 0x5b86d8,
    dusk: 0xb0407a,
    dawn: 0xff9a78,
  },
  shade: {
    // white, saffron, ochre
    cloth: [0xf4efe2, 0xe9b44c, 0xf4efe2, 0xc98f4a],
    stands: [1, 2, 3],
    paddock: { from: m('main0', 300), to: m('main', 230), gap: 34, depth: 30 },
    // (round the outside of the hairpin thirty metres of lap are two hundred of the wall behind the stand)
    ledges: [{ from: m('Gnomon/m', -18), to: m('Gnomon/m', 18), side: 'L', parasols: 44 }],
  },
  scrub: { density: 5, reach: 60, reeds: 46 },
};
