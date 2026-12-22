/**
 * The country of a chessboard (`SceneryDef.country`): what the farmers of Alice Ring put on their squares. Hedges on the lines between
 * the files and what is clipped at their ends (countryHedge.ts), brooks on the lines between the ranks (countryBrook.ts), mills
 * (countryMill.ts), farms of two hands and what they leave in the fields (countryFarm.ts), a poem in mirror writing, a clock, finger-posts
 * (countryPrint.ts). Where everything stands is worked out in countryPlan.ts, from the ground and the board as they are.
 *
 * Everything here has a hand, and one rule says which: on the first lap things go with the clock and climb to the right.
 *
 * Four materials: the country's own (countryKit.ts: once for what stands still, once instanced for the sails), the printed atlas, and the
 * lake's water. All is made with the scene, and what an hour takes away is drawn at nothing: no program is compiled after the start. A
 * circuit without the block gets no object, no material and no program.
 */
import * as THREE from 'three';
import type { Ctx } from './ctx';
import { buildWaterMesh, emitBanks, emitParapet } from './countryBrook';
import { emitBale, emitFarm, emitScarecrow, emitStack } from './countryFarm';
import { clearPieces, emitEgg, emitGate, emitHedge, emitPiece, planPieces } from './countryHedge';
import { CountryBuf, Frame, hash, lin, makeCountryMaterial, makeShared } from './countryKit';
import { buildSails, emitTower } from './countryMill';
import { FARM_R, Land, MILL, WaterNear, boardAt, cutGates, planBrooks, planFarms, planFields, planHedges, planBridges, planMills, planTrees } from './countryPlan';
import { BOARD, PrintBuf, TILE, buildPrint, emitBoard, emitClock, emitPost, planClock, planPoem } from './countryPrint';

/** Hedges and banks are built round and whole this near the road (m), by quality. */
const NEAR = [70, 90, 120, 160];
/** What stands near the road is merged in cells of the map, about this large (m): they are culled one by one, and cast. */
const CELL = 640;

export function buildCountry(ctx: Ctx): THREE.Group | null {
  const def = ctx.rt.def.scenery?.country;
  if (!def) return null;
  const rt = ctx.rt;
  const tier = ctx.q.tier;
  const seed = def.seed ?? 1;
  const taken = (x: number, z: number, m: number): boolean => ctx.reserved.some((r) => r(x, z, m));
  const blocked = (x: number, z: number, m: number): boolean => ctx.viewReserved.some((r) => r(x, z, m));
  const land = new Land(rt, def, taken);
  const group = new THREE.Group();
  group.name = 'country';

  // ── the plan ──
  const mills = planMills(land);
  const farms = planFarms(land);
  const courses = planBrooks(land);
  const water = new WaterNear(courses);
  const cut = cutGates(land, planHedges(land, water, farms, mills, tier), 260);
  const pieces = planPieces(land, cut.hedges, blocked);
  const hedges = clearPieces(cut.hedges, pieces);
  const boards = planPoem(land);
  const clock = planClock(rt, land);
  const fields = planFields(land, water, farms, mills, (n) => hash(seed * 5 + n), [0.5, 0.75, 1, 1][tier]).filter((f) => !blocked(f.x, f.z, 1));

  // ── what stands still: the near country in cells, and one mesh that casts nothing: the far hedges, the banks and their reeds ──
  const b = rt.bounds;
  const cells = new Map<string, CountryBuf>();
  // (the circuit's own rectangle cut up; what lies beyond it belongs to the cell at the edge)
  const cut1 = (v: number, lo: number, hi: number): number => {
    const n = Math.max(1, Math.round((hi - lo) / CELL));
    return Math.min(n - 1, Math.max(0, Math.floor(((v - lo) / (hi - lo)) * n)));
  };
  const of = (x: number, z: number): CountryBuf => {
    const key = `${cut1(x, b.minX, b.maxX)}_${cut1(z, b.minZ, b.maxZ)}`;
    let q = cells.get(key);
    if (!q) cells.set(key, (q = new CountryBuf()));
    return q;
  };
  const far = new CountryBuf();
  const total = (): number => [...cells.values()].reduce((a, q) => a + q.triangles, far.triangles);
  const print = new PrintBuf();
  const near = NEAR[tier];
  const parts: Record<string, number> = {};
  const count = (name: string, make: () => void): void => {
    const before = total();
    make();
    parts[name] = total() - before;
  };
  count('hedges', () => {
    for (const h of hedges) {
      const mid = h.pts[h.pts.length >> 1];
      emitHedge(of(mid.x, mid.z), h, near, true, seed);
      emitHedge(far, h, near, false, seed);
    }
    for (const g of cut.gates) emitGate(new Frame(of(g.x, g.z), g.x, g.y, g.z, g.yaw), 2.05);
  });
  count('pieces', () => {
    for (const p of pieces) emitPiece(of(p.x, p.z), p, tier);
  });
  count('brooks', () => {
    emitBanks(far, land, courses, def.brooks.width, near, tier, seed);
  });
  const bridges = planBridges(land);
  count('bridges', () => {
    for (const p of bridges) emitParapet(new Frame(of(p.x, p.z), p.x, p.y, p.z, p.yaw), p.first);
  });
  count('mills', () => {
    mills.forEach((m, i) => emitTower(new Frame(of(m.x, m.z), m.x, m.y, m.z, m.yaw), m.white, seed + i));
  });
  count('farms', () => {
    farms.forEach((f, i) => emitFarm(of(f.x, f.z), land, f, seed + i));
  });
  count('fields', () => {
    const coats = [0x33405c, 0x6b2f2a, 0x2f4a3a, 0x5a4a30].map((c) => lin(c));
    for (const t of fields) {
      const f = new Frame(of(t.x, t.z), t.x, t.y, t.z, t.yaw);
      if (t.kind === 'bale') {
        const r = 1.15 + 0.2 * hash(t.seed);
        emitBale(f, r, 0.75);
        for (const s of [1, -1] as const) print.disc(f, [0, r * 0.96, 0.75 * s], r, s, TILE.bale);
      } else if (t.kind === 'stack') emitStack(f, 0.9 + 0.3 * hash(t.seed));
      else emitScarecrow(new Frame(of(t.x, t.z), t.x, t.y, t.z, t.yaw, false, 1.35), coats[t.seed & 3], t.seed);
    }
  });
  count('written', () => {
    boards.forEach((p, i) => emitBoard(print, of(p.x, p.z), p, i));
    if (clock) emitClock(print, of(clock.x, clock.z), clock);
    for (const p of def.posts ?? []) {
      const k = Math.round(rt.wrapS(land.mark(p.at)) / rt.spacing) % rt.count;
      const sgn = p.side === 'L' ? 1 : -1;
      const d = (sgn > 0 ? rt.L : rt.R).wall[k] + p.gap;
      const x = rt.X[k] + rt.HLX[k] * sgn * d;
      const z = rt.Z[k] + rt.HLZ[k] * sgn * d;
      emitPost(print, of(x, z), new Frame(of(x, z), x, land.y(x, z), z, Math.atan2(-rt.HTX[k], -rt.HTZ[k]) + 0.12 * sgn, false, 1.3), 1);
    }
    if (def.egg) {
      const k = Math.round(rt.wrapS(land.mark(def.egg.at)) / rt.spacing) % rt.count;
      const sgn = def.egg.side === 'L' ? 1 : -1;
      const d = (sgn > 0 ? rt.L : rt.R).wall[k] + def.egg.gap;
      const x = rt.X[k] + rt.HLX[k] * sgn * d;
      const z = rt.Z[k] + rt.HLZ[k] * sgn * d;
      // along the road, its +x the way the road goes: down the fall
      emitEgg(of(x, z), x, land.y(x, z), z, Math.atan2(-rt.HTZ[k], rt.HTX[k]));
    }
  });

  const shared = makeShared(ctx);
  const mat = makeCountryMaterial(ctx, shared);
  let triangles = 0;
  const add = (buf: CountryBuf, name: string, casts: boolean): void => {
    if (!buf.count) return;
    const geo = buf.build();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    ctx.disposables.push(geo);
    triangles += buf.triangles;
  };
  for (const [key, q] of cells) add(q, `country_${key}`, true);
  add(far, 'country_low', false);

  // ── what moves ──
  const sails = buildSails(ctx, mills, mat, shared, seed);
  group.add(sails.mesh);
  triangles += sails.triangles;
  parts.sails = sails.triangles;
  const wet = buildWaterMesh(ctx, courses, def.brooks.width);
  if (wet.mesh) group.add(wet.mesh);
  triangles += wet.triangles;
  parts.water = wet.triangles;
  const written = buildPrint(ctx, land, print, shared);
  if (written) group.add(written);
  triangles += print.idx.length / 3;

  // ── the trees it plants go into the one tree system; and nothing else is planted on it ──
  const trees = planTrees(land, courses, hedges, farms, mills, (n) => hash(seed * 11 + n), pieces);
  const extra = (ctx.extraTrees ??= {});
  for (const t of trees) {
    (extra[t.species] ??= []).push({ x: t.x, y: land.y(t.x, t.z) - 0.2, z: t.z, yaw: hash(Math.round(t.x * 7 + t.z)) * Math.PI * 2, s: t.s, tint: t.tint, hue: t.hue, w: t.w });
  }
  const half = def.brooks.width / 2;
  const S = def.board.square;
  const discs: [number, number, number][] = [
    ...farms.map((f): [number, number, number] => [f.x, f.z, FARM_R]),
    ...mills.map((m): [number, number, number] => [m.x, m.z, MILL.foot + 1]),
    ...pieces.map((p): [number, number, number] => [p.x, p.z, 2.4]),
    ...fields.map((f): [number, number, number] => [f.x, f.z, 1.4]),
    ...boards.flatMap((p): [number, number, number][] => [-0.62, 0.62].map((s) => [p.x + (Math.cos(p.yaw) * s * BOARD.w) / 2, p.z - (Math.sin(p.yaw) * s * BOARD.w) / 2, 1.5])),
  ];
  // (nobody plants a wood in front of a mill, a clipped knight or a page of the poem)
  const tall: [number, number, number][] = [
    ...pieces.map((p): [number, number, number] => [p.x, p.z, 11]),
    ...mills.map((m): [number, number, number] => [m.x, m.z, MILL.sail + 5]),
    ...boards.map((p): [number, number, number] => [p.x, p.z, BOARD.w * 0.75]),
  ];
  const within = (l: [number, number, number][], x: number, z: number, m: number): boolean => {
    for (const d of l) {
      const dx = x - d[0];
      const dz = z - d[1];
      const r = d[2] + m;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  };
  ctx.reserved.push((x, z, m) => {
    if (within(discs, x, z, m)) return true;
    if (water.dist(x, z) < half + 0.9 + m) return true;
    const f = boardAt(def.board, x, z)[0];
    return Math.abs(f - Math.round(f)) * S < 0.8 + m && !land.kept(x, z);
  });
  ctx.viewReserved.push((x, z, m) => within(tall, x, z, m));

  group.userData.xrCountry = { triangles, parts, trees: trees.length, mills, farms, courses: courses.length, hedges: hedges.length, pieces, boards, clock, bridges, fields };
  return group;
}
