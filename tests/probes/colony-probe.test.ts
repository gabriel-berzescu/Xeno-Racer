/**
 * The jackdaws of Solstice Ring while they are being designed: where they sit, how long they fly, how near the rock they come.
 *   COLONY=1 npx vitest run tests/probes/colony-probe.test.ts
 */
import { describe, it } from 'vitest';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';
import { LOOP_K, ROAD_NEAR, Roster, birdAt, planColony } from '../../src/track/scene/oasisColony';

describe.runIf(!!process.env.COLONY)('colony probe', () => {
  it('prints', () => {
    const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
    rt.ensureField();
    const def = rt.def.scenery!.oasis!.birds!;
    const t0 = performance.now();
    const col = planColony(rt, def, 2, rt.def.scenery!.oasis!.seed ?? 1);
    const lines: string[] = [`planned in ${(performance.now() - t0).toFixed(0)} ms: ${col.perches.length} places, ${col.birds.length} birds, ${col.companies.length} companies, ground ${col.ground.nx} x ${col.ground.nz}`];
    for (let c = 0; c < def.cliffs.length; c++) {
      const ps = col.perches.filter((p) => p.cliff === c);
      lines.push(`cliff ${c}: places ${ps.length} (rim ${ps.filter((p) => p.rim).length}), up ${Math.min(...ps.map((p) => p.up)).toFixed(0)}..${Math.max(...ps.map((p) => p.up)).toFixed(0)}; birds ${col.birds.filter((b) => b.perch.cliff === c).length} (rim ${col.birds.filter((b) => b.perch.cliff === c && b.perch.rim).length})`);
    }
    const o = { x: 0, y: 0, z: 0 };
    const jumps: string[] = [];
    col.birds.forEach((b, i) => {
      if (b.lead !== i) return;
      const row: string[] = [`bird ${i} cliff ${b.perch.cliff}${b.perch.rim ? ' rim' : ''} up ${b.perch.up.toFixed(0)} at ${b.perch.x.toFixed(0)},${b.perch.y.toFixed(0)},${b.perch.z.toFixed(0)}`];
      for (const [name, loop] of [['day', b.day], ['dusk', b.dusk]] as const) {
        let minG = Infinity;
        let minR = Infinity;
        let maxV = 0;
        let px = 0;
        let py = 0;
        let pz = 0;
        let len = 0;
        const DT = 0.1;
        for (let tc = 0; tc <= loop.dur; tc += DT) {
          const a = birdAt(col, b, loop, tc, o);
          if (tc > 0) {
            const v = Math.hypot(o.x - px, o.y - py, o.z - pz) / DT;
            maxV = Math.max(maxV, v);
            if (v > 22 && jumps.length < 40) jumps.push(`    jump bird ${i} ${name} t ${tc.toFixed(1)} at ${o.x.toFixed(0)},${o.y.toFixed(0)},${o.z.toFixed(0)} from y ${py.toFixed(0)} v ${v.toFixed(0)}`);
            len += v * DT;
          }
          px = o.x;
          py = o.y;
          pz = o.z;
          if (a > 0.5) {
            const dh = Math.hypot(o.x - b.perch.x, o.z - b.perch.z);
            if (dh > 8) minG = Math.min(minG, o.y - rt.heightFast(o.x, o.z));
            const k = rt.nearestSample(o.x, o.z);
            if (!rt.tunnelMask[k] && Math.hypot(rt.X[k] - o.x, rt.Z[k] - o.z) < ROAD_NEAR) minR = Math.min(minR, o.y - rt.Y[k]);
          }
        }
        const e = loop.pts;
        const endGap = Math.hypot(e[(LOOP_K - 4) * 4] - b.perch.x, e[(LOOP_K - 4) * 4 + 1] - b.perch.y, e[(LOOP_K - 4) * 4 + 2] - b.perch.z);
        row.push(`${name} ${loop.dur.toFixed(0)}s ${len.toFixed(0)}m vmax ${maxV.toFixed(1)} ground ${minG.toFixed(1)} road ${minR.toFixed(1)} pushed ${loop.pushed} end ${endGap.toFixed(1)}`);
      }
      lines.push(row.join(' | '));
    });
    lines.push(...jumps);
    for (const [name, dark] of [['noon', 0], ['golden', 0.05], ['dusk', 0.6], ['night', 1]] as const) {
      const ro = new Roster(col, 0, dark, 0);
      const outs: number[] = [];
      for (let t = 0; t < 1200; t += 1) {
        ro.step(t, dark, 0);
        if (t % 60 === 0) outs.push(ro.out(t));
      }
      lines.push(`${name}: out of ${col.birds.length}: ${outs.join(' ')}`);
    }
    console.info(lines.join('\n'));
  });
});
