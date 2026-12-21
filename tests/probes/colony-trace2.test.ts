import { describe, it } from 'vitest';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';
import { planColony } from '../../src/track/scene/oasisColony';

describe.runIf(!!process.env.TRACE2)('colony trace', () => {
  it('prints', () => {
    const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
    rt.ensureField();
    const def = rt.def.scenery!.oasis!.birds!;
    const col = planColony(rt, def, 2, rt.def.scenery!.oasis!.seed ?? 1);
    const lines: string[] = [];
    for (let z = 740; z <= 780; z += 4) {
      let row = `z ${z}:`;
      for (let x = 1370; x <= 1430; x += 4) row += ` ${col.ground.over(x, z).toFixed(0)}/${rt.heightFast(x, z).toFixed(0)}`;
      lines.push(row);
    }
    const k = rt.nearestSample(1390, 760);
    lines.push(`nearest sample ${k} at ${rt.X[k].toFixed(0)},${rt.Z[k].toFixed(0)} y ${rt.Y[k].toFixed(1)} dist ${Math.hypot(rt.X[k] - 1390, rt.Z[k] - 760).toFixed(0)}`);
    console.info(lines.join('\n'));
  });
});
