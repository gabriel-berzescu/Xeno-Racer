/**
 * Cloth against a sun that stands overhead (`OasisDef.shade`): the people of a world where it is always noon sit under sails.
 *
 *   the stands   an open stand gets a row of sails over it, each a saddle of cloth between four masts (two corners high, two low,
 *                turn about from bay to bay, so that neighbours meet on a mast at different heights), from in front of the first
 *                row to behind the last;
 *   the paddock  behind the pit building: a street of awnings along its back, and beyond it parasols and three-cornered sails with
 *                people under them;
 *   the ledges   people who watch from a bench of the canyon's wall, under a row of parasols at its lip.
 *
 * White, saffron and ochre. Seen from below a sail glows with the light that comes through it, in the colour of the hour (the
 * cloth's own colour times the sun's, whatever the sun is then: white, gold, crimson, or the arch's pale blue at night); wet cloth
 * is darker. The cloth casts into the sun's cascades: the shade is directly under it, since that is where the sun is.
 *
 * One material and one program; a mesh a place (three stands, the paddock, a ledge), so that a place out of sight costs nothing.
 */
import * as THREE from 'three';
import { mulberry32 } from '../math';
import { resolveMark } from '../plan';
import type { TrackRuntimeImpl } from '../runtime';
import type { ShadeDef, StandDef } from '../types';
import type { Ctx } from './ctx';
import { type RGB, hash, lin, sampleAt, stretch } from './oasisKit';

type V3 = [number, number, number];

export interface Sail {
  /** Its corners in order round it (a saddle: the first and the third are the high ones or the low ones). */
  corners: [V3, V3, V3, V3];
  colour: number;
}
export interface Parasol {
  x: number;
  y: number;
  z: number;
  /** The canopy's radius and the height of its top over the ground (m). */
  r: number;
  h: number;
  colour: number;
  /** It leans this way a little (radians on the map) . */
  lean: number;
}
export interface Mast {
  x: number;
  y: number;
  z: number;
  h: number;
  /** A stay from its top to the ground this far away, in this direction on the map (none when 0). */
  stay: number;
  sx: number;
  sz: number;
}
export interface Figure {
  x: number;
  y: number;
  z: number;
  h: number;
  turn: number;
  shirt: number;
}
export interface ShadeSite {
  name: string;
  sails: Sail[];
  parasols: Parasol[];
  masts: Mast[];
  figures: Figure[];
}

/** A stand's geometry (props.ts, buildStand): the first row's foot is 0.8 m up, a row is this deep and this much higher than the last. */
const STAND_Y0 = 0.8;
const STAND_RISE = 0.46;
const STAND_DEPTH = 0.84;
/** A bay of sails along a stand (m), and how far the cloth reaches in front of the first row and behind the last. */
const BAY = 11;
const FRONT = 1.6;
const BACK = 2.2;
/** How much higher a sail's high corners are than its low ones (m). */
const TWIST = 2.5;

const SHIRTS = [0xd8d2c4, 0x2f6f9e, 0xb8442e, 0xe0b040, 0x3d7a4f, 0x7a4a8a, 0xf0f0f0, 0x30343c];

/** A point of a saddle of cloth between four corners: its edges hang inward (they are ropes in tension), its middle is where the corners put it. */
export function sailPoint(c: Sail['corners'], u: number, v: number, out: V3): V3 {
  // (the edges from the first corner to the second and from the third to the fourth hang in more than the other two: along a
  // stand those are the front and the back, and the sides, which are a neighbour's sides too, are hauled taut)
  const uu = 0.5 + (u - 0.5) * (1 - 0.07 * Math.sin(Math.PI * v));
  const vv = 0.5 + (v - 0.5) * (1 - 0.17 * Math.sin(Math.PI * u));
  for (let k = 0; k < 3; k++) out[k] = (c[0][k] * (1 - uu) + c[1][k] * uu) * (1 - vv) + (c[3][k] * (1 - uu) + c[2][k] * uu) * vv;
  return out;
}

function standSite(rt: TrackRuntimeImpl, st: StandDef, index: number, cloth: number): ShadeSite {
  const site: ShadeSite = { name: `stand${index}`, sails: [], parasols: [], masts: [], figures: [] };
  const sgn = st.side === 'L' ? 1 : -1;
  const S = sgn > 0 ? rt.L : rt.R;
  const sMid = resolveMark(rt.plan.marks, rt.length, st.at);
  const rise = st.rise ?? STAND_RISE;
  const depth = st.depth ?? STAND_DEPTH;
  const deep = st.rows * depth;
  const top = STAND_Y0 + (st.rows - 1) * rise;
  const bays = Math.max(2, Math.round(st.length / BAY));
  // a frame across the stand at a place along it: the foot of the first row, the way out from the road
  const frame = (s: number): { x: number; y: number; z: number; ox: number; oz: number } => {
    const i = sampleAt(rt, s);
    const d = S.wall[i] + st.gap;
    const ox = sgn * rt.HLX[i];
    const oz = sgn * rt.HLZ[i];
    return { x: rt.X[i] + ox * d, y: rt.heightSD(i * rt.spacing, sgn * d), z: rt.Z[i] + oz * d, ox, oz };
  };
  const yFront = STAND_Y0 + 4.7;
  const yBack = top + 1.2 + 3.1;
  for (let b = 0; b < bays; b++) {
    const sa = sMid - st.length / 2 + (st.length * b) / bays;
    const sb = sMid - st.length / 2 + (st.length * (b + 1)) / bays;
    const f0 = frame(sa);
    const f1 = frame(sb);
    // (the cloth stops a foot short of its masts: it hangs from them by its corners)
    const g0 = frame(sa + 0.3);
    const g1 = frame(sb - 0.3);
    const hi = b % 2 === 0;
    const P = (f: typeof f0, q: number, y: number): V3 => [f.x + f.ox * q, f.y + y, f.z + f.oz * q];
    // (a saddle: a high corner is across from a high one)
    site.sails.push({
      corners: [P(g0, -FRONT, yFront + (hi ? TWIST : 0)), P(g1, -FRONT, yFront + (hi ? 0 : TWIST)), P(g1, deep + BACK, yBack + (hi ? TWIST : 0)), P(g0, deep + BACK, yBack + (hi ? 0 : TWIST))],
      colour: (b + index) % cloth,
    });
    for (const [f, last] of [[f0, false], [f1, true]] as const) {
      if (!last || b === bays - 1) {
        site.masts.push({ x: f.x - f.ox * FRONT, y: f.y, z: f.z - f.oz * FRONT, h: yFront + TWIST + 0.6, stay: 0, sx: 0, sz: 0 });
        // (the back masts are stayed to the ground behind the stand)
        site.masts.push({ x: f.x + f.ox * (deep + BACK), y: f.y, z: f.z + f.oz * (deep + BACK), h: yBack + TWIST + 0.6, stay: 5.5, sx: f.ox, sz: f.oz });
      }
    }
  }
  return site;
}

function paddockSite(rt: TrackRuntimeImpl, def: NonNullable<ShadeDef['paddock']>, side: 'L' | 'R', cloth: number, seed: number, tier: number): ShadeSite {
  const site: ShadeSite = { name: 'paddock', sails: [], parasols: [], masts: [], figures: [] };
  const sgn = side === 'L' ? 1 : -1;
  const S = sgn > 0 ? rt.L : rt.R;
  const [a, b] = stretch(rt, def.from, def.to);
  const rnd = mulberry32(seed ^ 0x70616464);
  const at = (s: number, q: number): { x: number; y: number; z: number; ox: number; oz: number; tx: number; tz: number } => {
    const i = sampleAt(rt, s);
    const d = S.wall[i] + def.gap + q;
    const ox = sgn * rt.HLX[i];
    const oz = sgn * rt.HLZ[i];
    const x = rt.X[i] + ox * d;
    const z = rt.Z[i] + oz * d;
    return { x, y: rt.heightFast(x, z), z, ox, oz, tx: rt.HTX[i], tz: rt.HTZ[i] };
  };
  const people = (cx: number, cy: number, cz: number, spread: number, n: number): void => {
    for (let k = 0; k < n; k++) {
      const an = rnd() * Math.PI * 2;
      const r = spread * Math.sqrt(rnd());
      site.figures.push({ x: cx + Math.cos(an) * r, y: cy, z: cz + Math.sin(an) * r, h: 1.62 + 0.22 * rnd(), turn: rnd() * 6.28, shirt: Math.floor(rnd() * SHIRTS.length) });
    }
  };
  // the awnings: a street of them along the back of the pit building, a bay in three left open
  const BAYW = 12;
  const bays = Math.floor((b - a) / BAYW);
  const crowd = [0.4, 0.7, 1, 1][tier];
  for (let k = 0; k < bays; k++) {
    if (hash(seed * 31 + k * 7) < 0.3) continue;
    const s0 = a + k * BAYW + 0.8;
    const s1 = s0 + BAYW - 1.6;
    const q0 = 1;
    const q1 = 9.5 + 2.5 * hash(seed + k * 13);
    const hi = k % 2 === 0;
    const y0 = 4.3;
    const c: V3[] = [];
    for (const [s, q, up] of [[s0, q0, hi], [s1, q0, !hi], [s1, q1, hi], [s0, q1, !hi]] as const) {
      const p = at(s, q);
      const h = y0 + (up ? 1.5 : 0);
      c.push([p.x, p.y + h, p.z]);
      site.masts.push({ x: p.x, y: p.y, z: p.z, h: h + 0.5, stay: 0, sx: 0, sz: 0 });
    }
    site.sails.push({ corners: c as Sail['corners'], colour: Math.floor(hash(seed * 3 + k * 17) * cloth) });
    const m = at((s0 + s1) / 2, (q0 + q1) / 2);
    people(m.x, m.y, m.z, 3.6, Math.round((2 + 5 * rnd()) * crowd));
  }
  // beyond the street: parasols in clusters, and a few three-cornered sails
  const clusters = Math.round((b - a) / 11);
  for (let k = 0; k < clusters; k++) {
    const s = a + ((b - a) * (k + 0.2 + 0.6 * rnd())) / clusters;
    const q = 14 + (def.depth - 17) * rnd();
    const c = at(s, q);
    if (rnd() < 0.24) {
      // a three-cornered sail: a quad with two corners on one mast
      const r = 5 + 2.5 * rnd();
      const an = rnd() * 6.28;
      const pts: V3[] = [];
      for (let j = 0; j < 3; j++) {
        const x = c.x + Math.cos(an + j * 2.094) * r;
        const z = c.z + Math.sin(an + j * 2.094) * r;
        const y = rt.heightFast(x, z);
        const h = j === 0 ? 5.6 : 3.7 + 0.8 * rnd();
        pts.push([x, y + h, z]);
        site.masts.push({ x, y, z, h: h + 0.4, stay: 0, sx: 0, sz: 0 });
      }
      site.sails.push({ corners: [pts[0], pts[1], pts[2], pts[2]], colour: Math.floor(rnd() * cloth) });
      people(c.x, c.y, c.z, 2.6, Math.round((2 + 4 * rnd()) * crowd));
      continue;
    }
    const n = 2 + Math.floor(rnd() * 3);
    for (let j = 0; j < n; j++) {
      const an = rnd() * 6.28;
      const d = j === 0 ? 0 : 3.2 + 1.6 * rnd();
      const x = c.x + Math.cos(an) * d;
      const z = c.z + Math.sin(an) * d;
      const y = rt.heightFast(x, z);
      const r = 1.5 + 0.8 * rnd();
      site.parasols.push({ x, y, z, r, h: 2.5 + 0.5 * rnd(), colour: Math.floor(rnd() * cloth), lean: rnd() * 6.28 });
      people(x, y, z, r * 0.7, Math.round((1 + 2.4 * rnd()) * crowd));
    }
  }
  return site;
}

/** The lip of the first bench of the canyon's wall beside a place of the lap: how far from the centre line, and whether it is wide enough to stand on. */
export function benchAt(rt: TrackRuntimeImpl, s: number, sgn: 1 | -1): { d: number; y: number } | null {
  const i = sampleAt(rt, s);
  const ox = sgn * rt.HLX[i];
  const oz = sgn * rt.HLZ[i];
  const h = (d: number): number => rt.heightFast(rt.X[i] + ox * d, rt.Z[i] + oz * d);
  const roadY = rt.Y[i];
  let prev = h((sgn > 0 ? rt.L.wall[i] : rt.R.wall[i]) + 3);
  let risen = false;
  for (let d = (sgn > 0 ? rt.L.wall[i] : rt.R.wall[i]) + 3.5; d < 340; d += 0.5) {
    const y = h(d);
    if (y - prev > 1.2) risen = true;
    if (risen && y - prev < 0.3 && y - roadY > 15) {
      // (room for a parasol and the people under it: four metres of bench that is nearly level)
      return h(d + 4) - y < 1.3 ? { d, y } : null;
    }
    prev = y;
  }
  return null;
}

function ledgeSite(rt: TrackRuntimeImpl, def: NonNullable<ShadeDef['ledges']>[number], index: number, cloth: number, seed: number, tier: number): ShadeSite {
  const site: ShadeSite = { name: `ledge${index}`, sails: [], parasols: [], masts: [], figures: [] };
  const sgn = def.side === 'L' ? 1 : -1;
  const [a, b] = stretch(rt, def.from, def.to);
  const rnd = mulberry32(seed ^ (0x6c656467 + index));
  // every place of the bench's lip, then as many parasols as asked for, no two nearer than a parasol and a half
  const spots: { x: number; y: number; z: number; ox: number; oz: number }[] = [];
  // (round the outside of a hairpin the rays from the road fan out, and a metre of lap is many metres of ledge: the lip is
  // found a ray a metre of lap, and walked between two rays a metre at a time)
  let last: { x: number; y: number; z: number; ox: number; oz: number } | null = null;
  for (let s = a; s <= b; s += 1) {
    const lip = benchAt(rt, s, sgn);
    const i = sampleAt(rt, s);
    if (!lip || lip.y - rt.Y[i] > 40) {
      last = null;
      continue;
    }
    const ox = sgn * rt.HLX[i];
    const oz = sgn * rt.HLZ[i];
    const d = lip.d + 2.3;
    const x = rt.X[i] + ox * d;
    const z = rt.Z[i] + oz * d;
    const here = { x, y: rt.heightFast(x, z), z, ox, oz };
    if (last && Math.abs(last.y - here.y) < 1.5) {
      const gap = Math.hypot(here.x - last.x, here.z - last.z);
      if (gap < 30) {
        for (let k = 1; k * 1.1 < gap; k++) {
          const t = (k * 1.1) / gap;
          const mx = last.x + (here.x - last.x) * t;
          const mz = last.z + (here.z - last.z) * t;
          const my = rt.heightFast(mx, mz);
          // (still on the bench: level with both ends of the walk, and the cliff's lip two metres and a half in front of it)
          if (Math.abs(my - here.y) < 0.8 && rt.heightFast(mx - ox * 4.5, mz - oz * 4.5) < my - 3) spots.push({ x: mx, y: my, z: mz, ox, oz });
        }
      }
    }
    spots.push(here);
    last = here;
  }
  const want = Math.round(def.parasols * [0.6, 0.8, 1, 1][tier]);
  let guard = 0;
  while (site.parasols.length < want && spots.length && guard++ < 6000) {
    const p = spots[Math.floor(rnd() * spots.length)];
    if (site.parasols.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2.9)) continue;
    const r = 1.5 + 0.7 * rnd();
    site.parasols.push({ x: p.x, y: p.y, z: p.z, r, h: 2.5 + 0.4 * rnd(), colour: Math.floor(rnd() * cloth), lean: rnd() * 6.28 });
    // they stand at the lip and look down at the road
    const n = 2 + Math.floor(rnd() * 2.4);
    for (let k = 0; k < n; k++) {
      const along = (k - (n - 1) / 2) * 0.8 + (rnd() - 0.5) * 0.3;
      const fx = p.x - p.ox * (0.9 + 0.5 * rnd()) - p.oz * along;
      const fz = p.z - p.oz * (0.9 + 0.5 * rnd()) + p.ox * along;
      site.figures.push({ x: fx, y: rt.heightFast(fx, fz), z: fz, h: 1.62 + 0.22 * rnd(), turn: rnd() * 6.28, shirt: Math.floor(rnd() * SHIRTS.length) });
    }
  }
  return site;
}

export function planShade(rt: TrackRuntimeImpl, def: ShadeDef, tier: number, seed: number): ShadeSite[] {
  const sites: ShadeSite[] = [];
  const sc = rt.def.scenery;
  const cloth = def.cloth.length;
  for (const k of def.stands ?? []) {
    const st = sc?.stands?.[k];
    if (st && st.roof === false) sites.push(standSite(rt, st, k, cloth));
  }
  if (def.paddock && sc?.pits) sites.push(paddockSite(rt, def.paddock, sc.pits.side, cloth, seed, tier));
  (def.ledges ?? []).forEach((l, i) => sites.push(ledgeSite(rt, l, i, cloth, seed, tier)));
  return sites;
}

/** Is there cloth straight over a point of the map, higher than `y`? (What the sun at the zenith makes of the plan.) */
export function shaded(site: ShadeSite, x: number, y: number, z: number): boolean {
  const p: V3 = [0, 0, 0];
  for (const pr of site.parasols) if (Math.hypot(pr.x - x, pr.z - z) < pr.r * 0.96 && pr.y + pr.h - 0.5 > y) return true;
  for (const s of site.sails) {
    const c = s.corners;
    const mx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4;
    const mz = (c[0][2] + c[1][2] + c[2][2] + c[3][2]) / 4;
    if (Math.hypot(x - mx, z - mz) > Math.max(...c.map((k) => Math.hypot(k[0] - mx, k[2] - mz))) + 1) continue;
    // (a walk over the cloth, a step of half a metre or so: the nearest of its points on the map)
    let best = Infinity;
    let by = 0;
    const N = 28;
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        sailPoint(s.corners, i / N, j / N, p);
        const d = (p[0] - x) ** 2 + (p[2] - z) ** 2;
        if (d < best) {
          best = d;
          by = p[1];
        }
      }
    }
    if (best < 0.55 * 0.55 && by > y) return true;
  }
  return false;
}

// ── the meshes ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Cells of a sail each way. */
const SAIL_N = [4, 5, 6, 6];
const PARASOL_SIDES = 8;

class ShadeBuf {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  /** 0: not cloth. Above 0: cloth, the number its own moment in the wind. */
  cloth: number[] = [];
  idx: number[] = [];
  count = 0;
  v(p: V3, n: V3, c: RGB, cloth = 0): number {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]);
    this.cloth.push(cloth);
    return this.count++;
  }
  /** A thin upright or leaning pole: a square prism from a to b, `r` m across. */
  pole(a: V3, b: V3, r: number, c: RGB): void {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const l = Math.hypot(dx, dz);
    // two directions square to it
    const ux = l > 1e-3 ? -dz / l : 1;
    const uz = l > 1e-3 ? dx / l : 0;
    const wx = l > 1e-3 ? dx / l : 0;
    const wz = l > 1e-3 ? dz / l : 1;
    const dirs: [number, number][] = [[ux, uz], [wx, wz], [-ux, -uz], [-wx, -wz]];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = dirs[k];
      const [bx, bz] = dirs[(k + 1) % 4];
      const n: V3 = [(ax + bx) * 0.707, 0, (az + bz) * 0.707];
      const i = this.v([a[0] + ax * r, a[1], a[2] + az * r], n, c);
      this.v([a[0] + bx * r, a[1], a[2] + bz * r], n, c);
      this.v([b[0] + bx * r * 0.7, b[1], b[2] + bz * r * 0.7], n, c);
      this.v([b[0] + ax * r * 0.7, b[1], b[2] + az * r * 0.7], n, c);
      this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  get triangles(): number {
    return this.idx.length / 3;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aCloth', new THREE.Float32BufferAttribute(this.cloth, 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const MAST: RGB = lin(0xb9a78c);
const ROPE: RGB = lin(0x6e6558);
const SKIN: RGB[] = [lin(0xc89070), lin(0x8a5a3c), lin(0xe0b090), lin(0x6a4630)];

function siteGeometry(site: ShadeSite, cloth: RGB[], tier: number): ShadeBuf {
  const buf = new ShadeBuf();
  const N = SAIL_N[tier];
  const a: V3 = [0, 0, 0];
  const b: V3 = [0, 0, 0];
  const c: V3 = [0, 0, 0];
  site.sails.forEach((s, si) => {
    const base = buf.count;
    const col = cloth[s.colour % cloth.length];
    const ph = 0.2 + 0.8 * hash(si * 37 + 11);
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const v = j / N;
        sailPoint(s.corners, u, v, a);
        sailPoint(s.corners, Math.min(1, u + 0.02), v, b);
        sailPoint(s.corners, u, Math.min(1, v + 0.02), c);
        const e = sailPoint(s.corners, Math.max(0, u - 0.02), v, [0, 0, 0]);
        const f = sailPoint(s.corners, u, Math.max(0, v - 0.02), [0, 0, 0]);
        const ux = b[0] - e[0];
        const uy = b[1] - e[1];
        const uz = b[2] - e[2];
        const vx = c[0] - f[0];
        const vy = c[1] - f[1];
        const vz = c[2] - f[2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz);
        if (l < 1e-9 || ny === 0) {
          nx = 0;
          ny = 1;
          nz = 0;
        } else {
          // (up: the side the sun is on)
          const k = (ny < 0 ? -1 : 1) / l;
          nx *= k;
          ny *= k;
          nz *= k;
        }
        // a seam a little darker along the edges, and the cloth is held at its corners: it moves most in its middle
        const edge = Math.min(u, 1 - u, v, 1 - v);
        // (and it is sewn of panels: one a shade deeper than the next)
        const shade = (0.86 + 0.14 * Math.min(1, edge * 9)) * (i % 2 === 0 ? 1 : 0.93);
        const free = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
        buf.v([a[0], a[1], a[2]], [nx, ny, nz], [col[0] * shade, col[1] * shade, col[2] * shade], ph * (0.05 + 0.95 * free) + 0.001);
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = base + j * (N + 1) + i;
        buf.idx.push(k, k + N + 1, k + N + 2, k, k + N + 2, k + 1);
      }
    }
  });
  site.parasols.forEach((p, pi) => {
    const col = cloth[p.colour % cloth.length];
    const ph = 0.2 + 0.8 * hash(pi * 41 + 3);
    // the pole leans a little, and the canopy with it
    const lx = Math.cos(p.lean) * 0.06;
    const lz = Math.sin(p.lean) * 0.06;
    const topP: V3 = [p.x + lx * p.h, p.y + p.h, p.z + lz * p.h];
    buf.pole([p.x, p.y, p.z], [topP[0], topP[1] + 0.12, topP[2]], 0.035, MAST);
    const drop = 0.34 * p.r;
    const apex = buf.v(topP, [0, 1, 0], col, 0.001);
    const rim: number[] = [];
    for (let k = 0; k < PARASOL_SIDES; k++) {
      const an = (k / PARASOL_SIDES) * Math.PI * 2 + p.lean;
      const cx = Math.cos(an);
      const cz = Math.sin(an);
      // (the rim dips with the lean, and is a shade darker: a valance)
      const y = topP[1] - drop - (cx * lx + cz * lz) * p.r * 1.2;
      rim.push(buf.v([topP[0] + cx * p.r, y, topP[2] + cz * p.r], [cx * 0.32, 0.95, cz * 0.32], [col[0] * 0.84, col[1] * 0.84, col[2] * 0.84], ph * 0.5));
    }
    for (let k = 0; k < PARASOL_SIDES; k++) buf.idx.push(apex, rim[(k + 1) % PARASOL_SIDES], rim[k]);
  });
  for (const m of site.masts) {
    buf.pole([m.x, m.y - 0.3, m.z], [m.x, m.y + m.h, m.z], 0.09, MAST);
    if (m.stay > 0) buf.pole([m.x, m.y + m.h - 0.3, m.z], [m.x + m.sx * m.stay, m.y - 0.1, m.z + m.sz * m.stay], 0.022, ROPE);
  }
  site.figures.forEach((f, fi) => {
    // a body in the colour of a shirt and a head (as on the boats of Halcyon: seen from no nearer than a stone's throw)
    const shirt = lin(SHIRTS[f.shirt % SHIRTS.length]);
    const skin = SKIN[fi % SKIN.length];
    const prism = (y0: number, y1: number, r0: number, r1: number, col: RGB): void => {
      for (let i = 0; i < 3; i++) {
        const a0 = f.turn + (i / 3) * Math.PI * 2;
        const a1 = f.turn + ((i + 1) / 3) * Math.PI * 2;
        const am = (a0 + a1) / 2;
        const n: V3 = [Math.cos(am), 0.1, Math.sin(am)];
        const k = buf.v([f.x + Math.cos(a1) * r0, f.y + y0, f.z + Math.sin(a1) * r0], n, col);
        buf.v([f.x + Math.cos(a0) * r0, f.y + y0, f.z + Math.sin(a0) * r0], n, col);
        buf.v([f.x + Math.cos(a0) * r1, f.y + y1, f.z + Math.sin(a0) * r1], n, col);
        buf.v([f.x + Math.cos(a1) * r1, f.y + y1, f.z + Math.sin(a1) * r1], n, col);
        buf.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    };
    prism(0, f.h * 0.82, 0.21, 0.17, shirt);
    prism(f.h * 0.82, f.h, 0.12, 0.11, skin);
  });
  return buf;
}

function shadeMaterial(clock: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  m.name = 'oasisShade';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uShadeClock = clock;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uShadeClock;\nattribute float aCloth;\nvarying float vShadeCloth;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
  vShadeCloth = aCloth;
  // the cloth breathes: a hand's breadth, most in the middle of a sail
  transformed.y += aCloth * 0.11 * sin(uShadeClock * (0.9 + 0.5 * fract(aCloth * 7.0)) + position.x * 0.31 + position.z * 0.27);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShadeCloth;')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
  vec3 xrShadeThrough = vec3(0.0);
#if NUM_DIR_LIGHTS > 0
  if (vShadeCloth > 0.0) {
    float xrBehind = -dot(normal, directionalLights[0].direction);
    if (xrBehind > 0.0) {
      // the sun is on the other side of the cloth and comes through it: its own light there (the cascades say this side is in
      // the cloth's shade, and so it is), deeper in the cloth's colour than the lit side
      xrShadeThrough = diffuseColor.rgb * (0.35 + 0.65 * diffuseColor.rgb) * directionalLights[0].color * (0.2 * (0.35 + 0.65 * xrBehind));
    }
  }
#endif`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += xrShadeThrough;');
  };
  m.customProgramCacheKey = () => 'xr-oasis-shade-v1';
  return m;
}

export interface ShadeBuilt {
  group: THREE.Group;
  triangles: number;
  sites: ShadeSite[];
}

export function buildShade(ctx: Ctx, def: ShadeDef, seed: number): ShadeBuilt | null {
  const sites = planShade(ctx.rt, def, ctx.q.tier, seed);
  if (!sites.length) return null;
  const cloth = def.cloth.map((c) => lin(c));
  const clock = { value: 0 };
  const mat = shadeMaterial(clock);
  const group = new THREE.Group();
  group.name = 'oasis_shade';
  let triangles = 0;
  for (const site of sites) {
    const buf = siteGeometry(site, cloth, ctx.q.tier);
    if (!buf.count) continue;
    const geo = buf.build();
    // (the cloth moves a hand's breadth)
    geo.boundingSphere!.radius += 0.5;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `oasis_shade_${site.name}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    ctx.disposables.push(geo);
    triangles += buf.triangles;
  }
  // nothing is planted where a mast stands, nor where it would grow through a sail
  const masts = sites.flatMap((site) => site.masts);
  const discs = sites.flatMap((site) =>
    site.sails.map((sl) => {
      const cx = (sl.corners[0][0] + sl.corners[1][0] + sl.corners[2][0] + sl.corners[3][0]) / 4;
      const cz = (sl.corners[0][2] + sl.corners[1][2] + sl.corners[2][2] + sl.corners[3][2]) / 4;
      return { x: cx, z: cz, r: Math.max(...sl.corners.map((c) => Math.hypot(c[0] - cx, c[2] - cz))) + 3.5 };
    }),
  );
  const keepClear = (x: number, z: number, margin: number): boolean => {
    for (const m of masts) if ((x - m.x) * (x - m.x) + (z - m.z) * (z - m.z) < (1.5 + margin) * (1.5 + margin)) return true;
    for (const d of discs) if ((x - d.x) * (x - d.x) + (z - d.z) * (z - d.z) < (d.r + margin) * (d.r + margin)) return true;
    return false;
  };
  ctx.reserved.push(keepClear);
  ctx.disposables.push(mat);
  ctx.updaters.push((dt) => {
    clock.value = (clock.value + dt) % 3600;
  });
  return { group, triangles, sites };
}
