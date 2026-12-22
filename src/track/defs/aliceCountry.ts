/**
 * What the farmers of Alice Ring put on their chessboard (src/track/scene/country*.ts): the numbers; the scene files say what is made
 * of them. A place is [file, rank] on the board (`ALICE_BOARD`): [2.5, 0.5] is the middle of a square. Files run 0 to 9 from Lily to the
 * lake, ranks from -3 (the lake) to 4 (the leg after the Knight); the Red Queen runs along rank 0 from file 0 to file 4.
 *
 * Which way things turn: on the first lap the mills go with the clock, their stairs climb to the right, the hay is rolled inward with the
 * clock, the clipped knights look to the driver's right and the clock on the grandstand runs forward; the poem cannot be read. In the
 * glass all of it is the other way about, and the poem can. What stands on a red square is the mirror image of what stands on a white
 * one: those are the farms of the people who came through the glass once and stayed.
 */
import type { CountryDef } from '../types';
import { m } from './dsl';

export const aliceCountry = (board: CountryDef['board']): CountryDef => ({
  seed: 1871,
  board,
  reach: 1500,
  // the wood stands on the squares the road crosses between the Knight and Waking
  keep: [{ files: [4.9, 8.08], ranks: [2.8, 4.48] }],
  brooks: {
    width: 5.2,
    beside: [
      // along the Red Queen, on the side the sun goes down on (and the galaxy stands on): the evening lies in it for half a mile
      { rank: 0, files: [0.5, 4.6], side: 1 },
      // along the leg after the Knight, between the road and the wood
      { rank: 4, files: [7.2, 9], side: 1 },
    ],
    // the beck that Gnat goes over: down from the brook of the next rank to the one that ran beside the Red Queen
    becks: [{ file: 3.8, ranks: [-1, 0] }],
  },
  mills: [
    // straight ahead from the grid, beyond Lily, and one each side of it
    [-0.95, -0.18],
    [-0.62, 0.72],
    [0.12, -1.72],
    // ahead along the Red Queen, one each side of Gnat
    [5.45, 0.36],
    [4.55, -1.62],
    // over the lake, from the two Tweedles and on; and inside the lake's bend, ahead of Tweedledee
    [8.9, -3.3],
    [7.4, -0.55],
    // under Humpty's crest, right and left and far ahead
    [7.45, 0.95],
    [8.9, 2.4],
    [8.05, 5.4],
    // on the left of the run out of the wood to the glass, one on this side of it and one behind the grandstand
    [3.4, 3.5],
    [1.9, 3.12],
    // over the climb from the lake
    [10.4, 0.5],
  ],
  farms: [
    // a farm and its mirror image, face to face across the Red Queen
    { at: [2.5, 0.42], yaw: -90 },
    { at: [2.5, -0.42], yaw: 90 },
    // beyond Lily, under the mill
    { at: [-0.45, -0.4], yaw: 20 },
    // the two Tweedles have one each
    { at: [5.55, -0.45], yaw: -110 },
    { at: [5.4, -1.72], yaw: 60 },
    // between the lake and the climb to the crest
    { at: [8.3, -0.55], yaw: 0 },
    // under the crest, on the way down to the Knight
    { at: [9.4, 1.45], yaw: 200 },
    { at: [9.25, 2.75], yaw: 180 },
    // on the left out of the wood
    { at: [4.45, 3.5], yaw: -60 },
  ],
  poem: {
    from: m('main', 232),
    every: 70,
    side: 'L',
    gap: 9,
    lines: [
      ['’Twas brillig, and', 'the slithy toves'],
      ['Did gyre and gimble', 'in the wabe;'],
      ['All mimsy were', 'the borogoves,'],
      ['And the mome', 'raths outgrabe.'],
    ],
  },
  clock: { stand: 0, at: m('main', 105) },
  posts: [{ at: m('Tweedledum', -45), side: 'R', gap: 7, hands: ['TWEEDLEDUM', 'TWEEDLEDEE'] }],
  egg: { at: m('Humpty/m', 42), side: 'L', gap: 13 },
});
