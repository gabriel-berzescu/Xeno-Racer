/**
 * The Twine, the wood of Alice Ring (src/track/scene/twine*.ts), headless: where its trees may stand, that every one of them is wound
 * with the same hand (and so are the arches, the limbs, the flowers and the snails), that there is light between the trunks, that the
 * stand-in casters cast where the trees would, and what it all costs. Run: npx vitest run tests/track-twine.test.ts
 */
import { describe, expect, it } from 'vitest';
import { TRACKS, loadTrackRuntime } from '../src/track';
import type { TrackRuntimeImpl } from '../src/track';
import { ALICE_BOARD } from '../src/track/defs/alice';
import { lampMasts, roadSide, type Blocked } from '../src/track/scene/giantsPlace';
import { PROXY_HEIGHT, slideToSun } from '../src/track/scene/giantsShade';
import { twineBarkPixels } from '../src/track/scene/twineMat';
import { Land, planBrooks } from '../src/track/scene/countryPlan';
import { cameraViews, COIL, placeFloor, placeTwins, twineInside } from '../src/track/scene/twinePlace';
import { HAND, NO_PROBE, TwineShade, TwinShape } from '../src/track/scene/twineShade';
import { emitArch, emitCarpet, emitSnail, emitTuft, emitTwin, PROBE_FROM, TILE, TILES, TWINE_LODS, TwineBuf } from '../src/track/scene/twineTree';

const rt = loadTrackRuntime('alice') as TrackRuntimeImpl;
rt.ensureField();
const def = rt.def.scenery!.twine!;
const open: Blocked = { ground: () => false, view: () => false };
const { twins, arches } = placeTwins(rt, def, open);
const floor = placeFloor(rt, def, twins, open);
const old = twins.filter((t) => t.kind !== 'young');
const mark = (name: string): number => rt.plan.marks.get(name)!;
const lodOf = (road: number): number => (road < 40 ? 0 : road < 78 ? 1 : 2);

/** The hand of a chain of points: the sum of the triple products of its steps, positive where it is a right-handed screw. */
function hand(p: number[][]): number {
  let sum = 0;
  const d = p.slice(1).map((q, i) => q.map((v, k) => v - p[i][k]));
  for (let i = 0; i + 2 < d.length; i++) {
    const [a, b, c] = [d[i], d[i + 1], d[i + 2]];
    sum += (a[1] * b[2] - a[2] * b[1]) * c[0] + (a[2] * b[0] - a[0] * b[2]) * c[1] + (a[0] * b[1] - a[1] * b[0]) * c[2];
  }
  return sum;
}

describe('the Twine: where it stands', () => {
  it('belongs to this circuit alone', () => {
    for (const t of TRACKS) {
      if (t.info.id === 'alice') continue;
      expect((loadTrackRuntime(t.info.id) as TrackRuntimeImpl).def.scenery?.twine, t.info.id).toBeUndefined();
    }
  });

  it('keeps to the lines of the board: its near side is the line between two files, and its frame is the board\'s', () => {
    const a = def.area;
    expect(a.ux * a.vx + a.uz * a.vz).toBeCloseTo(0, 9);
    expect(((a.u0 - ALICE_BOARD.u0) / ALICE_BOARD.square) % 1).toBeCloseTo(0, 9);
    for (const t of twins) expect(twineInside(def, t.x, t.z), `tree at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`).toBeGreaterThanOrEqual(0);
    expect(def.floor.length).toBeLessThanOrEqual(8);
  });

  it('closes over the road from before Queen to the end of Waking, and leaves the Knight and the start straight open', () => {
    const inside = (s: number): boolean => {
      const i = Math.round(s / rt.spacing) % rt.count;
      return twineInside(def, rt.X[i], rt.Z[i]) > 0;
    };
    for (let s = mark('Queen'); s < mark('Waking/e'); s += 5) expect(inside(s), `s ${s.toFixed(0)}`).toBe(true);
    for (let s = mark('Knight'); s < mark('Knight/b'); s += 5) expect(inside(s)).toBe(false);
    for (let s = mark('Waking/e') + 60; s < rt.length; s += 5) expect(inside(s)).toBe(false);
  });

  it('is a hundred trees and more, 84 to 116 m tall, each trunk 3.9 to 5.6 m through, all behind the barriers and off the masts', () => {
    expect(old.length).toBeGreaterThan(110);
    expect(old.length).toBeLessThan(200);
    const masts = lampMasts(rt);
    for (const t of twins) {
      const at = `${t.kind} at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`;
      expect(t.back - t.root, at).toBeGreaterThan(0.9);
      for (let i = 0; i < masts.length; i += 2) expect(Math.hypot(t.x - masts[i], t.z - masts[i + 1]), at).toBeGreaterThan(t.root + 0.5);
      if (t.kind === 'young') {
        expect(t.h, at).toBeLessThan(25);
        continue;
      }
      expect(t.h, at).toBeGreaterThanOrEqual(84);
      expect(t.h, at).toBeLessThanOrEqual(116);
      expect(t.r * 2, at).toBeGreaterThanOrEqual(3.9);
      expect(t.r * 2, at).toBeLessThanOrEqual(5.6);
    }
    for (let i = 0; i < twins.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(twins[i].x - twins[j].x, twins[i].z - twins[j].z)).toBeGreaterThan(twins[i].root + twins[j].root);
  });

  it('holds an arch over the road at each of the marks it was given, clear of the lamps and the cars', () => {
    expect(arches.length).toBe(def.arches!.length);
    for (const a of arches) {
      expect(a.a.y + a.ha - a.y).toBeGreaterThan(20);
      expect(a.b.y + a.hb - a.y).toBeGreaterThan(20);
      // across the road: a tree on either side of it, neither far along it from the other
      const i = rt.nearestSample(a.a.x, a.a.z);
      const j = rt.nearestSample(a.b.x, a.b.z);
      expect((a.a.x - rt.X[i]) * rt.HLX[i] + (a.a.z - rt.Z[i]) * rt.HLZ[i]).toBeGreaterThan(0);
      expect((a.b.x - rt.X[j]) * rt.HLX[j] + (a.b.z - rt.Z[j]) * rt.HLZ[j]).toBeLessThan(0);
      expect(Math.abs(i - j) * rt.spacing).toBeLessThan(45);
    }
  });

  it("stands in no camera's view of its own corner, and still fills the inside of the bends", () => {
    const k = Math.round(mark('Shaking/m') / rt.spacing);
    const cam = { position: { x: rt.X[k] - rt.HLX[k] * (rt.R.wall[k] + 5), z: rt.Z[k] - rt.HLZ[k] * (rt.R.wall[k] + 5) }, s: k * rt.spacing };
    const view = cameraViews(rt, [cam]);
    const shy = placeTwins(rt, def, { ground: open.ground, view });
    expect(shy.twins.filter((t) => t.kind !== 'young').length).toBeGreaterThan(old.length * 0.9);
    for (const t of shy.twins) expect(view(t.x, t.z, t.r * (COIL + 1))).toBe(false);
  });

  it('keeps off the brook that runs beside the leg after the Knight, trees, flowers and floor, with a bank on each side', () => {
    const water = planBrooks(new Land(rt, rt.def.scenery!.country!)).flatMap((c) => c.pts).filter((p) => twineInside(def, p.x, p.z) > -10);
    expect(water.length).toBeGreaterThan(5);
    const half = rt.def.scenery!.country!.brooks.width / 2;
    const wet: Blocked['ground'] = (x, z, m) => water.some((p) => Math.hypot(x - p.x, z - p.z) < half + 0.9 + 3 + m);
    const dry = { ground: wet, view: open.view };
    const w = placeTwins(rt, def, dry);
    expect(w.arches.length).toBe(def.arches!.length);
    const f = placeFloor(rt, def, w.twins, dry);
    for (const p of water) {
      for (const t of w.twins) expect(Math.hypot(t.x - p.x, t.z - p.z) - t.root).toBeGreaterThan(half + 2);
      for (const c of f.carpet) expect(Math.hypot(c.x - p.x, c.z - p.z) - c.s * 0.9).toBeGreaterThan(half + 3);
      for (const c of [...f.bells, ...f.ferns]) expect(Math.hypot(c.x - p.x, c.z - p.z)).toBeGreaterThan(half + 3);
    }
  });

  it('grows bluebells, ferns and nothing else inside the barriers, and thins out with the quality tier', () => {
    expect(floor.carpet.length).toBeGreaterThan(150);
    expect(floor.bells.length).toBeGreaterThan(600);
    expect(floor.ferns.length).toBeGreaterThan(200);
    for (const f of [...floor.bells, ...floor.ferns]) expect(roadSide(rt, f.x, f.z).back).toBeGreaterThan(0.8);
    for (const c of floor.carpet) expect(roadSide(rt, c.x, c.z).back).toBeGreaterThan(c.s * 0.9);
    const low = placeTwins(rt, def, open, 0.55);
    expect(low.twins.length).toBeLessThan(twins.length * 0.85);
    expect(low.arches.length).toBe(arches.length);
  });

  it('is the same wood every time', () => {
    expect(JSON.stringify(placeTwins(rt, def, open))).toBe(JSON.stringify({ twins, arches }));
  });
});

describe('the Twine: its hand', () => {
  it('is a right-handed screw in every tree, both trunks, from the ground to the crown', () => {
    expect(HAND).toBe(1);
    const p = { x: 0, z: 0, r: 0 };
    for (const t of twins) {
      const s = new TwinShape(t);
      for (const k of [0, 1]) {
        const line: number[][] = [];
        for (let h = 1; h < t.h * 0.7; h += t.pitch / 12) {
          s.at(k, h, p);
          line.push([p.x, h, p.z]);
        }
        expect(hand(line), `${t.kind} at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`).toBeGreaterThan(0);
      }
    }
  });

  it('stands between a third of a turn and forty-odd degrees of slope: enough of a turn low down for a driver to see it', () => {
    for (const t of old) {
      const slope = (Math.atan((2 * Math.PI * COIL * t.r) / t.pitch) * 180) / Math.PI;
      expect(slope).toBeGreaterThan(36);
      expect(slope).toBeLessThan(48);
      // from a car the first fifteen metres are in sight: more than half a turn
      expect(15 / t.pitch).toBeGreaterThan(0.45);
    }
    // and a young one is wound three times before its crown
    for (const t of twins.filter((q) => q.kind === 'young')) expect((t.h * 0.66) / t.pitch).toBeGreaterThan(1.2);
  });

  it('leaves light between the trunks: twice in each turn a ray goes through the middle of the pair', () => {
    const t = old[0];
    const s = new TwinShape(t);
    let seen = 0;
    let last = false;
    for (let h = 4; h < 4 + t.pitch; h += 0.25) {
      // straight at the tree's axis, from the south
      const [ax, az] = s.axis(h);
      let free = true;
      for (let d = -s.reach; d < s.reach; d += 0.2) if (s.near(0, ax, h, az + d) < 1 || s.near(1, ax, h, az + d) < 1) free = false;
      if (free && !last) seen++;
      last = free;
    }
    expect(seen).toBeGreaterThanOrEqual(2);
    expect(seen).toBeLessThanOrEqual(3);
  });

  it('is the hand of the arches too, from whichever side of the road they are read', () => {
    const shade = new TwineShade();
    const b = new TwineBuf();
    const a = arches[0];
    emitArch(a, new TwinShape(a.a), new TwinShape(a.b), b, new TwineBuf(), shade, 0);
    expect(shade.strands.length).toBe(2);
    for (const s of shade.strands) {
      const line: number[][] = [];
      for (let i = 0; i < s.pts.length; i += 4) line.push([s.pts[i], s.pts[i + 1], s.pts[i + 2]]);
      // (the middle of it, where it is an arch and not yet a tree)
      const mid = line.slice(8, -8);
      expect(hand(mid)).toBeGreaterThan(0);
      expect(hand([...mid].reverse())).toBeGreaterThan(0);
      for (const q of line) expect(q[1] - a.y).toBeGreaterThan(18);
    }
  });

  it('is the hand of the snails: their shells grow from the point, on their right, clockwise as seen from it', () => {
    const b = new TwineBuf();
    // forward +z, up +y: left is +x
    emitSnail(b, [0, 0, 0], [0, 1, 0], [0, 0, 1], 1, () => 0.3);
    const shell: number[][] = [];
    const from = b.glow.indexOf(-2);
    for (let i = from; i + 7 < b.n; i += 8) {
      const c = [0, 0, 0];
      for (let j = 0; j < 8; j++) for (let k = 0; k < 3; k++) c[k] += b.pos[(i + j) * 3 + k] / 8;
      shell.push(c);
    }
    expect(shell.length).toBeGreaterThan(20);
    expect(hand(shell)).toBeGreaterThan(0);
    expect(shell[0][0]).toBeLessThan(shell[shell.length - 1][0]);
  });

  it('is never undone by a flower drawn from behind: a flower faces away from what it grows on, the right way round', () => {
    const t = old.find((q) => q.road < 40)!;
    const leaf = new TwineBuf();
    emitTwin(t, 0, new TwineBuf(), leaf, leaf, new TwineShade());
    let n = 0;
    for (let i = 0; i + 3 < leaf.n; i++) {
      // (the first corner of a flower's card: the lower left of its tile)
      if (leaf.glow[i] !== 1) continue;
      const u = leaf.uv[i * 2] * TILES;
      if (Math.abs(u - (TILE.bloom + 0.03)) > 1e-6 || leaf.uv[i * 2 + 1] > 0.5) continue;
      const v = (k: number): number[] => [0, 1, 2].map((q) => leaf.pos[(i + k) * 3 + q]);
      const [p0, p1, , p3] = [v(0), v(1), v(2), v(3)];
      const e1 = p1.map((q, k) => q - p0[k]);
      const e2 = p3.map((q, k) => q - p0[k]);
      const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      // away from the tree's axis
      expect(c[0] * (p0[0] - t.x) + c[2] * (p0[2] - t.z)).toBeGreaterThan(0);
      n++;
    }
    expect(n).toBeGreaterThan(15);
  });
});

describe('the Twine: its geometry and its shade', () => {
  const parts = { bark: new TwineBuf(), leaf: new TwineBuf(), floor: new TwineBuf() };
  const shade = new TwineShade();
  const shapes = new Map(twins.map((t) => [t, emitTwin(t, lodOf(t.road), parts.bark, parts.leaf, parts.leaf, shade)]));
  for (const a of arches) emitArch(a, shapes.get(a.a)!, shapes.get(a.b)!, parts.bark, parts.leaf, shade, 0);
  const ground = (x: number, z: number): number => rt.drawnHeight(x, z);
  for (const c of floor.carpet) emitCarpet(parts.floor, c, 1, ground);
  for (const f of floor.ferns) emitTuft(parts.floor, f, TILE.fern, 1, 0.75);
  for (const f of floor.bells) emitTuft(parts.floor, f, TILE.bells, 1, 0.62);

  it('is whole: finite, indexed, every vertex over fourteen metres with its sunlight accounted for', () => {
    for (const b of [parts.bark, parts.leaf, parts.floor]) {
      expect(b.pos.length).toBe(b.n * 3);
      expect(b.glow.length).toBe(b.n);
      expect(b.pos.every(Number.isFinite)).toBe(true);
      expect(b.nor.every(Number.isFinite)).toBe(true);
      expect(b.idx.every((i) => i < b.n)).toBe(true);
      expect(b.probe.every((p) => p === NO_PROBE || (p >= 0 && p < shade.probeCount))).toBe(true);
    }
    const t = old[0];
    const bark = new TwineBuf();
    emitTwin(t, 0, bark, new TwineBuf(), new TwineBuf(), new TwineShade());
    for (let i = 0; i < bark.n; i++) if (bark.pos[i * 3 + 1] - t.y > PROBE_FROM + 0.1) expect(bark.probe[i]).not.toBe(NO_PROBE);
    expect(TWINE_LODS.length).toBe(3);
  });

  it('costs under 250 000 triangles at High, its stand-ins among them', () => {
    const c = shade.casters();
    expect(parts.bark.tris + parts.leaf.tris + parts.floor.tris + c.idx.length / 3).toBeLessThan(250_000);
    expect(c.idx.length / 3).toBeLessThan(30_000);
    expect(shade.probeCount).toBeLessThan(60_000);
  });

  it('hangs nothing of its own over the road lower than the arches', () => {
    for (const b of [parts.bark, parts.leaf]) {
      for (let i = 0; i < b.n; i += 3) {
        const x = b.pos[i * 3];
        const z = b.pos[i * 3 + 2];
        const k = rt.nearestSample(x, z);
        const d = (x - rt.X[k]) * rt.HLX[k] + (z - rt.Z[k]) * rt.HLZ[k];
        if (d < rt.L.wall[k] - 1 && d > 1 - rt.R.wall[k]) expect(b.pos[i * 3 + 1] - rt.py[k], `over the road at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBeGreaterThan(14.5);
      }
    }
  });

  it('lets the sun through the spiral: a ray sent between the trunks is seen, one sent at a trunk is not', () => {
    const one = new TwineShade();
    const t = old[0];
    const s = new TwinShape(t);
    one.addTree(s);
    // rays level enough to cross one coil, at the axis, from thirty metres off
    const el = 0.05;
    let clear = 0;
    let shut = 0;
    for (let h = 6; h < 6 + t.pitch; h += 0.5) {
      const v = one.seen(t.x, t.y + h - 30 * Math.tan(el), t.z + 30, 0, Math.sin(el), -Math.cos(el));
      if (v > 0.9) clear++;
      if (v < 0.1) shut++;
    }
    expect(clear).toBeGreaterThan(4);
    expect(shut).toBeGreaterThan(20);
  });

  it('gives every probe between none and all of the sun, more of it under a high one', () => {
    const sun = (el: number, az: number): [number, number, number] => {
      const e = (el * Math.PI) / 180;
      const a = (az * Math.PI) / 180;
      return [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
    };
    const mean = (v: Float32Array): number => v.reduce((p, q) => p + q, 0) / v.length;
    const noon = shade.solve(...sun(63, 200));
    const golden = shade.solve(...sun(8.5, 262));
    for (const v of [noon, golden]) for (let i = 0; i < v.length; i += 7) expect(v[i] >= 0 && v[i] <= 1).toBe(true);
    expect(mean(noon)).toBeGreaterThan(mean(golden));
    expect(mean(golden)).toBeGreaterThan(0.03);
    expect(mean(noon)).toBeLessThan(0.9);
  });

  it("casts from inside the cascades: the stand-ins are slid down the sun's own ray, broadside to it", () => {
    const c = shade.casters();
    const base = new Float32Array(c.count * 3);
    const out = new Float32Array(c.count * 3);
    for (const elDeg of [8.5, 24, 63]) {
      const el = (elDeg * Math.PI) / 180;
      const s = [-Math.cos(el) * 0.6, Math.sin(el), Math.cos(el) * 0.8];
      shade.casterPositions(s[0], s[1], s[2], base);
      expect(base.every(Number.isFinite)).toBe(true);
      // (the first ribbon: as wide as its trunk, square to the ray)
      const w = [base[3] - base[0], base[4] - base[1], base[5] - base[2]];
      expect(Math.abs(w[0] * s[0] + w[1] * s[1] + w[2] * s[2])).toBeLessThan(1e-3);
      expect(Math.hypot(w[0], w[1], w[2])).toBeGreaterThan(3.5);
      slideToSun(base, out, s[0], s[1], s[2], ground);
      for (let i = 0; i < out.length; i += 33) {
        const d = [base[i] - out[i], base[i + 1] - out[i + 1], base[i + 2] - out[i + 2]];
        const t = d[0] * s[0] + d[1] * s[1] + d[2] * s[2];
        expect(t).toBeGreaterThanOrEqual(-1e-3);
        expect(Math.hypot(d[0] - s[0] * t, d[1] - s[1] * t, d[2] - s[2] * t)).toBeLessThan(0.05);
        expect(out[i + 1] - ground(out[i], out[i + 2])).toBeLessThan(PROXY_HEIGHT + 9);
      }
    }
  });
});

describe('the Twine: the bark', () => {
  it('is a tile that repeats, light enough to be coloured white', () => {
    const px = twineBarkPixels(64, 128);
    let seam = 0;
    let inner = 0;
    let sum = 0;
    for (let j = 0; j < 128; j++) {
      seam += Math.abs(px.color[(j * 64 + 63) * 4] - px.color[j * 64 * 4]);
      inner += Math.abs(px.color[(j * 64 + 31) * 4] - px.color[(j * 64 + 32) * 4]);
      sum += px.color[(j * 64 + 17) * 4];
    }
    expect(seam).toBeLessThan(inner * 2.5 + 128 * 6);
    expect(sum / 128).toBeGreaterThan(110);
  });
});
