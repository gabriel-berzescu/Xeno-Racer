/**
 * The Twine, the wood on Alice Ring's eighth square (`SceneryDef.twine`; src/track/scene/twine.ts): every tree in it two trunks, a
 * white and a red, wound round each other right-handed, as bindweed winds.
 *
 * It is a piece of the board. In the board's frame (u along the ranks, v across them; `ALICE_BOARD` in alice.ts) its near side, where
 * Waking lets the road out toward the glass, is the line between the fourth file and the fifth: there the wood stops as a hedge does,
 * and the light is all in front of one. It takes the road in fifty metres after the Knight, where the leg along the fourth rank's
 * line begins to bend; the brook that runs along that leg goes in under its first trees.
 */
import type { BoardDef, TwineDef } from '../types';
import { m } from './dsl';

/** `board`: ALICE_BOARD, handed over by alice.ts (this file is one of the things that one is made of). */
export function aliceTwine(board: BoardDef): TwineDef {
  const u0 = board.u0 + 5 * board.square;
  const area = { ux: board.ux, uz: board.uz, vx: board.vx, vz: board.vz, u0, u1: 1618, v0: 532, v1: 884, round: 38 };
  // the floor of the wood on the ground's own material: eight discs that fill the box and stay inside it
  const floor: TwineDef['floor'] = [];
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 4; i++) {
      const u = area.u0 + (area.u1 - area.u0) * (0.17 + 0.22 * i);
      const v = area.v0 + (area.v1 - area.v0) * (0.28 + 0.44 * j);
      // (the last one keeps back from the brook that runs beside the leg after the Knight: the bank there is grass)
      if (i === 3 && j === 1) floor.push({ x: 1500 * area.ux + 765 * area.vx, z: 1500 * area.uz + 765 * area.vz, r: 98 });
      else floor.push({ x: u * area.ux + v * area.vx, z: u * area.uz + v * area.vz, r: 122 });
    }
  }
  return {
    seed: 1871,
    area,
    floor,
    // over the road where the wood takes it in, round Queen, before and after Shaking's turn, and the last at the door
    arches: [m('Queen', 14), m('Queen/b', 4), m('Shaking', -14), m('Shaking/m', 4), m('Waking', -22), m('Waking/b', 34)],
    spacing: 30,
    height: [84, 116],
    girth: [3.9, 5.6],
    rowSpacing: [25, 38],
    young: 42,
    snails: 14,
  };
}
