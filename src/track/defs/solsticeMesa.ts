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
};
