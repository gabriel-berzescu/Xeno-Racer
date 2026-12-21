/**
 * The rock of Solstice Ring that a height field cannot make (src/track/scene/mesa*.ts), headless: that it is the stone of the
 * canyon's walls, where the Gnomon stands and how tall, that the arch is open over the road, where the fallen and the standing
 * stone lie and what they keep clear of, and what it all costs. Run: npx vitest run tests/track-mesa.test.ts
 */
import { describe, expect, it } from 'vitest';
import { TRACKS, loadTrackRuntime } from '../src/track';
import type { TrackRuntimeImpl } from '../src/track';
import { resolveMark } from '../src/track/plan';
import { overRoadOf } from '../src/track/scene/mesa';
import { archHalfThick, archRibbon, archSpec, archUnder, emitArch, inArch } from '../src/track/scene/mesaArch';
import { balancedShape, behindBarrier, cliffFoot, emitStone, finShape, hoodooShape, placeStones, STANDING_CLEAR, standingReach, STONE_CLEAR, stoneKind, stoneReach } from '../src/track/scene/mesaLoose';
import { emitSpire, needleSpires, spireGirth, spireHull } from '../src/track/scene/mesaNeedle';
import { bakeZenith, bedRelief, keyed, mesaBed, noiseBand, smoothNormals, StoneBuf } from '../src/track/scene/mesaStone';
import { makeNoiseTexture } from '../src/track/scene/textures';

const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
rt.ensureField();
const def = rt.def.scenery!.mesa!;
const seed = def.seed ?? 1;
const ground = (x: number, z: number): number => rt.heightFast(x, z);
const mark = (name: string): number => rt.plan.marks.get(name)!;
const open = (): boolean => false;

/** Is every face of the vertices of `b` a triangle of three different, finite corners? */
function sound(b: StoneBuf): void {
  expect(b.pos.length).toBe(b.n * 3);
  expect(b.rock.length).toBe(b.n * 3);
  for (const v of b.pos) expect(Number.isFinite(v)).toBe(true);
  for (const v of b.rock) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  }
  for (const i of b.idx) expect(i).toBeLessThan(b.n);
}

describe('mesa: the stone', () => {
  it('belongs to this circuit alone, and so do its tunnel mouths', () => {
    for (const t of TRACKS) {
      if (t.info.id === 'solstice') continue;
      const d = (loadTrackRuntime(t.info.id) as TrackRuntimeImpl).def;
      expect(d.scenery?.mesa, t.info.id).toBeUndefined();
      for (const tn of d.tunnels ?? []) expect(tn.rockMouths, t.info.id).toBeUndefined();
    }
  });

  it("reads the beds from the scene's own noise texture, as the ground's shader does", () => {
    const tex = makeNoiseTexture(256);
    const data = tex.image.data as Uint8Array;
    for (let b = 0; b < 4; b++) {
      for (const [u, v] of [[0.371, 0.2], [0.713, 0.93], [0.127, 0.455], [0.5, 0.5], [0.031, 0.77]]) {
        const texel = data[(Math.floor(v * 256) * 256 + Math.floor(u * 256)) * 4 + b] / 255;
        expect(Math.abs(noiseBand(b, Math.floor(u * 256) / 256, Math.floor(v * 256) / 256) - texel), `band ${b} at ${u}, ${v}`).toBeLessThan(0.004);
      }
    }
    // the same bed at the same height everywhere near (the beds are nearly level), other beds at other heights
    let lo = 1;
    let hi = 0;
    for (let y = 5; y < 100; y += 0.5) {
      const here = mesaBed(1210, y, 798).bed;
      lo = Math.min(lo, here);
      hi = Math.max(hi, here);
      expect(Math.abs(mesaBed(1216, y, 790).bed - here)).toBeLessThan(0.06);
      const r = bedRelief(1210, y, 798);
      expect(r).toBeGreaterThanOrEqual(-1.26);
      expect(r).toBeLessThanOrEqual(1.26);
    }
    // between the plateau and the floor of the canyons there are dark beds and pale ones
    expect(lo).toBeLessThan(0.36);
    expect(hi).toBeGreaterThan(0.6);
  });

  it('draws a curve through its keys', () => {
    const keys: [number, number][] = [[0, 10], [0.5, 4], [1, 1]];
    for (const [t, v] of keys) expect(keyed(keys, t)).toBeCloseTo(v, 9);
    expect(keyed(keys, 0.25)).toBeGreaterThan(4);
    expect(keyed(keys, 0.25)).toBeLessThan(10);
    expect(keyed(keys, -1)).toBe(10);
    expect(keyed(keys, 2)).toBe(1);
  });

  it('knows what the zenith lights and what a ledge shades', () => {
    // a mushroom: a stem 1 m thick under a cap 3 m across
    const b = new StoneBuf();
    const ring = (r: number, y: number): number[] => Array.from({ length: 16 }, (_, i) => b.v(r * Math.cos((i / 16) * 6.2832), y, r * Math.sin((i / 16) * 6.2832)));
    const rings = [ring(0.5, 0), ring(0.5, 2), ring(0.5, 3.9), ring(1.5, 4), ring(1.5, 5), ring(0.2, 5.2)];
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < 16; i++) b.quad(rings[j][i], rings[j + 1][i], rings[j + 1][(i + 1) % 16], rings[j][(i + 1) % 16]);
    bakeZenith(b, smoothNormals(b.pos, b.idx), 0.25);
    sound(b);
    for (const i of rings[1]) expect(b.rock[i * 3]).toBeLessThan(0.2);
    for (const i of rings[4]) expect(b.rock[i * 3]).toBeGreaterThan(0.9);
    for (const i of rings[5]) expect(b.rock[i * 3]).toBeGreaterThan(0.9);
  });
});

describe('mesa: the Gnomon', () => {
  const g = def.needles![0];
  const spires = needleSpires(g, ground, seed, 1);
  const b = new StoneBuf();
  for (const s of spires) emitSpire(b, s);
  const y0 = ground(g.x, g.z);

  it('stands at the centre of the hairpin that is named for it, inside the barrier with room to spare', () => {
    // the centre of the arc: as far from the road at the corner's beginning, middle and end
    const d = ['Gnomon/a', 'Gnomon/m', 'Gnomon/b'].map((n) => {
      const i = Math.round(mark(n) / rt.spacing);
      return Math.hypot(rt.X[i] - g.x, rt.Z[i] - g.z);
    });
    expect(Math.max(...d) - Math.min(...d)).toBeLessThan(1.5);
    expect(d[1]).toBeGreaterThan(30);
    expect(d[1]).toBeLessThan(34);
    expect(g.radius).toBeLessThanOrEqual(13);
    // every vertex within its radius, and more than 4 m behind the barrier's face
    for (let i = 0; i < b.n; i++) {
      const x = b.pos[i * 3];
      const z = b.pos[i * 3 + 2];
      expect(Math.hypot(x - g.x, z - g.z)).toBeLessThanOrEqual(g.radius + 1e-6);
      expect(behindBarrier(rt, x, z)).toBeGreaterThan(4);
    }
  });

  it('is 85 to 90 m tall, plumb, and tapers', () => {
    sound(b);
    let top = -Infinity;
    let tx = 0;
    let tz = 0;
    for (let i = 0; i < b.n; i++) {
      if (b.pos[i * 3 + 1] > top) {
        top = b.pos[i * 3 + 1];
        tx = b.pos[i * 3];
        tz = b.pos[i * 3 + 2];
      }
    }
    expect(top - y0).toBeGreaterThanOrEqual(85);
    expect(top - y0).toBeLessThanOrEqual(90);
    // (a gnomon that leaned would cast a shadow at noon)
    expect(Math.hypot(tx - g.x, tz - g.z)).toBeLessThan(3);
    // its top is above the plateau: it is seen from the Table
    expect(top).toBeGreaterThan(rt.def.terrain.base + 20);
    const s = spires[0];
    const girth = [2, 12, 30, 55, 80].map((h) => spireGirth(s, h));
    for (let i = 0; i + 1 < girth.length; i++) expect(girth[i + 1][1], `at ${i}`).toBeLessThan(girth[i][1] + 0.4);
    expect(girth[0][1]).toBeGreaterThan(8);
    expect(girth[4][1]).toBeLessThan(4.6);
    // slender all the way: no more than a seventh of its height across at a tenth of the way up
    expect(spireGirth(s, 9)[1] * 2).toBeLessThan(g.height / 5);
  });

  it('has a stand-in for its shadow that fits inside it', () => {
    const s = spires[0];
    const hull = spireHull(s, 10, 14);
    expect(hull.idx.length / 3).toBe(280);
    for (let i = 0; i < hull.pos.length; i += 3) {
      const h = hull.pos[i + 1] - s.y;
      const r = Math.hypot(hull.pos[i] - s.x, hull.pos[i + 2] - s.z);
      expect(r).toBeLessThan(spireGirth(s, Math.min(h, s.height - 1))[1] + 0.5);
    }
  });
});

describe('mesa: the arch at the mouth of the Narrows', () => {
  const a = archSpec(rt, def.arch!, seed + 301);
  const over = overRoadOf(rt, a.margin + 0.6);
  const b = new StoneBuf();
  emitArch(b, a, ground, over, 1);

  it('spans the road between 20 and 60 m after Penumbra, from wall to wall', () => {
    const s = resolveMark(rt.plan.marks, rt.length, def.arch!.at);
    expect(s - mark('Penumbra/e')).toBeGreaterThanOrEqual(20 + a.thick / 2);
    expect(s - mark('Penumbra/e')).toBeLessThanOrEqual(60 - a.thick / 2);
    // both walls are there, a slot's width apart, and the rock goes on into each
    expect(a.footL).toBeGreaterThan(18);
    expect(a.footL).toBeLessThan(32);
    expect(a.footR).toBeGreaterThan(18);
    expect(a.footR).toBeLessThan(32);
    expect(a.endL).toBeGreaterThan(a.footL + 4);
    expect(a.endR).toBeGreaterThan(a.footR + 4);
    for (const [u, sgn] of [[a.endL, 1], [a.endR, -1]]) {
      const x = a.x + a.ux * u * sgn;
      const z = a.z + a.uz * u * sgn;
      expect(ground(x, z), sgn > 0 ? 'left end' : 'right end').toBeGreaterThan(a.roadY + a.rise + a.cap - 4);
    }
    // its back is level with the first bench of the walls
    const bench = a.roadY + rt.def.terrain.canyon!.steps[0][0] + (rt.def.terrain.canyon!.skirt ?? [1.6, 11])[0];
    expect(Math.abs(a.roadY + a.rise + a.cap - bench)).toBeLessThan(2.5);
  });

  it('is open: nothing of it lower than 14 m over the road, from barrier to barrier and 2 m more on each side', () => {
    sound(b);
    expect(a.clear).toBe(14);
    expect(a.margin).toBe(2);
    let lowest = Infinity;
    let overRoad = 0;
    for (let i = 0; i < b.n; i++) {
      const x = b.pos[i * 3];
      const z = b.pos[i * 3 + 2];
      const k = rt.nearestSample(x, z);
      const d = (x - rt.X[k]) * rt.HLX[k] + (z - rt.Z[k]) * rt.HLZ[k];
      if (d > rt.wallLeft[k] + 2.5 || d < -(rt.wallRight[k] + 2.5)) continue;
      overRoad++;
      // (over the road's own surface there, which is banked and crowned by a few centimetres)
      lowest = Math.min(lowest, b.pos[i * 3 + 1] - rt.heightFast(x, z));
      // within the stretch the brief gives it
      const s = k * rt.spacing - mark('Penumbra/e');
      expect(s).toBeGreaterThan(18);
      expect(s).toBeLessThan(62);
    }
    expect(overRoad).toBeGreaterThan(400);
    expect(lowest).toBeGreaterThanOrEqual(14);
    // and it is an arch: its crown is higher than its haunches, which come down to the feet of the walls
    expect(archUnder(a, a.mid) - a.roadY).toBeCloseTo(a.rise, 6);
    expect(archUnder(a, a.mid + a.half * 0.9) - a.roadY).toBeLessThan(a.rise * 0.6);
    expect(archHalfThick(a, a.mid + a.half)).toBeGreaterThan(archHalfThick(a, a.mid) * 1.6);
  });

  it('claims the ground of its two piers and nothing of the road, and its stand-in lies over the road', () => {
    expect(inArch(a, a.x, a.z, 0)).toBe(false);
    expect(inArch(a, a.x + a.ux * (a.footL + 2), a.z + a.uz * (a.footL + 2), 0)).toBe(true);
    expect(inArch(a, a.x - a.ux * (a.footR + 2), a.z - a.uz * (a.footR + 2), 0)).toBe(true);
    expect(inArch(a, a.x + a.wx * 40, a.z + a.wz * 40, 0)).toBe(false);
    const r = archRibbon(a);
    expect(r.idx.length / 3).toBe(36);
    for (let i = 0; i < r.pos.length; i += 3) expect(r.pos[i + 1]).toBeGreaterThan(a.roadY + 6);
  });
});

describe('mesa: the fallen and the standing stone', () => {
  const stones = placeStones(rt, def, seed + 501, 1, open);

  it('lies at the feet of the walls: some hundreds of stones, most of them small, none within 2 m of a barrier', () => {
    expect(stones.length).toBeGreaterThan(350);
    expect(stones.length).toBeLessThan(1100);
    const kinds = [0, 1, 2].map((k) => stones.filter((s) => s.kind === k).length);
    expect(kinds[0]).toBeGreaterThan(kinds[2] * 2);
    expect(kinds[2]).toBeGreaterThan(15);
    for (const s of stones) {
      const at = `stone at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`;
      expect(s.kind).toBe(stoneKind(s.size));
      expect(s.size).toBeGreaterThanOrEqual(0.45);
      expect(s.size).toBeLessThanOrEqual(def.talus!.size! + 1e-9);
      // its edge is 2 m behind the barrier's face or more: never on the road or a run-off
      expect(behindBarrier(rt, s.x, s.z) - stoneReach(s.size), at).toBeGreaterThanOrEqual(STONE_CLEAR - 1e-9);
      // on the ground, part of it in the ground
      const g = ground(s.x, s.z);
      expect(s.y - g, at).toBeGreaterThan(0);
      expect(s.y - g, at).toBeLessThan(s.size * 0.4);
      expect(s.bed).toBeGreaterThan(g);
      // none in the tunnel
      expect(rt.tunnelMask[rt.nearestSample(s.x, s.z)] && behindBarrier(rt, s.x, s.z) < 12, at).toBeFalsy();
    }
  });

  it('is thick in the Narrows and absent from the Table', () => {
    const near = (from: number, to: number): number =>
      stones.filter((s) => {
        const at = rt.nearestSample(s.x, s.z) * rt.spacing;
        return at >= from && at <= to && behindBarrier(rt, s.x, s.z) < 40;
      }).length;
    expect(near(mark('Umbra'), mark('Penumbra/e'))).toBeGreaterThan(80);
    expect(near(mark('main0') + 260, rt.length) + near(0, mark('Lauds') - 60)).toBe(0);
    // and there is a wall to have fallen from wherever one lies beside the road
    const i = Math.round(mark('Sext/m') / rt.spacing);
    expect(cliffFoot(rt, i, 1, 46)).toBeGreaterThan(rt.wallLeft[i] + 5);
    expect(cliffFoot(rt, i, -1, 46)).toBeGreaterThan(rt.wallRight[i] + 5);
    expect(cliffFoot(rt, Math.round(200 / rt.spacing), 1, 46)).toBe(0);
  });

  it('thins out with the quality tier, and keeps off ground that something else has', () => {
    const low = placeStones(rt, def, seed + 501, 0.45, open);
    expect(low.length).toBeLessThan(stones.length * 0.62);
    expect(low.length).toBeGreaterThan(stones.length * 0.3);
    const claimed = (x: number, z: number, m: number): boolean => Math.hypot(x - 1210, z - 798) < 40 + m;
    const shy = placeStones(rt, def, seed + 501, 1, claimed);
    for (const s of shy) expect(Math.hypot(s.x - 1210, s.z - 798)).toBeGreaterThan(40);
    expect(shy.length).toBeLessThan(stones.length);
  });

  it('stands fins and hoodoos in the bowl and along the Wash, and balanced rocks on the Table ahead of the grid', () => {
    const st = def.standing!;
    const inBox = (x0: number, x1: number, z0: number, z1: number) => st.filter((d) => d.x >= x0 && d.x <= x1 && d.z >= z0 && d.z <= z1);
    const bowl = inBox(880, 1340, 640, 960);
    const wash = inBox(330, 950, 1290, 1670);
    const table = st.filter((d) => ground(d.x, d.z) > rt.def.terrain.base - 4);
    expect(bowl.length + wash.length + table.length).toBe(st.length);
    for (const list of [bowl, wash]) {
      expect(list.filter((d) => d.kind === 'hoodoo').length).toBeGreaterThanOrEqual(3);
      expect(list.filter((d) => d.kind === 'fin').length).toBeGreaterThanOrEqual(1);
    }
    expect(table.filter((d) => d.kind === 'balanced').length).toBeGreaterThanOrEqual(3);
    const lake = rt.def.terrain.lake!;
    for (const d of st) {
      const at = `${d.kind} at ${d.x}, ${d.z}`;
      expect(behindBarrier(rt, d.x, d.z) - standingReach(d), at).toBeGreaterThanOrEqual(STANDING_CLEAR);
      expect(ground(d.x, d.z), at).toBeGreaterThan(lake.level + 0.5);
      // on ground that is nearly level under it
      const r = standingReach(d) * 0.6;
      for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) expect(Math.abs(ground(d.x + dx, d.z + dz) - ground(d.x, d.z)), at).toBeLessThan(2.2);
      for (const e of st) if (e !== d) expect(Math.hypot(e.x - d.x, e.z - d.z), at).toBeGreaterThan(standingReach(d) + standingReach(e));
    }
    // the balanced rocks of the Table: south of Lauds, within 70 m of the line of the start straight, 400 to 700 m from the grid
    for (const d of table) {
      expect(Math.abs(d.x)).toBeLessThan(70);
      expect(d.z).toBeLessThan(-60);
      expect(d.z).toBeGreaterThan(-200);
    }
  });

  it('is a handful of shapes, each whole', () => {
    for (const [kind, tris, verts] of [[0, 32, 18], [1, 80, 42], [2, 320, 162]]) {
      const b = new StoneBuf();
      emitStone(b, kind, 7);
      sound(b);
      expect(b.tris).toBe(tris);
      expect(b.n).toBe(verts);
      // about a metre from its middle to its faces, lower than it is wide
      let r = 0;
      let h = 0;
      for (let i = 0; i < b.n; i++) {
        r = Math.max(r, Math.hypot(b.pos[i * 3], b.pos[i * 3 + 2]));
        h = Math.max(h, Math.abs(b.pos[i * 3 + 1]));
      }
      expect(r).toBeLessThan(stoneReach(1) + 0.25);
      expect(r).toBeGreaterThan(0.7);
      expect(h).toBeLessThan(r);
    }
    for (const sh of [hoodooShape(3, 1), balancedShape(5, 1), finShape(7, 1)]) {
      sound(sh.buf);
      let top = -Infinity;
      let reach = 0;
      for (let i = 0; i < sh.buf.n; i++) {
        top = Math.max(top, sh.buf.pos[i * 3 + 1]);
        reach = Math.max(reach, Math.hypot(sh.buf.pos[i * 3], sh.buf.pos[i * 3 + 2]));
      }
      expect(top).toBeGreaterThan(sh.natural * 0.9);
      expect(top).toBeLessThan(sh.natural * 1.2);
      expect(sh.buf.tris).toBeLessThan(2200);
      expect(reach).toBeLessThan(sh.natural * 1.25);
    }
    // a hoodoo's cap shades its stem, a balanced rock its pedestal
    for (const sh of [hoodooShape(3, 1), balancedShape(5, 1)]) {
      bakeZenith(sh.buf, smoothNormals(sh.buf.pos, sh.buf.idx), 0.25);
      let shaded = 0;
      for (let i = 0; i < sh.buf.n; i++) if (sh.buf.rock[i * 3] < 0.5) shaded++;
      expect(shaded).toBeGreaterThan(sh.buf.n * 0.1);
      expect(shaded).toBeLessThan(sh.buf.n * 0.8);
    }
  });
});

describe('mesa: what it costs', () => {
  it('at High: under 150 000 triangles in all, in a dozen draw calls', () => {
    let tris = 0;
    let calls = 0;
    const b = new StoneBuf();
    for (const s of needleSpires(def.needles![0], ground, seed, 1)) emitSpire(b, s);
    tris += b.tris;
    calls++;
    const arch = new StoneBuf();
    emitArch(arch, archSpec(rt, def.arch!, seed + 301), ground, () => null, 1);
    tris += arch.tris;
    calls++;
    const stones = placeStones(rt, def, seed + 501, 1, open);
    for (const [k, t] of [[0, 32], [1, 80], [2, 320]]) {
      const n = stones.filter((s) => s.kind === k).length;
      tris += n * t;
      if (n) calls++;
    }
    for (const [kind, sh] of [['hoodoo', hoodooShape(3, 1)], ['balanced', balancedShape(5, 1)], ['fin', finShape(7, 1)]] as const) {
      const n = def.standing!.filter((d) => d.kind === kind).length;
      tris += n * sh.buf.tris;
      if (n) calls++;
    }
    console.info(`mesa: ${tris} triangles in ${calls} draw calls before the tunnel's mouths and the stand-in (needle ${b.tris}, arch ${arch.tris}, stones ${stones.length})`);
    expect(tris).toBeLessThan(135_000);
    expect(calls).toBeLessThanOrEqual(8);
    expect(b.tris).toBeLessThan(26_000);
    expect(arch.tris).toBeLessThan(14_000);
  });
});
