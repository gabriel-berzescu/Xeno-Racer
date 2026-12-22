/**
 * buildTrackScene: orchestrates the visible world for a track.
 */
import * as THREE from 'three';
import type { EnvironmentState } from '../../core/contracts';
import type { TrackScene, TrackSceneOptions } from '../../core/systems';
import type { TrackRuntimeImpl } from '../runtime';
import { newCtx, qualityParams, yieldFrame } from './ctx';
import { buildBarriers, makeBarrierMaterials } from './barriers';
import { buildCity, occludersNear } from './city';
import { buildHabitat } from './habitat';
import { buildHarbour } from './harbour';
import { buildHarbourProps } from './harbourProps';
import { buildHover } from './hover';
import { buildStreet } from './street';
import { makeMaterials } from './materials';
import { buildNeon, reserveNeon } from './neon';
import { buildProps } from './props';
import { buildRockCuts, buildTunnels } from './rocks';
import { buildRoad } from './road';
import { buildTerrainTiles, REACH } from './terrainTiles';
import { buildTrees } from './trees';
import { buildWinterScenery } from './winter';
import { buildTufts } from './tufts';
import { buildOcean, buildWater } from './water';
import { buildGiants } from './giants';
import { buildFleet } from './fleet';
import { buildMesa } from './mesa';
import { buildOasis } from './oasis';
import { buildCountry } from './country';
import { buildTwine } from './twine';
import { loadTextures } from './textures';
import { setupWet, tintScene } from './wet';

export async function buildTrackScene(rt: TrackRuntimeImpl, opts: TrackSceneOptions): Promise<TrackScene> {
  const maxAniso = opts.renderer.capabilities.getMaxAnisotropy();
  const q = qualityParams(opts.quality, opts.vegetation, maxAniso);
  opts.onProgress?.(0.01, 'textures');
  const tex = await loadTextures(q.aniso, (f) => opts.onProgress?.(0.01 + 0.09 * f, 'textures'));
  const ctx = newCtx(rt, opts, tex, q);
  setupWet(ctx);
  const mats = makeMaterials(ctx);
  const root = ctx.root;
  root.name = `track:${rt.info.id}`;

  ctx.progress(0.12, 'terrain field');
  await yieldFrame();
  rt.ensureField();

  ctx.progress(0.2, 'road');
  root.add(buildRoad(ctx, mats));
  await yieldFrame();

  if (rt.def.scenery?.rockCuts) {
    const rc = buildRockCuts(ctx);
    ctx.rockFlags = rc.flags;
    root.add(rc.group);
  }
  ctx.progress(0.25, 'barriers');
  const barrierMats = makeBarrierMaterials(ctx);
  const tunnels = buildTunnels(ctx, barrierMats.concrete, mats.terrain);
  if (tunnels) root.add(tunnels);
  root.add(buildBarriers(ctx, barrierMats));
  await yieldFrame();

  // the harbour first: its dressing registers the quay lamps that the props build with the street lamps
  const harbour = buildHarbour(ctx);
  if (harbour) {
    root.add(harbour.group);
    const hp = buildHarbourProps(ctx, harbour.quays);
    if (hp) root.add(hp.group);
  }

  ctx.progress(0.27, 'buildings');
  // (the feet of a megacity circuit's rings of light: ground the city keeps clear of)
  reserveNeon(ctx);
  const props = buildProps(ctx, barrierMats, mats);
  root.add(props.group);
  await yieldFrame();

  ctx.progress(0.29, 'city');
  const city = buildCity(ctx);
  if (city) {
    root.add(city.group);
    // (a TV camera follows a car to 260 m away at most)
    for (const cam of props.tvCameras) cam.occluders = occludersNear(city.occluders, cam.position.x, cam.position.z, 280);
  }
  const street = buildStreet(ctx);
  if (street) root.add(street);
  // a megacity circuit's light strips, rings and sky traffic (after the city and the props: it dresses what they built)
  const neon = buildNeon(ctx);
  if (neon) root.add(neon);
  // an orbital circuit's hovering grandstands, drones and sky traffic (after the props: they keep clear of the TV cameras)
  const hover = buildHover(ctx, props.tvCameras);
  if (hover) root.add(hover);
  // a winter circuit's snowbanks, cabins, poles, reeds and crowds (after the props: they keep clear of the TV cameras)
  if (rt.def.winter) root.add(buildWinterScenery(ctx, mats.terrain));
  // an orbital habitat's rim works, stalks and settlements (before the trees: they keep off what it builds)
  const habitat = buildHabitat(ctx);
  if (habitat) root.add(habitat);
  // an island circuit's old wood and sea rocks, and its fleet (before the trees too)
  const giants = buildGiants(ctx);
  if (giants) root.add(giants);
  const fleet = buildFleet(ctx);
  if (fleet) root.add(fleet);
  // a canyon circuit's needle, arch, fallen and standing rock (before the trees too)
  const mesa = buildMesa(ctx);
  if (mesa) root.add(mesa);
  // a canyon circuit's birds, its people's shade and the night in its tunnel (before the trees: they keep off the masts)
  const oasis = buildOasis(ctx);
  if (oasis) root.add(oasis);
  // the country of a chessboard: hedges, brooks, mills, farms (before the trees: it plants its own, and they keep off it)
  const country = buildCountry(ctx);
  if (country) root.add(country);
  // a board circuit's wood of wound trees (after the country: it keeps off the brook; before the trees: they keep out of it)
  const twine = buildTwine(ctx, props.tvCameras);
  if (twine) root.add(twine);
  await yieldFrame();

  ctx.progress(0.3, 'terrain');
  root.add(await buildTerrainTiles(ctx, mats));

  ctx.progress(0.6, 'water');
  const water = buildWater(ctx);
  if (water) root.add(water);
  const sea = buildOcean(ctx, REACH);
  if (sea) root.add(sea);
  await yieldFrame();

  ctx.progress(0.65, 'trees');
  const trees = await buildTrees(ctx);
  if (trees) root.add(trees);
  // (no grass grows on snow, nor on the rock and sand of canyon country)
  const tufts = rt.def.winter || rt.def.terrain.canyon ? null : buildTufts(ctx);
  if (tufts) root.add(tufts);

  // every plain material below the root gets a wetness-aware tint (the road and terrain shaders do their own)
  if (!rt.def.winter) tintScene(ctx, root);
  ctx.progress(1, 'done');

  // the ground, for the sun visibility map: heights as drawn, over the terrain the tiles cover, around the circuit
  const b = rt.bounds;
  const scene: TrackScene = {
    root,
    terrain: {
      id: rt.info.id,
      height: (x, z) => rt.drawnHeight(x, z),
      extent: { minX: b.minX - REACH, maxX: b.maxX + REACH, minZ: b.minZ - REACH, maxZ: b.maxZ + REACH },
      focus: { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ },
    },
    update(dt, camera) {
      const time = performance.now() / 1000;
      for (const u of ctx.updaters) u(dt, camera, time);
    },
    setStartLights(state: number | null) {
      props.setStartLights(state);
    },
    setEnvironment(env: EnvironmentState) {
      ctx.env = env;
      const k = Math.min(1, Math.max(0, (env.darkness - 0.15) / 0.7));
      for (const g of ctx.nightGlow) g.mat.emissiveIntensity = g.day + (g.night - g.day) * k;
      for (const l of ctx.envListeners) l(env);
    },
    tvCameras: props.tvCameras,
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      for (const m of mats.all) m.dispose();
      for (const d of ctx.disposables) d.dispose();
      for (const t of tex.all) t.dispose();
    },
  };
  scene.setEnvironment(opts.env);
  return scene;
}
