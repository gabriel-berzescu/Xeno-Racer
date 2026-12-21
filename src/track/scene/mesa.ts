/**
 * The rock of a canyon circuit that a height field cannot make (`SceneryDef.mesa`): a needle, an arch over the road, the mouths of
 * a tunnel, fallen stone at the feet of the walls and standing stone on the flats. All of it is the stone of the canyon's own walls
 * (mesaMat.ts, mesaStone.ts), so that each piece reads as left standing when the rest wore away.
 *
 * A circuit without the block gets nothing of this: no object, no material, no program.
 */
import * as THREE from 'three';
import type { TrackRuntimeImpl } from '../runtime';
import type { Ctx } from './ctx';
import { rememberedGround, slideToSun } from './giantsShade';
import { archRibbon, archSpec, emitArch, inArch } from './mesaArch';
import { balancedShape, emitStone, finShape, hoodooShape, placeStones, standingReach, stoneReach, type StandingShape } from './mesaLoose';
import { makeMesaMaterials } from './mesaMat';
import { emitSpire, needleSpires, spireHull } from './mesaNeedle';
import { emitMouth, inMouth, mouthLintel, mouthSpecs } from './mesaPortal';
import { bakeZenith, creased, smoothNormals, StoneBuf } from './mesaStone';

/** The share of the fallen stone that lies at all, by quality tier. */
const SHARE = [0.45, 0.7, 1, 1.2];

/** A buffer as a geometry of the rock: its normals smoothed, its ledges' shade worked out (`ledges`: at this grid, in metres; 0: it has none). */
function geometryOf(b: StoneBuf, ledges: number): THREE.BufferGeometry {
  const nor = smoothNormals(b.pos, b.idx);
  if (ledges > 0) bakeZenith(b, nor, ledges);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aRock', new THREE.BufferAttribute(new Float32Array(b.rock), 3));
  geo.setIndex(new THREE.BufferAttribute(b.n > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx), 1));
  geo.computeBoundingSphere();
  return geo;
}

/** A shape that is set down in many places, as a geometry: edged where it broke (`creased`), its ledges' shade worked out first. */
function shapeGeometry(b: StoneBuf, ledges: number): THREE.BufferGeometry {
  if (ledges > 0) bakeZenith(b, smoothNormals(b.pos, b.idx), ledges);
  const c = creased(b, Math.cos((38 * Math.PI) / 180));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(c.pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(c.nor, 3));
  geo.setAttribute('aRock', new THREE.BufferAttribute(c.rock, 3));
  geo.computeBoundingSphere();
  return geo;
}

/** `edged`: with an edge where its faces meet sharply (a needle's ledges and joints), not smooth all over (an arch's worn faces). */
function meshOf(b: StoneBuf, mat: THREE.Material, name: string, edged: boolean): THREE.Mesh {
  const mesh = new THREE.Mesh(edged ? shapeGeometry(b, 0.5) : geometryOf(b, 0.5), mat);
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  // (the stand-ins cast for it)
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

/** One shape set down in many places: `at[i]` is where, `inst` the two numbers of each (the bed a fallen stone came from, or -1000; its tone). */
function instancesOf(geo: THREE.BufferGeometry, mat: THREE.Material, name: string, at: THREE.Matrix4[], inst: number[]): THREE.InstancedMesh {
  geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(inst), 2));
  const mesh = new THREE.InstancedMesh(geo, mat, at.length);
  at.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

/** A level polygon of `n` corners as plain triangles (a stand-in caster: see `buildMesa`). */
function disc(pos: number[], idx: number[], x: number, y: number, z: number, rx: number, rz: number, yaw: number, n: number): void {
  const o = pos.length / 3;
  pos.push(x, y, z);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const lx = Math.cos(a) * rx;
    const lz = Math.sin(a) * rz;
    pos.push(x + lx * Math.cos(yaw) + lz * Math.sin(yaw), y, z - lx * Math.sin(yaw) + lz * Math.cos(yaw));
    idx.push(o, o + 1 + i, o + 1 + ((i + 1) % n));
  }
}

/**
 * Is a point of the map over the road, or within `margin` metres beyond one of its barriers? The road's elevation there if it is,
 * null if not.
 */
export function overRoadOf(rt: TrackRuntimeImpl, margin: number): (x: number, z: number) => number | null {
  return (x, z) => {
    const i = rt.nearestSample(x, z);
    const d = (x - rt.X[i]) * rt.HLX[i] + (z - rt.Z[i]) * rt.HLZ[i];
    return d <= rt.wallLeft[i] + margin && d >= -(rt.wallRight[i] + margin) ? rt.py[i] : null;
  };
}

export function buildMesa(ctx: Ctx): THREE.Object3D | null {
  const rt = ctx.rt;
  const def = rt.def.scenery?.mesa;
  if (!def) return null;
  const group = new THREE.Group();
  group.name = 'mesa';
  const mats = makeMesaMaterials(ctx);
  const seed = def.seed ?? 1;
  const detail = [0.62, 0.8, 1, 1.12][ctx.q.tier];
  const ground = (x: number, z: number): number => rt.drawnHeight(x, z);
  const stats = { triangles: 0, casterTriangles: 0, stones: 0, standing: 0, parts: {} as Record<string, number> };
  // what stands in for the rock where its shadow is cast: plain triangles, slid down the light's own ray into the cascades
  const castPos: number[] = [];
  const castIdx: number[] = [];
  const cast = (p: { pos: number[]; idx: number[] }): void => {
    const o = castPos.length / 3;
    for (const v of p.pos) castPos.push(v);
    for (const i of p.idx) castIdx.push(o + i);
  };
  const add = (b: StoneBuf, name: string, edged = false): void => {
    if (!b.n) return;
    const m = meshOf(b, mats.rock, name, edged);
    group.add(m);
    ctx.disposables.push(m.geometry);
    stats.triangles += b.tris;
    stats.parts[name] = b.tris;
  };

  // the needles
  if (def.needles?.length) {
    const b = new StoneBuf();
    def.needles.forEach((n, i) => {
      for (const s of needleSpires(n, ground, seed + 7 * i, detail)) {
        emitSpire(b, s);
        cast(spireHull(s, 10, 14));
      }
      ctx.reserved.push((x, z, m) => (x - n.x) * (x - n.x) + (z - n.z) * (z - n.z) < (n.radius + m) * (n.radius + m));
    });
    add(b, 'mesa_needles', true);
  }

  // the arch
  if (def.arch) {
    const a = archSpec(rt, def.arch, seed + 301);
    const b = new StoneBuf();
    emitArch(b, a, ground, overRoadOf(rt, a.margin + 0.6), detail);
    add(b, 'mesa_arch');
    cast(archRibbon(a));
    ctx.reserved.push((x, z, m) => inArch(a, x, z, m));
  }

  // the mouths of the tunnels that go into the rock
  {
    const b = new StoneBuf();
    for (const td of rt.def.tunnels ?? []) {
      if (!td.rockMouths) continue;
      mouthSpecs(rt, td, seed + 701).forEach((m) => {
        // (the ground over the tube: the land where it is higher than the cover rocks.ts lays over the tube's sides)
        const over = (x: number, z: number): number => {
          const across = Math.abs((x - m.cx) * m.lx + (z - m.cz) * m.lz);
          const k = Math.min(1, Math.max(0, (across - (m.a + 0.5)) / 8.5));
          return Math.max(rt.fieldHeight(x, z), m.cy + m.cover * (1 - k * k * (3 - 2 * k))) - 0.5;
        };
        emitMouth(b, m, over, ground, detail);
        cast(mouthLintel(m));
        ctx.reserved.push((x, z, mg) => inMouth(m, x, z, mg));
      });
    }
    add(b, 'mesa_mouths');
  }

  // the standing rock: each kind one shape, set down where the def says
  const blocked = (x: number, z: number, m: number): boolean => ctx.reserved.some((r) => r(x, z, m));
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3();
  if (def.standing?.length) {
    const shapes: Record<string, StandingShape> = { hoodoo: hoodooShape(seed + 11, detail), balanced: balancedShape(seed + 13, detail), fin: finShape(seed + 17, detail) };
    for (const kind of ['hoodoo', 'balanced', 'fin'] as const) {
      const list = def.standing.filter((d) => d.kind === kind);
      if (!list.length) continue;
      const sh = shapes[kind];
      const at: THREE.Matrix4[] = [];
      const inst: number[] = [];
      list.forEach((d, i) => {
        const k = d.size / sh.natural;
        const bearing = ((d.yaw ?? (i * 67 + 20) % 180) * Math.PI) / 180;
        // (the shape's long side is its own x; a bearing is east of north on a map whose x runs west)
        const yaw = Math.atan2(-Math.cos(bearing), -Math.sin(bearing));
        const y = ground(d.x, d.z) - 0.3 * k;
        at.push(new THREE.Matrix4().compose(new THREE.Vector3(d.x, y, d.z), new THREE.Quaternion().setFromAxisAngle(up, yaw), new THREE.Vector3(k, k, k)));
        inst.push(-1000, 0.94 + 0.1 * ((i * 37) % 7) / 7);
        if (kind === 'fin') disc(castPos, castIdx, d.x + Math.cos(yaw) * k, y + sh.girthAt * k, d.z - Math.sin(yaw) * k, 10.5 * k, sh.girth * k * 0.8, yaw, 8);
        else disc(castPos, castIdx, d.x, y + sh.girthAt * k, d.z, sh.girth * k * 0.85, sh.girth * k * 0.85, 0, 8);
        const reach = standingReach(d);
        ctx.reserved.push((x, z, m) => (x - d.x) * (x - d.x) + (z - d.z) * (z - d.z) < (reach + m) * (reach + m));
      });
      const geo = shapeGeometry(sh.buf, 0.25);
      const m = instancesOf(geo, mats.rock, `mesa_${kind}`, at, inst);
      group.add(m);
      ctx.disposables.push(geo);
      stats.triangles += sh.buf.tris * at.length;
      stats.parts[m.name] = sh.buf.tris * at.length;
      stats.standing += at.length;
    }
  }

  // the fallen stone: three sizes of block
  {
    const stones = placeStones(rt, def, seed + 501, SHARE[ctx.q.tier], blocked);
    for (let kind = 0; kind < 3; kind++) {
      const list = stones.filter((s) => s.kind === kind);
      if (!list.length) continue;
      const b = new StoneBuf();
      emitStone(b, kind, seed + 23 * (kind + 1));
      const at: THREE.Matrix4[] = [];
      const inst: number[] = [];
      for (const s of list) {
        axis.set(Math.cos(s.tiltYaw), 0, Math.sin(s.tiltYaw));
        quat.setFromAxisAngle(axis, s.tilt).multiply(new THREE.Quaternion().setFromAxisAngle(up, s.yaw));
        at.push(mat4.compose(new THREE.Vector3(s.x, s.y, s.z), quat, new THREE.Vector3(s.size, s.size, s.size)).clone());
        inst.push(s.bed, s.tone);
        if (kind === 2) disc(castPos, castIdx, s.x, s.y + 0.1 * s.size, s.z, s.size * 0.8, s.size * 0.8, 0, 6);
      }
      const geo = shapeGeometry(b, 0);
      const m = instancesOf(geo, mats.rock, `mesa_stone${kind}`, at, inst);
      group.add(m);
      ctx.disposables.push(geo);
      stats.triangles += b.tris * at.length;
      stats.parts[m.name] = b.tris * at.length;
    }
    stats.stones = stones.length;
    const solid = stones.filter((s) => s.kind > 0);
    if (solid.length) {
      ctx.reserved.push((x, z, m) => {
        for (let i = 0; i < solid.length; i++) {
          const r = stoneReach(solid[i].size) + m;
          if ((x - solid[i].x) * (x - solid[i].x) + (z - solid[i].z) * (z - solid[i].z) < r * r) return true;
        }
        return false;
      });
    }
  }

  // the stand-ins: one mesh that draws nothing and casts for all of it. Whatever is more than twenty metres over the ground is
  // slid down the light's own ray to that height, where every cascade holds it (giantsShade.ts): at the zenith that is straight
  // down, and a needle's shadow is its own foot; under the light of the arch at night it is a little way to the north.
  if (castIdx.length) {
    const basePos = new Float32Array(castPos);
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(castPos), 3));
    // (normals nothing reads: without them the cascades would draw it with a depth program of its own)
    const nor = new Float32Array(castPos.length);
    for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
    cg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    cg.setIndex(new THREE.BufferAttribute(castPos.length / 3 > 65535 ? new Uint32Array(castIdx) : new Uint16Array(castIdx), 1));
    cg.computeBoundingSphere();
    const cm = new THREE.Mesh(cg, mats.caster);
    cm.name = 'mesa_caster';
    cm.matrixAutoUpdate = false;
    cm.castShadow = true;
    cm.receiveShadow = false;
    group.add(cm);
    ctx.disposables.push(cg);
    stats.casterTriangles = castIdx.length / 3;
    const last = new THREE.Vector3();
    const remembered = rememberedGround(ground);
    ctx.envListeners.push((env) => {
      const s = env.sunDirection;
      if (last.lengthSq() > 0 && last.dot(s) > 0.999994) return;
      last.copy(s);
      const a = cg.getAttribute('position') as THREE.BufferAttribute;
      slideToSun(basePos, a.array as Float32Array, s.x, s.y, s.z, remembered);
      a.needsUpdate = true;
      cg.computeBoundingSphere();
    });
  }

  group.userData.xrMesa = stats;
  return group;
}
