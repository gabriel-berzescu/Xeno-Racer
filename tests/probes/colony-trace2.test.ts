import { describe, it } from 'vitest';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';
import { findPerches } from '../../src/track/scene/oasisColony';

describe.runIf(!!process.env.TRACE2)('colony places', () => {
  it('prints', () => {
    const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
    rt.ensureField();
    const def = rt.def.scenery!.oasis!.birds!;
    const ps = findPerches(rt, def).filter((p) => p.cliff === 0 && p.sgn === 1);
    const lines: string[] = [];
    let row = '';
    let last = -1;
    for (const p of ps) {
      if (p.s !== last) {
        if (row) lines.push(row);
        row = `s ${p.s.toFixed(1)}:`;
        last = p.s;
      }
      row += ` ${p.rim ? 'R' : 'L'}${p.up.toFixed(0)}@${p.d.toFixed(0)}`;
    }
    lines.push(row);
    console.info(lines.slice(0, 70).join('\n'));
  });
});
