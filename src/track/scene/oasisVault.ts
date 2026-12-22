/**
 * The night on the vault of a tunnel (`OasisDef.vault`): the lining is dark (`TunnelDef.dark`) and the old Earth's sky is set in it.
 *
 * The whole sky, once round. Along the tunnel is the right ascension: the mouth the cars come in by is where the old Sun stood at a
 * solstice (`ra0`), and the sky runs eastward from there, twenty-four hours to the other mouth, where the Sun stands again. So the
 * two mouths are the daylight of an evening and of the morning after it, and the tunnel is the night between them, every star in
 * its order: the Summer Triangle setting, the Square, Cassiopeia, the Pleiades and Orion at midnight, Sirius, the Lion and the
 * Plough, the Southern Cross, Arcturus, and the Scorpion rising in the first light. Across the vault is the declination, north to
 * the left, squeezed so that the far north and the far south stand low on the walls; each figure keeps its true shape about its
 * own middle (the sky is not to scale, its figures are). The Milky Way crosses the vault twice, as the galaxy's plane crosses the
 * equator. North of the Scorpion's claws one faint star has a ring of gold round it: 18 Scorpii, which this world goes round.
 *
 * What a driver needs of it is the road: a glow stands along the foot of both walls (the horizon of a clear night is paler than
 * its zenith) and lies on the run-off under them as far as the white lines, plum at the mouth where the evening is, rose at the
 * mouth where the morning is. The stars are small discs that face the eye, never drawn finer than a pixel or so.
 *
 * One mesh, one program, one draw call; lit at every hour (it is the one place where this world's noon shows a star), its light
 * fitted to the exposure of the hour.
 */
import * as THREE from 'three';
import type { EnvironmentState } from '../../core/contracts';
import { mulberry32 } from '../math';
import type { TrackRuntimeImpl } from '../runtime';
import type { VaultDef } from '../types';
import type { Ctx } from './ctx';
import { type RGB, clamp01, lin, smooth } from './oasisKit';
import { FIGURES, HOME_FIGURE, HOME_STAR, type StarRow, TINTS, equatorial, milkyWayDec } from './oasisStars';

/** The lining's section (rocks.ts, buildTunnels): 18 segments from the foot of the left wall over the crown to the foot of the right one. */
const NR = 18;
/** A figure is drawn at this many metres to a degree of sky. */
export const FIGURE_SCALE = 0.42;
/** How far from each mouth the sky begins (m). */
const MOUTH = 6;
/** The stars stand this far inside the lining (m), and the glow's sheet. */
const INSET = 0.06;
/** A star is never drawn finer than this (radians of the view: a pixel and a half or so). */
const MIN_ANGLE = 0.0014;
/**
 * What the lights of the vault show at, after the exposure: a star of magnitude 0 at its middle, the glow at the foot of a wall, the
 * glow on the run-off beside it, the Milky Way where it is thickest.
 */
export const STAR_LEVEL = 9;
export const HORIZON_LEVEL = 0.34;
export const FLOOR_LEVEL = 0.2;
const MILKY_LEVEL = 0.05;
/** The exposure of this world's hours by how dark they are (render/orbital.ts, SHADE_DIALS): the vault's lights are divided by it. */
const EXPOSURE: [number, number][] = [
  [0, 1.15],
  [0.05, 1.9],
  [0.3, 3.6],
  [0.6, 6.0],
  [1, 3.4],
];

export function exposureAt(darkness: number): number {
  const d = clamp01(darkness);
  for (let i = 1; i < EXPOSURE.length; i++) {
    if (d <= EXPOSURE[i][0]) {
      const a = EXPOSURE[i - 1];
      const b = EXPOSURE[i];
      return a[1] + ((b[1] - a[1]) * (d - a[0])) / (b[0] - a[0]);
    }
  }
  return EXPOSURE[EXPOSURE.length - 1][1];
}

// ── the vault ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const _p = new THREE.Vector3();

/** The lining of a tunnel as a surface: `s` along the road, `w` round the section from the crown (m; the left wall is positive). */
export class Vault {
  readonly s0: number;
  readonly s1: number;
  /** Half the section's length round the lining, from the crown to the foot of a wall (m), with the walls `a` m from the middle. */
  readonly half: number;
  private readonly a: number;
  private readonly pts: [number, number][] = [];
  private readonly cum: number[] = [];

  constructor(
    readonly rt: TrackRuntimeImpl,
    span: [number, number],
  ) {
    this.s0 = span[0];
    this.s1 = span[1];
    const k = Math.round(rt.wrapS((span[0] + span[1]) / 2) / rt.spacing) % rt.count;
    this.a = (rt.L.wall[k] + rt.R.wall[k]) / 2;
    // from the crown down the left side
    for (let j = NR / 2; j >= 0; j--) {
      const ang = (Math.PI * j) / NR;
      this.pts.push([Math.cos(ang) * this.a, j === 0 ? -0.2 : 2.1 + 3.5 * Math.sin(ang)]);
    }
    let c = 0;
    this.cum.push(0);
    for (let i = 1; i < this.pts.length; i++) {
      c += Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]);
      this.cum.push(c);
    }
    this.half = c;
  }

  /** The length of the wall proper: from its foot to where the arch springs (m). */
  get wall(): number {
    const n = this.cum.length;
    return this.cum[n - 1] - this.cum[n - 2];
  }

  /** The section at a distance round it: lateral offset (m, left positive), height over the road, and the inward normal. */
  section(w: number, out: { x: number; y: number; nx: number; ny: number }): void {
    const u = Math.min(this.half, Math.abs(w));
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < u) i++;
    const t = (u - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1]);
    const a = this.pts[i - 1];
    const b = this.pts[i];
    const sg = w < 0 ? -1 : 1;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    out.x = sg * (a[0] + dx * t);
    out.y = a[1] + dy * t;
    // (going down the left side the inside is to the right of the way: (dy, -dx))
    out.nx = (sg * dy) / l;
    out.ny = -dx / l;
  }

  /** A point of the lining, `inset` m inside it, in the world. */
  place(s: number, w: number, inset: number, out: THREE.Vector3): THREE.Vector3 {
    const rt = this.rt;
    const k = Math.round(rt.wrapS(s) / rt.spacing) % rt.count;
    const mid = (rt.L.wall[k] - rt.R.wall[k]) / 2;
    this.section(w, _sec);
    rt.pointAt(s, mid, _p);
    const x = _sec.x + _sec.nx * inset;
    out.set(_p.x + rt.HLX[k] * x, _p.y + _sec.y + _sec.ny * inset, _p.z + rt.HLZ[k] * x);
    return out;
  }
}
const _sec = { x: 0, y: 0, nx: 0, ny: 0 };

// ── the sky on it ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface VaultStar {
  /** Along the tunnel (m from the line) and round the section from the crown (m). */
  s: number;
  w: number;
  mag: number;
  tint: RGB;
  /** The figure it belongs to (a star of the field has none). */
  figure?: string;
  home?: boolean;
}

export interface VaultPlan {
  vault: Vault;
  /** The stretch of the tunnel the sky is on: 24 hours of right ascension from `from` to `to`. */
  from: number;
  to: number;
  stars: VaultStar[];
  /** Where the middle of each figure is. */
  figures: { name: string; s: number; w: number }[];
}

/** Degrees from a to b the short way round. */
function turn(a: number, b: number): number {
  return ((((b - a) % 360) + 540) % 360) - 180;
}

/** How bright a star is drawn for its magnitude (1 at magnitude 0), the eye's five magnitudes squeezed into what a screen has. */
export function starFlux(mag: number): number {
  return Math.pow(10, -0.4 * 0.6 * mag);
}

export function planVault(rt: TrackRuntimeImpl, def: VaultDef, tier: number, seed: number): VaultPlan | null {
  const span = rt.tunnelSpans[def.tunnel ?? 0];
  if (!span) return null;
  const vault = new Vault(rt, span);
  const from = span[0] + MOUTH;
  const to = span[1] - MOUTH;
  const len = to - from;
  const reach = vault.half - 0.25;
  /** Where a right ascension is along the tunnel, and a declination round the vault. */
  const along = (raDeg: number): number => from + (len * ((((raDeg - def.ra0 * 15) % 360) + 360) % 360)) / 360;
  const across = (decDeg: number): number => {
    const n = Math.max(-1, Math.min(1, (decDeg - def.crown) / 80));
    return Math.sign(n) * Math.pow(Math.abs(n), 0.8) * vault.half * 0.93;
  };
  const stars: VaultStar[] = [];
  const figures: VaultPlan['figures'] = [];
  const figure = (name: string, rows: readonly StarRow[], extra?: StarRow): void => {
    // the middle of the figure: the mean of its stars, the right ascensions taken from the first one's
    const eq = rows.map(equatorial);
    let ra = 0;
    let dec = 0;
    for (const e of eq) {
      ra += turn(eq[0][0], e[0]);
      dec += e[1];
    }
    ra = eq[0][0] + ra / eq.length;
    dec /= eq.length;
    const cs = along(ra);
    const cw = across(dec);
    figures.push({ name, s: cs, w: cw });
    const put = (row: StarRow, home: boolean): void => {
      const e = equatorial(row);
      const east = turn(ra, e[0]) * Math.cos((dec * Math.PI) / 180);
      const north = e[1] - dec;
      const s = cs + east * FIGURE_SCALE;
      const w = Math.max(-reach, Math.min(reach, cw + north * FIGURE_SCALE));
      if (s < from || s > to) return;
      stars.push({ s, w, mag: row[4], tint: TINTS[row[5]], figure: name, home });
    };
    for (const row of rows) put(row, false);
    if (extra) put(extra, true);
  };
  for (const f of FIGURES) figure(f.name, f.stars, f.name === HOME_FIGURE ? HOME_STAR : undefined);

  // the field: everywhere, thicker along the Milky Way and low on the walls (where they show a driver the way)
  const rnd = mulberry32(seed ^ 0x51a7);
  const n = Math.round(def.field * [0.5, 0.75, 1, 1][tier]);
  const tints: RGB[] = [TINTS.B, TINTS.A, TINTS.A, TINTS.F, TINTS.F, TINTS.G, TINTS.K, TINTS.K, TINTS.M];
  const gauss = (): number => (rnd() + rnd() + rnd() + rnd() - 2) * 0.87;
  for (let i = 0; i < n; i++) {
    const s = from + rnd() * len;
    const kind = rnd();
    let w: number;
    let mag = 2.7 + 3.5 * Math.pow(rnd(), 0.45);
    if (kind < 0.3) {
      const ra = def.ra0 * 15 + ((s - from) / len) * 360;
      w = across(milkyWayDec(ra)) + gauss() * 1.5;
      mag = 4.2 + 2.2 * Math.pow(rnd(), 0.6);
    } else if (kind < 0.56) {
      // low on a wall: from its foot upward, most of them in the first two metres
      w = (rnd() < 0.5 ? -1 : 1) * (vault.half - 0.12 - 3.4 * Math.pow(rnd(), 1.7));
      mag = 2.4 + 3.2 * Math.pow(rnd(), 0.6);
    } else {
      w = (rnd() * 2 - 1) * reach;
    }
    w = Math.max(-reach, Math.min(reach, w));
    stars.push({ s, w, mag, tint: tints[Math.floor(rnd() * tints.length)] });
  }
  return { vault, from, to, stars, figures };
}

// ── the mesh ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const VERT = /* glsl */ `
uniform vec3 uVault; // the lights' level (one over the exposure), the clock (s), -
attribute vec4 aStar; // a star's corner (x, y), its radius (m; 0: a sheet of glow), its own moment
attribute vec3 color;
varying vec3 vCol;
varying vec3 vDisc;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = max(0.1, -mv.z);
  vec3 c = color * uVault.x;
  vDisc = vec3(aStar.xy, step(1e-5, aStar.z));
  if (aStar.z > 0.0) {
    // a disc that faces the eye, never finer than a pixel or so and fainter for being drawn larger (by less than it would take to keep its light the
    // same: far down the tunnel the stars run together into a river of light, and it shows where the road goes); it twinkles a little
    float size = max(aStar.z, dist * ${MIN_ANGLE.toFixed(4)});
    float keep = pow((aStar.z * aStar.z) / (size * size), 0.62);
    c *= keep * (1.0 + 0.2 * sin(uVault.y * (2.0 + 4.0 * aStar.w) + aStar.w * 40.0));
    mv.xy += aStar.xy * size;
  }
  vCol = c;
  gl_Position = projectionMatrix * mv;
  // its depth is taken a little nearer the eye than it is: it lies on the lining, and the lining must not cut it
  vec4 near = projectionMatrix * vec4(mv.xy, mv.z + min(0.7, 0.4 * dist), 1.0);
  gl_Position.z = near.z / near.w * gl_Position.w;
}`;

const FRAG = /* glsl */ `
varying vec3 vCol;
varying vec3 vDisc;
void main() {
  float g = 1.0;
  if (vDisc.z > 0.5) {
    float r = length(vDisc.xy);
    float f = max(0.0, 1.0 - r);
    // a bright middle and a soft skirt
    g = f * f * (0.16 + 0.84 * f * f * f * f);
  }
  gl_FragColor = vec4(vCol * g, 1.0);
}`;

export interface VaultBuilt {
  mesh: THREE.Mesh;
  triangles: number;
  stars: number;
}

export function buildVault(ctx: Ctx, def: VaultDef, seed: number): VaultBuilt | null {
  const rt = ctx.rt;
  const plan = planVault(rt, def, ctx.q.tier, seed);
  if (!plan) return null;
  const { vault, from, to } = plan;
  const pos: number[] = [];
  const col: number[] = [];
  const star: number[] = [];
  const idx: number[] = [];
  let count = 0;
  const v = (p: THREE.Vector3, c: RGB, k: number, sx = 0, sy = 0, r = 0, ph = 0): number => {
    pos.push(p.x, p.y, p.z);
    col.push(c[0] * k, c[1] * k, c[2] * k);
    star.push(sx, sy, r, ph);
    return count++;
  };
  const p = new THREE.Vector3();
  const rnd = mulberry32(seed ^ 0x7a11);

  // ── the stars ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const disc = (s: number, w: number, r: number, c: RGB, k: number): void => {
    vault.place(s, w, INSET, p);
    const ph = rnd();
    const a = v(p, c, k, -1, -1, r, ph);
    v(p, c, k, 1, -1, r, ph);
    v(p, c, k, 1, 1, r, ph);
    v(p, c, k, -1, 1, r, ph);
    idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
  };
  // the daylight of the mouths puts the faint ones out near them
  const mouths = (s: number): number => smooth(from - 2, from + 22, s) * (1 - smooth(to - 26, to + 2, s));
  let home: VaultStar | null = null;
  for (const st of plan.stars) {
    const f = starFlux(st.mag);
    const near = mouths(st.s);
    // the stars of a figure stand out of the field (a little brighter and larger than their magnitude says: it is a vault that
    // was made to be read); the field over the road is fainter than the field low on the walls, which is there to show the way
    const low = vault.half - Math.abs(st.w) < vault.wall;
    const k = STAR_LEVEL * (0.22 + 1.5 * f) * (st.figure ? 1.45 : (low ? 1 : 0.6) * (0.35 + 0.65 * near));
    disc(st.s, st.w, (0.02 + 0.045 * Math.sqrt(f)) * (st.figure ? 1.25 : 1), st.tint, k);
    if (st.home) home = st;
  }
  const starCount = plan.stars.length;

  // ── the ring round the star this world goes round: a flat band of gold on the lining ────────────────────────────────────────────
  if (home) {
    const gold = lin(0xffc45a);
    const N = 28;
    const ring: number[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      for (const r of [0.2, 0.235]) {
        vault.place(home.s + Math.cos(a) * r, home.w + Math.sin(a) * r, INSET, p);
        ring.push(v(p, gold, 1.5));
      }
    }
    for (let i = 0; i < N; i++) idx.push(ring[i * 2], ring[i * 2 + 1], ring[i * 2 + 3], ring[i * 2], ring[i * 2 + 3], ring[i * 2 + 2]);
  }

  // ── the glow: the horizon along the foot of the walls, the Milky Way, the evening and the morning at the mouths ───────────────
  const night = lin(def.horizon ?? 0x3f6fd0);
  const dusk = lin(def.dusk ?? 0xb0407a);
  const dawn = lin(def.dawn ?? 0xff9a78);
  const milk: RGB = [0.72, 0.8, 1.0];
  const span = vault.s1 - vault.s0;
  /** The colour of the horizon at a place along the tunnel, and how strong: the evening behind, the morning ahead. */
  const horizon = (s: number, out: [number, number, number]): number => {
    const e = 1 - smooth(vault.s0, vault.s0 + 70, s);
    const m = smooth(vault.s1 - 95, vault.s1 - 4, s);
    for (let i = 0; i < 3; i++) out[i] = night[i] * (1 - e) * (1 - m) + dusk[i] * e + dawn[i] * m;
    return 1 + 0.9 * e + 1.5 * m;
  };
  /** How thick the Milky Way is at a place of the vault (0..1): a band about the galaxy's plane, in clouds, widest toward its centre (the mouths). */
  const milky = (s: number, w: number): number => {
    const ra = def.ra0 * 15 + ((s - from) / (to - from)) * 360;
    const n = Math.max(-1, Math.min(1, (milkyWayDec(ra) - def.crown) / 80));
    const mid = Math.sign(n) * Math.pow(Math.abs(n), 0.8) * vault.half * 0.93;
    const centre = Math.pow(Math.abs(Math.cos(((ra - 266) * Math.PI) / 360)), 6);
    const width = 1.5 + 1.4 * centre;
    const d = (w - mid) / width;
    const clouds = 0.62 + 0.38 * Math.sin(s * 0.21 + w * 0.5) * Math.sin(s * 0.083 - w * 0.9 + 1.7);
    return Math.exp(-d * d) * clouds * (0.7 + 0.9 * centre);
  };
  // round the section: the wall from its foot in four steps (the glow is in its first metre and a half), then the arch
  const ws: number[] = [];
  const wallTop = vault.half - vault.wall;
  for (const h of [0, 0.4, 0.95, 1.7]) ws.push(vault.half - h);
  for (let j = 1; j <= NR / 2; j++) ws.push(wallTop * (1 - (j - 1) / (NR / 2 - 1)));
  const round: number[] = [...ws.map((w) => w), ...ws.slice(0, -1).reverse().map((w) => -w)];
  const STEP = 4;
  const rows = Math.max(2, Math.round(span / STEP));
  const hc: [number, number, number] = [0, 0, 0];
  const sec = { x: 0, y: 0, nx: 0, ny: 0 };
  let prev: number[] = [];
  let prevFloor: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const s = vault.s0 + (span * r) / rows;
    const hk = horizon(s, hc);
    // (nothing at the very mouths: the daylight is there)
    const ends = smooth(vault.s0, vault.s0 + 5, s) * (1 - smooth(vault.s1 - 5, vault.s1, s));
    const row: number[] = [];
    for (const w of round) {
      vault.section(w, sec);
      const low = Math.exp(-Math.max(0, sec.y + 0.2) / 0.85);
      const m = s > from && s < to ? milky(s, w) * mouths(s) : 0;
      const c: RGB = [hc[0] * hk * low * HORIZON_LEVEL + milk[0] * m * MILKY_LEVEL, hc[1] * hk * low * HORIZON_LEVEL + milk[1] * m * MILKY_LEVEL, hc[2] * hk * low * HORIZON_LEVEL + milk[2] * m * MILKY_LEVEL];
      vault.place(s, w, INSET * 0.7, p);
      row.push(v(p, c, ends));
    }
    // the same light lying on the run-off, from the foot of each wall to the white line
    const k = Math.round(rt.wrapS(s) / rt.spacing) % rt.count;
    const floor: number[] = [];
    for (const sg of [1, -1]) {
      const wall = sg > 0 ? rt.L.wall[k] : rt.R.wall[k];
      const edge = sg > 0 ? rt.L.W[k] : rt.R.W[k];
      const reachIn = Math.max(1.5, wall - edge + 0.4);
      for (const [f, share] of [[0, 1], [0.3, 0.5], [1, 0]] as const) {
        rt.pointAt(s, sg * (wall - 0.05 - reachIn * f), p);
        p.y += 0.035;
        floor.push(v(p, hc, hk * share * FLOOR_LEVEL * ends));
      }
    }
    if (prev.length) {
      for (let j = 0; j + 1 < row.length; j++) idx.push(prev[j], prev[j + 1], row[j + 1], prev[j], row[j + 1], row[j]);
      for (const o of [0, 3]) for (let j = 0; j < 2; j++) idx.push(prevFloor[o + j], prevFloor[o + j + 1], floor[o + j + 1], prevFloor[o + j], floor[o + j + 1], floor[o + j]);
    }
    prev = row;
    prevFloor = floor;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aStar', new THREE.Float32BufferAttribute(star, 4));
  geo.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  // (a star is a disc about its point)
  geo.boundingSphere!.radius += 0.3;
  const uVault = { value: new THREE.Vector3(1, 0, 0) };
  const mat = new THREE.ShaderMaterial({ name: 'oasisVault', uniforms: { uVault }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
  // additive colour, but keep the destination alpha: the wet-road shader stores its reflection flag there
  mat.blending = THREE.CustomBlending;
  mat.blendEquation = THREE.AddEquation;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneFactor;
  mat.blendSrcAlpha = THREE.ZeroFactor;
  mat.blendDstAlpha = THREE.OneFactor;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'oasis_vault';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  ctx.disposables.push(geo, mat);
  ctx.updaters.push((dt) => {
    uVault.value.y = (uVault.value.y + dt) % 3600;
  });
  ctx.envListeners.push((env: EnvironmentState) => {
    uVault.value.x = 1 / exposureAt(env.darkness);
  });
  return { mesh, triangles: idx.length / 3, stars: starCount };
}
