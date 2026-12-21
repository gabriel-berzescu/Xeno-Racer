/**
 * The rock of a canyon circuit that a height field cannot make (`SceneryDef.mesa`): a needle, an arch over the road, the mouths of
 * a tunnel, fallen stone at the feet of the walls and standing stone on the flats. All of it is the stone of the canyon's own walls
 * (mesaMat.ts, mesaStone.ts), so that each piece reads as left standing when the rest wore away.
 *
 * A circuit without the block gets nothing of this: no object, no material, no program.
 */
import * as THREE from 'three';
import type { Ctx } from './ctx';
import { makeMesaMaterials } from './mesaMat';
import { emitSpire, needleSpires } from './mesaNeedle';
import { bakeZenith, smoothNormals, StoneBuf } from './mesaStone';

/** A buffer as a mesh of the rock: its normals smoothed, its ledges' shade worked out. */
function meshOf(b: StoneBuf, mat: THREE.Material, name: string): THREE.Mesh {
  const nor = smoothNormals(b.pos, b.idx);
  bakeZenith(b, nor);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aRock', new THREE.BufferAttribute(new Float32Array(b.rock), 3));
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
  const stats = { triangles: 0, parts: {} as Record<string, number> };
  const add = (b: StoneBuf, name: string): void => {
    if (!b.n) return;
    const m = meshOf(b, mats.rock, name);
    group.add(m);
    ctx.disposables.push(m.geometry);
    stats.triangles += b.tris;
    stats.parts[name] = b.tris;
  };

  // the needles
  if (def.needles?.length) {
    const b = new StoneBuf();
    def.needles.forEach((n, i) => {
      for (const s of needleSpires(n, ground, seed + 7 * i, detail)) emitSpire(b, s);
      ctx.reserved.push((x, z, m) => (x - n.x) * (x - n.x) + (z - n.z) * (z - n.z) < (n.radius + m) * (n.radius + m));
    });
    add(b, 'mesa_needles');
  }

  group.userData.xrMesa = stats;
  return group;
}
