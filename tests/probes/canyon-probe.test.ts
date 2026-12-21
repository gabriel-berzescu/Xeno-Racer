/**
 * Numbers of a canyon circuit's ground while it is being designed: is the height finite everywhere, and how the ground goes across
 * the road at a few places.
 *   CANYON=solstice npx vitest run tests/probes/canyon-probe.test.ts
 *   CANYON=solstice AT=700,1500 npx vitest run tests/probes/canyon-probe.test.ts     (cross-sections at those s)
 */
import { describe, it } from 'vitest';
import { Vector3 } from 'three';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';

const id = process.env.CANYON ?? '';

describe.runIf(id !== '')('canyon probe', () => {
  it('reads the ground', () => {
    const rt = loadTrackRuntime(id) as TrackRuntimeImpl;
    rt.ensureField();
    const b = rt.bounds;
    let bad = 0;
    let lo = Infinity;
    let hi = -Infinity;
    const where: string[] = [];
    for (let z = b.minZ - 600; z < b.maxZ + 600; z += 3) {
      for (let x = b.minX - 600; x < b.maxX + 600; x += 3) {
        const h = rt.heightFast(x, z);
        if (!Number.isFinite(h)) {
          bad++;
          if (where.length < 8) where.push(`${x.toFixed(0)},${z.toFixed(0)}`);
        } else {
          if (h < lo) lo = h;
          if (h > hi) hi = h;
        }
      }
    }
    const lines = [`heights ${lo.toFixed(1)} .. ${hi.toFixed(1)}, not finite: ${bad} ${where.join(' ')}`];
    const p = new Vector3();
    const at = (process.env.AT ?? '').split(',').filter(Boolean).map(Number);
    for (const s of at) {
      const i = Math.floor(s / rt.spacing) % rt.count;
      rt.pointAt(s, 0, p);
      lines.push(`s ${s}: road y ${rt.py[i].toFixed(1)} at x ${p.x.toFixed(0)} z ${p.z.toFixed(0)}, walls L ${rt.wallLeft[i].toFixed(1)} R ${rt.wallRight[i].toFixed(1)}`);
      for (const sgn of [1, -1]) {
        let row = sgn > 0 ? '  L' : '  R';
        for (const u of [8, 12, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 50, 60, 80, 120]) {
          rt.pointAt(s, sgn * u, p);
          row += ` ${u}:${rt.heightFast(p.x, p.z).toFixed(1)}`;
        }
        lines.push(row);
      }
    }
    // where the cliff's foot comes nearer the barrier than the road's own strips of ground reach (wall + xfade + 5 m)
    const need = (rt.def.terrain.xfade ?? 5.5) + 5 + 1;
    let run = '';
    for (let sx = 0; sx < rt.length; sx += 10) {
      const i = Math.floor(sx / rt.spacing) % rt.count;
      if (rt.tunnelMask[i]) continue;
      for (const sgn of [1, -1]) {
        const wall = sgn > 0 ? rt.wallLeft[i] : rt.wallRight[i];
        let foot = 200;
        for (let u = wall; u < wall + need + 1; u += 0.5) {
          rt.pointAt(sx, sgn * u, p);
          if (rt.heightFast(p.x, p.z) > rt.py[i] + 3.2 + 0.2 * (u - wall)) {
            foot = u;
            break;
          }
        }
        if (foot - wall < need) run += ` ${sx}${sgn > 0 ? 'L' : 'R'}(${wall.toFixed(0)}+${(foot - wall).toFixed(1)})`;
      }
    }
    lines.push('cliff too near the barrier at:' + (run || ' nowhere'));
    console.info(lines.join('\n'));
  });
});
