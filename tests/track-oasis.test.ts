/**
 * The oasis of Solstice Ring (src/track/scene/oasis*.ts), headless: the brief in numbers. The jackdaws (how many, where they sit,
 * where they may fly, who is out at which hour), the night on Vigil's vault (which sky, how bright), the shade (what it covers),
 * and what it all costs. Run: npx vitest run tests/track-oasis.test.ts
 */
import { describe, expect, it } from 'vitest';
import type { TimeOfDay } from '../src/core/contracts';
import { shadeHour } from '../src/render/orbital';
import { TRACKS, loadTrackRuntime } from '../src/track';
import type { TrackRuntimeImpl } from '../src/track';
import { resolveMark } from '../src/track/plan';
import type { Ctx } from '../src/track/scene/ctx';
import { buildOasis } from '../src/track/scene/oasis';
import { birdTriangles } from '../src/track/scene/oasisBirds';
import { type Bird, type Loop, LOOP_K, Roster, TUMBLE_DROP, WINGSPAN, aloft, birdAt, colonySize, hourOf, planColony } from '../src/track/scene/oasisColony';
import { PLANT, planScrub, scrubTriangles } from '../src/track/scene/oasisScrub';
import { planShade, sailPoint, shaded } from '../src/track/scene/oasisShade';
import { FIGURES, HOME_STAR, equatorial, milkyWayDec } from '../src/track/scene/oasisStars';
import { FLOOR_LEVEL, HORIZON_LEVEL, STAR_LEVEL, exposureAt, planVault, starFlux } from '../src/track/scene/oasisVault';

const rt = loadTrackRuntime('solstice') as TrackRuntimeImpl;
rt.ensureField();
const def = rt.def.scenery!.oasis!;
const seed = def.seed ?? 1;
const colony = planColony(rt, def.birds!, 2, seed);
const mark = (name: string, off = 0): number => resolveMark(rt.plan.marks, rt.length, off ? [name, off] : name);

/** The nearest sample of the centre line to a point, and how far it is on the map. */
function road(x: number, z: number): { i: number; d: number } {
  const i = rt.nearestSample(x, z);
  return { i, d: Math.hypot(rt.X[i] - x, rt.Z[i] - z) };
}

describe("Solstice Ring's oasis", () => {
  it('belongs to this circuit alone, and no other circuit has a tunnel like Vigil', () => {
    for (const t of TRACKS) {
      if (t.info.id === 'solstice') continue;
      const other = (loadTrackRuntime(t.info.id) as TrackRuntimeImpl).def;
      expect(other.scenery?.oasis, t.info.id).toBeUndefined();
    }
    // Vigil: a dark lining, and the vault is this tunnel's
    expect(rt.def.tunnels!.length).toBe(1);
    expect(rt.def.tunnels![0].dark).toBe(true);
    expect(def.vault!.tunnel ?? 0).toBe(0);
  });

  // ── the jackdaws ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  describe('the jackdaws', () => {
    it('are forty to sixty at every quality, on the walls of the Narrows and of the Amphitheatre', () => {
      for (const tier of [0, 1, 2, 3]) {
        const n = colonySize(def.birds!, tier);
        expect(n, `tier ${tier}`).toBeGreaterThanOrEqual(40);
        expect(n, `tier ${tier}`).toBeLessThanOrEqual(60);
      }
      expect(colony.birds.length).toBe(colonySize(def.birds!, 2));
      const narrows = colony.birds.filter((b) => b.perch.cliff === 0);
      const bowl = colony.birds.filter((b) => b.perch.cliff === 1);
      expect(narrows.length).toBeGreaterThanOrEqual(18);
      expect(bowl.length).toBeGreaterThanOrEqual(18);
      // the Narrows run from Umbra to the end of Penumbra; the bowl's wall is on the left of the road from None to Vespers
      for (const b of narrows) {
        expect(b.perch.s, 'in the Narrows').toBeGreaterThan(mark('Umbra'));
        expect(b.perch.s, 'in the Narrows').toBeLessThan(mark('Penumbra/e'));
      }
      for (const b of bowl) {
        expect(b.perch.s, 'in the bowl').toBeGreaterThan(mark('None/e'));
        expect(b.perch.s, 'in the bowl').toBeLessThan(mark('Vespers', 60));
        expect(b.perch.sgn).toBe(1);
      }
      // some on the rim, more on the ledges
      const rim = colony.birds.filter((b) => b.perch.rim).length;
      expect(rim).toBeGreaterThanOrEqual(4);
      expect(rim).toBeLessThan(colony.birds.length * 0.45);
    });

    it('each have a place of their own: the lip of a ledge or of the rim, a cliff under it and open air in front', () => {
      for (let i = 0; i < colony.birds.length; i++) {
        const p = colony.birds[i].perch;
        const what = `bird ${i} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`;
        const ground = rt.heightFast(p.x, p.z);
        expect(Math.abs(ground - p.y), what).toBeLessThan(0.7);
        // well over the road, and never over it: on the wall
        const r = road(p.x, p.z);
        expect(p.y - rt.Y[r.i], what).toBeGreaterThan(18);
        expect(r.d, what).toBeGreaterThan(18);
        // five metres out from the lip the ground is far below; a metre back it is level
        expect(rt.heightFast(p.x + p.nx * 5, p.z + p.nz * 5), what).toBeLessThan(p.y - 4);
        expect(Math.abs(rt.heightFast(p.x - p.nx * 0.7, p.z - p.nz * 0.7) - p.y), what).toBeLessThan(1.2);
        for (let j = 0; j < i; j++) {
          const q = colony.birds[j].perch;
          expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), `${what} and bird ${j}`).toBeGreaterThan(0.6);
        }
      }
    });

    /** Every moment of a sortie, a tenth of a second apart: where the bird is and how far off its ledge. */
    function fly(b: Bird, loop: Loop, each: (x: number, y: number, z: number, out: number, tc: number) => void): void {
      const o = { x: 0, y: 0, z: 0 };
      for (let tc = 0; tc <= loop.dur + 0.05; tc += 0.1) {
        const a = birdAt(colony, b, loop, tc, o);
        each(o.x, o.y, o.z, a, tc);
      }
    }
    const leaders = colony.birds.filter((b, i) => b.lead === i);

    it('keep out of the way of the cars: never lower than 12 m over the road, a tumble counted in', () => {
      const least = def.birds!.overRoad ?? 12;
      expect(least).toBeGreaterThanOrEqual(12);
      let lowest = Infinity;
      for (const b of colony.birds) {
        for (const loop of [colony.birds[b.lead].day, colony.birds[b.lead].dusk]) {
          fly(b, loop, (x, y, z) => {
            const r = road(x, z);
            // (over the road and its run-off, and a pair's second bird a wingspan to the side)
            if (rt.tunnelMask[r.i] || r.d > 26) return;
            lowest = Math.min(lowest, y - TUMBLE_DROP * b.scale - rt.Y[r.i]);
          });
        }
      }
      expect(lowest).toBeGreaterThanOrEqual(least);
    });

    it('fly clear of the rock: the ground, the walls, the Gnomon, the arch and every stone that stands alone', () => {
      const rocks = def.birds!.keepOut!;
      expect(rocks.length).toBe(2);
      // what the birds keep out of is what the rock scenery builds: the needle inside its cylinder, the arch under its top
      const mesa = rt.def.scenery!.mesa!;
      const needle = mesa.needles![0];
      expect(Math.hypot(rocks[0].x - needle.x, rocks[0].z - needle.z)).toBeLessThan(1);
      expect(rocks[0].r).toBeGreaterThan(needle.radius + 4);
      expect(rocks[0].top).toBeGreaterThan(rt.heightFast(needle.x + needle.radius + 3, needle.z) + needle.height);
      const archS = resolveMark(rt.plan.marks, rt.length, mesa.arch!.at);
      const ai = Math.round(archS / rt.spacing);
      expect(Math.hypot(rocks[1].x - rt.X[ai], rocks[1].z - rt.Z[ai])).toBeLessThan(6);
      expect(rocks[1].top).toBeGreaterThan(rt.Y[ai] + mesa.arch!.rise + mesa.arch!.cap + 4);
      const stones = (mesa.standing ?? []).map((s) => ({ x: s.x, z: s.z, r: s.size * 0.75 + 2, top: rt.heightFast(s.x, s.z) + s.size + 2 }));
      expect(stones.length).toBeGreaterThan(10);
      for (const b of leaders) {
        for (const [name, loop] of [['day', b.day], ['dusk', b.dusk]] as const) {
          const what = `${name} sortie from ${b.perch.x.toFixed(0)}, ${b.perch.z.toFixed(0)}`;
          let least = Infinity;
          fly(b, loop, (x, y, z, out) => {
            const home = Math.hypot(x - b.perch.x, z - b.perch.z);
            // (near its own ledge it is as near the rock as a bird that lands on it must be)
            if (out > 0.5 && home > 12) least = Math.min(least, y - rt.heightFast(x, z));
            for (const k of rocks) if (y < k.top) expect(Math.hypot(x - k.x, z - k.z), what).toBeGreaterThan(k.r - 1.5);
            for (const k of stones) if (y < k.top) expect(Math.hypot(x - k.x, z - k.z), what).toBeGreaterThan(k.r);
          });
          expect(least, what).toBeGreaterThan(3);
        }
      }
    });

    it('fly as jackdaws do: no faster than 17 m/s, no jump, from the ledge and back to it', () => {
      for (const b of leaders) {
        for (const [name, loop] of [['day', b.day], ['dusk', b.dusk]] as const) {
          const what = `${name} sortie from ${b.perch.x.toFixed(0)}, ${b.perch.z.toFixed(0)}`;
          expect(loop.pts.length).toBe(LOOP_K * 4);
          for (const v of loop.pts) expect(Number.isFinite(v)).toBe(true);
          expect(loop.dur, what).toBeGreaterThan(25);
          expect(loop.dur, what).toBeLessThan(360);
          let px = NaN;
          let py = 0;
          let pz = 0;
          let fastest = 0;
          let far = 0;
          let length = 0;
          fly(b, loop, (x, y, z) => {
            if (!Number.isNaN(px)) {
              const step = Math.hypot(x - px, y - py, z - pz);
              fastest = Math.max(fastest, step / 0.1);
              length += step;
            }
            far = Math.max(far, Math.hypot(x - b.perch.x, z - b.perch.z));
            px = x;
            py = y;
            pz = z;
          });
          expect(fastest, what).toBeLessThan(17);
          // a real flight: hundreds of metres, well away from the ledge, at a jackdaw's pace on the whole
          expect(far, what).toBeGreaterThan(60);
          expect(length / loop.dur, what).toBeGreaterThan(8);
          expect(length / loop.dur, what).toBeLessThan(15);
          // it begins and ends on its ledge
          const o = { x: 0, y: 0, z: 0 };
          for (const tc of [0, loop.dur]) {
            expect(birdAt(colony, b, loop, tc, o)).toBe(0);
            expect(Math.hypot(o.x - b.perch.x, o.y - b.perch.y, o.z - b.perch.z), what).toBeLessThan(0.2);
          }
          expect(aloft(loop.dur / 2, loop.dur)).toBe(1);
          // the rock did not have to push it about on the way (a few times at most: a path that fought the ground is a bad path)
          expect(loop.pushed, what).toBeLessThanOrEqual(16);
        }
      }
    });

    it('wheel over the canyon by day and gather over the bowl toward dusk', () => {
      const g = def.birds!.gather;
      let overNarrows = 0;
      let overBowl = 0;
      for (const b of leaders) {
        // by day: most of a sortie within sight of its own cliff's wheels
        const mine = def.birds!.wheels.filter((w) => !w.cliffs || w.cliffs.includes(b.perch.cliff));
        let near = 0;
        let all = 0;
        fly(b, b.day, (x, _y, z, out) => {
          if (out < 1) return;
          all++;
          if (mine.some((w) => Math.hypot(x - w.x, z - w.z) < w.r[1] + 20)) near++;
        });
        expect(near / all, `day sortie from ${b.perch.x.toFixed(0)}, ${b.perch.z.toFixed(0)}`).toBeGreaterThan(0.25);
        if (b.perch.cliff === 0) overNarrows++;
        else overBowl++;
        // toward dusk: every sortie goes to the gathering, and turns there
        let there = 0;
        fly(b, b.dusk, (x, y, z) => {
          if (Math.hypot(x - g.x, z - g.z) < g.r[1] + 12 && y > g.y[0] - 8) there++;
        });
        expect(there * 0.1, `dusk sortie from ${b.perch.x.toFixed(0)}, ${b.perch.z.toFixed(0)}`).toBeGreaterThan(25);
      }
      expect(overNarrows).toBeGreaterThan(8);
      expect(overBowl).toBeGreaterThan(8);
    });

    it('fly some of them in pairs, wingtip to wingtip', () => {
      const seconds = colony.birds.filter((b, i) => b.lead !== i);
      expect(seconds.length).toBe(def.birds!.pairs);
      for (const b of seconds) {
        const first = colony.birds[b.lead];
        expect(Math.abs(b.offset)).toBeGreaterThan(WINGSPAN * first.scale);
        expect(Math.abs(b.offset)).toBeLessThan(WINGSPAN * first.scale * 1.4);
        expect(b.company).toBe(first.company);
        expect(b.lag).toBe(first.lag);
        // the next place along the same ledge
        expect(Math.hypot(b.perch.x - first.perch.x, b.perch.z - first.perch.z)).toBeLessThan(1.2);
        expect(b.day).toBe(first.day);
      }
    });

    it('are out by day, nearly all out toward dusk, and on their ledges at night and in the rain', () => {
      expect(hourOf(0, 0)).toBe(1);
      expect(hourOf(0.05, 0)).toBe(1);
      expect(hourOf(0.3, 0)).toBe(1);
      expect(hourOf(0.6, 0)).toBe(2);
      expect(hourOf(1, 0)).toBe(0);
      expect(hourOf(0, 0.55)).toBe(0);
      expect(hourOf(0.6, 1)).toBe(0);
      const n = colony.birds.length;
      const mean = (darkness: number, rain: number): { mean: number; least: number; most: number } => {
        const ro = new Roster(colony, 0, darkness, rain);
        let sum = 0;
        let k = 0;
        let least = Infinity;
        let most = 0;
        for (let t = 0; t < 1800; t += 1) {
          ro.step(t, darkness, rain);
          if (t % 10) continue;
          const out = ro.out(t);
          sum += out;
          k++;
          least = Math.min(least, out);
          most = Math.max(most, out);
        }
        return { mean: sum / k / n, least, most };
      };
      for (const d of [0, 0.05, 0.3]) {
        const day = mean(d, 0);
        // a loose company in the air and a few on the ledges, at every moment of half an hour
        expect(day.mean, `darkness ${d}`).toBeGreaterThan(0.4);
        expect(day.mean, `darkness ${d}`).toBeLessThan(0.82);
        expect(day.least, `darkness ${d}`).toBeGreaterThanOrEqual(8);
        expect(n - day.most, `darkness ${d}`).toBeGreaterThanOrEqual(2);
      }
      const dusk = mean(0.6, 0);
      expect(dusk.mean).toBeGreaterThan(0.68);
      expect(dusk.mean).toBeGreaterThan(mean(0.05, 0).mean);
      expect(mean(1, 0).most).toBe(0);
      expect(mean(0, 0.55).most).toBe(0);
      expect(mean(0.6, 1).most).toBe(0);
      // rain that comes in the middle of things: the ones that are out come home, and nobody leaves
      const ro = new Roster(colony, 0, 0, 0);
      for (let t = 0; t < 200; t += 1) ro.step(t, 0, 0);
      expect(ro.out(199)).toBeGreaterThan(8);
      let last = ro.out(199);
      for (let t = 200; t < 200 + 370; t += 1) {
        ro.step(t, 0.3, 0.55);
        const out = ro.out(t);
        expect(out).toBeLessThanOrEqual(last);
        last = out;
      }
      expect(last).toBe(0);
      // and a sortie is flown to its end: a bird is never taken off its curve part way
      const r2 = new Roster(colony, 0, 0, 0);
      const left = Float64Array.from(r2.left);
      const on = Uint8Array.from(r2.sortie);
      for (let t = 1; t < 400; t += 1) {
        r2.step(t, t > 100 ? 1 : 0, 0);
        for (let i = 0; i < n; i++) {
          const b = colony.birds[i];
          if (on[i] && r2.sortie[i] !== on[i]) {
            const dur = on[i] === 2 ? colony.birds[b.lead].dusk.dur : colony.birds[b.lead].day.dur;
            // (it was let go only once its time was up, or to leave again)
            expect(t - 1 - left[i] > dur - 1.01 || r2.sortie[i] !== 0, `bird ${i} at ${t}`).toBe(true);
          }
          on[i] = r2.sortie[i];
          left[i] = r2.left[i];
        }
      }
    });
  });

  // ── Vigil's stars ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  describe("Vigil's vault", () => {
    const plan = planVault(rt, def.vault!, 2, seed)!;
    const span = rt.tunnelSpans[0];

    it('is the old sky once round: 24 hours of right ascension from mouth to mouth, beginning where the Sun stands at the solstice', () => {
      expect(def.vault!.ra0).toBe(18);
      expect(plan.from).toBeGreaterThan(span[0]);
      expect(plan.to).toBeLessThan(span[1]);
      expect(plan.to - plan.from).toBeGreaterThan(400);
      // every figure a person would know is there, in the order of the night
      expect(plan.figures.length).toBe(FIGURES.length);
      const at = (name: string): number => plan.figures.find((f) => f.name === name)!.s;
      const order = ['Lyra', 'Cygnus', 'Pegasus', 'Cassiopeia', 'Pleiades', 'Taurus', 'Orion', 'Canis Major', 'Gemini', 'Leo', 'Ursa Major', 'Bootes', 'Scorpius'];
      for (let i = 1; i < order.length; i++) expect(at(order[i]), `${order[i]} after ${order[i - 1]}`).toBeGreaterThan(at(order[i - 1]));
      // Orion in the middle of the night, a little before half way; the Scorpion in the first light, by the far mouth
      const along = (name: string): number => (at(name) - plan.from) / (plan.to - plan.from);
      expect(along('Orion')).toBeGreaterThan(0.44);
      expect(along('Orion')).toBeLessThan(0.5);
      expect(along('Scorpius')).toBeGreaterThan(0.9);
      // north is the left wall: the Plough and Cassiopeia on the left, the Cross and the Scorpion on the right, Orion over the road
      const across = (name: string): number => plan.figures.find((f) => f.name === name)!.w;
      expect(across('Ursa Major')).toBeGreaterThan(3);
      expect(across('Cassiopeia')).toBeGreaterThan(3);
      expect(across('Crux')).toBeLessThan(-5);
      expect(across('Scorpius')).toBeLessThan(-2);
      expect(Math.abs(across('Orion'))).toBeLessThan(2);
    });

    it('keeps every figure in its true shape, and marks the star this world goes round', () => {
      // Orion's belt: three stars in a line, 1.4 and 1.4 degrees apart, at the figure's scale
      const orion = plan.stars.filter((s) => s.figure === 'Orion');
      expect(orion.length).toBe(FIGURES.find((f) => f.name === 'Orion')!.stars.length);
      const belt = orion.filter((s) => s.mag > 1.6 && s.mag < 2.3 && Math.abs(s.w - plan.figures.find((f) => f.name === 'Orion')!.w) < 1.2).sort((a, b) => a.s - b.s);
      expect(belt.length).toBeGreaterThanOrEqual(3);
      const d01 = Math.hypot(belt[1].s - belt[0].s, belt[1].w - belt[0].w);
      const d12 = Math.hypot(belt[2].s - belt[1].s, belt[2].w - belt[1].w);
      expect(d01 / d12).toBeGreaterThan(0.8);
      expect(d01 / d12).toBeLessThan(1.25);
      // the brightest star of the sky is Sirius
      const named = plan.stars.filter((s) => s.figure);
      const brightest = named.reduce((a, b) => (a.mag < b.mag ? a : b));
      expect(brightest.figure).toBe('Canis Major');
      // 18 Scorpii: one star, faint, north of the Scorpion (to the left of it on the vault), near the far mouth
      const home = plan.stars.filter((s) => s.home);
      expect(home.length).toBe(1);
      expect(home[0].mag).toBe(HOME_STAR[4]);
      expect(home[0].w).toBeGreaterThan(plan.figures.find((f) => f.name === 'Scorpius')!.w + 4);
      expect(plan.to - home[0].s).toBeLessThan(60);
      expect(equatorial(HOME_STAR)[1]).toBeCloseTo(-8.37, 1);
      // the Milky Way crosses the equator in the Eagle and in the Unicorn, and is highest in Cassiopeia
      expect(Math.abs(milkyWayDec(282.86))).toBeLessThan(0.01);
      expect(milkyWayDec(12.86)).toBeCloseTo(62.87, 1);
    });

    it('has stars enough, on the lining, and most of all low on the walls where they show the road', () => {
      expect(plan.stars.length).toBeGreaterThan(3500);
      expect(plan.stars.length).toBeLessThan(6000);
      const half = plan.vault.half;
      let low = 0;
      for (const s of plan.stars) {
        expect(s.s).toBeGreaterThanOrEqual(plan.from);
        expect(s.s).toBeLessThanOrEqual(plan.to);
        expect(Math.abs(s.w)).toBeLessThan(half);
        if (half - Math.abs(s.w) < plan.vault.wall) low++;
      }
      // the walls are a quarter of the lining and carry more than a third of the stars
      expect(plan.vault.wall / half).toBeLessThan(0.3);
      expect(low / plan.stars.length).toBeGreaterThan(0.34);
      // along all of it: no ten metres of tunnel with fewer than forty stars
      for (let s = plan.from; s + 10 <= plan.to; s += 10) expect(plan.stars.filter((st) => st.s >= s && st.s < s + 10).length, `at ${s.toFixed(0)}`).toBeGreaterThan(40);
      // fewer at Low, never few
      expect(planVault(rt, def.vault!, 0, seed)!.stars.length).toBeGreaterThan(1800);
    });

    it('is as bright at every hour: its lights are fitted to the exposure of the hour', () => {
      const ring = rt.info.orbital!;
      for (const tod of ['dawn', 'morning', 'noon', 'golden', 'dusk', 'night'] as TimeOfDay[]) {
        const hour = shadeHour(ring, tod);
        // what reaches the screen: the level times the hour's exposure over the exposure the vault takes the hour to have
        const shown = hour.exposure / exposureAt(hour.darkness);
        expect(shown, tod).toBeGreaterThan(0.8);
        expect(shown, tod).toBeLessThan(1.25);
      }
      // a star of the first magnitude well over what the bloom takes (1.6), the faintest the eye sees still there; the glow at the
      // foot of a wall a third of white, and the same light on the run-off beside the road
      expect(STAR_LEVEL * (0.22 + 1.5 * starFlux(1))).toBeGreaterThan(5);
      expect(STAR_LEVEL * (0.22 + 1.5 * starFlux(6))).toBeGreaterThan(1.6);
      expect(starFlux(0)).toBe(1);
      expect(HORIZON_LEVEL).toBeGreaterThan(0.25);
      expect(FLOOR_LEVEL).toBeGreaterThan(0.12);
    });
  });

  // ── the shade ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  describe('the shade', () => {
    const sites = planShade(rt, def.shade!, 2, seed);
    const site = (name: string) => sites.find((s) => s.name === name)!;

    it('is white, saffron and ochre cloth over the three open stands, the paddock and the bench above the hairpin', () => {
      expect(def.shade!.cloth.length).toBeGreaterThanOrEqual(3);
      expect(sites.map((s) => s.name).sort()).toEqual(['ledge0', 'paddock', 'stand1', 'stand2', 'stand3']);
      // the roofed grandstand has a roof
      expect(rt.def.scenery!.stands![0].roof).toBe(true);
      for (const k of [1, 2, 3]) expect(rt.def.scenery!.stands![k].roof).toBe(false);
      const used = new Set<number>();
      for (const s of sites) for (const c of [...s.sails, ...s.parasols]) used.add(c.colour);
      expect(used.size).toBe(def.shade!.cloth.length);
    });

    it('covers the seats of an open stand: nine in ten of them have cloth straight overhead, well clear of the heads', () => {
      for (const k of [1, 2, 3]) {
        const st = rt.def.scenery!.stands![k];
        const s = site(`stand${k}`);
        expect(s.sails.length).toBeGreaterThanOrEqual(Math.floor(st.length / 12));
        const sgn = st.side === 'L' ? 1 : -1;
        const S = sgn > 0 ? rt.L : rt.R;
        const mid = resolveMark(rt.plan.marks, rt.length, st.at);
        let seats = 0;
        let covered = 0;
        for (let ds = -st.length / 2 + 1.5; ds < st.length / 2 - 1; ds += 2.7) {
          const i = ((Math.round((mid + ds) / rt.spacing) % rt.count) + rt.count) % rt.count;
          const d0 = S.wall[i] + st.gap;
          const foot = rt.heightSD(i * rt.spacing, sgn * d0);
          for (let r = 0; r < st.rows; r += 2) {
            const d = d0 + (r + 0.5) * 0.84;
            const x = rt.X[i] + sgn * rt.HLX[i] * d;
            const z = rt.Z[i] + sgn * rt.HLZ[i] * d;
            // a head's height: the row's tread and a seated person
            const head = foot + 0.8 + r * 0.46 + 1.3;
            seats++;
            // (the cloth must be two metres over that head, or it is in the way of the row behind)
            if (shaded(s, x, head + 2, z)) covered++;
          }
        }
        expect(seats).toBeGreaterThan(200);
        expect(covered / seats, `stand ${k}`).toBeGreaterThan(0.9);
        // its masts stand off the road's own ground, behind the barrier
        for (const m of s.masts) expect(road(m.x, m.z).d, `stand ${k}`).toBeGreaterThan(S.wall[road(m.x, m.z).i] + 6);
      }
    });

    it('hangs a sail as cloth hangs: between its corners, its edges drawn in', () => {
      const p: [number, number, number] = [0, 0, 0];
      for (const s of sites) {
        for (const sl of s.sails) {
          const c = sl.corners;
          for (const [u, v, k] of [[0, 0, 0], [1, 0, 1], [1, 1, 2], [0, 1, 3]] as const) {
            sailPoint(c, u, v, p);
            expect(Math.hypot(p[0] - c[k][0], p[1] - c[k][1], p[2] - c[k][2])).toBeLessThan(1e-9);
          }
          // the middle of an edge is inside the straight line between its corners
          sailPoint(c, 0.5, 0, p);
          const mx = (c[0][0] + c[1][0]) / 2;
          const mz = (c[0][2] + c[1][2]) / 2;
          const cx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4;
          const cz = (c[0][2] + c[1][2] + c[2][2] + c[3][2]) / 4;
          expect(Math.hypot(p[0] - cx, p[2] - cz)).toBeLessThan(Math.hypot(mx - cx, mz - cz));
          // and no corner is nearer the ground than a person and a half is tall
          // (but for the stand outside Lauds, whose south end stands on the slope of the plateau's edge as the stand is placed now:
          // its sails follow its rows, wherever the ground is)
          if (s.name !== 'stand1') for (const k of c) expect(k[1] - rt.heightFast(k[0], k[2]), s.name).toBeGreaterThan(2.5);
        }
      }
    });

    it('shades the paddock behind the pit building, and the people in it', () => {
      const s = site('paddock');
      expect(s.sails.length).toBeGreaterThanOrEqual(20);
      expect(s.parasols.length).toBeGreaterThanOrEqual(50);
      expect(s.figures.length).toBeGreaterThan(150);
      // behind the building: the pit lane and the garages are 31 m deep from the pit wall, on the right of the Table
      for (const q of [...s.masts, ...s.parasols]) {
        const r = road(q.x, q.z);
        expect(q.x, 'west of the road').toBeGreaterThan(0);
        expect(r.d).toBeGreaterThan(rt.R.wall[r.i] + 31.5);
        expect(r.d).toBeLessThan(rt.R.wall[r.i] + 80);
        // on the levelled ground of the Table
        expect(Math.abs(rt.heightFast(q.x, q.z) - 70)).toBeLessThan(4);
      }
      // most of its people are in the shade
      let inShade = 0;
      for (const f of s.figures) if (shaded(s, f.x, f.y + f.h, f.z)) inShade++;
      expect(inShade / s.figures.length).toBeGreaterThan(0.8);
    });

    it('stands a row of parasols on the first bench of the wall above the hairpin, with the people who watch from there', () => {
      const s = site('ledge0');
      expect(s.parasols.length).toBeGreaterThanOrEqual(30);
      expect(s.figures.length).toBeGreaterThanOrEqual(s.parasols.length * 2);
      const apex = mark('Gnomon/m');
      const i0 = Math.round(apex / rt.spacing);
      for (const p of s.parasols) {
        const what = `parasol at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`;
        // on the bench: level ground twenty-odd metres over the floor of the bowl, a cliff in front and a cliff behind
        expect(p.y - rt.Y[i0], what).toBeGreaterThan(20);
        expect(p.y - rt.Y[i0], what).toBeLessThan(32);
        expect(Math.abs(rt.heightFast(p.x, p.z) - p.y), what).toBeLessThan(0.5);
        // outside the hairpin, behind its stand: 150 to 260 m from the apex
        const d = Math.hypot(p.x - rt.X[i0], p.z - rt.Z[i0]);
        expect(d, what).toBeGreaterThan(150);
        expect(d, what).toBeLessThan(260);
        for (const q of s.parasols) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z), what).toBeGreaterThan(2.8);
      }
      for (const f of s.figures) {
        expect(Math.abs(rt.heightFast(f.x, f.z) - f.y)).toBeLessThan(0.01);
        expect(f.y - rt.Y[i0]).toBeGreaterThan(20);
      }
    });
  });

  // ── the scrub ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  describe('the scrub', () => {
    const chunks = planScrub(rt, def.scrub!, 2, seed);
    const plants = chunks.flat();
    const lake = rt.def.terrain.lake!;

    it('is sage, dry grass and yucca on the floors of the canyons, in drifts, and reeds at the pool', () => {
      expect(plants.length).toBeGreaterThan(2500);
      expect(plants.length).toBeLessThan(9000);
      const count = (k: number): number => plants.filter((p) => p.kind === k).length;
      expect(count(PLANT.sage)).toBeGreaterThan(800);
      expect(count(PLANT.grass)).toBeGreaterThan(800);
      expect(count(PLANT.yucca)).toBeGreaterThan(250);
      expect(count(PLANT.reed)).toBeGreaterThan(100);
      // in the Wash, in the bowl and at the foot of the descent; a stretch of the lap out of sight is a mesh not drawn
      expect(chunks.filter((c) => c.length > 0).length).toBeGreaterThanOrEqual(8);
      const inWash = plants.filter((p) => p.z > 1250 && p.x > 330 && p.x < 900).length;
      const inBowl = plants.filter((p) => p.x > 900 && p.z > 600 && p.z < 1000).length;
      expect(inWash).toBeGreaterThan(600);
      expect(inBowl).toBeGreaterThan(600);
      // in drifts: of the cells of ground that could carry it, a third or more carry none
      const cell = (p: { x: number; z: number }): string => `${Math.floor(p.x / 12)},${Math.floor(p.z / 12)}`;
      const full = new Set(plants.map(cell));
      let bare = 0;
      let near = 0;
      for (const key of full) {
        const [cx, cz] = key.split(',').map(Number);
        for (const [dx, dz] of [[1, 0], [0, 1]]) {
          near++;
          if (!full.has(`${cx + dx},${cz + dz}`)) bare++;
        }
      }
      expect(bare / near).toBeGreaterThan(0.2);
      // the same every time, and thinner at a lower quality
      expect(planScrub(rt, def.scrub!, 2, seed).flat().length).toBe(plants.length);
      expect(planScrub(rt, def.scrub!, 0, seed).flat().length).toBeLessThan(plants.length * 0.6);
    });

    it('grows on level sand at the road\'s own height: none on the plateau, on a wall, on the run-offs or in the water', () => {
      const maxY = rt.def.scenery!.vegetation!.maxY!;
      for (const p of plants) {
        const what = `plant at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`;
        const ground = rt.heightFast(p.x, p.z);
        const r = road(p.x, p.z);
        if (p.kind === PLANT.reed) {
          // at the water's edge: its foot within half a metre of the pool's level, inside the pool's shore
          expect(Math.abs(p.y - lake.level), what).toBeLessThan(0.55);
          expect(Math.hypot(p.x - lake.x, p.z - lake.z), what).toBeLessThan(Math.max(lake.rx, lake.rz) * 1.6);
          expect(rt.stripMargin(p.x, p.z), what).toBeGreaterThan(0.5);
          continue;
        }
        expect(Math.abs(ground - p.y), what).toBeLessThan(0.01);
        // a floor: no higher than the trees grow, and within the scree's height of the road beside it
        expect(p.y, what).toBeLessThan(maxY);
        expect(Math.abs(p.y - rt.Y[r.i]), what).toBeLessThan(4.5);
        // level: no wall, no scree
        expect(Math.abs(rt.heightFast(p.x + 1.5, p.z) - p.y), what).toBeLessThan(0.3);
        expect(Math.abs(rt.heightFast(p.x, p.z + 1.5) - p.y), what).toBeLessThan(0.3);
        // off the road and everything that is the road's: its run-offs, its barriers and the strip beyond them
        expect(rt.stripMargin(p.x, p.z), what).toBeGreaterThanOrEqual(2);
        expect(rt.tunnelMask[r.i], what).toBe(0);
        // dry
        expect(p.y, what).toBeGreaterThan(lake.level + 0.2);
        // within sight of the road
        expect(r.d, what).toBeLessThan(def.scrub!.reach + 60);
      }
    });

    it('is a dozen triangles a plant', () => {
      const tris = scrubTriangles(chunks);
      expect(tris / plants.length).toBeLessThan(24);
      expect(tris).toBeLessThan(110_000);
    });
  });

  // ── the cost ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  it('costs a handful of draw calls, four programs and well under the budget of triangles, at every quality', () => {
    for (const tier of [0, 1, 2]) {
      const updaters: unknown[] = [];
      const ctx = { rt, q: { tier }, env: { darkness: 0.05, rain: 0, wetness: 0 }, disposables: [], updaters, envListeners: [], reserved: [], viewReserved: [] } as unknown as Ctx;
      const group = buildOasis(ctx)!;
      const cost = group.userData.xrOasis as { triangles: number; parts: Record<string, number>; meshes: number; materials: number };
      // one draw call for the vault, one for the birds, one a place of shade (five places), one a stretch of the lap with scrub
      // on it (a dozen round the lap, half of them in sight at the most: each is 400 m of it)
      expect(cost.meshes, `tier ${tier}`).toBeLessThanOrEqual(7 + Math.ceil(rt.length / 400));
      expect(cost.materials, `tier ${tier}`).toBe(4);
      // (all of it, everywhere: what is in view at once is a part of this)
      expect(cost.triangles, `tier ${tier}`).toBeLessThan(120_000);
      expect(cost.parts.scrub).toBeGreaterThan(8000);
      expect(cost.parts.birds).toBe(birdTriangles() * colonySize(def.birds!, tier));
      expect(birdTriangles()).toBeLessThan(90);
      expect(cost.parts.vault).toBeGreaterThan(5000);
      expect(cost.parts.shade).toBeGreaterThan(5000);
      // and every part of it keeps a clock or an hour of its own: something to call each frame
      expect(updaters.length).toBeGreaterThanOrEqual(4);
    }
  });
});
