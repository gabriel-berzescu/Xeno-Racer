/** A map of a canyon circuit in characters, for placing rock by hand: MESA=solstice BOX=x0,x1,z0,z1,cell npx vitest run tests/probes/mesa-map.test.ts --reporter=verbose */
import { describe, it } from 'vitest';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';
import { behindBarrier } from '../../src/track/scene/mesaLoose';

const id = process.env.MESA ?? '';
describe.runIf(id !== '')('mesa map', () => {
  it('draws', () => {
    const rt = loadTrackRuntime(id) as TrackRuntimeImpl;
    rt.ensureField();
    const [x0, x1, z0, z1, cell] = (process.env.BOX ?? '300,1350,500,1750,12.5').split(',').map(Number);
    const lines: string[] = [];
    const lake = rt.terrain.lakeLevel ?? -1e9;
    let head = '      ';
    for (let x = x1; x >= x0; x -= cell * 8) head += String(Math.round(x)).padEnd(8);
    lines.push(head);
    for (let z = z1; z >= z0; z -= cell) {
      let row = String(Math.round(z)).padStart(5) + ' ';
      for (let x = x1; x >= x0; x -= cell) {
        const back = behindBarrier(rt, x, z);
        const h = rt.heightFast(x, z);
        row += back < 0 ? '#' : back < 6 ? '+' : h < lake + 0.1 ? '~' : h < 14 ? '.' : h < 24 ? ',' : h < 36 ? ':' : h < 56 ? 'x' : h < 69 ? 'X' : '^';
      }
      lines.push(row);
    }
    console.info(lines.join('\n'));
  });
});
