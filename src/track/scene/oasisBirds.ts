/**
 * The jackdaws of a canyon circuit, drawn (`OasisDef.birds`; oasisColony.ts says where each sits and flies).
 *
 * A jackdaw is a small neat crow: black, with a grey nape, a short bill and a pale eye that nobody sees from the road. What is seen
 * of one at a distance is how it flies: quick wingbeats and short glides, a bank into every turn, and now and then a tumble for the
 * fun of it. So the bird is sixty triangles and the flight is the vertex shader's: where the bird is on the curve of its sortie
 * (a row of a small float texture), which way it is going and how hard it turns (the curve a moment before and a moment after), its
 * wings beating or held, folded on the ledge. A pair's second bird flies the first one's curve a wingspan to its side. A bird too
 * far to have a size is drawn a few pixels wide all the same.
 *
 * One instanced draw call, one program, built with the scene; a few numbers per bird change when it leaves its ledge.
 */
import * as THREE from 'three';
import type { ColonyDef } from '../types';
import type { Ctx } from './ctx';
import { type Colony, LAND, LOOP_K, Roster, TAKE, TUMBLE_DROP, TUMBLE_TIME, WINGSPAN, birdAt, planColony } from './oasisColony';

/** A wing: from the shoulder to the wrist, and from the wrist to the tip (m, life size). */
const INNER = 0.125;
const OUTER = 0.19;
const ROOT = (WINGSPAN - 2 * (INNER + OUTER)) / 2;
/** A bird is never drawn with a wingspan finer than this (radians of the view: eight pixels or so). */
const MIN_ANGLE = 0.009;
/** Wingbeats a second. */
const BEAT = 4.7;

const BLACK: [number, number, number] = [0.022, 0.022, 0.027];
const NAPE: [number, number, number] = [0.4, 0.41, 0.45];
const WING: [number, number, number] = [0.028, 0.028, 0.036];

/** One bird, life size: x forward, y up, z to its right. `aRig`: 0 the body; for a wing, which side (+1 / -1), and how far along the inner and the outer part the vertex is. */
function birdGeometry(): { geo: THREE.InstancedBufferGeometry; triangles: number } {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const rig: number[] = [];
  const idx: number[] = [];
  let n = 0;
  const v = (x: number, y: number, z: number, nx: number, ny: number, nz: number, c: [number, number, number], r: [number, number, number, number] = [0, 0, 0, 0]): number => {
    const l = Math.hypot(nx, ny, nz) || 1;
    pos.push(x, y, z);
    nor.push(nx / l, ny / l, nz / l);
    col.push(c[0], c[1], c[2]);
    rig.push(r[0], r[1], r[2], r[3]);
    return n++;
  };
  // the body: rings from the head to the rump (x, half-width, half-height, how far the middle is dropped)
  const rings: [number, number, number, number][] = [
    [0.135, 0.024, 0.027, -0.012],
    [0.085, 0.031, 0.033, -0.006],
    [0.02, 0.046, 0.05, 0],
    [-0.055, 0.041, 0.042, 0.002],
    [-0.118, 0.02, 0.019, 0.008],
  ];
  const SIDES = 6;
  const ringIds: number[][] = [];
  rings.forEach(([x, w, h, y0], ri) => {
    const ids: number[] = [];
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2;
      const cy = Math.cos(a);
      const sz = Math.sin(a);
      // the nape: the back and the sides of the head and of the neck
      const grey = ri <= 1 && cy > -0.2;
      const c: [number, number, number] = grey ? [NAPE[0] * (ri === 0 ? 0.8 : 1), NAPE[1] * (ri === 0 ? 0.8 : 1), NAPE[2] * (ri === 0 ? 0.8 : 1)] : BLACK;
      ids.push(v(x, y0 + cy * h, sz * w, 0, cy / h, sz / w, c));
    }
    ringIds.push(ids);
  });
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let k = 0; k < SIDES; k++) {
      const a = ringIds[r][k];
      const b = ringIds[r][(k + 1) % SIDES];
      const c = ringIds[r + 1][(k + 1) % SIDES];
      const d = ringIds[r + 1][k];
      idx.push(a, b, c, a, c, d);
    }
  }
  // the bill (the crown is black: the grey begins behind it) and the rump
  const bill = v(0.19, -0.018, 0, 1, 0, 0, BLACK);
  const rump = v(-0.13, 0.008, 0, -1, 0, 0, BLACK);
  for (let k = 0; k < SIDES; k++) {
    idx.push(bill, ringIds[0][(k + 1) % SIDES], ringIds[0][k]);
    idx.push(rump, ringIds[rings.length - 1][k], ringIds[rings.length - 1][(k + 1) % SIDES]);
  }
  // the tail: a short fan, squared off
  {
    const a = v(-0.1, 0.012, -0.02, 0, 1, 0, BLACK);
    const b = v(-0.1, 0.012, 0.02, 0, 1, 0, BLACK);
    const c = v(-0.225, 0.006, 0.05, 0, 1, 0, BLACK);
    const d = v(-0.225, 0.006, -0.05, 0, 1, 0, BLACK);
    const e = v(-0.235, 0.006, 0, 0, 1, 0, BLACK);
    idx.push(a, b, c, a, c, d, d, c, e);
  }
  // the wings: four stations from the shoulder to the tip, the leading and the trailing edge at each; broad, the tip blunt
  const stations: [number, number, number, number][] = [
    // along the inner part, along the outer part, the leading edge's x, the trailing edge's x
    [0, 0, 0.058, -0.078],
    [INNER, 0, 0.078, -0.072],
    [INNER, OUTER * 0.58, 0.05, -0.08],
    [INNER, OUTER, -0.012, -0.066],
  ];
  for (const side of [1, -1]) {
    const ids: number[] = [];
    for (const [si, so, le, te] of stations) {
      ids.push(v(le, 0.014, side * ROOT, 0, 1, 0, WING, [side, si, so, 0]));
      ids.push(v(te, 0.014, side * ROOT, 0, 1, 0, WING, [side, si, so, 1]));
    }
    for (let k = 0; k + 1 < stations.length; k++) {
      const a = ids[k * 2];
      const b = ids[k * 2 + 1];
      const c = ids[k * 2 + 3];
      const d = ids[k * 2 + 2];
      if (side > 0) idx.push(a, d, c, a, c, b);
      else idx.push(a, c, d, a, b, c);
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aRig', new THREE.Float32BufferAttribute(rig, 4));
  geo.setIndex(idx);
  return { geo, triangles: idx.length / 3 };
}

/** The triangles of one bird. */
export function birdTriangles(): number {
  const g = birdGeometry();
  g.geo.dispose();
  return g.triangles;
}

function birdMaterial(paths: THREE.DataTexture, shared: { value: THREE.Vector4 }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  m.name = 'oasisBirds';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBirdPaths = { value: paths };
    shader.uniforms.uBird = shared;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform highp sampler2D uBirdPaths; // a sortie a row: x, y, z and how hard the bird works, ${LOOP_K} points
uniform vec4 uBird; // the clock (s), how much of a bird in the air is drawn (the rain takes them in), -, -
attribute vec4 aRig; // a wing's side (0: the body), how far along its inner and its outer part, 1 on the trailing edge
attribute vec4 aPerch; // its place, and the way it faces there (the angle of the way out on the map)
attribute vec4 aLife; // times life size, its own number (0..1), how far to the side of its curve it flies (m), -
attribute vec3 aFly; // the row of the sortie it is on (below 0: none), how long the sortie is (s), when it left (s)
vec4 xrBirdLoop(float row, float u) {
  float f = clamp(u, 0.0, 1.0) * ${(LOOP_K - 1).toFixed(1)};
  float i = min(floor(f), ${(LOOP_K - 2).toFixed(1)});
  float t = f - i;
  int r = int(row + 0.5);
  vec4 p0 = texelFetch(uBirdPaths, ivec2(int(max(i - 1.0, 0.0)), r), 0);
  vec4 p1 = texelFetch(uBirdPaths, ivec2(int(i), r), 0);
  vec4 p2 = texelFetch(uBirdPaths, ivec2(int(i) + 1, r), 0);
  vec4 p3 = texelFetch(uBirdPaths, ivec2(int(min(i + 2.0, ${(LOOP_K - 1).toFixed(1)})), r), 0);
  float t2 = t * t;
  float t3 = t2 * t;
  return (p0 * (1.0 - 3.0 * t + 3.0 * t2 - t3) + p1 * (3.0 * t3 - 6.0 * t2 + 4.0) + p2 * (-3.0 * t3 + 3.0 * t2 + 3.0 * t + 1.0) + p3 * t3) / 6.0;
}
// where the bird is, tc seconds after it left: xyz, and how far off its ledge (0..1) it is
vec4 xrBirdAt(float tc, out float work) {
  vec3 home = aPerch.xyz + vec3(0.0, 0.09, 0.0);
  work = 0.0;
  if (aFly.x < 0.0) return vec4(home, 0.0);
  float air = smoothstep(0.0, ${TAKE.toFixed(2)}, tc) * (1.0 - smoothstep(aFly.y - ${LAND.toFixed(2)}, aFly.y, tc));
  vec4 q = xrBirdLoop(aFly.x, tc / aFly.y);
  work = q.w;
  return vec4(mix(home, q.xyz, air), air);
}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
  float bT = uBird.x;
  float bTc = bT - aFly.z;
  float bWork;
  float bW0;
  vec4 bHere = xrBirdAt(bTc, bWork);
  vec3 bBefore = xrBirdAt(bTc - 0.22, bW0).xyz;
  vec3 bAfter = xrBirdAt(bTc + 0.22, bW0).xyz;
  float bAir = bHere.w;
  vec3 bVel = (bAfter - bBefore) / 0.44;
  vec3 bAcc = (bAfter - 2.0 * bHere.xyz + bBefore) / (0.22 * 0.22);
  float bSpeed = length(bVel);
  float bGo = smoothstep(0.8, 4.5, bSpeed);
  // on its ledge it stands upright and looks out; in the air its body is along the way it goes, the head a little up
  vec3 bSit = vec3(cos(aPerch.w) * 0.84, 0.54, sin(aPerch.w) * 0.84);
  vec3 bF = normalize(mix(bSit, bVel / max(bSpeed, 0.001) + vec3(0.0, 0.07, 0.0), bGo));
  vec3 bR = normalize(cross(bF, vec3(0.0, 1.0, 0.0)));
  vec3 bU = cross(bR, bF);
  // it banks into a turn; and now and then it tumbles: a roll right round, the wings half shut, a drop of a metre or two
  float bBank = atan(dot(bAcc, bR) / 9.81) * bGo;
  float bEvery = 17.0 + 26.0 * fract(aLife.y * 7.31);
  float bTe = mod(bT + aLife.y * 400.0, bEvery);
  float bTum = (bTe < ${TUMBLE_TIME.toFixed(2)} && bAir > 0.99 && bTc > 6.0 && bTc < aFly.y - 9.0 && fract(aLife.y * 3.7) < 0.7) ? bTe / ${TUMBLE_TIME.toFixed(2)} : -1.0;
  float bRoll = bBank;
  float bShut = 0.0;
  vec3 bPos = bHere.xyz;
  if (bTum >= 0.0) {
    bRoll += 6.2831853 * smoothstep(0.0, 1.0, bTum) * (fract(aLife.y * 5.3) < 0.5 ? 1.0 : -1.0);
    bShut = sin(bTum * 3.14159);
    bPos.y -= ${TUMBLE_DROP.toFixed(2)} * aLife.x * bShut;
  }
  float bCr = cos(bRoll);
  float bSr = sin(bRoll);
  vec3 bR2 = bR * bCr - bU * bSr;
  vec3 bU2 = bU * bCr + bR * bSr;
  // the second of a pair: a wingspan to the side of the curve
  bPos += bR * (aLife.z * bAir);
  // the wings: quick beats and short glides (it glides more the less it has to work), folded on the ledge
  float bPhase = bT * ${(BEAT * Math.PI * 2).toFixed(3)} * (0.93 + 0.14 * fract(aLife.y * 11.3)) + aLife.y * 50.0;
  float bMood = 0.5 + 0.5 * sin(bT * (0.7 + 0.5 * aLife.y) + aLife.y * 31.0) * sin(bT * 0.31 + aLife.y * 17.0);
  float bBeat = smoothstep(-0.12, 0.12, bWork * 1.25 - bMood) * (1.0 - bShut);
  // (always beating as it leaves the ledge and as it comes down on it)
  bBeat = max(bBeat, 1.0 - smoothstep(0.0, 3.5, min(bTc, aFly.y - bTc)));
  float bOpen = smoothstep(0.02, 0.5, bAir);
  float bA1 = mix(0.16, 0.16 + 0.95 * sin(bPhase), bBeat);
  float bA2 = mix(-0.2, -0.12 + 0.6 * sin(bPhase - 1.1), bBeat);
  // (the hand folds on the upstroke) (in a tumble the wings are half shut and held up)
  float bTuck = 1.0 - 0.34 * bBeat * max(0.0, cos(bPhase)) - 0.5 * bShut;
  bA1 += 0.8 * bShut;
  vec3 bLocal = position;
  vec3 objectNormal = normal;
  if (abs(aRig.x) > 0.5) {
    float si = aRig.y;
    float so = aRig.z * bTuck;
    float a2 = bA1 + bA2;
    float span = ${ROOT.toFixed(4)} + si * cos(bA1) + so * cos(a2);
    float lift = si * sin(bA1) + so * sin(a2);
    // folded: along the flank, the tip over the tail
    vec3 shut = vec3(position.x - (si + aRig.z) * 0.36 - 0.02, 0.03 - (si + aRig.z) * 0.07 - aRig.w * 0.035, aRig.x * (0.04 - (si + aRig.z) * 0.02));
    // (the outer wing sweeps back a little as it folds)
    vec3 open = vec3(position.x - so * 0.12 * (1.0 - bTuck) * 3.0, position.y + lift, aRig.x * span);
    bLocal = mix(shut, open, bOpen);
    float an = mix(bA1, a2, step(0.001, aRig.z));
    objectNormal = normalize(mix(vec3(0.0, 0.5, aRig.x), vec3(0.0, cos(an), -aRig.x * sin(an)), bOpen));
  }
  objectNormal = normalize(bF * objectNormal.x + bU2 * objectNormal.y + bR2 * objectNormal.z);
#ifdef USE_TANGENT
  vec3 objectTangent = vec3(tangent.xyz);
#endif`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
  // never finer than a few pixels: a bird too far to have a size is still a fleck that beats its wings
  float bSize = max(aLife.x, distance(cameraPosition, bPos) * ${(MIN_ANGLE / WINGSPAN).toFixed(5)});
  // (in the rain the ones still out are let go of: drawn at nothing)
  bSize *= mix(uBird.y, 1.0, 1.0 - bAir);
  // the body rises on the downstroke
  bLocal.y += 0.012 * bBeat * sin(bPhase + 3.14159) * bOpen;
  vec3 transformed = bPos + (bF * bLocal.x + bU2 * bLocal.y + bR2 * bLocal.z) * bSize;`,
      );
  };
  m.customProgramCacheKey = () => 'xr-oasis-birds-v1';
  // (a wet jackdaw is as black as a dry one)
  m.userData.noWet = true;
  return m;
}

export interface BirdsBuilt {
  mesh: THREE.Mesh;
  triangles: number;
  colony: Colony;
}

export function buildBirds(ctx: Ctx, def: ColonyDef, seed: number): BirdsBuilt | null {
  const colony = planColony(ctx.rt, def, ctx.q.tier, seed);
  const n = colony.birds.length;
  if (!n) return null;
  // the sorties: two rows a bird (the day's, the dusk's); a pair's second bird has none of its own
  const rowOf = new Int32Array(n).fill(-1);
  let rows = 0;
  colony.birds.forEach((b, i) => {
    if (b.lead === i) {
      rowOf[i] = rows;
      rows += 2;
    }
  });
  const data = new Float32Array(LOOP_K * rows * 4);
  colony.birds.forEach((b, i) => {
    if (b.lead !== i) return;
    data.set(b.day.pts, rowOf[i] * LOOP_K * 4);
    data.set(b.dusk.pts, (rowOf[i] + 1) * LOOP_K * 4);
  });
  const paths = new THREE.DataTexture(data, LOOP_K, rows, THREE.RGBAFormat, THREE.FloatType);
  paths.magFilter = paths.minFilter = THREE.NearestFilter;
  paths.generateMipmaps = false;
  paths.needsUpdate = true;

  const { geo, triangles } = birdGeometry();
  const perch = new Float32Array(n * 4);
  const life = new Float32Array(n * 4);
  const fly = new Float32Array(n * 3);
  colony.birds.forEach((b, i) => {
    perch.set([b.perch.x, b.perch.y, b.perch.z, Math.atan2(b.perch.nz, b.perch.nx) + (b.seed - 0.5) * 1.1], i * 4);
    life.set([b.scale, b.seed, b.offset, 0], i * 4);
    fly.set([-1, 1, 0], i * 3);
  });
  geo.setAttribute('aPerch', new THREE.InstancedBufferAttribute(perch, 4));
  geo.setAttribute('aLife', new THREE.InstancedBufferAttribute(life, 4));
  const flyAttr = new THREE.InstancedBufferAttribute(fly, 3);
  flyAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aFly', flyAttr);
  geo.instanceCount = n;
  const shared = { value: new THREE.Vector4(0, 1, 0, 0) };
  const mat = birdMaterial(paths, shared);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'oasis_birds';
  // (they are all over the canyons, and where each is is the shader's to say)
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  ctx.disposables.push(geo, mat, paths);

  // who is out: the roster, begun at the hour and in the weather the scene opens in
  let clock = 0;
  let roster: Roster | null = null;
  const push = (): void => {
    if (!roster) return;
    for (let i = 0; i < n; i++) {
      const b = colony.birds[i];
      const so = roster.sortie[i];
      const lead = rowOf[b.lead];
      fly[i * 3] = so ? lead + (so === 2 ? 1 : 0) : -1;
      fly[i * 3 + 1] = so === 2 ? b.dusk.dur : b.day.dur;
      fly[i * 3 + 2] = roster.left[i];
    }
    flyAttr.needsUpdate = true;
  };
  let rain = ctx.env.rain;
  ctx.updaters.push((dt) => {
    clock += dt;
    if (!roster) {
      roster = new Roster(colony, clock, ctx.env.darkness, ctx.env.rain);
      push();
    } else {
      roster.step(clock, ctx.env.darkness, ctx.env.rain);
      if (roster.changed) push();
    }
    shared.value.x = clock;
    // heavy rain lets go of whoever is still out, over a few seconds; they are back when it eases
    const want = rain > 0.45 ? 0 : 1;
    shared.value.y += Math.max(-dt / 5, Math.min(dt / 5, want - shared.value.y));
  });
  ctx.envListeners.push((env) => {
    rain = env.rain;
  });
  shared.value.y = rain > 0.45 ? 0 : 1;
  mesh.userData.xrColony = colony;
  // (for the pictures and the checks: where a bird is now, and whether it is out)
  mesh.userData.xrBirdNow = (i: number): { x: number; y: number; z: number; out: number } => {
    const o = { x: 0, y: 0, z: 0, out: 0 };
    const b = colony.birds[i];
    const so = roster ? roster.sortie[i] : 0;
    const lead = colony.birds[b.lead];
    o.out = birdAt(colony, b, so === 2 ? lead.dusk : lead.day, so && roster ? clock - roster.left[i] : -1, o);
    return o;
  };
  return { mesh, triangles: triangles * n, colony };
}
