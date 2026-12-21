import { describe, it } from 'vitest';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';
import { planShade } from '../../src/track/scene/oasisShade';

describe.runIf(!!process.env.SHADE)('shade probe', () => {
  it('prints', () => {
    const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
    rt.ensureField();
    const def = rt.def.scenery!.oasis!.shade!;
    const sites = planShade(rt, def, 2, 18);
    const lines: string[] = [];
    for (const s of sites) {
      const xs = [...s.parasols.map((p) => p.x), ...s.sails.map((q) => q.corners[0][0])];
      const zs = [...s.parasols.map((p) => p.z), ...s.sails.map((q) => q.corners[0][2])];
      const ys = [...s.parasols.map((p) => p.y), ...s.sails.map((q) => q.corners[0][1])];
      lines.push(`${s.name}: sails ${s.sails.length} parasols ${s.parasols.length} masts ${s.masts.length} figures ${s.figures.length}  x ${Math.min(...xs).toFixed(0)}..${Math.max(...xs).toFixed(0)} y ${Math.min(...ys).toFixed(0)}..${Math.max(...ys).toFixed(0)} z ${Math.min(...zs).toFixed(0)}..${Math.max(...zs).toFixed(0)}`);
      if (s.name.startsWith('ledge')) lines.push(s.parasols.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)},${p.z.toFixed(0)}`).join(' '));
    }
    console.info(lines.join('\n'));
  });
});
