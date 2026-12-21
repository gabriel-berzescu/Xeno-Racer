import { describe, it } from 'vitest';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';
import { birdAt, planColony } from '../../src/track/scene/oasisColony';

describe.runIf(!!process.env.TRACE)('colony trace', () => {
  it('prints', () => {
    const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
    rt.ensureField();
    const def = rt.def.scenery!.oasis!.birds!;
    const col = planColony(rt, def, 2, rt.def.scenery!.oasis!.seed ?? 1);
    const b = col.birds[+process.env.TRACE!];
    const loop = process.env.LOOP === 'dusk' ? b.dusk : b.day;
    const o = { x: 0, y: 0, z: 0 };
    const p = b.perch;
    const lines = [`perch ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} n ${p.nx.toFixed(2)},${p.nz.toFixed(2)} s ${p.s.toFixed(0)} d ${p.d.toFixed(1)} sgn ${p.sgn}`];
    for (let tc = 0; tc <= loop.dur; tc += +(process.env.STEP ?? 4)) {
      birdAt(col, b, loop, tc, o);
      lines.push(`${tc.toFixed(0)}: ${o.x.toFixed(0)},${o.y.toFixed(0)},${o.z.toFixed(0)}  ground ${rt.heightFast(o.x, o.z).toFixed(0)} dperch ${Math.hypot(o.x - p.x, o.z - p.z).toFixed(0)}`);
    }
    console.info(lines.join('\n'));
  });
});
