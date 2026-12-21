/**
 * Numbers for the hero rock of a canyon circuit while it is being designed.
 *   MESA=solstice npx vitest run tests/probes/mesa-probe.test.ts
 */
import { describe, it } from 'vitest';
import { Vector3 } from 'three';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';

const id = process.env.MESA ?? '';

describe.runIf(id !== '')('mesa probe', () => {
  it('reads the places', () => {
    const rt = loadTrackRuntime(id) as TrackRuntimeImpl;
    rt.ensureField();
    const lines: string[] = [];
    const marks = [...rt.plan.marks.entries()].sort((a, b) => a[1] - b[1]);
    lines.push(`length ${rt.length.toFixed(1)} spacing ${rt.spacing} count ${rt.count}`);
    lines.push(marks.map(([k, v]) => `${k}:${v.toFixed(0)}`).join(' '));
    lines.push('tunnel spans ' + JSON.stringify(rt.tunnelSpans));
    const p = new Vector3();
    const frame = (s: number, label: string): void => {
      const i = Math.round(s / rt.spacing) % rt.count;
      lines.push(`${label} s ${s.toFixed(0)}: x ${rt.X[i].toFixed(1)} y ${rt.py[i].toFixed(2)} z ${rt.Z[i].toFixed(1)} T (${rt.HTX[i].toFixed(3)}, ${rt.HTZ[i].toFixed(3)}) L (${rt.HLX[i].toFixed(3)}, ${rt.HLZ[i].toFixed(3)}) wallL ${rt.wallLeft[i].toFixed(2)} wallR ${rt.wallRight[i].toFixed(2)} WL ${rt.L.W[i].toFixed(2)} WR ${rt.R.W[i].toFixed(2)}`);
    };
    const m = (name: string): number => rt.plan.marks.get(name) ?? NaN;
    const cross = (s: number): void => {
      for (const sgn of [1, -1]) {
        let row = sgn > 0 ? '  L' : '  R';
        for (const u of [9, 11, 14, 17, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 32, 34, 36, 38, 40, 44, 48, 55]) {
          rt.pointAt(s, sgn * u, p);
          row += ` ${u}:${rt.heightFast(p.x, p.z).toFixed(1)}`;
        }
        lines.push(row);
      }
    };
    for (const d of [0, 20, 30, 40, 50, 60, 80]) {
      frame(m('Penumbra/e') + d, `Penumbra/e+${d}`);
      cross(m('Penumbra/e') + d);
    }
    // the hairpin
    for (const k of ['Gnomon', 'Gnomon/a', 'Gnomon/m', 'Gnomon/b', 'Gnomon/e']) frame(m(k), k);
    // the ground round the centre of the hairpin
    const cx = 1210;
    const cz = 798;
    for (const r of [0, 4, 8, 12, 14, 16, 18, 20, 24]) {
      let row = `  r ${r}:`;
      for (let a = 0; a < 360; a += 45) row += ` ${rt.heightFast(cx + r * Math.cos((a * Math.PI) / 180), cz + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`;
      lines.push(row);
    }
    // nearest road distance to the centre by sample, and the wall there
    {
      let best = Infinity;
      let bi = 0;
      for (let i = 0; i < rt.count; i++) {
        const d = Math.hypot(rt.X[i] - cx, rt.Z[i] - cz);
        if (d < best) {
          best = d;
          bi = i;
        }
      }
      lines.push(`hairpin: nearest centreline ${best.toFixed(1)} at s ${(bi * rt.spacing).toFixed(0)}, wallR ${rt.wallRight[bi].toFixed(1)} wallL ${rt.wallLeft[bi].toFixed(1)}`);
      // where the road lies round the centre: for each bearing, the distance of the inside barrier
      let row = '  inside barrier by bearing (deg from +x toward +z):';
      for (let a = 0; a < 360; a += 30) {
        let bd = Infinity;
        for (let i = 0; i < rt.count; i++) {
          const bx = rt.X[i] - rt.HLX[i] * rt.wallRight[i];
          const bz = rt.Z[i] - rt.HLZ[i] * rt.wallRight[i];
          const ang = (Math.atan2(bz - cz, bx - cx) * 180) / Math.PI;
          const da = Math.abs(((ang - a + 540) % 360) - 180);
          if (da < 6) bd = Math.min(bd, Math.hypot(bx - cx, bz - cz));
        }
        row += ` ${a}:${bd.toFixed(0)}`;
      }
      lines.push(row);
    }
    // the tunnel
    for (const [s0, s1] of rt.tunnelSpans) {
      for (const d of [-60, -40, -20, -10, 0, 10, 20, 30, 40]) {
        frame(s0 + d, `lower portal ${d}`);
        cross(s0 + d);
      }
      for (const d of [-40, -30, -20, -10, 0, 10, 20, 40, 60, 100, 140]) {
        frame(s1 + d, `upper portal ${d}`);
        cross(s1 + d);
      }
    }
    console.info(lines.join('\n'));
  });
});
