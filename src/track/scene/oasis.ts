/**
 * What lives in a canyon circuit (`SceneryDef.oasis`): the jackdaws of its walls (oasisBirds.ts), the cloth its people sit under
 * (oasisShade.ts), the night sky on the vault of its tunnel (oasisVault.ts) and the scrub of its floors (oasisScrub.ts).
 *
 * Each is one mesh, one material and one program, made with the scene: nothing is built, and no program compiled, after the race
 * has started (what an hour or the weather takes away is drawn at nothing, not hidden). A circuit without the block gets nothing
 * of this: no object, no material, no program.
 */
import * as THREE from 'three';
import type { Ctx } from './ctx';
import { buildBirds } from './oasisBirds';
import { buildScrub } from './oasisScrub';
import { buildShade } from './oasisShade';
import { buildVault } from './oasisVault';

export function buildOasis(ctx: Ctx): THREE.Object3D | null {
  const def = ctx.rt.def.scenery?.oasis;
  if (!def) return null;
  const group = new THREE.Group();
  group.name = 'oasis';
  const seed = def.seed ?? 1;
  const parts: Record<string, number> = {};
  let triangles = 0;
  const add = (name: string, built: { mesh: THREE.Object3D; triangles: number } | null): void => {
    if (!built) return;
    group.add(built.mesh);
    parts[name] = built.triangles;
    triangles += built.triangles;
  };
  if (def.vault) add('vault', buildVault(ctx, def.vault, seed));
  if (def.birds) add('birds', buildBirds(ctx, def.birds, seed));
  if (def.shade) {
    const shade = buildShade(ctx, def.shade, seed);
    add('shade', shade && { mesh: shade.group, triangles: shade.triangles });
  }
  // (after the shade: nothing grows where a mast stands)
  if (def.scrub) {
    const scrub = buildScrub(ctx, def.scrub, seed);
    add('scrub', scrub && { mesh: scrub.group, triangles: scrub.triangles });
  }
  let meshes = 0;
  const materials = new Set<THREE.Material>();
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    meshes++;
    materials.add(m.material as THREE.Material);
  });
  group.userData.xrOasis = { triangles, parts, meshes, materials: materials.size };
  return group;
}
