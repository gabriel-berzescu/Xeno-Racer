import { writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { ALICE_BOARD as B } from '../../src/track/defs/alice';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track';

describe.runIf(process.env.TWINE_PROBE === '1')('twine probe', () => {
  it('prints', () => {
    const rt = loadTrackRuntime('alice') as TrackRuntimeImpl;
    rt.ensureField();
    const out: string[] = [];
    for (let s = 3740; s < 4600; s += 20) {
      const i = Math.round(s / rt.spacing);
      const x = rt.X[i], z = rt.Z[i];
      out.push(`s ${s} x ${x.toFixed(0)} z ${z.toFixed(0)} y ${rt.py[i].toFixed(1)} u ${(x * B.ux + z * B.uz).toFixed(0)} v ${(x * B.vx + z * B.vz).toFixed(0)} wallL ${rt.L.wall[i].toFixed(1)} wallR ${rt.R.wall[i].toFixed(1)} left ${rt.HLX[i].toFixed(2)},${rt.HLZ[i].toFixed(2)} hd ${(Math.atan2(rt.HTX[i], rt.HTZ[i]) * 57.3).toFixed(0)}`);
    }
    out.push('heights (rows v 560..900, cols u 1080..1720)');
    for (let v = 540; v <= 920; v += 40) {
      let r = `v ${v}: `;
      for (let u = 1080; u <= 1720; u += 40) {
        const x = u * B.ux + v * B.vx, z = u * B.uz + v * B.vz;
        r += rt.heightFast(x, z).toFixed(0).padStart(4);
      }
      out.push(r);
    }
    writeFileSync('.cache/twine-probe.txt', out.join('\n') + '\n');
  });
});
