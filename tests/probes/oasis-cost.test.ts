/**
 * What the oasis of Solstice Ring holds, at each quality: OASIS_COST=1 npx vitest run tests/probes/oasis-cost.test.ts
 */
import { describe, it } from 'vitest';
import { loadTrackRuntime } from '../../src/track';
import type { TrackRuntimeImpl } from '../../src/track/runtime';
import type { Ctx } from '../../src/track/scene/ctx';
import { buildOasis } from '../../src/track/scene/oasis';

describe.runIf(!!process.env.OASIS_COST)('oasis cost', () => {
  it('prints', () => {
    const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
    rt.ensureField();
    const lines: string[] = [];
    for (const tier of [0, 1, 2]) {
      const ctx = { rt, q: { tier }, env: { darkness: 0.05, rain: 0, wetness: 0 }, disposables: [], updaters: [], envListeners: [], reserved: [], viewReserved: [] } as unknown as Ctx;
      const t0 = performance.now();
      const group = buildOasis(ctx)!;
      lines.push(`tier ${tier}: ${JSON.stringify(group.userData.xrOasis)} built in ${(performance.now() - t0).toFixed(0)} ms`);
    }
    console.info(lines.join('\n'));
  });
});
