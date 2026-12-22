/**
 * The country of Alice Ring (src/track/scene/country*.ts), headless: the brief in numbers. Where the hedges and the brooks run, where the
 * mills stand and who sees them from in front, the farms and their mirror images, what is written and where, the hand of every thing,
 * and what it all costs. Everything is asked of the plan and of the buffers the scene is built from.
 * Run: npx vitest run tests/track-country.test.ts
 */
import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { TRACKS, loadTrackRuntime } from '../src/track';
import type { TrackRuntimeImpl } from '../src/track';
import { resolveMark } from '../src/track/plan';
import type { Ctx } from '../src/track/scene/ctx';
import { buildCountry } from '../src/track/scene/country';
import { waterGeometry } from '../src/track/scene/countryBrook';
import { emitFarm } from '../src/track/scene/countryFarm';
import { type Piece, emitHedge, emitPiece } from '../src/track/scene/countryHedge';
import { CountryBuf, Frame, KIND, hash, lampLevel } from '../src/track/scene/countryKit';
import { MILL_SAILS, MILL_TURN, STAIR_TURNS, emitSails, emitTower } from '../src/track/scene/countryMill';
import { FARM_R, type FarmPlace, Land, MILL, MILL_CLEAR, type MillPlace, SEE, WaterNear, boardAt, boardXZ, isWhite, planBridges, planBrooks, planFarms, planHedges, planMills, watchers } from '../src/track/scene/countryPlan';
import { BOARD, type Board, CLOCK, type ClockPlace, handAngles, planPoem } from '../src/track/scene/countryPrint';

const rt = loadTrackRuntime('alice') as TrackRuntimeImpl;
rt.ensureField();
const def = rt.def.scenery!.country!;
const land = new Land(rt, def);
const mills = planMills(land);
const farms = planFarms(land);
const courses = planBrooks(land);
const water = new WaterNear(courses);
const hedges = planHedges(land, water, farms, mills);
const S = def.board.square;
const half = def.brooks.width / 2;

interface Stats {
  triangles: number;
  parts: Record<string, number>;
  trees: number;
  mills: MillPlace[];
  farms: FarmPlace[];
  pieces: Piece[];
  boards: Board[];
  clock: ClockPlace;
  fields: { kind: string; x: number; z: number }[];
}
function build(tier: number): { group: THREE.Group; stats: Stats; ctx: Ctx } {
  const ctx = { rt, q: { tier, aniso: 4 }, env: { darkness: 0, rain: 0, wetness: 0 }, tex: { noise: null }, disposables: [], updaters: [], envListeners: [], reserved: [], viewReserved: [] } as unknown as Ctx;
  const group = buildCountry(ctx)!;
  return { group, stats: group.userData.xrCountry as Stats, ctx };
}
const high = build(2);

describe("Alice Ring's country", () => {
  it('belongs to this circuit alone', () => {
    for (const t of TRACKS) {
      if (t.info.id === 'alice') continue;
      const other = (loadTrackRuntime(t.info.id) as TrackRuntimeImpl).def;
      expect(other.scenery?.country, t.info.id).toBeUndefined();
      expect(buildCountry({ rt: { def: other } } as unknown as Ctx), t.info.id).toBeNull();
    }
  });

  it("reads the board both ways, and the Red Queen lies on the line between two ranks", () => {
    for (const [f, r] of [[0, 0], [2.5, -1.25], [-3, 7]]) {
      const [x, z] = boardXZ(def.board, f, r);
      const [f1, r1] = boardAt(def.board, x, z);
      expect(f1).toBeCloseTo(f, 6);
      expect(r1).toBeCloseTo(r, 6);
    }
    const i = Math.round(resolveMark(rt.plan.marks, rt.length, 'S1/m') / rt.spacing);
    expect(Math.abs(boardAt(def.board, rt.X[i], rt.Z[i])[1]) * S).toBeLessThan(2);
    expect(isWhite(0, 0)).toBe(true);
    expect(isWhite(-1, 0)).toBe(false);
    expect(isWhite(-1, -1)).toBe(true);
  });

  // ── the mills ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  describe('the mills', () => {
    it('are about a dozen, of both colours, each on a square of its own colour', () => {
      expect(mills.length).toBeGreaterThanOrEqual(11);
      expect(mills.length).toBeLessThanOrEqual(15);
      const white = mills.filter((m) => m.white).length;
      expect(white).toBeGreaterThanOrEqual(4);
      expect(mills.length - white).toBeGreaterThanOrEqual(4);
      for (const m of mills) {
        const [f, r] = boardAt(def.board, m.x, m.z);
        expect(m.white).toBe(isWhite(f, r));
        // on the square, not on its hedges and brooks
        for (const c of [f, r]) expect(Math.abs(c - Math.round(c)) * S).toBeGreaterThan(MILL.foot + 2);
      }
    });

    it('stand no nearer the road than a mill would be allowed to: their whole height and half again', () => {
      expect(MILL_CLEAR).toBeGreaterThan(70);
      for (const m of mills) {
        expect(rt.stripMargin(m.x, m.z), `${m.x}, ${m.z}`).toBeGreaterThanOrEqual(MILL_CLEAR);
        expect(land.wet(m.x, m.z)).toBe(false);
        expect(land.kept(m.x, m.z)).toBe(false);
        expect(m.y).toBeLessThanOrEqual(land.y(m.x, m.z) + 0.01);
      }
    });

    it('are in sight from nearly every part of the lap, within the windscreen', () => {
      let seen = 0;
      let all = 0;
      let gap = 0;
      let worst = 0;
      const step = Math.round(10 / rt.spacing);
      for (let i = 0; i < rt.count; i += step) {
        all++;
        const any = mills.some((m) => {
          const dx = m.x - rt.X[i];
          const dz = m.z - rt.Z[i];
          const d = Math.hypot(dx, dz);
          return d < 1000 && (dx * rt.HTX[i] + dz * rt.HTZ[i]) / d > Math.cos(0.7);
        });
        if (any) {
          seen++;
          gap = 0;
        } else worst = Math.max(worst, ++gap * 10);
      }
      expect(seen / all).toBeGreaterThan(0.93);
      expect(worst).toBeLessThan(200);
    });

    it('stand one dead ahead of the grid, and three or more before a driver on the crest', () => {
      const ahead = (s: number, cone: number, far: number): number => {
        const i = Math.round(rt.wrapS(s) / rt.spacing) % rt.count;
        return mills.filter((m) => {
          const dx = m.x - rt.X[i];
          const dz = m.z - rt.Z[i];
          const d = Math.hypot(dx, dz);
          return d < far && (dx * rt.HTX[i] + dz * rt.HTZ[i]) / d > Math.cos(cone);
        }).length;
      };
      expect(ahead(-20, 0.04, 1000)).toBeGreaterThanOrEqual(1);
      expect(ahead(-20, 0.6, 1100)).toBeGreaterThanOrEqual(3);
      const crest = resolveMark(rt.plan.marks, rt.length, 'Humpty/m');
      expect(ahead(crest, 1.0, 1400)).toBeGreaterThanOrEqual(3);
    });

    it('turn their faces to whoever drives toward them: nobody but in the wood sees one from behind, where it would go the other way', () => {
      let front = 0;
      let back = 0;
      for (const m of mills) {
        watchers(rt, m.x, m.z, (dx, dz, _w, d, i) => {
          if (d > 900) return;
          // (the wood hides what a driver in it would see over the trees)
          if (land.kept(rt.X[i], rt.Z[i])) return;
          if (dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw) > 0.15) front++;
          else back++;
        });
      }
      expect(front).toBeGreaterThan(500);
      expect(back / (front + back)).toBeLessThan(0.01);
      expect(SEE.cone).toBeGreaterThan(0.5);
    });

    it('go with the clock, their tips trailing, their stairs climbing to the right', () => {
      expect(MILL_TURN).toBeLessThan(-0.8);
      expect(STAIR_TURNS).toBeGreaterThan(1.5);
      // a sail, seen from in front (from +z: +x is on the right and the angle grows against the clock): its tip is behind its root
      const b = new CountryBuf();
      emitSails(new Frame(b, 0, 0, 0, 0), 2);
      const lamps: [number, number][] = [];
      for (let i = 0; i < b.count; i += 1) if (b.rig[i * 4] === KIND.lamp && b.rig[i * 4 + 1] === 0 && b.rig[i * 4 + 2] === 0) lamps.push([Math.hypot(b.pos[i * 3], b.pos[i * 3 + 1]), Math.atan2(b.pos[i * 3 + 1], b.pos[i * 3])]);
      expect(lamps.length).toBe(5 * MILL_SAILS);
      for (let k = 0; k < MILL_SAILS; k++) {
        const [a, , m, , z] = lamps.slice(k * 5, k * 5 + 5);
        const lag = (p: number, q: number): number => ((((q - p) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        expect(m[0]).toBeGreaterThan(a[0]);
        expect(lag(a[1], m[1])).toBeGreaterThan(0.15);
        expect(lag(m[1], z[1])).toBeGreaterThan(0.15);
      }
      // the stair's lamps: each higher than the last, and further round to the right (from +z toward +x)
      const t = new CountryBuf();
      emitTower(new Frame(t, 0, 0, 0, 0), true, 1);
      const steps: [number, number][] = [];
      for (let i = 0; i < t.count; i++) if (t.rig[i * 4] === KIND.lamp && t.rig[i * 4 + 1] === 0 && t.rig[i * 4 + 2] === 0) steps.push([t.pos[i * 3 + 1], Math.atan2(t.pos[i * 3], t.pos[i * 3 + 2])]);
      for (let i = 1; i < 10; i++) {
        expect(steps[i][0]).toBeGreaterThan(steps[i - 1][0]);
        const turn = ((((steps[i][1] - steps[i - 1][1]) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        expect(turn).toBeGreaterThan(0.2);
      }
    });

    it('turn in the frame, all one way', () => {
      const mesh = high.group.getObjectByName('country_sails') as THREE.InstancedMesh;
      expect(mesh.count).toBe(mills.length);
      const before = Array.from(mesh.instanceMatrix.array);
      for (const u of high.ctx.updaters) u(0.1, null as unknown as THREE.Camera, 0);
      const after = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++) {
        // the sail's own x before and after, against the axis it turns on: with the clock is below 0
        const o = i * 16;
        const a = before.slice(o, o + 3);
        const b = Array.from(after.slice(o, o + 3));
        const z = before.slice(o + 8, o + 11);
        const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const turn = c[0] * z[0] + c[1] * z[1] + c[2] * z[2];
        expect(turn).toBeLessThan(-0.05);
        expect(turn).toBeGreaterThan(-0.25);
      }
    });
  });

  // ── the hedges and the brooks ──────────────────────────────────────────────────────────────────────────────────────────────
  describe('the lines of the board', () => {
    it('are a hedge on every file and a brook on every rank, as far as the country reaches', () => {
      const files = new Set(hedges.map((h) => h.file));
      const ranks = new Set(courses.filter((c) => c.rank !== undefined).map((c) => c.rank));
      for (let f = -5; f <= 14; f++) expect(files.has(f), `file ${f}`).toBe(true);
      for (let r = -8; r <= 9; r++) expect(ranks.has(r), `rank ${r}`).toBe(true);
      for (const h of hedges) for (const p of h.pts) expect(Math.abs(boardAt(def.board, p.x, p.z)[0] - h.file) * S).toBeLessThan(0.01);
      // a brook keeps to its line but where the road has it
      let off = 0;
      let n = 0;
      for (const c of courses) {
        if (c.rank === undefined) continue;
        for (const p of c.pts) {
          n++;
          if (Math.abs(boardAt(def.board, p.x, p.z)[1] - c.rank) * S > 3) off++;
        }
      }
      expect(off / n).toBeLessThan(0.25);
    });

    it("keep off the road's own ground, the lake and the wood", () => {
      for (const h of hedges) {
        for (const p of h.pts) {
          expect(land.beyond(p.x, p.z)).toBeGreaterThanOrEqual(1.99);
          expect(land.wet(p.x, p.z)).toBe(false);
          expect(land.kept(p.x, p.z)).toBe(false);
          expect(water.dist(p.x, p.z)).toBeGreaterThan(half + 1.5);
        }
      }
      for (const c of courses) {
        for (const p of c.pts) {
          expect(land.beyond(p.x, p.z)).toBeGreaterThanOrEqual(c.rank === undefined ? 0 : half + 2);
          expect(land.wet(p.x, p.z)).toBe(false);
          // (but for the brook beside the leg after the Knight, which runs between the road and the wood)
          if (c.rank !== 4) expect(land.kept(p.x, p.z)).toBe(false);
        }
      }
    });

    it('lie on the ground: a hedge stands in it, the water is a hand over it at most where it is seen from near', () => {
      for (const h of hedges) for (const p of h.pts) expect(Math.abs(p.y - land.y(p.x, p.z))).toBeLessThan(0.01);
      for (const c of courses) {
        for (const p of c.pts) {
          const g = land.y(p.x, p.z);
          expect(p.y).toBeGreaterThan(g);
          if (land.dist(p.x, p.z) < 150) expect(p.y - g, `${p.x}, ${p.z}`).toBeLessThan(1.4);
        }
      }
    });

    it('a brook runs beside the Red Queen, on her right, for half a kilometre; and beside the leg after the Knight', () => {
      const beside = (from: number, to: number, sgn: 1 | -1): number => {
        let n = 0;
        let all = 0;
        for (let s = from; s < to; s += 5) {
          const i = Math.round(s / rt.spacing) % rt.count;
          all++;
          const w = (sgn > 0 ? rt.L : rt.R).wall[i];
          for (let d = w + 10; d < w + 30; d += 1.5) {
            if (water.dist(rt.X[i] + rt.HLX[i] * sgn * d, rt.Z[i] + rt.HLZ[i] * sgn * d) < half) {
              n++;
              break;
            }
          }
        }
        return n / all;
      };
      const mk = (m: string): number => resolveMark(rt.plan.marks, rt.length, m);
      expect(beside(mk('Lily/e') + 130, mk('Gnat') - 10, -1)).toBeGreaterThan(0.95);
      expect(beside(mk('Knight/e'), mk('Knight/e') + 60, 1)).toBeGreaterThan(0.6);
    });

    it('Gnat goes over the beck: water on both sides of the road, a head of stone at each, a parapet each side', () => {
      const beck = courses.filter((c) => c.file !== undefined);
      expect(beck.length).toBe(2);
      expect(beck.some((c) => c.heads[1])).toBe(true);
      expect(beck.some((c) => c.heads[0])).toBe(true);
      const bridges = planBridges(land);
      expect(bridges.length).toBe(2);
      const a = resolveMark(rt.plan.marks, rt.length, 'Gnat');
      const b = resolveMark(rt.plan.marks, rt.length, 'Gnat/e');
      for (const p of bridges) {
        const i = rt.nearestSample(p.x, p.z);
        expect(i * rt.spacing).toBeGreaterThan(a - 20);
        expect(i * rt.spacing).toBeLessThan(b);
        const d = Math.hypot(p.x - rt.X[i], p.z - rt.Z[i]);
        expect(d).toBeGreaterThan(Math.min(rt.L.wall[i], rt.R.wall[i]) + 1.5);
      }
    });

    it('faces up, in the water; and out, on both sides of a hedge', () => {
      const g = waterGeometry(courses, def.brooks.width);
      const p = g.getAttribute('position');
      const ix = g.index!;
      for (let t = 0; t < ix.count; t += 3) {
        const [a, b, c] = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)];
        const ny = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
        expect(ny).toBeGreaterThan(0);
      }
      const buf = new CountryBuf();
      emitHedge(buf, hedges.find((h) => h.pts.length > 12 && h.pts[0].d < 100)!, 140, true, 1);
      agree(buf);
    });
  });

  // ── the farms and the clipped pieces ───────────────────────────────────────────────────────────────────────────────────────
  it('has farms of two hands: a red one is the mirror image of a white one, corner for corner', () => {
    expect(farms.length).toBeGreaterThanOrEqual(6);
    expect(farms.filter((f) => f.white).length).toBeGreaterThanOrEqual(3);
    expect(farms.filter((f) => !f.white).length).toBeGreaterThanOrEqual(3);
    for (const f of farms) {
      expect(rt.stripMargin(f.x, f.z), `${f.x}, ${f.z}`).toBeGreaterThan(FARM_R);
      expect(land.kept(f.x, f.z)).toBe(false);
      for (const m of mills) expect(Math.hypot(m.x - f.x, m.z - f.z)).toBeGreaterThan(FARM_R + MILL.foot);
      expect(water.dist(f.x, f.z)).toBeGreaterThan(FARM_R - 4);
    }
    const flat = { y: () => 0 } as unknown as Land;
    const a = new CountryBuf();
    const b = new CountryBuf();
    emitFarm(a, flat, { x: 0, z: 0, yaw: 0, white: true }, 3);
    emitFarm(b, flat, { x: 0, z: 0, yaw: 0, white: false }, 3);
    expect(b.count).toBe(a.count);
    let lop = 0;
    for (let i = 0; i < a.count; i++) {
      expect(b.pos[i * 3]).toBeCloseTo(-a.pos[i * 3], 6);
      expect(b.pos[i * 3 + 1]).toBeCloseTo(a.pos[i * 3 + 1], 6);
      expect(b.pos[i * 3 + 2]).toBeCloseTo(a.pos[i * 3 + 2], 6);
      lop += a.pos[i * 3];
    }
    // (and it is not its own mirror image)
    expect(Math.abs(lop / a.count)).toBeGreaterThan(1);
    agree(a);
    agree(b);
    // the pair across the Red Queen: each other's reflection in her
    const [w, r] = farms;
    expect(w.white).toBe(true);
    expect(r.white).toBe(false);
    const [fw, rw] = boardAt(def.board, w.x, w.z);
    const [fr, rr] = boardAt(def.board, r.x, r.z);
    expect(fw).toBeCloseTo(fr, 6);
    expect(rw).toBeCloseTo(-rr, 6);
  });

  it('ends its hedges at the road in clipped pieces, and every knight looks to the right of the driver who comes to it', () => {
    const { pieces } = high.stats;
    const knights = pieces.filter((p) => p.kind === 'knight');
    expect(knights.length).toBeGreaterThanOrEqual(10);
    expect(pieces.length - knights.length).toBeGreaterThanOrEqual(3);
    for (const p of knights) {
      const look = [Math.cos(p.yaw), -Math.sin(p.yaw)];
      expect(look[0] * -rt.HLX[p.seg] + look[1] * -rt.HLZ[p.seg]).toBeGreaterThan(0.99);
      expect(rt.stripMargin(p.x, p.z)).toBeGreaterThan(2);
    }
    // the muzzle is on the side it looks to: the farthest leaf from the axis at the height of the head
    const b = new CountryBuf();
    emitPiece(b, { kind: 'knight', x: 0, y: 0, z: 0, yaw: 0, seg: 0, side: 1 }, 2);
    let lo = 0;
    let hi = 0;
    for (let i = 0; i < b.count; i++) {
      if (b.pos[i * 3 + 1] < 3 || b.pos[i * 3 + 1] > 4.4) continue;
      lo = Math.min(lo, b.pos[i * 3]);
      hi = Math.max(hi, b.pos[i * 3]);
    }
    expect(hi).toBeGreaterThan(-lo + 0.6);
    // (the shears fold a leaf or two at the tips of the ears)
    agree(b, 0.03);
  });

  // ── what is written ────────────────────────────────────────────────────────────────────────────────────────────────────────
  it("has the first stanza of Jabberwocky along the start straight, a line to a board, and no board in front of a driver's braking board", () => {
    const lines = def.poem!.lines.map((l) => l.join(' '));
    expect(lines).toEqual(['’Twas brillig, and the slithy toves', 'Did gyre and gimble in the wabe;', 'All mimsy were the borogoves,', 'And the mome raths outgrabe.']);
    const boards = planPoem(land);
    expect(boards.length).toBe(4);
    const lily = resolveMark(rt.plan.marks, rt.length, 'Lily');
    let last = 200;
    for (const b of boards) {
      expect(b.s).toBeGreaterThan(last);
      expect(b.s).toBeLessThan(lily);
      last = b.s;
      const i = Math.round(b.s / rt.spacing);
      // it stands on the left, behind the barrier; every braking board of Lily's stands on the left too, nearer the road
      expect(b.near).toBeGreaterThan(rt.L.wall[i] + 4);
      const edge = rt.L.W[i] + rt.L.curbW[i];
      const brake = rt.L.wall[i] - edge > 12 ? edge + 6 : rt.L.wall[i] + 1.3;
      expect(b.near).toBeGreaterThan(brake + 3);
      // it looks back down the road, turned a little toward it
      const back = -(Math.sin(b.yaw) * rt.HTX[i] + Math.cos(b.yaw) * rt.HTZ[i]);
      const inward = -(Math.sin(b.yaw) * rt.HLX[i] + Math.cos(b.yaw) * rt.HLZ[i]);
      expect(back).toBeGreaterThan(0.95);
      expect(inward).toBeGreaterThan(0.1);
    }
    expect(BOARD.w).toBeGreaterThan(15);
  });

  it('is printed in mirror writing, and the clock is not: the atlas reads from right to left on the boards alone', () => {
    const mesh = high.group.getObjectByName('country_print') as THREE.Mesh;
    const uv = mesh.geometry.getAttribute('uv');
    const mark = mesh.geometry.getAttribute('aMark');
    let boards = 0;
    let dials = 0;
    for (let i = 0; i + 3 < uv.count; i++) {
      const g = mark.getX(i);
      // (a panel's vertices: lower left, lower right, upper right, upper left, as its reader sees it)
      if (mark.getY(i) !== -1 || mark.getZ(i) !== -1) continue;
      const du = uv.getX(i + 1) - uv.getX(i);
      if (mark.getW(i) === 1) {
        dials++;
        expect(du).toBeGreaterThan(0);
      } else if (Math.abs(g - 0.62) < 1e-3) {
        boards++;
        expect(du).toBeLessThan(0);
      }
      expect(uv.getY(i + 3)).toBeGreaterThan(uv.getY(i));
    }
    expect(boards).toBe(4);
    expect(dials).toBe(4);
  });

  it('has a clock that runs true, on the roof of the main grandstand, ahead of the grid', () => {
    const c = high.stats.clock;
    const i = rt.nearestSample(c.x, c.z);
    expect(i * rt.spacing).toBeGreaterThan(30);
    expect(i * rt.spacing).toBeLessThan(200);
    // over the roof of the stand, on the left of the road
    expect((c.x - rt.X[i]) * rt.HLX[i] + (c.z - rt.Z[i]) * rt.HLZ[i]).toBeGreaterThan(rt.L.wall[i] + 10);
    expect(c.y + CLOCK.up - c.road).toBeGreaterThan(12);
    const h = { x: 0, y: 0, z: 0 };
    handAngles(3 * 3600, h);
    expect(h.x).toBeCloseTo(Math.PI / 2, 9);
    expect(h.y).toBeCloseTo(0, 9);
    handAngles(15 * 3600 + 45 * 60 + 30, h);
    expect(h.x).toBeCloseTo((Math.PI / 2) * (1 + 0.75 / 3 + 0.5 / 180), 6);
    expect(h.y).toBeCloseTo((45.5 / 60) * 2 * Math.PI, 6);
    expect(h.z).toBeCloseTo(Math.PI, 6);
  });

  // ── the light, the cost ────────────────────────────────────────────────────────────────────────────────────────────────────
  it('lights its lamps at dusk and in a storm, not by day', () => {
    expect(lampLevel(0)).toBe(0);
    expect(lampLevel(0.05)).toBe(0);
    expect(lampLevel(0.55)).toBe(1);
    expect(lampLevel(0.4)).toBeGreaterThan(0.5);
  });

  it('leaves nothing on the road, and takes the ground it stands on', () => {
    for (const f of high.stats.fields) expect(rt.stripMargin(f.x, f.z), f.kind).toBeGreaterThan(5);
    const taken = high.ctx.reserved[0];
    for (const m of mills) expect(taken(m.x, m.z, 0)).toBe(true);
    for (const f of farms) expect(taken(f.x + 5, f.z, 0)).toBe(true);
    const c = courses[courses.length >> 1].pts[3];
    expect(taken(c.x, c.z, 0)).toBe(true);
    const [x, z] = boardXZ(def.board, 1.4, 5.3);
    expect(taken(x, z, 1)).toBe(false);
  });

  it('costs a handful of meshes, three materials and less than the budget of triangles, and is lighter on Low', () => {
    let last = 0;
    for (const tier of [0, 1, 2]) {
      const { group, stats } = tier === 2 ? high : build(tier);
      const materials = new Set<THREE.Material>();
      let meshes = 0;
      let tris = 0;
      group.traverse((o) => {
        const m = o as THREE.InstancedMesh;
        if (!m.isMesh) return;
        meshes++;
        materials.add(m.material as THREE.Material);
        tris += (m.geometry.index!.count / 3) * (m.isInstancedMesh ? m.count : 1);
        for (const v of m.geometry.getAttribute('position').array as Float32Array) if (!Number.isFinite(v)) throw new Error(`${m.name}: a corner that is nowhere`);
      });
      expect(meshes).toBeLessThanOrEqual(10);
      expect(materials.size).toBeLessThanOrEqual(3);
      expect(tris).toBe(stats.triangles);
      expect(tris).toBeLessThan(180_000);
      expect(tris).toBeGreaterThan(last);
      last = tris;
    }
  });

  it('is the same country every time', () => {
    const again = build(2);
    const a = high.group.getObjectByName('country_low') as THREE.Mesh;
    const b = again.group.getObjectByName('country_low') as THREE.Mesh;
    expect(b.geometry.getAttribute('position').array).toEqual(a.geometry.getAttribute('position').array);
    expect(again.stats.pieces).toEqual(high.stats.pieces);
    expect(hash(5)).toBe(hash(5));
  });
});

/** Every face of a buffer looks the way its corners' normals say. */
function agree(b: CountryBuf, slack = 0.004): void {
  let bad = 0;
  for (let t = 0; t < b.idx.length; t += 3) {
    const [i, j, k] = [b.idx[t], b.idx[t + 1], b.idx[t + 2]];
    if (b.rig[i * 4] === KIND.lamp) continue;
    const p = (n: number, c: number): number => b.pos[n * 3 + c];
    const u = [p(j, 0) - p(i, 0), p(j, 1) - p(i, 1), p(j, 2) - p(i, 2)];
    const v = [p(k, 0) - p(i, 0), p(k, 1) - p(i, 1), p(k, 2) - p(i, 2)];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-4) continue;
    let dot = 0;
    for (const c of [0, 1, 2]) dot += (n[c] / l) * (b.nor[i * 3 + c] + b.nor[j * 3 + c] + b.nor[k * 3 + c]);
    if (dot < -0.3) bad++;
  }
  expect(bad / (b.idx.length / 3)).toBeLessThan(slack);
}
