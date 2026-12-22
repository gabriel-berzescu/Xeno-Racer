/**
 * The Twine: the wood on the eighth square of a board circuit (`SceneryDef.twine`), in which every tree is two trunks wound round each
 * other, all with one hand (twineTree.ts says which, and why). twinePlace.ts says where they stand, twineShade.ts how the sun comes
 * between them, twineMat.ts what they are drawn with.
 *
 * What is drawn: the bark and the leaves (trees, arches, ferns, bluebells, flowers, snails) merged into two meshes for each half of
 * the wood, so that the half behind the camera is not drawn; the stand-ins that cast its shadow; the beams of the sun; the motes.
 *
 * A circuit without the block gets nothing of this: no object, no material, no program.
 */
import * as THREE from 'three';
import { mulberry32 } from '../math';
import { Occluders, occludersNear } from './cityLots';
import type { Ctx } from './ctx';
import type { Blocked } from './giantsPlace';
import { rememberedGround, slideToSun } from './giantsShade';
import type { TrackScene } from '../../core/systems';
import { makeTwineMaterials } from './twineMat';
import { cameraViews, COIL, placeFloor, placeTwins, twineInside, type Twin } from './twinePlace';
import { TwineShade, type TwinShape } from './twineShade';
import { emitArch, emitCarpet, emitSnail, emitTuft, emitTwin, TILE, TwineBuf } from './twineTree';

/** How near the road a tree is built in full, and how near in part (m from the centre line), by quality tier. */
const FULL = [0, 30, 42, 56];
const PART = [48, 70, 88, 120];
/** The share of the wood away from the road that stands at all, and of what grows under it, by quality tier. */
const SHARE = [0.55, 0.78, 1, 1];
const UNDER = [0.35, 0.65, 1, 1.2];
const BEAMS = [24, 48, 80, 100];
const MOTES = [0, 500, 1000, 1400];

function meshOf(b: TwineBuf, mat: THREE.Material, name: string, wind: boolean): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.nor), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.uv), 2));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.col), 3));
  geo.setAttribute('aSun', new THREE.BufferAttribute(new Float32Array(b.n).fill(1), 1));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(b.glow), 1));
  if (wind) geo.setAttribute('aWind', new THREE.BufferAttribute(new Float32Array(b.wind), 1));
  geo.setIndex(new THREE.BufferAttribute(b.n > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx), 1));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  // (the stand-ins cast for it)
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildTwine(ctx: Ctx, cams: TrackScene['tvCameras'] = []): THREE.Object3D | null {
  const rt = ctx.rt;
  const def = rt.def.scenery?.twine;
  if (!def) return null;
  const group = new THREE.Group();
  group.name = 'twine';
  const tier = ctx.q.tier;
  const blocked: Blocked = {
    ground: (x, z, m) => ctx.reserved.some((r) => r(x, z, m)),
    view: cameraViews(rt, cams),
  };
  const { twins, arches } = placeTwins(rt, def, blocked, SHARE[tier]);
  // (what a camera sees further off it sees between the trunks, as one would: the director is told where they are, as it is of a town's houses)
  const occ = new Occluders();
  for (const t of twins) {
    if (t.kind === 'young') continue;
    const e = t.r * (COIL + 0.35);
    occ.add([[t.x - e, t.z - e], [t.x + e, t.z - e], [t.x + e, t.z + e], [t.x - e, t.z + e]], t.y + t.h * 0.4, 0);
  }
  const trunks = occ.build();
  for (const cam of cams) {
    const near = occludersNear(trunks, cam.position.x, cam.position.z, 280);
    if (near.length) cam.occluders = cam.occluders ? Float32Array.from([...cam.occluders, ...near]) : near;
  }
  const floor = placeFloor(rt, def, twins, blocked, UNDER[tier]);
  // (its own dice: the scene's are left as they were for whoever builds after)
  const rnd = mulberry32((def.seed ?? 1) ^ 0x1b873593);
  const mats = makeTwineMaterials(ctx);
  const shade = new TwineShade();
  const drawn = (x: number, z: number): number => rt.drawnHeight(x, z);

  // the wood in two halves, across the board's files: whichever the camera has behind it is not drawn
  const a = def.area;
  const mid = (a.u0 + a.u1) / 2;
  const half = (x: number, z: number): number => (x * a.ux + z * a.uz < mid ? 0 : 1);
  const parts = [0, 1].map(() => ({ bark: new TwineBuf(), leaf: new TwineBuf() }));
  const lodOf = (t: Twin): number => (t.road < FULL[tier] ? 0 : t.road < PART[tier] ? 1 : 2);
  const shapes = new Map<Twin, TwinShape>();
  for (const t of twins) {
    const p = parts[half(t.x, t.z)];
    shapes.set(t, emitTwin(t, lodOf(t), p.bark, p.leaf, shade));
  }
  for (const h of arches) {
    const p = parts[half(h.a.x, h.a.z)];
    emitArch(h, shapes.get(h.a)!, shapes.get(h.b)!, p.bark, p.leaf, shade, tier >= 2 ? 0 : 1);
  }
  for (const c of floor.carpet) emitCarpet(parts[half(c.x, c.z)].leaf, c, 0.8 + 0.3 * rnd(), drawn);
  for (const f of floor.ferns) emitTuft(parts[half(f.x, f.z)].leaf, f, TILE.fern, 0.45 + 0.3 * rnd(), 0.75);
  for (const f of floor.bells) emitTuft(parts[half(f.x, f.z)].leaf, f, TILE.bells, 0.95 + 0.35 * rnd(), 0.72);
  let snails = 0;
  for (const t of twins) {
    if (t.kind === 'young' || t.road > FULL[2] || snails >= (def.snails ?? 14) || rnd() < 0.45) continue;
    // on whichever trunk is on the road's side at that height, on the side of it that the road sees, climbing
    const s = shapes.get(t)!;
    const h = 3.2 + 6 * rnd();
    const p = { x: 0, z: 0, r: 0 };
    const q = { x: 0, z: 0, r: 0 };
    s.at(0, h, p);
    s.at(1, h, q);
    const k = p.x * t.rx + p.z * t.rz > q.x * t.rx + q.z * t.rz ? 0 : 1;
    s.at(k, h, p);
    s.at(k, h + 0.5, q);
    const tl = Math.hypot(q.x - p.x, 0.5, q.z - p.z);
    const f: [number, number, number] = [(q.x - p.x) / tl, 0.5 / tl, (q.z - p.z) / tl];
    const d = t.rx * f[0] + t.rz * f[2];
    const up: [number, number, number] = [t.rx - f[0] * d, -f[1] * d, t.rz - f[2] * d];
    const ul = Math.hypot(...up);
    for (let i = 0; i < 3; i++) up[i] /= ul;
    const r = p.r * 1.03 + t.r * 0.35 * Math.exp(-h / (0.62 * t.r));
    emitSnail(parts[half(t.x, t.z)].leaf, [t.x + p.x + up[0] * r, t.y + h + up[1] * r, t.z + p.z + up[2] * r], up, f, 0.95 + 0.5 * rnd(), rnd);
    snails++;
  }

  const meshes: { mesh: THREE.Mesh; probe: Int32Array }[] = [];
  const tris: Record<string, number> = {};
  parts.forEach((p, i) => {
    for (const [b, mat, name, wind] of [
      [p.bark, mats.bark, `twine_bark_${i}`, false],
      [p.leaf, mats.leaf, `twine_leaf_${i}`, true],
    ] as const) {
      if (!b.n) continue;
      const mesh = meshOf(b, mat, name, wind);
      group.add(mesh);
      ctx.disposables.push(mesh.geometry);
      meshes.push({ mesh, probe: Int32Array.from(b.probe) });
      tris[name] = b.tris;
    }
  });

  // the stand-ins that cast its shadows
  const c = shade.casters();
  const base = new Float32Array(c.count * 3);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.count * 3), 3));
  cg.setAttribute('uv', new THREE.BufferAttribute(c.uv, 2));
  // (normals nothing reads: see giants.ts on the warm-up's depth programs)
  const nor = new Float32Array(c.count * 3);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  cg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  cg.setIndex(new THREE.BufferAttribute(c.idx, 1));
  const caster = new THREE.Mesh(cg, mats.caster);
  caster.name = 'twine_caster';
  caster.matrixAutoUpdate = false;
  caster.castShadow = true;
  caster.receiveShadow = false;
  group.add(caster);
  ctx.disposables.push(cg);
  tris.twine_caster = c.idx.length / 3;

  // the beams: a card each; where they are is worked out with the light
  const nBeams = BEAMS[tier];
  const bg = new THREE.BufferGeometry();
  const bPos = new Float32Array(nBeams * 12);
  const bRay = new Float32Array(nBeams * 12);
  const bBeam = new Float32Array(nBeams * 16);
  const bIdx: number[] = [];
  for (let i = 0; i < nBeams; i++) bIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  bg.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bg.setAttribute('aRay', new THREE.BufferAttribute(bRay, 3));
  bg.setAttribute('aBeam', new THREE.BufferAttribute(bBeam, 4));
  bg.setIndex(bIdx);
  const cx = mid * a.ux + ((a.v0 + a.v1) / 2) * a.vx;
  const cz = mid * a.uz + ((a.v0 + a.v1) / 2) * a.vz;
  bg.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, drawn(cx, cz) + 30, cz), Math.hypot(a.u1 - a.u0, a.v1 - a.v0) / 2 + 60);
  const beams = new THREE.Mesh(bg, mats.beams);
  beams.name = 'twine_beams';
  beams.matrixAutoUpdate = false;
  beams.renderOrder = 3;
  group.add(beams);
  ctx.disposables.push(bg);
  tris.twine_beams = nBeams * 2;
  // where a beam may land: in the wood, on the road or within sight of it
  const land: { x: number; y: number; z: number; w: number }[] = [];
  const inWood: number[] = [];
  for (let i = 0; i < rt.count; i++) if (twineInside(def, rt.X[i], rt.Z[i]) > 6) inWood.push(i);
  for (let n = 0; n < 1400 && inWood.length; n++) {
    const i = inWood[Math.floor(rnd() * inWood.length)];
    const d = (rnd() - 0.5) * 2 * 62;
    const x = rt.X[i] + rt.HLX[i] * d;
    const z = rt.Z[i] + rt.HLZ[i] * d;
    if (twineInside(def, x, z) > 6) land.push({ x, y: drawn(x, z), z, w: 1.3 + 2.4 * rnd() });
  }

  // the light: worked out when the scene is built, and again whenever it has moved by a fifth of a degree
  const last = new THREE.Vector3();
  const ground = rememberedGround(drawn);
  let seen: Float32Array | undefined;
  ctx.envListeners.push((env) => {
    const s = env.sunDirection;
    if (last.lengthSq() > 0 && last.dot(s) > 0.999994) return;
    last.copy(s);
    const t0 = performance.now();
    seen = shade.solve(s.x, s.y, s.z, seen);
    for (const { mesh, probe } of meshes) {
      const at = mesh.geometry.getAttribute('aSun') as THREE.BufferAttribute;
      const out = at.array as Float32Array;
      for (let i = 0; i < out.length; i++) out[i] = probe[i] < 0 ? 1 : seen[probe[i]];
      at.needsUpdate = true;
    }
    shade.casterPositions(s.x, s.y, s.z, base);
    const at = cg.getAttribute('position') as THREE.BufferAttribute;
    slideToSun(base, at.array as Float32Array, s.x, s.y, s.z, ground);
    at.needsUpdate = true;
    cg.computeBoundingSphere();
    // the beams: where the sun reaches the ground and hardly reaches it a few steps to either side
    let n = 0;
    const sh = Math.hypot(s.x, s.z) || 1;
    const qx = -s.z / sh;
    const qz = s.x / sh;
    const len = Math.min(95, 62 / Math.max(0.05, s.y));
    for (let i = 0; i < land.length && n < nBeams; i++) {
      const l = land[i];
      const v = shade.seen(l.x, l.y + 0.5, l.z, s.x, s.y, s.z);
      // (and its way down is through the wood, not past the side of it)
      if (v < 0.4 || twineInside(def, l.x + (s.x / sh) * 45, l.z + (s.z / sh) * 45) < 4) continue;
      const g = l.w + 2.6;
      if (shade.seen(l.x + qx * g, l.y + 0.5, l.z + qz * g, s.x, s.y, s.z) + shade.seen(l.x - qx * g, l.y + 0.5, l.z - qz * g, s.x, s.y, s.z) > 1.25) continue;
      for (let k = 0; k < 4; k++) {
        const o = n * 4 + k;
        bPos.set([l.x, l.y - 0.5, l.z], o * 3);
        bRay.set([s.x * len, s.y * len, s.z * len], o * 3);
        bBeam.set([k === 0 || k === 3 ? -1 : 1, k < 2 ? 0 : 1, l.w, v], o * 4);
      }
      n++;
    }
    bBeam.fill(0, n * 16);
    for (const name of ['position', 'aRay', 'aBeam']) (bg.getAttribute(name) as THREE.BufferAttribute).needsUpdate = true;
    stats.beams = n;
    stats.lightMs = performance.now() - t0;
  });

  // pollen by day, glow-worms by night
  const nMotes = MOTES[tier];
  if (nMotes) {
    const pos = new Float32Array(nMotes * 3);
    const col = new Float32Array(nMotes * 3);
    const mote = new Float32Array(nMotes * 4);
    for (let i = 0; i < nMotes; i++) {
      const worm = i % 3 === 0;
      const at = worm && floor.ferns.length ? floor.ferns[Math.floor(rnd() * floor.ferns.length)] : land[Math.floor(rnd() * land.length)];
      pos[i * 3] = at.x + (rnd() - 0.5) * 9;
      pos[i * 3 + 1] = at.y + (worm ? 0.5 + 3 * rnd() * rnd() : 1 + 16 * rnd() * rnd());
      pos[i * 3 + 2] = at.z + (rnd() - 0.5) * 9;
      const k = worm ? 1.5 + 1.5 * rnd() : 0.5 + 0.7 * rnd();
      col.set(worm ? [0.55 * k, 1.0 * k, 0.42 * k] : [1.0 * k, 0.86 * k, 0.5 * k], i * 3);
      mote.set([rnd(), 0.5 + 0.8 * rnd(), worm ? 0.3 + 0.2 * rnd() : 0.07 + 0.07 * rnd(), worm ? 1 : 0], i * 4);
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    mg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    mg.setAttribute('aMote', new THREE.BufferAttribute(mote, 4));
    mg.computeBoundingSphere();
    mg.boundingSphere!.radius += 6;
    const pts = new THREE.Points(mg, mats.motes);
    pts.name = 'twine_motes';
    pts.matrixAutoUpdate = false;
    group.add(pts);
    ctx.disposables.push(mg);
  }

  // The ground is the wood's: ordinary trees and whatever else asks with a margin of several metres keep out of it altogether; the
  // grass, which asks with one of a metre or so, only where a tree stands.
  ctx.reserved.push((x, z, m) => {
    const inside = twineInside(def, x, z);
    if (inside < -20) return false;
    if (m >= 3 && inside > -m) return true;
    for (let i = 0; i < twins.length; i++) {
      const t = twins[i];
      const r = t.root * 0.75 + m;
      if ((x - t.x) * (x - t.x) + (z - t.z) * (z - t.z) < r * r) return true;
    }
    return false;
  });

  const kinds: Record<string, number> = {};
  for (const t of twins) kinds[t.kind] = (kinds[t.kind] ?? 0) + 1;
  const stats = {
    kinds,
    arches: arches.length,
    snails,
    carpet: floor.carpet.length,
    bells: floor.bells.length,
    ferns: floor.ferns.length,
    probes: shade.probeCount,
    triangles: Object.values(tris).reduce((p, q) => p + q, 0),
    tris,
    lods: [0, 1, 2].map((l) => twins.filter((t) => t.kind !== 'young' && lodOf(t) === l).length),
    beams: 0,
    lightMs: 0,
  };
  group.userData.xrTwine = stats;
  return group;
}
