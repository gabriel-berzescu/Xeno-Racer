/**
 * Numbers of Solstice Ring for the oasis (the birds, the shade, the tunnel's sky) while it is being designed.
 *   OASIS=1 npx vitest run tests/probes/oasis-probe.test.ts
 */
import { describe, it } from 'vitest';
import { Vector3 } from 'three';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';
import { resolveMark } from '../../src/track/plan';

describe.runIf(!!process.env.OASIS)('oasis probe', () => {
  it('prints', () => {
    const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
    rt.ensureField();
    const p = new Vector3();
    const lines: string[] = [];
    const mk = (m: string, o = 0): number => resolveMark(rt.plan.marks, rt.length, o ? [m, o] : m);
    lines.push(`length ${rt.length.toFixed(1)} spacing ${rt.spacing} count ${rt.count}`);
    for (const m of ['main0', 'main', 'Lauds', 'Lauds/e', 'Prime', 'Terce', 'Terce/e', 'Umbra', 'Sext', 'Penumbra', 'Penumbra/e', 'None', 'None/e', 'S7', 'Gnomon', 'Gnomon/m', 'Gnomon/e', 'Vespers', 'Dial', 'S10', 'Compline', 'Compline/e', 'S11', 'Vigil', 'Vigil/e']) {
      const s = mk(m);
      rt.pointAt(s, 0, p);
      const i = Math.floor(s / rt.spacing) % rt.count;
      lines.push(`${m.padEnd(11)} s ${s.toFixed(0).padStart(5)}  x ${p.x.toFixed(0).padStart(5)} y ${p.y.toFixed(1).padStart(5)} z ${p.z.toFixed(0).padStart(5)}  wallL ${rt.L.wall[i].toFixed(1)} wallR ${rt.R.wall[i].toFixed(1)} WL ${rt.L.W[i].toFixed(1)} tan ${rt.HTX[i].toFixed(2)},${rt.HTZ[i].toFixed(2)} left ${rt.HLX[i].toFixed(2)},${rt.HLZ[i].toFixed(2)}`);
    }
    lines.push('tunnel spans ' + JSON.stringify(rt.tunnelSpans));
    for (const [a, b] of rt.tunnelSpans) {
      for (let s = a; s <= b + 0.1; s += (b - a) / 8) {
        rt.pointAt(s, 0, p);
        const i = Math.floor(s / rt.spacing) % rt.count;
        lines.push(`  tunnel s ${s.toFixed(0)} x ${p.x.toFixed(1)} y ${p.y.toFixed(1)} z ${p.z.toFixed(1)} wallL ${rt.L.wall[i].toFixed(2)} wallR ${rt.R.wall[i].toFixed(2)}`);
      }
    }
    // cross-sections: the ground from the road outward, both sides
    const at = (process.env.AT ?? '').split(',').filter(Boolean).map(Number);
    for (const s of at) {
      rt.pointAt(s, 0, p);
      lines.push(`s ${s}: road y ${p.y.toFixed(1)} at x ${p.x.toFixed(0)} z ${p.z.toFixed(0)}`);
      for (const sgn of [1, -1]) {
        let row = sgn > 0 ? '  L' : '  R';
        for (let u = 10; u <= 260; u += 5) {
          rt.pointAt(s, sgn * u, p);
          row += ` ${u}:${rt.heightFast(p.x, p.z).toFixed(0)}`;
        }
        lines.push(row);
      }
    }
    console.info(lines.join('\n'));
  });
});
