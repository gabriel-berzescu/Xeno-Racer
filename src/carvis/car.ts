/**
 * CarVisual implementation: assembles the shared geometry, per-car materials, wheels, lights and
 * animates them from VehicleState.
 *
 * Three detail levels share one set of cached geometry per (car, quality):
 *   LOD0  player / close-up : sculpted body, glass, real wheels, brakes, cabin, driver, steering wheel
 *   LOD1  AI, near          : coarser body + wheels, driver bust
 *   LOD2  AI, far           : ~5k-triangle baked-colour body + 4 dark tyres
 */
import {
  AddEquation,
  CustomBlending,
  OneFactor,
  SrcAlphaFactor,
  ZeroFactor,
  Box3,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  LOD,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Sphere,
  SpotLight,
  Vector3,
} from 'three';
import { bodyCgZ, type CarDefinition, type DamageMode, type EnvironmentState, type Livery, type QualityLevel, type VehicleState } from '../core/contracts';
import { CarDamage, ImpactObserver, MAX_DENTS, hullOf, turnOverEvent, type CarDamageControl, type DamageEvent } from '../core/damage';
import { mechanicalEffects, mechanicalProfile, neutralEffects } from '../core/mechanical';
import type { CarVisual } from '../core/systems';
import { VERTEX_STRIDE, type BodyData, type MovingPartData, type PartData } from './build';
import { makeDamageGeometry, partBounds } from './damageGeometry';
import { anyLampFlickers, packDamage, settleDentDepth } from './damageUniforms';
import { PART } from './blueprint';
import { loadCarData } from './dataSource';
import { createInteriorMaterial } from './interiorMaterial';
import { computeLayout, isFormula04, wheelLook } from './layouts';
import { createMirrorRig, type MirrorRig } from './mirrors';
import { paintLivery, type LiveryTextures, type LiveryTier } from './livery';
import { acquireTireTextTexture } from './textures';
import { createBodyMaterials, createFarMaterial, createPillarMaterial, type BodyMaterials } from './materials';
import { createWheelMaterial } from './wheelMaterial';

/** Tunables the render/game side may want to adjust. */
export const CARVIS_TUNING = {
  /** SpotLight intensity (candela) for the player's headlights at full darkness. */
  headlightIntensity: 120,
  headlightDistance: 110,
  headlightAngle: 0.62,
  /** darkness above which the real spotlights switch on (avoids a shader recompile every frame) */
  headlightOnDarkness: 0.3,
  /** metres from camera where AI cars swap to the far LOD */
  farLodDistance: 55,
};

interface GeoSet {
  paint0: BufferGeometry;
  glass0: BufferGeometry;
  paint1: BufferGeometry;
  glass1: BufferGeometry;
  far: BufferGeometry;
  wheel0: [BufferGeometry, BufferGeometry];
  cal0: [BufferGeometry, BufferGeometry];
  wheel1: [BufferGeometry, BufferGeometry];
  cal1: [BufferGeometry, BufferGeometry];
  cabin: BufferGeometry;
  driver: BufferGeometry;
  driverLite: BufferGeometry;
  steer: BufferGeometry;
  /** the parts that move with the car's state (the active aero's flaps), each with its hinge */
  moving: Array<{ geo: BufferGeometry; m: MovingPartData }>;
  /** the halo's central pillar out of paint0 (null: the body has none), drawn faint in the cockpit view */
  pillar: BufferGeometry | null;
  refs: number;
}
const geoCache = new Map<string, GeoSet>();

function attachAttrs(g: BufferGeometry, ib: InterleavedBuffer): void {
  g.setAttribute('position', new InterleavedBufferAttribute(ib, 3, 0));
  g.setAttribute('normal', new InterleavedBufferAttribute(ib, 3, 3));
  g.setAttribute('aZ0', new InterleavedBufferAttribute(ib, 4, 6));
  g.setAttribute('aZ1', new InterleavedBufferAttribute(ib, 4, 10));
  g.setAttribute('aZ2', new InterleavedBufferAttribute(ib, 4, 14));
  g.setAttribute('aZ3', new InterleavedBufferAttribute(ib, 4, 18));
}

function bodyGeos(d: BodyData): { paint: BufferGeometry; glass: BufferGeometry } {
  const ib = new InterleavedBuffer(d.vertices, VERTEX_STRIDE);
  const box = new Box3().setFromArray([...d.bounds.min, ...d.bounds.max]);
  const sphere = box.getBoundingSphere(new Sphere());
  const mk = (idx: Uint32Array): BufferGeometry => {
    const g = new BufferGeometry();
    attachAttrs(g, ib);
    g.setIndex(new BufferAttribute(idx, 1));
    g.boundingBox = box;
    g.boundingSphere = sphere;
    return g;
  };
  return { paint: mk(d.paintIndex), glass: mk(d.glassIndex) };
}

/** The paint triangles of the halo's central pillar (PART.halo, zone channel 14 < 0), over paint0's own vertices; null when there are none. */
function pillarGeo(d: BodyData, paint: BufferGeometry): BufferGeometry | null {
  const v = d.vertices;
  const idx = d.paintIndex;
  const out: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const o = idx[t] * VERTEX_STRIDE + 6;
    if (Math.round(v[o + 13]) === PART.halo && v[o + 14] < 0) out.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  if (out.length === 0) return null;
  const g = new BufferGeometry();
  for (const k of ['position', 'normal', 'aZ0', 'aZ1', 'aZ2', 'aZ3']) g.setAttribute(k, paint.getAttribute(k));
  g.setIndex(new BufferAttribute(Uint32Array.from(out), 1));
  g.boundingBox = paint.boundingBox;
  g.boundingSphere = paint.boundingSphere;
  return g;
}

function farGeo(d: BodyData): BufferGeometry {
  const n = d.vertices.length / VERTEX_STRIDE;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const o = i * VERTEX_STRIDE;
    pos[i * 3] = d.vertices[o];
    pos[i * 3 + 1] = d.vertices[o + 1];
    pos[i * 3 + 2] = d.vertices[o + 2];
    nor[i * 3] = d.vertices[o + 3];
    nor[i * 3 + 1] = d.vertices[o + 4];
    nor[i * 3 + 2] = d.vertices[o + 5];
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(d.colors ?? new Float32Array(n * 3).fill(1), 3));
  g.setIndex(new BufferAttribute(d.index, 1));
  const box = new Box3().setFromArray([...d.bounds.min, ...d.bounds.max]);
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}

function partGeometry(d: PartData, sphereR = 3.2): BufferGeometry {
  const ib = new InterleavedBuffer(d.vertices, VERTEX_STRIDE);
  const g = new BufferGeometry();
  attachAttrs(g, ib);
  g.setIndex(new BufferAttribute(d.index, 1));
  // instanced meshes: culling must cover every wheel position of the car (root-local), so use a generous sphere
  g.boundingSphere = new Sphere(new Vector3(0, 0.4, 0), sphereR);
  g.boundingBox = new Box3(new Vector3(-1.4, 0, -2.6), new Vector3(1.4, 1.2, 2.6));
  return g;
}

function buildGeoSet(data: Awaited<ReturnType<typeof loadCarData>>): GeoSet {
  const b0 = bodyGeos(data.lod0);
  const b1 = bodyGeos(data.lod1);
  const w0 = data.wheels0, w1 = data.wheels1;
  const dual = (a: PartData, b: PartData): [BufferGeometry, BufferGeometry] => {
    const ga = partGeometry(a);
    return [ga, a === b ? ga : partGeometry(b)];
  };
  return {
    paint0: b0.paint,
    glass0: b0.glass,
    paint1: b1.paint,
    glass1: b1.glass,
    far: farGeo(data.lod2),
    wheel0: dual(w0.front, w0.rear),
    cal0: [partGeometry(w0.caliperFront), partGeometry(w0.caliperRear)],
    wheel1: dual(w1.front, w1.rear),
    cal1: [partGeometry(w1.caliperFront), partGeometry(w1.caliperRear)],
    cabin: partGeometry(data.interior.cabin),
    driver: partGeometry(data.interior.driver),
    driverLite: partGeometry(data.interior.driverLite),
    steer: partGeometry(data.interior.wheel),
    moving: (data.moving ?? []).map((m) => ({ geo: movingGeometry(m.data, data.lod0), m })),
    pillar: pillarGeo(data.lod0, b0.paint),
    refs: 0,
  };
}

/** A moving part's mesh: in the body frame, culled with the body (a flap turns a few degrees about a hinge inside the body's box). */
function movingGeometry(d: PartData, body: BodyData): BufferGeometry {
  const ib = new InterleavedBuffer(d.vertices, VERTEX_STRIDE);
  const g = new BufferGeometry();
  attachAttrs(g, ib);
  g.setIndex(new BufferAttribute(d.index, 1));
  const box = new Box3().setFromArray([...body.bounds.min, ...body.bounds.max]);
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}

function disposeGeoSet(s: GeoSet): void {
  const seen = new Set<BufferGeometry>();
  for (const g of [s.paint0, s.glass0, s.paint1, s.glass1, s.far, ...s.wheel0, ...s.cal0, ...s.wheel1, ...s.cal1, s.cabin, s.driver, s.driverLite, s.steer, ...s.moving.map((m) => m.geo), ...(s.pillar ? [s.pillar] : [])]) {
    if (seen.has(g)) continue;
    seen.add(g);
    g.dispose();
  }
}

// scratch for laying the headlight glow on the road
const _gP = new Vector3();
const _gN = new Vector3();
const _gF = new Vector3();
const _gX = new Vector3();
const _gM = new Matrix4();
const _gI = new Matrix4();
const _gT = new Vector3();
const _gS = new Vector3(6.5, 15, 1);

// shared, tiny resources
let glowTex: CanvasTexture | null = null;
function groundGlowTexture(): CanvasTexture {
  if (glowTex) return glowTex;
  const W = 64;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  // canvas top maps to the plane edge nearest the car. A beam: it fades in just past the nose, widens as it reaches ahead and
  // dies away at the sides and the far end. (A plain gradient was brightest along the near edge, and that edge, three car widths
  // wide, showed as a hard bright line across the road beside the nose.)
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    const along = Math.min(1, v / 0.07) ** 2 * (1 - v) ** 1.7;
    const half = 0.3 + 0.7 * Math.min(1, v * 2.2);
    for (let x = 0; x < W; x++) {
      const u = Math.abs((x + 0.5) / W - 0.5) * 2;
      const across = Math.max(0, 1 - (u / half) ** 2) ** 1.5;
      const i = (y * W + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 240;
      img.data[i + 2] = 212;
      img.data[i + 3] = Math.round(255 * 0.62 * along * across);
    }
  }
  g.putImageData(img, 0, 0);
  glowTex = new CanvasTexture(c);
  return glowTex;
}

const AX_Y = new Vector3(0, 1, 0);
const AX_X = new Vector3(1, 0, 0);
const AX_Z = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);

const _mq = new Quaternion();
const _mp = new Vector3();
const _mt = new Vector3();
/**
 * Where a moving part stands (Blueprint.moving), as its matrix in the body frame: turned by its angle times `drive` (0..1, clamped)
 * about the axis through its pivot. At 0 it is the identity: the part as it was built.
 */
export function poseMoving(m: Pick<MovingPartData, 'pivot' | 'axis' | 'angle'>, drive: number, out: Matrix4): Matrix4 {
  _mq.setFromAxisAngle(_mt.set(m.axis[0], m.axis[1], m.axis[2]), m.angle * Math.min(1, Math.max(0, drive)));
  _mp.set(m.pivot[0], m.pivot[1], m.pivot[2]);
  // p' = pivot + R (p - pivot)
  _mt.copy(_mp).applyQuaternion(_mq).negate().add(_mp);
  return out.compose(_mt, _mq, ONE);
}

/**
 * How far the steering wheel turns each way at full lock (rad): the front wheels' lock times the steering ratio of the body style, at most
 * one and a quarter turns. (A single-seater's steering wheel, the 2026 car's yoke and the 2004 car's butterfly, turns 120 degrees each way:
 * hands on its grips never cross.)
 */
export function steeringLock(def: CarDefinition): number {
  const style = def.visual.style;
  const steerRatio = style === 'prototype' ? 7 : style === 'coupe' ? 12.5 : style === 'suv' ? 15 : style === 'formula' ? 5 : style === 'hyper' ? 11 : 13;
  return Math.min(Math.PI * 2.5, def.physics.chassis.maxSteer * steerRatio);
}

export async function createCarVisual(def: CarDefinition, livery: Livery, quality: QualityLevel): Promise<CarVisual> {
  const spec = def.visual;
  const dbgCell = (globalThis as { __CARVIS_CELL__?: number }).__CARVIS_CELL__;
  const key = `${def.id}|${quality}|${dbgCell ?? ''}|${JSON.stringify(spec)}`;
  const data = await loadCarData(def.id, spec, quality, false, dbgCell);
  let gs = geoCache.get(key);
  if (!gs) {
    gs = buildGeoSet(data);
    geoCache.set(key, gs);
  }
  gs.refs++;
  const layout = computeLayout(spec);

  const root = new Group();
  root.name = `car:${def.id}`;

  // ── body materials + livery ───────────────────────────────────────────────
  const mats: BodyMaterials = createBodyMaterials();
  const U = mats.uniforms;
  const dbgMode = (globalThis as { __CARVIS_DBG__?: string }).__CARVIS_DBG__;
  U.uDbg.value = dbgMode === 'zones' ? 1 : dbgMode === 'normal' ? 2 : dbgMode === 'zebra' ? 3 : dbgMode === 'clay' ? 4 : 0;
  // AI cars (the default) paint a smaller livery atlas; setPlayer(true) upgrades it to the full quality tier
  let tier: LiveryTier = 'ai';
  let curLivery: Livery = livery;
  let textures: LiveryTextures = paintLivery(livery, layout.livery, tier);
  U.uSide.value = textures.side;
  U.uTop.value = textures.top;
  U.uEnd.value = textures.end;
  U.uRange.value.set(layout.livery.zNose, layout.livery.zTail, layout.livery.yMax, layout.livery.halfW);
  if (data.lod0.info) U.uProj.value.set(...data.lod0.info.projector);
  if (spec.style === 'prototype') {
    U.uGlassAlpha.value = 0.42;
    U.uInteriorCarbon.value = 1;
  }
  // (the single-seater has no glass; the inside of its tub is carbon, and so is the hypercar's behind its glass)
  if (spec.style === 'formula' || spec.style === 'hyper') U.uInteriorCarbon.value = 1;

  const farMat = createFarMaterial(U);
  let farBaseRough = farMat.roughness;
  let lastWet = 0;

  const interiorMat = createInteriorMaterial();
  const IU = interiorMat.uniforms;
  IU.uScreenC.value.set(...data.interior.screen);

  const applyLivery = (l: Livery): void => {
    U.uPrimary.value.set(l.primary);
    U.uSecond.value.set(l.secondary);
    U.uAccent.value.set(l.accent);
    U.uFlake.value = l.metallic ? 1 : 0;
    U.uFinish.value = l.finish;
    curLivery = l;
    textures = paintLivery(l, layout.livery, tier, textures);
    farBaseRough = 0.3 + 0.5 * l.finish;
    farMat.roughness = farBaseRough * (1 - 0.5 * lastWet);
    IU.uAccent.value.set(l.accent);
    IU.uPrimary.value.set(l.primary);
  };
  applyLivery(livery);

  const mkStatic = (g: BufferGeometry, m: Mesh['material'], shadow: boolean): Mesh => {
    const mesh = new Mesh(g, m);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  };

  // ── wheels ─────────────────────────────────────────────────────────────────
  const look = wheelLook(spec.style, spec.formulaEra);
  // (a grooved racing tyre has a program of its own with its grooves in it; every other car's is the one it always was)
  const wheelMat = createWheelMaterial(undefined, look.grooves ? { grooves: true } : undefined);
  const WU = wheelMat.uniforms;
  if (look.grooves) WU.uGrooves.value.set(...look.grooves);
  WU.uRimColor.value.setRGB(...look.rimColor);
  WU.uRimMetal.value = look.rimMetal;
  WU.uRimRough.value = look.rimRough;
  WU.uRimCC.value = look.rimCC;
  WU.uNutColor.value.setRGB(...look.nutColor);
  WU.uCaliper.value.setRGB(...look.caliper);
  WU.uSlick.value = look.slick;
  WU.uTread.value = look.tread;
  const tireText = acquireTireTextTexture(spec, look.slick > 0.5, livery.accent);
  WU.uTireText.value = tireText.tex;
  // (the 2026 single-seater's slicks carry their lettering in the colour of their compound, the medium's yellow; the 2004 car's grooved
  // tyres keep the white every tyre had then)
  if (spec.style === 'formula' && !isFormula04(spec)) WU.uAccent.value.setRGB(1.0, 0.62, 0.0);
  const mkInst = (g: BufferGeometry, mat: Mesh['material'], shadow: boolean): InstancedMesh => {
    const m = new InstancedMesh(g, mat, 2);
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.setColorAt(0, new Color(0, 0, 0));
    m.setColorAt(1, new Color(0, 0, 0));
    m.instanceColor!.setUsage(DynamicDrawUsage);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  };
  const wheels0 = [mkInst(gs.wheel0[0], wheelMat.material, true), mkInst(gs.wheel0[1], wheelMat.material, true)];
  const cal0 = [mkInst(gs.cal0[0], wheelMat.material, false), mkInst(gs.cal0[1], wheelMat.material, false)];
  const wheels1 = [mkInst(gs.wheel1[0], wheelMat.material, true), mkInst(gs.wheel1[1], wheelMat.material, true)];
  const cal1 = [mkInst(gs.cal1[0], wheelMat.material, false), mkInst(gs.cal1[1], wheelMat.material, false)];
  for (const cm of [...cal0, ...cal1]) {
    cm.setColorAt(0, new Color(0, 0, 0));
    cm.setColorAt(1, new Color(0, 0, 1)); // right-hand calipers are mirrored in z by the shader
  }

  // far wheels: one instanced cylinder mesh with per-instance (width, R, R) scale
  const farWheelGeo = new CylinderGeometry(1, 1, 1, 10, 1);
  farWheelGeo.rotateZ(Math.PI / 2);
  farWheelGeo.boundingSphere = new Sphere(new Vector3(0, 0.4, 0), 3.2);
  const farWheelMat = new MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.85, metalness: 0 });
  const farWheels = new InstancedMesh(farWheelGeo, farWheelMat, 4);
  farWheels.instanceMatrix.setUsage(DynamicDrawUsage);
  farWheels.castShadow = false;

  // ── interior ───────────────────────────────────────────────────────────────
  const cabinMesh = mkStatic(gs.cabin, interiorMat.material, false);
  const driverMesh = mkStatic(gs.driver, interiorMat.material, false);
  const driverLiteMesh = mkStatic(gs.driverLite, interiorMat.material, false);
  const steerMesh = new Mesh(gs.steer, interiorMat.material);
  const steerGroup = new Group();
  steerGroup.name = 'steer';
  steerGroup.position.set(...data.interior.wheelPos);
  const wn = data.interior.wheelNormal;
  const tiltAng = Math.atan2(wn[1], -wn[2]);
  const qBase = new Quaternion().setFromAxisAngle(AX_X, tiltAng).multiply(new Quaternion().setFromAxisAngle(AX_Y, Math.PI));
  steerGroup.quaternion.copy(qBase);
  steerGroup.add(steerMesh);
  const steerLock = steeringLock(def);
  const qSteer = new Quaternion();

  // ── assemble levels ────────────────────────────────────────────────────────
  const paint0 = mkStatic(gs.paint0, mats.paint, true);
  const glass0 = mkStatic(gs.glass0, mats.glass, false);
  glass0.renderOrder = 2;
  const g0 = new Group();
  g0.name = 'lod0';
  g0.add(paint0, glass0, ...wheels0, ...cal0, cabinMesh, driverMesh, steerGroup);
  // the halo's central pillar in the cockpit view: 35 % of itself, as a driver's two eyes see past it (the body leaves it out meanwhile)
  const pillarMat = gs.pillar ? createPillarMaterial(U, 0.35) : null;
  const pillar0 = gs.pillar && pillarMat ? mkStatic(gs.pillar, pillarMat, false) : null;
  if (pillar0) {
    pillar0.name = 'pillar';
    pillar0.receiveShadow = false;
    g0.add(pillar0);
  }

  const paint1 = mkStatic(gs.paint1, mats.paint, true);
  const glass1 = mkStatic(gs.glass1, mats.glass, false);
  glass1.renderOrder = 2;
  const g1 = new Group();
  g1.name = 'lod1';
  g1.add(paint1, glass1, ...wheels1, ...cal1, driverLiteMesh);

  // the parts that move (the active aero's flaps): a mesh each in both near LODs, turned about its hinge by update()
  const moving = gs.moving.map(({ geo, m }) => {
    const near = mkStatic(geo, mats.paint, true);
    const ai = mkStatic(geo, mats.paint, false);
    near.name = ai.name = 'moving:' + m.name;
    g0.add(near);
    g1.add(ai);
    return { m, near, ai, shown: 0 };
  });

  const farBody = mkStatic(gs.far, farMat, false);
  const g2 = new Group();
  g2.name = 'lod2';
  g2.add(farBody, farWheels);

  // AI cars cast their shadows from the cheap far mesh (invisible in the colour pass) at every distance
  const proxyMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const shadowProxy = new Mesh(gs.far, proxyMat);
  shadowProxy.matrixAutoUpdate = false;
  shadowProxy.castShadow = true;
  shadowProxy.receiveShadow = false;
  shadowProxy.frustumCulled = true;
  for (const m of [paint1, ...wheels1]) m.castShadow = false;
  const proxyWheels = new InstancedMesh(farWheelGeo, proxyMat, 4);
  proxyWheels.instanceMatrix = farWheels.instanceMatrix;
  proxyWheels.castShadow = true;
  proxyWheels.receiveShadow = false;

  const lodAI = new LOD();
  lodAI.addLevel(g1, 0);
  lodAI.addLevel(g2, CARVIS_TUNING.farLodDistance, 0.05);
  root.add(g0, lodAI, shadowProxy, proxyWheels);

  // ── lights ─────────────────────────────────────────────────────────────────
  const hl = layout.headlight;
  // (the Mammoth's roof light bar floods the road ahead as well as its lamps do: its two beams are a little wider and brighter)
  const suvBeams = spec.style === 'suv';
  const beamAngle = suvBeams ? CARVIS_TUNING.headlightAngle * 1.12 : CARVIS_TUNING.headlightAngle;
  const beamK = suvBeams ? 1.3 : 1;
  const spots: SpotLight[] = [];
  for (const sg of [1, -1]) {
    // low beam: aimed ~45 m down the road with a gentle decay, so the pool reaches far instead of
    // burning out the tarmac just ahead of the bumper
    const sp = new SpotLight(0xfff0dc, 0, CARVIS_TUNING.headlightDistance, beamAngle, 1.0, 1.0);
    sp.position.set(sg * hl[0], hl[1], hl[2]);
    sp.target.position.set(sg * hl[0] * 0.85, 0, hl[2] + 45);
    sp.castShadow = false;
    sp.visible = false;
    root.add(sp, sp.target);
    spots.push(sp);
  }
  // additive colour, but keep the destination alpha: the wet-road shader stores its reflection flag there
  const glowMat = new MeshBasicMaterial({ map: groundGlowTexture(), color: 0xfff0d6, transparent: true, depthWrite: false, opacity: 0 });
  glowMat.blending = CustomBlending;
  glowMat.blendEquation = AddEquation;
  glowMat.blendSrc = SrcAlphaFactor;
  glowMat.blendDst = OneFactor;
  glowMat.blendSrcAlpha = ZeroFactor;
  glowMat.blendDstAlpha = OneFactor;
  const glow = new Mesh(new PlaneGeometry(1, 1), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.scale.set(6.5, 15, 1);
  glow.position.set(0, 0.05, layout.zNose + 7.2);
  glow.renderOrder = 4;
  glow.visible = false;
  glow.frustumCulled = false;
  root.add(glow);
  const glowZ = layout.zNose + 7.2;
  /**
   * Lay the glow on the road under the front tyres, not on the body: under braking the nose dives, and over a crest or into a
   * sag the road ahead bends away from the chassis, so a plane fixed to the body sank into the asphalt and was cut off along a
   * straight line (hard-edged boxes of light on Porto Vela's hills). Same place along the road, on the front contact plane.
   */
  const layGlow = (state: VehicleState): void => {
    const wl = state.wheels[0];
    const wr = state.wheels[1];
    if (!wl || !wr || !wl.contact || !wr.contact) {
      glow.position.set(0, 0.05, glowZ);
      glow.rotation.set(-Math.PI / 2, 0, 0);
      glow.scale.copy(_gS);
      glow.updateMatrixWorld(true);
      return;
    }
    _gN.copy(wl.contactNormal).add(wr.contactNormal).normalize();
    _gP.set(0, 0, glowZ).applyMatrix4(root.matrixWorld);
    _gF.copy(wl.contactPoint).add(wr.contactPoint).multiplyScalar(0.5);
    _gP.addScaledVector(_gN, 0.06 - _gT.subVectors(_gP, _gF).dot(_gN));
    _gF.set(0, 0, 1).applyQuaternion(root.quaternion);
    _gF.addScaledVector(_gN, -_gF.dot(_gN)).normalize().negate();
    _gX.crossVectors(_gF, _gN);
    _gM.makeBasis(_gX, _gF, _gN).setPosition(_gP).scale(_gS);
    _gM.premultiply(_gI.copy(root.matrixWorld).invert());
    _gM.decompose(glow.position, glow.quaternion, glow.scale);
    glow.updateMatrixWorld(true);
  };

  // ── crash damage ───────────────────────────────────────────────────────────
  // The model (src/core/damage.ts) is a fold over the car's hit events; here it is fed from the VehicleState, drawn
  // through the body shader's uniform tables (damageShader.ts) and, for the lamps, through the lights themselves.
  const hull = hullOf(spec);
  // (what a hit can take from this car, from its own numbers: a lift is not downforce, a mid-engined car does not cool through its nose)
  const dmg = new CarDamage(hull, makeDamageGeometry(data.lod0, spec), mechanicalProfile(def));
  const observer = new ImpactObserver(hull);
  let dmgMode: DamageMode = 'visual';
  /** Damage: Full: the toe and camber the bent wheels stand at (src/core/mechanical.ts), made when the record changes, and how much bigger than true they are drawn. */
  const mechFx = neutralEffects();
  let mechShown = -1;
  const BENT_LOOK = 2.5;
  let dmgWritten = -1;
  const dentShown = new Float32Array(MAX_DENTS);
  let dentMoving = false;
  let dmgClock = 0;
  let replaying = false;
  /** every event the car took in live play, so a replay can hand the race's own damage back when it ends */
  const liveLog: DamageEvent[] = [];
  const lampsNow = new Float32Array([1, 1, 1, 1]);
  // (carbon under the paint: the prototype, the single-seater, the hypercar)
  if (spec.style === 'prototype' || spec.style === 'formula' || spec.style === 'hyper') U.uDmgBase.value = 1;
  /**
   * A single-seater's rear lights: no brake light, a rain light lit in the wet and in the dark; the 2026 car's endplate LEDs pulse with its
   * electric boost (the 2004 car has none: the two halves of its rain light are its tail lamps).
   */
  const rainLight = spec.style === 'formula';
  const electric = !!def.physics.engine.electric;
  {
    const [lo, hi] = partBounds(data.interior.cabin.vertices);
    U.uCabinMin.value.set(lo[0], lo[1], lo[2]);
    U.uCabinMax.value.set(hi[0], hi[1], hi[2]);
  }
  const takeEvent = (taken: DamageEvent): void => {
    // (the record is the car's own: a hit on the track's left is on the right flank of a car that is the other way round)
    const e = hand < 0 ? turnOverEvent(taken) : taken;
    dmg.apply(e);
    liveLog.push(e);
    damage.onEvent?.(e);
  };
  const damage: CarDamageControl = {
    get mode() {
      return dmgMode;
    },
    state: dmg,
    onEvent: null,
    lamps: lampsNow,
    get mirrored() {
      return hand < 0;
    },
    get paint() {
      return parseInt(curLivery.primary.slice(1), 16);
    },
    get otherAt() {
      return observer.otherAt;
    },
    set otherAt(f) {
      observer.otherAt = f;
    },
    setMode(m: DamageMode): void {
      if (m === dmgMode) return;
      dmgMode = m;
      if (m === 'off') {
        dmg.reset();
        liveLog.length = 0;
      }
      observer.reset();
    },
    repair(): void {
      dmg.reset();
      liveLog.length = 0;
      observer.reset();
    },
    replay(list, frame): void {
      if (dmgMode === 'off') return;
      if (list) {
        replaying = true;
        dmg.syncTo(list, frame);
      } else if (replaying) {
        replaying = false;
        dmg.reset();
        for (const e of liveLog) dmg.apply(e);
        observer.reset();
      }
    },
  };

  /** The live mirrors (src/carvis/mirrors.ts): built the first time this becomes the player's car. */
  let mirrorRig: MirrorRig | null = null;
  let playerMode = false;
  let cockpitMode = false;
  let spotsOn = false;
  /**
   * Split screen (setBeams): the real beams are the car's while the view of the driver who has it is drawn; another player's car,
   * seen from outside, has the soft glow on the road like an opponent. Without split screen the car's own beams are always on.
   */
  let beamsOn = true;
  let beamControl = false;
  /** The lamps are lit enough to throw a glow (as of the last update). */
  let glowLit = false;
  const hideShell = dbgMode === 'interior';
  const hideList = ((globalThis as { __CARVIS_HIDE__?: string }).__CARVIS_HIDE__ ?? '').split(',');
  const applyVisibility = (): void => {
    paint0.visible = !hideShell && !hideList.includes('paint');
    glass0.visible = !hideShell && !hideList.includes('glass');
    cabinMesh.visible = !hideList.includes('cabin');
    g0.visible = playerMode;
    lodAI.visible = !playerMode;
    shadowProxy.visible = !playerMode;
    proxyWheels.visible = !playerMode;
    driverMesh.visible = playerMode && !cockpitMode && !hideList.includes('driver');
    if (pillar0) {
      pillar0.visible = playerMode && cockpitMode && paint0.visible;
      U.uPillarGhost.value = pillar0.visible ? 1 : 0;
    }
    mirrorRig?.setCockpit(playerMode && cockpitMode);
    steerGroup.visible = playerMode && !hideList.includes('steer');
    for (const s of spots) s.visible = playerMode && spotsOn && beamsOn;
  };
  applyVisibility();

  const tri = (g: BufferGeometry): number => (g.index ? g.index.count / 3 : 0);
  const movingTris = gs.moving.reduce((n, m) => n + tri(m.geo), 0);
  root.userData.carvis = {
    triangles: {
      lod0: tri(gs.paint0) + tri(gs.glass0) + tri(gs.wheel0[0]) * 2 + tri(gs.wheel0[1]) * 2 + tri(gs.cal0[0]) * 2 + tri(gs.cal0[1]) * 2 + tri(gs.cabin) + tri(gs.driver) + tri(gs.steer) + movingTris,
      lod1: tri(gs.paint1) + tri(gs.glass1) + tri(gs.wheel1[0]) * 2 + tri(gs.wheel1[1]) * 2 + tri(gs.cal1[0]) * 2 + tri(gs.cal1[1]) * 2 + tri(gs.driverLite) + movingTris,
      lod2: tri(gs.far) + 4 * 20,
      parts0: { paint: tri(gs.paint0), glass: tri(gs.glass0), wheels: tri(gs.wheel0[0]) * 2 + tri(gs.wheel0[1]) * 2, cabin: tri(gs.cabin), driver: tri(gs.driver), moving: movingTris },
    },
    drawCalls: { lod0: 1 + 1 + 2 + 2 + 1 + 1 + 1 + moving.length, lod1: 1 + 1 + 2 + 2 + 1 + moving.length, lod2: 2 },
  };

  const anchors = {
    hood: new Object3D(),
    bumper: new Object3D(),
    cockpit: new Object3D(),
    chase: new Object3D(),
  };
  anchors.hood.position.set(...layout.hood);
  anchors.bumper.position.set(...layout.bumper);
  anchors.cockpit.position.set(...layout.eye);
  anchors.chase.position.set(...layout.chase);
  root.add(anchors.hood, anchors.bumper, anchors.cockpit, anchors.chase);

  const cgZ = bodyCgZ(spec);
  const tmp = new Vector3();
  const qi = new Quaternion();
  const qs = new Quaternion();
  const qx = new Quaternion();
  const qc = new Quaternion();
  const qa = new Quaternion();
  const qw = new Quaternion();
  const mat4 = new Matrix4();
  const col = new Color();
  const sFront = new Vector3(spec.tireWidthFront, spec.wheelRadiusFront, spec.wheelRadiusFront);
  const sRear = new Vector3(spec.tireWidthRear, spec.wheelRadiusRear, spec.wheelRadiusRear);
  const qFlip = new Quaternion().setFromAxisAngle(AX_Y, Math.PI);
  const camberF = def.physics.suspFront.camber;
  const camberR = def.physics.suspRear.camber;
  let disposed = false;

  /** -1 while the car is the other way round (setMirrored): its own left is the left of the state times this. */
  let hand = 1;

  const visual: CarVisual = {
    root,
    anchors,
    get mirrors() {
      return mirrorRig?.api;
    },
    damage,
    update(state: VehicleState, _dt: number, env: EnvironmentState): void {
      const q = state.quaternion;
      root.quaternion.copy(q);
      tmp.set(0, spec.cgHeight, cgZ).applyQuaternion(q);
      root.position.copy(state.position).sub(tmp);
      qi.copy(q).invert();
      const full = playerMode;
      const wm = full ? wheels0 : wheels1;
      const cm = full ? cal0 : cal1;
      // bent suspension (Damage: Full): the wheels stand off true, drawn a little bigger than the 1.5 degrees they are
      const bent = dmgMode === 'full' && !dmg.mech.pristine;
      if (bent && dmg.mech.version !== mechShown) {
        mechShown = dmg.mech.version;
        mechanicalEffects(dmg.mech, mechFx);
      }
      for (let i = 0; i < 4; i++) {
        // (the wheels here are the car's own, the state's are the track's: through the looking-glass left is right)
        const w = state.wheels[hand < 0 ? i ^ 1 : i];
        const axle = i >> 1;
        const side = i & 1;
        tmp.copy(w.hub).sub(root.position).applyQuaternion(qi);
        tmp.x *= hand;
        // (the toe is already in the steering angle the physics publishes, and in the replays; the camber is not)
        qs.setFromAxisAngle(AX_Y, hand * w.steerAngle + (bent ? mechFx.toe[i] * (BENT_LOOK - 1) : 0));
        // (the spec's camber is negative, the top leaning in; the damage adds to it, the top leaning out, on either side)
        const camber = (axle === 0 ? camberF : camberR) + (bent ? mechFx.camber[i] * BENT_LOOK : 0);
        qc.setFromAxisAngle(AX_Z, side ? camber : -camber);
        qx.setFromAxisAngle(AX_X, w.spin % (Math.PI * 2));
        qa.copy(qs).multiply(qc);
        qw.copy(qa).multiply(qx);
        if (side) {
          qw.multiply(qFlip);
          qa.multiply(qFlip);
        }
        col.setRGB(w.omega, w.brakeTempC, 0);
        mat4.compose(tmp, qw, ONE);
        wm[axle].setMatrixAt(side, mat4);
        wm[axle].setColorAt(side, col);
        mat4.compose(tmp, qa, ONE);
        cm[axle].setMatrixAt(side, mat4);
        if (!full) {
          mat4.compose(tmp, qa, axle === 0 ? sFront : sRear);
          farWheels.setMatrixAt(i, mat4);
        }
      }
      for (let a = 0; a < 2; a++) {
        wm[a].instanceMatrix.needsUpdate = true;
        wm[a].instanceColor!.needsUpdate = true;
        cm[a].instanceMatrix.needsUpdate = true;
      }
      if (!full) farWheels.instanceMatrix.needsUpdate = true;
      // the active aero: each flap turned about its hinge by where the aero stands (0 corner mode .. 1 straight mode)
      for (const mv of moving) {
        const open = Math.min(1, Math.max(0, state.aeroOpen ?? 0));
        if (open === mv.shown) continue;
        mv.shown = open;
        poseMoving(mv.m, open, mv.near.matrix);
        mv.ai.matrix.copy(mv.near.matrix);
        mv.near.matrixWorldNeedsUpdate = true;
        mv.ai.matrixWorldNeedsUpdate = true;
      }
      if (full) {
        qSteer.setFromAxisAngle(AX_Z, -hand * state.steer * steerLock);
        steerGroup.quaternion.copy(qBase).multiply(qSteer);
        const cl = IU.uCluster.value;
        const span = state.limiterRpm > 0 ? state.limiterRpm : 8000;
        cl.set(Math.min(1, Math.max(0, state.rpm / span)), state.gear, state.speed * 3.6, state.revLimiter ? 1 : 0);
        // (the single-seater's yoke also shows where its active aero stands and its electric boost deploying)
        IU.uYoke.value.set(Math.min(1, Math.max(0, state.aeroOpen ?? 0)), electric ? Math.min(1, Math.max(0, state.nitro ?? 0)) : 0, 0, 0);
      }

      // the light through the glass: the sun rarely reaches the dash and wheel under the roof, and with the black trim
      // the cockpit view fell to pure black even at noon (QA). A soft window light all day, fading out after dusk.
      IU.uFill.value = 0.055 * (1 - env.darkness);
      // rain: wet paint (shader), a glossier and darker far LOD, shinier tyres. The car is wet as soon as the drops fall on it,
      // before the road has caught up (a fixed weather has both at once: the rain is never wetter than the track)
      // (in the snow the paint is dusted and a little damp, not beaded: 0.4 of what rain does)
      const wet = Math.max(env.wetness, env.rain * 0.85) * (env.settings.winter ? 0.4 : 1);
      U.uWet.value = wet;
      U.uSpd.value = state.speed;
      if (wet !== lastWet) {
        lastWet = wet;
        farMat.roughness = farBaseRough * (1 - 0.5 * lastWet);
        farMat.color.setScalar(1 - 0.14 * lastWet);
        WU.uWet.value = lastWet;
      }

      // crash damage: a new impact becomes dents, scrapes and broken lamps; the uniforms follow the model
      if (dmgMode !== 'off' && !replaying) observer.update(state, _dt, takeEvent);
      dmgClock += _dt;
      const dentsChanged = dmg.version !== dmgWritten;
      if (dentsChanged || dentMoving) dentMoving = settleDentDepth(dmg, dentShown, _dt);
      if (dentsChanged || dentMoving || (dmgMode !== 'off' && anyLampFlickers(dmg))) {
        dmgWritten = dmg.version;
        packDamage(dmg, dmgMode, U, dmgClock, dentShown);
      }
      const lampOut = U.uLampOut.value;
      // (told as the track has them)
      lampsNow[0] = hand < 0 ? lampOut.y : lampOut.x;
      lampsNow[1] = hand < 0 ? lampOut.x : lampOut.y;
      lampsNow[2] = hand < 0 ? lampOut.w : lampOut.z;
      lampsNow[3] = hand < 0 ? lampOut.z : lampOut.w;

      // lights
      const dark = env.darkness;
      const head = Math.min(1, Math.max(0, (dark - 0.25) / 0.35));
      U.uHead.value = head;
      U.uDrl.value = 1 - 0.5 * head;
      U.uTail.value = 0.12 + 0.88 * head;
      U.uBrake.value = state.brake > 0.05 ? 1 : 0;
      if (rainLight) {
        // (steady once the road is wet or the night falls, off on a dry day; about as bright as the other cars' rear lights, a little
        // brighter by day, through the spray, than at night: driven harder, the tone mapping turns the red peach-white. The endplate
        // LEDs pulse three times a second while the electric boost deploys, from a quarter of their brightest to all of it.)
        const on = Math.max(head, Math.min(1, Math.max(0, (wet - 0.08) / 0.22)));
        U.uTail.value = on * (1.1 - 0.4 * head);
        U.uBrake.value = 0;
        U.uErs.value = electric && (state.nitro ?? 0) > 0.05 ? (1.5 - 0.5 * head) * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(dmgClock * Math.PI * 6))) : 0;
      }
      U.uRev.value = state.gear === -1 ? 1 : 0;
      // (the spotlights are fitted for the darkest this race gets: switching one on changes what every lit material is built from)
      const wantSpots = Math.max(dark, env.peakDarkness ?? 0) > CARVIS_TUNING.headlightOnDarkness;
      if (wantSpots !== spotsOn) {
        spotsOn = wantSpots;
        for (const s of spots) s.visible = playerMode && spotsOn && beamsOn;
      }
      // (a broken headlight goes dark; the spot stays "visible" at zero so the lights in the scene never change count)
      // (snow gives back five times the light of asphalt: on a winter circuit the beams are dimmed, or they burn it out into a hard white box;
      // 0.4 still whited out the first metres of snow in the hood and bumper cameras, which look down into the near end of the pool)
      const snowK = env.settings.winter ? 0.25 : 1;
      if (spotsOn) {
        spots[0].intensity = CARVIS_TUNING.headlightIntensity * beamK * snowK * head * lampOut.x;
        spots[1].intensity = CARVIS_TUNING.headlightIntensity * beamK * snowK * head * lampOut.y;
      }
      // (a player's car has the glow only where beams are switched per view: another player's car in a split screen)
      const showGlow = (!playerMode || beamControl) && head > 0.02;
      glowLit = showGlow;
      glow.visible = showGlow && (!playerMode || !beamsOn);
      // (on a wet road the lamps' light skids away as reflection instead of pooling: a much fainter decal)
      if (showGlow) (glow.material as MeshBasicMaterial).opacity = head * 0.8 * snowK * (1 - 0.7 * env.wetness) * 0.5 * (lampOut.x + lampOut.y);
      root.updateMatrixWorld(true);
      if (showGlow) layGlow(state);
    },
    setLivery(l: Livery): void {
      applyLivery(l);
    },
    setPlayer(on: boolean): void {
      playerMode = on;
      if (on && !mirrorRig) {
        mirrorRig = createMirrorRig(spec);
        // in a mirror the player's body is the coarse one (its wheels stay the full-detail ones: only they are posed in player mode)
        mirrorRig.api.hide.push(cabinMesh, driverMesh, steerGroup, driverLiteMesh, ...wheels1, ...cal1, ...(pillar0 ? [pillar0] : []));
        mirrorRig.api.lowDetail.hide.push(paint0, glass0, ...moving.map((m) => m.near));
        mirrorRig.api.lowDetail.show.push(lodAI);
        g0.add(mirrorRig.group);
      }
      const want: LiveryTier = on ? quality : 'ai';
      if (want !== tier) {
        // different resolution: repaint into fresh textures
        const old = textures;
        tier = want;
        textures = paintLivery(curLivery, layout.livery, tier);
        U.uSide.value = textures.side;
        U.uTop.value = textures.top;
        U.uEnd.value = textures.end;
        old.dispose();
      }
      applyVisibility();
    },
    setCockpitView(on: boolean): void {
      cockpitMode = on;
      applyVisibility();
    },
    setMirrored(on: boolean): void {
      hand = on ? -1 : 1;
      root.scale.x = hand;
      glow.scale.x = Math.abs(glow.scale.x) * hand;
    },
    setBeams(on: boolean): void {
      beamControl = true;
      beamsOn = on;
      for (const s of spots) s.visible = playerMode && spotsOn && beamsOn;
      glow.visible = glowLit && (!playerMode || !beamsOn);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      mirrorRig?.dispose();
      mats.paint.dispose();
      mats.glass.dispose();
      textures.dispose();
      wheelMat.material.dispose();
      interiorMat.material.dispose();
      pillarMat?.dispose();
      farMat.dispose();
      proxyMat.dispose();
      farWheelMat.dispose();
      farWheelGeo.dispose();
      tireText.release();
      glow.geometry.dispose();
      (glow.material as MeshBasicMaterial).dispose();
      for (const m of [...wheels0, ...cal0, ...wheels1, ...cal1, farWheels, proxyWheels]) m.dispose();
      for (const s of spots) s.dispose();
      const set = geoCache.get(key);
      if (set && --set.refs <= 0) {
        disposeGeoSet(set);
        geoCache.delete(key);
      }
    },
  };
  return visual;
}
