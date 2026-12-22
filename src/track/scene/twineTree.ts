/**
 * One tree of the Twine, as geometry (headless: arrays only): two trunks, one white and one red, wound round each other a hundred
 * metres into the air with light between them, and a crown whose limbs go on turning the way the trunks do.
 *
 * THE HAND. Every pair in the wood is wound the same way: as a right-handed screw (`HAND` in twineShade.ts). Seen from any side, the
 * trunk that is in front climbs from the lower left to the upper right, like the stroke of a Z. That is bindweed's hand; honeysuckle
 * twines the other. So on the first lap this is a wood of bindweed, with its flowers climbing the red trunks, and in the glass every
 * tree of it is wound as honeysuckle winds. Everything else that turns here turns with it: the grain of the bark round each trunk, the
 * sweep of the limbs, the arches over the road (two limbs wound together, which is the same hand from whichever side one comes), the
 * pinwheel of a flower, the shells of the snails (right-handed too, as nearly all snails are).
 *
 * White and red are the board's two colours, and the two kinds of people who farm it; and they are what makes the winding read from a
 * car: a stripe that climbs.
 *
 * Two buffers: bark and leaf. Every vertex above the reach of the shadow maps has a probe (twineShade.ts): the share of the sun it sees.
 */
import { mulberry32 } from '../math';
import type { Arch, Spot, Twin } from './twinePlace';
import { HAND, NO_PROBE, TwinShape, type TwineShade } from './twineShade';

/** A growable vertex buffer: position, normal, uv, colour, the probe of its sunlight, how far the wind moves it, its own light at night. */
export class TwineBuf {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  probe: number[] = [];
  wind: number[] = [];
  glow: number[] = [];
  idx: number[] = [];
  n = 0;
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, r: number, g: number, b: number, probe: number, wind = 0, glow = 0): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    this.col.push(r, g, b);
    this.probe.push(probe);
    this.wind.push(wind);
    this.glow.push(glow);
    return this.n++;
  }
  get tris(): number {
    return this.idx.length / 3;
  }
}

/** How much of a tree is built, by how near the road it stands. */
export interface TwineLod {
  /** Sides of a trunk, and rings to each turn of the spiral (below the first bough; half as many above it). */
  sides: number;
  rings: number;
  boughs: number;
  bSegs: number;
  bSides: number;
  pads: number;
  cards: number;
  core: number;
  /** Pads close in to the trunks, and round the top. */
  inner: number;
  /** Metres between the flowers that climb the red trunk (0: none), and how high they go (m). */
  blooms: number;
  bloomTop: number;
}

export const TWINE_LODS: TwineLod[] = [
  { sides: 8, rings: 12, boughs: 10, bSegs: 3, bSides: 4, pads: 3, cards: 5, core: 5, inner: 7, blooms: 1.7, bloomTop: 48 },
  { sides: 6, rings: 9, boughs: 8, bSegs: 2, bSides: 3, pads: 3, cards: 4, core: 4, inner: 5, blooms: 2.8, bloomTop: 42 },
  { sides: 4, rings: 6, boughs: 6, bSegs: 2, bSides: 3, pads: 2, cards: 3, core: 4, inner: 4, blooms: 0, bloomTop: 0 },
];
const PAD_GROW = [1, 1.16, 1.55];

/** The bark tile is this wide and this high on a trunk (m). */
const BARK_U = 2.4;
const BARK_V = 4.8;
/** The first height (m) at which a vertex takes its sunlight from a probe: below it the shadow maps do the work. */
export const PROBE_FROM = 14;

/** Tiles of the leaf atlas (twineMat.ts paints them). */
export const TILES = 8;
export const TILE = { padA: 0, padB: 1, fern: 2, bells: 3, carpet: 4, bloom: 5, plain: 6, garland: 7 } as const;
export function tileU(i: number): [number, number] {
  return [(i + 0.03) / TILES, (i + 0.97) / TILES];
}

type RGB = [number, number, number];
/** The two barks (linear; the texture of the bark is a grey one that these colour). */
const WHITE: RGB = [1.34, 1.2, 0.96];
const RED: RGB = [0.7, 0.155, 0.1];
/** The lichen that patches both. */
const LICHEN: RGB = [0.62, 0.68, 0.44];
/** Leaves: the green of the wood, and the copper that the red trunks put out here and there. */
const GREEN: RGB = [0.36, 0.66, 0.13];
const COPPER: RGB = [0.36, 0.1, 0.075];

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * A tube along a chain of points. `ring(i, psi)` gives its radius at a point round it, `paint` its colour (and its own light); the
 * angle psi is 0 on the side `ox, oy, oz` points to. The grain of the bark goes round it with the hand of the wood.
 */
interface TubeOpts {
  sides: number;
  /** x, y, z per point. */
  path: number[];
  /** Outward per point (need not be square to the path). */
  out: number[];
  rho(i: number, psi: number): number;
  paint(i: number, psi: number, c: number[]): void;
  probe(i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number): number;
  /** The girth for the tile count. */
  girth: number;
  uOff: number;
  wind?: number;
}

function tube(b: TwineBuf, o: TubeOpts): void {
  const n = o.path.length / 3;
  const S = o.sides;
  const nU = Math.max(1, Math.round((2 * Math.PI * o.girth) / BARK_U));
  const base = b.n;
  const c = [0, 0, 0, 0];
  let len = 0;
  const P = o.path;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 3;
    const e = Math.min(n - 1, i + 1) * 3;
    let tx = P[e] - P[a];
    let ty = P[e + 1] - P[a + 1];
    let tz = P[e + 2] - P[a + 2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    const step = i > 0 ? Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]) : 0;
    len += step;
    let ux = o.out[i * 3];
    let uy = o.out[i * 3 + 1];
    let uz = o.out[i * 3 + 2];
    const d = ux * tx + uy * ty + uz * tz;
    ux -= tx * d;
    uy -= ty * d;
    uz -= tz * d;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = uy * tz - uz * ty;
    const vy = uz * tx - ux * tz;
    const vz = ux * ty - uy * tx;
    for (let j = 0; j <= S; j++) {
      const psi = (j / S) * Math.PI * 2;
      const rho = o.rho(i, psi);
      const dp = (o.rho(i, psi + 0.05) - o.rho(i, psi - 0.05)) / 0.1;
      const dl = i === 0 || i === n - 1 ? 0 : (o.rho(i + 1, psi) - o.rho(i - 1, psi)) / tl;
      const cs = Math.cos(psi);
      const sn = Math.sin(psi);
      const ex = ux * cs + vx * sn;
      const ey = uy * cs + vy * sn;
      const ez = uz * cs + vz * sn;
      // out from the axis, less the way the radius grows round it and along it
      let nx = rho * ex - dp * (-ux * sn + vx * cs) - rho * dl * tx;
      let ny = rho * ey - dp * (-uy * sn + vy * cs) - rho * dl * ty;
      let nz = rho * ez - dp * (-uz * sn + vz * cs) - rho * dl * tz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const x = P[i * 3] + ex * rho;
      const y = P[i * 3 + 1] + ey * rho;
      const z = P[i * 3 + 2] + ez * rho;
      o.paint(i, psi, c);
      // (psi runs as a left-handed screw does along the path: the grain, sliding back along it, goes round with the wood's own hand)
      b.v(x, y, z, nx, ny, nz, (j / S) * nU + o.uOff + HAND * len * 0.16, len / BARK_V + o.uOff * 3.7, c[0], c[1], c[2], o.probe(i, x, y, z, nx, ny, nz), o.wind ?? 0, c[3]);
    }
  }
  const row = S + 1;
  for (let i = 0; i + 1 < n; i++) {
    for (let j = 0; j < S; j++) {
      const a = base + i * row + j;
      b.idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
}

/** A card: centre, two half axes (e1 x e2 is the side it is read from), a tile. */
function card(b: TwineBuf, tile: number, x: number, y: number, z: number, e1: RGB, e2: RGB, n: RGB, c: RGB, probe: number, wind: number, glow = 0): void {
  const [u0, u1] = tileU(tile);
  const base = b.n;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    b.v(x + e1[0] * sx + e2[0] * sy, y + e1[1] * sx + e2[1] * sy, z + e1[2] * sx + e2[2] * sy, n[0], n[1], n[2], lerp(u0, u1, sx * 0.5 + 0.5), 0.02 + 0.96 * (sy * 0.5 + 0.5), c[0], c[1], c[2], probe, wind, glow);
  }
  b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/** A pad of foliage: a dark bowl under it, and cards on and round it, half of them lying nearly level, half on edge. */
function pad(b: TwineBuf, rnd: () => number, cx: number, cy: number, cz: number, rh: number, rv: number, lod: { core: number; cards: number }, tint: RGB, probe: number, deep: number): void {
  const sides = lod.core;
  // (the core is cut out of the same leaves as the cards: what is seen of it from under the tree has a ragged edge)
  const [p0, p1] = tileU(rnd() < 0.5 ? TILE.padA : TILE.padB);
  const u = lerp(p0, p1, 0.5);
  const yaw = rnd() * 6.28;
  const kb = 0.24 * deep;
  const kr = 0.32 * deep;
  const bot = b.v(cx, cy - rv * 0.55, cz, 0, -1, 0, u, 0.5, tint[0] * kb, tint[1] * kb, tint[2] * kb, probe, 0.1);
  const ring = b.n;
  for (let i = 0; i < sides; i++) {
    const a = yaw + (i / sides) * Math.PI * 2;
    b.v(cx + Math.cos(a) * rh * 0.98, cy - rv * 0.16, cz + Math.sin(a) * rh * 0.98, Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8, lerp(p0, p1, 0.5 + 0.49 * Math.cos((i / sides) * Math.PI * 2)), 0.5 + 0.47 * Math.sin((i / sides) * Math.PI * 2), tint[0] * kr, tint[1] * kr, tint[2] * kr, probe, 0.1);
  }
  for (let i = 0; i < sides; i++) b.idx.push(bot, ring + i, ring + ((i + 1) % sides));
  const GOLD = 2.399963;
  for (let i = 0; i < lod.cards; i++) {
    const a = yaw + i * GOLD + (rnd() - 0.5) * 0.6;
    const out = i === 0 ? 0.1 : 0.45 + 0.45 * rnd();
    const edge = i % 2 === 1;
    const px = cx + Math.cos(a) * rh * out * (edge ? 0.5 : 1);
    const pz = cz + Math.sin(a) * rh * out * (edge ? 0.5 : 1);
    const py = cy + rv * (i === 0 ? 0.55 : edge ? 0.1 + 0.2 * rnd() : 0.5 - 0.65 * out + 0.3 * rnd());
    const tip = (i === 0 ? 0.1 : 0.3 + 0.9 * out * rnd()) * (rnd() < 0.85 ? 1 : -0.5);
    const half = rh * (0.54 + 0.2 * rnd()) * (lod.cards <= 3 ? 1.24 : lod.cards <= 4 ? 1.12 : 1);
    const ox = Math.cos(a);
    const oz = Math.sin(a);
    const roll = (rnd() - 0.5) * 0.5;
    let e1: RGB = [ox * Math.cos(tip), -Math.sin(tip), oz * Math.cos(tip)];
    let e2: RGB = [-oz * Math.cos(roll), Math.sin(roll), ox * Math.cos(roll)];
    let h1 = half;
    let h2 = half;
    if (edge) {
      const lean = (rnd() - 0.3) * 0.6;
      e1 = [-oz, roll * 0.4, ox];
      e2 = [ox * Math.sin(lean), Math.cos(lean), oz * Math.sin(lean)];
      h1 = half * 1.2;
      h2 = Math.max(rv * 1.3, half * 0.6);
    }
    const [u0, u1] = tileU(rnd() < 0.5 ? TILE.padA : TILE.padB);
    const fu = rnd() < 0.5 ? -1 : 1;
    const fv = rnd() < 0.5 ? -1 : 1;
    const base = b.n;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = px + e1[0] * sx * h1 + e2[0] * sy * h2;
      const y = py + e1[1] * sx * h1 + e2[1] * sy * h2;
      const z = pz + e1[2] * sx * h1 + e2[2] * sy * h2;
      // soft normals: away from a point under the pad, and upward
      let nx = x - cx;
      let ny = y - (cy - rv * 1.6);
      let nz = z - cz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx = (nx / nl) * 0.7;
      ny = (ny / nl) * 0.7 + 0.3;
      nz = (nz / nl) * 0.7;
      const l2 = Math.hypot(nx, ny, nz);
      const hgt = Math.min(1, Math.max(0, (y - (cy - rv * 0.6)) / (rv * 1.3)));
      const k = (0.55 + 0.45 * hgt) * (0.8 + 0.2 * Math.min(1, Math.hypot(x - cx, z - cz) / rh)) * deep * (0.88 + 0.24 * rnd());
      b.v(x, y, z, nx / l2, ny / l2, nz / l2, lerp(u0, u1, fu * sx * 0.5 + 0.5), 0.02 + 0.96 * (fv * sy * 0.5 + 0.5), tint[0] * k, tint[1] * k, tint[2] * k, probe, 0.25);
    }
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/** A flower of the bindweed: a pale trumpet with a pinwheel in it, facing along `n`; its own light after dark. */
function bloom(leaf: TwineBuf, x: number, y: number, z: number, n: RGB, s: number, spin: number, probe: number): void {
  // two axes square to the way it faces, e1 x e2 = n, so that the pinwheel is read the right way round
  let ax: RGB = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0];
  const al = Math.hypot(ax[0], ax[1], ax[2]) || 1;
  ax = [ax[0] / al, ax[1] / al, ax[2] / al];
  const up: RGB = [n[1] * ax[2] - n[2] * ax[1], n[2] * ax[0] - n[0] * ax[2], n[0] * ax[1] - n[1] * ax[0]];
  const c = Math.cos(spin) * s;
  const d = Math.sin(spin) * s;
  const e1: RGB = [ax[0] * c + up[0] * d, ax[1] * c + up[1] * d, ax[2] * c + up[2] * d];
  const e2: RGB = [-ax[0] * d + up[0] * c, -ax[1] * d + up[1] * c, -ax[2] * d + up[2] * c];
  card(leaf, TILE.bloom, x, y, z, e1, e2, [n[0], n[1] * 0.7 + 0.3, n[2]], [1, 1, 1], probe, 0.05, 1);
}

/**
 * Build one tree into the buffers: its bark, what of its foliage is over the reach of the shadow maps (`leaf`) and what is under it
 * (`low`: the cards there ask the shadow maps for their light, which is the dear part of drawing them), and tell the shade model
 * where its trunks and its foliage are.
 */
export function emitTwin(t: Twin, li: number, bark: TwineBuf, leaf: TwineBuf, low: TwineBuf, shade: TwineShade): TwinShape {
  const lod = TWINE_LODS[li];
  const young = t.kind === 'young';
  const s = new TwinShape(t);
  const tree = shade.addTree(s);
  const rnd = mulberry32(t.seed ^ 0x2545f491);
  const H = t.h;
  const probed = (y: number): boolean => y - t.y >= PROBE_FROM || (li === 2 && !young);

  // ── the two trunks ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const hs: number[] = young ? [-0.5, 0.05, 0.5] : li === 2 ? [-2.5, 0, 2] : [-2.5, 0, 0.8, 1.9, 3.4];
  const step = t.pitch / (young ? 6.5 : lod.rings);
  for (let h = hs[hs.length - 1] + step; h < s.top; h += h < s.first ? step : step * 2.7) hs.push(h);
  hs.push(s.top);
  const p = { x: 0, z: 0, r: 0 };
  const sides = young ? 4 : lod.sides;
  const vine = !young && lod.blooms > 0;
  /** Where round the red trunk the bindweed climbs: on its outer side, and slowly round it. */
  const vineA = (h: number): number => -0.35 + 0.3 * Math.sin(h * 0.21 + t.phase);
  for (let k = 0; k < 2; k++) {
    const path: number[] = [];
    const out: number[] = [];
    for (const h of hs) {
      s.at(k, h, p);
      const [ax, az] = s.axis(h);
      path.push(t.x + p.x, t.y + h, t.z + p.z);
      out.push(p.x - ax, 0, p.z - az);
    }
    const nL = 4 + Math.floor(rnd() * 2);
    const lobes: number[] = [];
    for (let i = 0; i < nL; i++) lobes.push(((i + 0.5 * rnd()) / nL) * Math.PI * 2, 0.5 + 0.5 * rnd());
    const lobe = (psi: number): number => {
      let v = 0;
      for (let i = 0; i < lobes.length; i += 2) {
        let d = psi - lobes[i];
        d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
        v = Math.max(v, lobes[i + 1] * Math.exp((-d * d) / 0.16));
      }
      return v;
    };
    const tone = 0.9 + 0.2 * rnd();
    const base = k === 0 ? WHITE : RED;
    const mossA = rnd() * 6.28;
    const flare = (h: number): number => t.r * (h > 0 ? Math.exp(-h / (0.62 * t.r)) : 1 - h * 0.25);
    tube(bark, {
      sides,
      path,
      out,
      girth: t.r,
      uOff: rnd(),
      rho: (i, psi) => {
        const h = hs[i];
        // (the flutes go round the trunk with the wood's hand, once in two turns of the pair)
        const f = lobe(psi + HAND * ((Math.PI * h) / t.pitch));
        return s.radius(h) * (0.93 + 0.17 * f) + (young ? 0.3 : 0.85) * flare(h) * (0.2 + 0.8 * lobe(psi));
      },
      paint: (i, psi, c) => {
        const h = hs[i];
        // the side toward the other trunk is in its shade, the foot in its own roots'
        const inner = 0.42 + 0.58 * smooth(-1, 0.35, Math.cos(psi));
        const foot = young ? 1 : 0.55 + 0.45 * smooth(-0.5, 5, h);
        const crown = 1 - 0.3 * smooth(s.first * 0.9, s.first * 1.4, h);
        const moss = young ? 0 : (1 - smooth(1, 7 + 3 * Math.sin(mossA), h)) * (0.35 + 0.5 * Math.max(0, Math.cos(psi - mossA)));
        const m = tone * inner * foot * crown * (0.86 + 0.28 * rnd());
        // lichen, in patches that lie along the trunk, more of them on its upper side
        const patch = young ? 0 : 0.62 * smooth(0.45, 1.25, Math.sin(h * 0.31 + mossA * 3 + 1.7 * Math.sin(psi + mossA)) + 0.7 * Math.sin(h * 0.83 + psi * 2 + mossA) - 0.1);
        c[0] = m * lerp(lerp(base[0], LICHEN[0], patch), 0.2, moss);
        c[1] = m * lerp(lerp(base[1], LICHEN[1], patch), 0.34, moss);
        c[2] = m * lerp(lerp(base[2], LICHEN[2], patch), 0.08, moss);
        // the flowers' light on the bark they climb
        let g = 0;
        if (vine && k === 1 && h > 0 && h < lod.bloomTop) {
          let d = psi - vineA(h);
          d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
          g = Math.exp(-d * d * 1.6) * (1 - smooth(lod.bloomTop * 0.7, lod.bloomTop, h));
        }
        c[3] = g;
      },
      probe: (_i, x, y, z, nx, ny, nz) => (probed(y) ? shade.addProbe(x + nx * 0.25, y + ny * 0.25, z + nz * 0.25, tree, k, -1) : NO_PROBE),
    });
  }

  // ── the bindweed ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  if (vine) {
    const q = { x: 0, z: 0, r: 0 };
    for (let h = 1.6 + rnd(); h < lod.bloomTop; h += lod.blooms * (0.55 + 0.9 * rnd()) * (1 + h * 0.012)) {
      s.at(1, h, p);
      s.at(1, h + 0.4, q);
      const [ax, az] = s.axis(h);
      let ox = p.x - ax;
      let oz = p.z - az;
      const ol = Math.hypot(ox, oz) || 1;
      ox /= ol;
      oz /= ol;
      // the trunk's own frame here: up it, out from the axis, across
      const tl = Math.hypot(q.x - p.x, 0.4, q.z - p.z);
      const T: RGB = [(q.x - p.x) / tl, 0.4 / tl, (q.z - p.z) / tl];
      const dt = ox * T[0] + oz * T[2];
      let U: RGB = [ox - T[0] * dt, -T[1] * dt, oz - T[2] * dt];
      const ul = Math.hypot(U[0], U[1], U[2]);
      U = [U[0] / ul, U[1] / ul, U[2] / ul];
      const V: RGB = [U[1] * T[2] - U[2] * T[1], U[2] * T[0] - U[0] * T[2], U[0] * T[1] - U[1] * T[0]];
      const a = vineA(h) + (rnd() - 0.5) * 0.9;
      const c = Math.cos(a);
      const d = Math.sin(a);
      const n: RGB = [U[0] * c + V[0] * d, U[1] * c + V[1] * d, U[2] * c + V[2] * d];
      // (it faces out, and a little down: the road is below)
      const f: RGB = [n[0], n[1] - 0.12, n[2]];
      const fl = Math.hypot(f[0], f[1], f[2]);
      const lift = p.r * 1.06 + 0.22 + (h < 6 ? t.r * 0.85 * Math.exp(-h / (0.62 * t.r)) : 0);
      const x = t.x + p.x + n[0] * lift;
      const y = t.y + h + n[1] * lift;
      const z = t.z + p.z + n[2] * lift;
      const pr = h >= PROBE_FROM ? shade.addProbe(x, y, z, tree, 1, -1) : NO_PROBE;
      const sz = (0.4 + 0.24 * rnd()) * (1 + h * 0.008);
      const to = h >= PROBE_FROM ? leaf : low;
      bloom(to, x, y, z, [f[0] / fl, f[1] / fl, f[2] / fl], sz, rnd() * 6.28, pr);
      // its leaves, behind it
      if (li === 0) {
        const g = 0.8 + 0.4 * rnd();
        card(to, rnd() < 0.5 ? TILE.padA : TILE.padB, x - n[0] * 0.18 + T[0] * 0.5, y - n[1] * 0.18 + T[1] * 0.5, z - n[2] * 0.18 + T[2] * 0.5, [V[0] * 0.95, V[1] * 0.95, V[2] * 0.95], [T[0] * 1.1, T[1] * 1.1, T[2] * 1.1], n, [GREEN[0] * g, GREEN[1] * g, GREEN[2] * g], pr, 0.05);
      }
    }
  }

  // ── the crown ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const hue = 0.85 + 0.3 * rnd();
  const green: RGB = [GREEN[0] * (0.8 + 0.5 * rnd()), GREEN[1] * hue, GREEN[2] * (0.8 + 0.4 * rnd())];
  const leaves = (k: number): RGB => {
    if (k === 1 && rnd() < 0.34) return [COPPER[0] * hue, COPPER[1] * hue, COPPER[2] * hue];
    const g = 0.86 + 0.28 * rnd();
    return [green[0] * g, green[1] * g, green[2] * g];
  };
  const addPad = (x: number, y: number, z: number, rh: number, rv: number, tint: RGB, deep: number, l: { core: number; cards: number } = lod): void => {
    const pi = shade.addPad(x, y, z, rh, rv, tree);
    const pp = young || y - t.y < PROBE_FROM ? NO_PROBE : shade.addProbe(x, y + rv * 0.3, z, tree, -1, pi);
    pad(pp === NO_PROBE ? low : leaf, rnd, x, y, z, rh, rv, l, tint, pp, deep);
  };
  if (young) {
    // a sapling: a small dome of foliage at the top of its spiral, and a few tufts on the way
    const n = 5;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const h = H * (0.66 + 0.34 * u);
      s.at(i % 2, h, p);
      const a = t.phase + i * 2.4;
      const rh = H * (0.135 - 0.05 * u) * (0.85 + 0.3 * rnd());
      const d = rh * (i === n - 1 ? 0 : 0.75);
      addPad(t.x + p.x + Math.cos(a) * d, t.y + h, t.z + p.z + Math.sin(a) * d, rh, rh * 0.6, leaves(i % 2), 0.95, { core: 4, cards: 4 });
    }
    return s;
  }
  const toRoad = Math.atan2(t.rz, t.rx);
  const leans = t.road < 48;
  const span = s.top * 0.93 - s.first;
  const az0 = rnd() * 6.28;
  const nB = lod.boughs + Math.floor(rnd() * 2);
  const path: number[] = [];
  const out: number[] = [];
  const rad: number[] = [];
  for (let i = 0; i < nB; i++) {
    const k = i % 2;
    const u = Math.pow((i + 0.5 * rnd()) / nB, 0.9);
    const hb = s.first + span * u;
    s.at(k, hb, p);
    const bx = t.x + p.x;
    const bz = t.z + p.z;
    const swirl = 0.75 + 0.35 * rnd();
    // two of the lowest three limbs of a tree beside the road go out over it: the crowns meet there
    const over = leans && i > 0 && i < 3;
    // (the angle where the limb ends; it has turned by `swirl` on the way there, with the trunks)
    const end = over ? toRoad + (i === 1 ? 0.32 : -0.3) + (rnd() - 0.5) * 0.25 : az0 + i * 2.399963 + (rnd() - 0.5) * 0.6;
    const start = end + HAND * swirl;
    const dome = u < 0.35 ? 0.8 + 0.2 * (u / 0.35) : 0.36 + 0.64 * Math.pow(Math.cos((Math.PI / 2) * ((u - 0.35) / 0.65)), 0.75);
    const L = over ? Math.min(33, t.road * (0.98 + 0.14 * rnd())) : (13.5 + 2.2 * t.r) * dome * (0.85 + 0.35 * rnd());
    const rise = over ? 0.1 + 0.12 * rnd() : 0.2 + 0.5 * u * (0.7 + 0.6 * rnd());
    const droop = (0.24 - 0.14 * u) * (0.6 + 0.8 * rnd());
    const at = (w: number): RGB => {
      const o = L * w * (1 - 0.06 * w);
      const a = start - HAND * swirl * Math.pow(w, 0.8);
      return [bx + Math.cos(a) * o, t.y + hb + L * (rise * w * w - droop * Math.sin(Math.PI * w) * (1 - w)), bz + Math.sin(a) * o];
    };
    const r0 = Math.min(1.05, Math.max(0.24, 0.026 * L + 0.17 * p.r));
    path.length = 0;
    out.length = 0;
    rad.length = 0;
    for (let j = 0; j <= lod.bSegs; j++) {
      const w = j / lod.bSegs;
      path.push(...at(w));
      out.push(0, 1, 0.001);
      rad.push(r0 * (1 - 0.8 * w));
    }
    const m = at(0.55);
    const bp = shade.addProbe(m[0], m[1] + r0 + 0.5, m[2], tree, -1, -1);
    const base = k === 0 ? WHITE : RED;
    const tone = 0.62 + 0.2 * rnd();
    tube(bark, {
      sides: lod.bSides,
      path,
      out,
      girth: 0.4,
      uOff: rnd(),
      rho: (j) => rad[j],
      paint: (_j, psi, c) => {
        const g = tone * (0.66 + 0.34 * Math.max(0, Math.cos(psi) * 0.5 + 0.5));
        c[0] = base[0] * g;
        c[1] = base[1] * g;
        c[2] = base[2] * g;
        c[3] = 0;
      },
      probe: () => bp,
    });
    const nP = lod.pads + (over ? 1 : 0);
    for (let j = 0; j < nP; j++) {
      const w = 0.36 + (0.68 * (j + 0.2 * rnd())) / Math.max(1, nP - 1);
      const c = at(Math.min(1.04, w));
      const rh = Math.min(8.6, Math.max(4.4, L * (0.33 + 0.14 * rnd()))) * PAD_GROW[li];
      const rv = rh * (0.36 + 0.14 * rnd());
      const side = (rnd() - 0.5) * rh * 0.9;
      addPad(c[0] - Math.sin(end) * side, c[1] + rv * (0.3 + 0.5 * rnd()), c[2] + Math.cos(end) * side, rh, rv, leaves(k), 0.74 + 0.26 * Math.min(1, u * 1.3 + 0.2 * j));
    }
    // garlands under the limbs near the road
    if (li === 0 && rnd() < 0.75) {
      const w = 0.35 + 0.5 * rnd();
      const c = at(w);
      const hh = 1.8 + 2.6 * rnd();
      const ww = 0.9 + 0.8 * rnd();
      const g = 0.7 + 0.3 * rnd();
      card(leaf, TILE.garland, c[0], c[1] - r0 * 0.3 - hh, c[2], [Math.cos(end) * ww, 0, Math.sin(end) * ww], [0, hh, 0], [-Math.sin(end) * 0.6, 0.6, Math.cos(end) * 0.6], [GREEN[0] * g, GREEN[1] * g, GREEN[2] * g], bp, 0.3);
    }
  }
  // the top, and the pads that clothe the spiral all the way up the crown
  for (let i = 0; i < lod.inner; i++) {
    const u = (i + rnd()) / lod.inner;
    const h = Math.min(H * 0.99, s.first + span * (0.16 + 0.95 * u));
    s.at(i % 2, h, p);
    const [ax, az] = s.axis(h);
    let ox = p.x - ax;
    let oz = p.z - az;
    const ol = Math.hypot(ox, oz) || 1;
    ox /= ol;
    oz /= ol;
    const rh = (4.6 + 2.6 * rnd()) * PAD_GROW[li];
    const d = u > 0.85 ? 0 : p.r + rh * 0.5;
    addPad(t.x + p.x + ox * d, t.y + h + (u > 0.85 ? 1.5 : 0), t.z + p.z + oz * d, rh, rh * 0.5, leaves(i % 2), 0.72 + 0.28 * u);
  }
  return s;
}

/**
 * An arch: a limb of the white trunk and one of the red leave each of its two trees and meet over the road, wound round each other all
 * the way, with the flowers climbing over and pads of leaves on their backs. Two limbs wound right-handed are right-handed from
 * either end: it is the one thing in the wood that says which side of the glass one is on while it is still straight ahead.
 */
export function emitArch(a: Arch, sa: TwinShape, sb: TwinShape, bark: TwineBuf, leaf: TwineBuf, shade: TwineShade, li: number): void {
  const rnd = mulberry32(a.seed);
  const A: RGB = [a.a.x, a.a.y + a.ha, a.a.z];
  const B: RGB = [a.b.x, a.b.y + a.hb, a.b.z];
  const span = Math.hypot(B[0] - A[0], B[2] - A[2]);
  const dx = (B[0] - A[0]) / span;
  const dz = (B[2] - A[2]) / span;
  const N = [44, 34, 26][li];
  const pitch = 11.5;
  const turns = Math.round(span / pitch);
  const p = { x: 0, z: 0, r: 0 };
  const mid = (w: number): RGB => [lerp(A[0], B[0], w), lerp(A[1], B[1], w) + a.rise * Math.pow(Math.sin(Math.PI * w), 0.8), lerp(A[2], B[2], w)];
  const thick = (w: number): number => 0.62 + 0.62 * Math.pow(Math.abs(2 * w - 1), 1.7);
  const ph = rnd() * 6.28;
  const pts: [RGB[], RGB[]] = [[], []];
  const outs: [RGB[], RGB[]] = [[], []];
  for (let i = 0; i <= N; i++) {
    const w = i / N;
    const c = mid(w);
    const c2 = mid(Math.min(1, w + 0.01));
    const c1 = mid(Math.max(0, w - 0.01));
    let tx = c2[0] - c1[0];
    let ty = c2[1] - c1[1];
    let tz = c2[2] - c1[2];
    const tl = Math.hypot(tx, ty, tz);
    tx /= tl;
    ty /= tl;
    tz /= tl;
    // a frame round the arch's own line: up (square to it) and across, up x across = along
    const e1: RGB = [-ty * dx, tx * dx + tz * dz, -ty * dz];
    const e1l = Math.hypot(e1[0], e1[1], e1[2]);
    for (let q = 0; q < 3; q++) e1[q] /= e1l;
    const e2: RGB = [ty * e1[2] - tz * e1[1], tz * e1[0] - tx * e1[2], tx * e1[1] - ty * e1[0]];
    const th = ph + HAND * w * turns * Math.PI * 2;
    const coil = thick(w) * 1.42;
    for (let k = 0; k < 2; k++) {
      const an = th + k * Math.PI;
      const o: RGB = [e1[0] * Math.cos(an) + e2[0] * Math.sin(an), e1[1] * Math.cos(an) + e2[1] * Math.sin(an), e1[2] * Math.cos(an) + e2[2] * Math.sin(an)];
      const q: RGB = [c[0] + o[0] * coil, c[1] + o[1] * coil, c[2] + o[2] * coil];
      // it grows out of the trunk of its own colour, at each end
      const end = w < 0.5 ? 1 - smooth(0.02, 0.14, w) : smooth(0.86, 0.98, w);
      if (end > 0) {
        const s = w < 0.5 ? sa : sb;
        s.at(k, w < 0.5 ? a.ha : a.hb, p);
        q[0] = lerp(q[0], s.t.x + p.x, end);
        q[1] = lerp(q[1], (w < 0.5 ? A : B)[1], end);
        q[2] = lerp(q[2], s.t.z + p.z, end);
      }
      pts[k].push(q);
      outs[k].push(o);
    }
  }
  for (let k = 0; k < 2; k++) {
    const base = k === 0 ? WHITE : RED;
    const tone = 0.85 + 0.15 * rnd();
    const strand: number[] = [];
    pts[k].forEach((q, i) => strand.push(q[0], q[1], q[2], thick(i / N)));
    shade.strands.push({ pts: strand });
    const probes = pts[k].map((q) => shade.addProbe(q[0], q[1] + thick(0.5) + 0.4, q[2], -1, -1, -1));
    tube(bark, {
      sides: [8, 6, 5][li],
      path: pts[k].flat(),
      out: outs[k].flat(),
      girth: 0.9,
      uOff: rnd(),
      rho: (i, psi) => thick(Math.min(N, Math.max(0, i)) / N) * (1 + 0.06 * Math.sin(psi * 3 + i * 0.5)),
      paint: (i, psi, c) => {
        const inner = 0.5 + 0.5 * smooth(-1, 0.3, Math.cos(psi));
        const g = tone * inner * (0.88 + 0.24 * rnd());
        c[0] = base[0] * g;
        c[1] = base[1] * g;
        c[2] = base[2] * g;
        c[3] = k === 1 ? Math.exp(-(1 - Math.cos(psi)) * 1.8) * smooth(0, 5, Math.min(i, N - i)) : 0;
      },
      probe: (i) => probes[i],
    });
  }
  // flowers all along the red limb, on its outer side; pads of leaves on the back of the arch, further apart over the road
  for (let i = 2; i < N - 1; i++) {
    const q = pts[1][i];
    const o = outs[1][i];
    const w = i / N;
    for (let j = 0; j < 2; j++) {
      if (rnd() < (li === 2 ? 0.6 : 0.15)) continue;
      const f = rnd();
      const n = pts[1][i + 1];
      const lift = thick(w) + 0.16;
      const s = 0.36 + 0.2 * rnd();
      bloom(leaf, lerp(q[0], n[0], f) + o[0] * lift, lerp(q[1], n[1], f) + o[1] * lift, lerp(q[2], n[2], f) + o[2] * lift, o, s, rnd() * 6.28, NO_PROBE);
    }
  }
  const nP = [9, 7, 5][li];
  for (let j = 0; j < nP; j++) {
    const w = 0.1 + (0.8 * (j + rnd())) / nP;
    const c = mid(w);
    const rh = 2.2 + 2.2 * Math.abs(2 * w - 1) + rnd();
    const rv = rh * 0.42;
    const side = (rnd() - 0.5) * 3;
    const x = c[0] - dz * side;
    const z = c[2] + dx * side;
    const y = c[1] + thick(w) * 2.5 + rv * 0.5;
    const pi = shade.addPad(x, y, z, rh, rv, -1);
    const g = 0.9 + 0.3 * rnd();
    pad(leaf, rnd, x, y, z, rh, rv, { core: 4, cards: 5 }, [GREEN[0] * g, GREEN[1] * g, GREEN[2] * g], shade.addProbe(x, y + rv * 0.3, z, -1, -1, pi), 0.95);
    if (rnd() < 0.7) {
      const hh = 1.2 + 1.8 * rnd();
      const ww = 0.8 + 0.6 * rnd();
      card(leaf, TILE.garland, c[0], c[1] - thick(w) - hh, c[2], [dx * ww, 0, dz * ww], [0, hh, 0], [-dz * 0.6, 0.6, dx * 0.6], [GREEN[0] * g, GREEN[1] * g, GREEN[2] * g], NO_PROBE, 0.3);
    }
  }
}

/** A round of the bluebells' carpet: a card cut in four, each corner on the ground as it is drawn. */
export function emitCarpet(b: TwineBuf, s: Spot, k: number, ground: (x: number, z: number) => number): void {
  const [u0, u1] = tileU(TILE.carpet);
  const c = Math.cos(s.yaw);
  const d = Math.sin(s.yaw);
  const base = b.n;
  for (let j = 0; j <= 2; j++) {
    for (let i = 0; i <= 2; i++) {
      const lx = (i - 1) * s.s;
      const lz = (j - 1) * s.s;
      const x = s.x + lx * c - lz * d;
      const z = s.z + lx * d + lz * c;
      b.v(x, ground(x, z) + 0.1, z, 0, 1, 0, lerp(u0, u1, i / 2), 0.02 + 0.48 * j, k, k, k, NO_PROBE);
    }
  }
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const a = base + j * 3 + i;
      b.idx.push(a, a + 4, a + 1, a, a + 3, a + 4);
    }
  }
}

/** Two cards crossed at their foot, lit from above: a fern or a clump of bluebells. */
export function emitTuft(b: TwineBuf, s: Spot, tile: number, k: number, wide: number): void {
  const [u0, u1] = tileU(tile);
  for (let i = 0; i < 2; i++) {
    const a = s.yaw + i * (Math.PI / 2) + 0.3;
    const dx = Math.cos(a) * s.s * wide;
    const dz = Math.sin(a) * s.s * wide;
    const base = b.n;
    for (const [sx, sy] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const c = k * (0.6 + 0.4 * sy);
      b.v(s.x + dx * sx, s.y - 0.08 + sy * s.s, s.z + dz * sx, dx * sx * 0.25, 0.9, dz * sx * 0.25, lerp(u0, u1, sx * 0.5 + 0.5), 0.02 + 0.96 * sy, c, c, c, NO_PROBE, sy * 0.3);
    }
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/**
 * A snail as big as a sheep, climbing a trunk (or crossing the floor): `p` where its foot is, `up` out of what it climbs, `f` the way it
 * goes. Its shell is a right-handed one: it grows from the point on the snail's right, away from it and clockwise as seen from it.
 */
export function emitSnail(b: TwineBuf, p: RGB, up: RGB, f: RGB, s: number, rnd: () => number): void {
  const [u0, u1] = tileU(TILE.plain);
  const u = lerp(u0, u1, 0.5);
  // left, up x forward
  const l: RGB = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]];
  const at = (a: number, h: number, g: number): RGB => [p[0] + (l[0] * a + up[0] * h + f[0] * g) * s, p[1] + (l[1] * a + up[1] * h + f[1] * g) * s, p[2] + (l[2] * a + up[2] * h + f[2] * g) * s];
  const chain = (c: RGB[], r: number[], sides: number, glow: number, colour: (i: number, j: number) => RGB): void => {
    const base = b.n;
    c.forEach((q, i) => {
      const a = c[Math.max(0, i - 1)];
      const e = c[Math.min(c.length - 1, i + 1)];
      const t: RGB = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
      const tl = Math.hypot(...t) || 1;
      const dl = (l[0] * t[0] + l[1] * t[1] + l[2] * t[2]) / tl;
      const x: RGB = [l[0] - (t[0] / tl) * dl, l[1] - (t[1] / tl) * dl, l[2] - (t[2] / tl) * dl];
      const xl = Math.hypot(...x) || 1;
      const y: RGB = [(x[1] * t[2] - x[2] * t[1]) / (xl * tl), (x[2] * t[0] - x[0] * t[2]) / (xl * tl), (x[0] * t[1] - x[1] * t[0]) / (xl * tl)];
      for (let j = 0; j < sides; j++) {
        const an = (j / sides) * Math.PI * 2;
        const n: RGB = [(x[0] / xl) * Math.cos(an) + y[0] * Math.sin(an), (x[1] / xl) * Math.cos(an) + y[1] * Math.sin(an), (x[2] / xl) * Math.cos(an) + y[2] * Math.sin(an)];
        const k = colour(i, j);
        b.v(q[0] + n[0] * r[i] * s, q[1] + n[1] * r[i] * s, q[2] + n[2] * r[i] * s, n[0], n[1], n[2], u, 0.5, k[0], k[1], k[2], NO_PROBE, 0, glow);
      }
    });
    for (let i = 0; i + 1 < c.length; i++) {
      for (let j = 0; j < sides; j++) {
        const a = base + i * sides + j;
        const d = base + i * sides + ((j + 1) % sides);
        b.idx.push(a, a + sides, d, d, a + sides, d + sides);
      }
    }
  };
  // the body: a long low foot, a raised head
  const body: RGB = [0.42, 0.33, 0.2];
  chain([at(0, 0.05, -1.35), at(0, 0.12, -0.8), at(0, 0.16, 0), at(0, 0.17, 0.8), at(0, 0.34, 1.35), at(0, 0.46, 1.62), at(0, 0.46, 1.74)], [0.02, 0.2, 0.32, 0.3, 0.24, 0.17, 0.02], 6, -1, (i) => [body[0] * (0.8 + 0.05 * i), body[1] * (0.8 + 0.05 * i), body[2]]);
  for (const side of [-1, 1]) chain([at(side * 0.08, 0.52, 1.6), at(side * 0.24, 0.92, 1.86), at(side * 0.26, 0.98, 1.9)], [0.045, 0.035, 0.07], 4, -1, () => body);
  // the shell
  const N = 25;
  const turns = 2.75;
  const c: RGB[] = [];
  const r: number[] = [];
  for (let i = 0; i <= N; i++) {
    const w = i / N;
    const ph = (w - 1) * turns * Math.PI * 2 + 1.9;
    const g = Math.exp(-(1 - w) * turns * 0.62);
    const rho = 0.62 * g;
    // (from the snail's right, where the point is, to the left; from up toward forward: that is a right-handed screw)
    c.push(at(-0.62 + 0.66 * g, 0.98 + Math.cos(ph) * rho, -0.12 + Math.sin(ph) * rho));
    r.push(0.47 * g);
  }
  const cream: RGB = [0.8, 0.62, 0.34];
  const band: RGB = rnd() < 0.5 ? [0.5, 0.12, 0.08] : [0.36, 0.19, 0.1];
  chain(c, r, 8, -2, (i, j) => {
    const k = j === 1 || j === 2 || j === 5 || j === 6 ? 1 : 0;
    const d = 0.85 + 0.15 * Math.sin(i * 1.3);
    return [lerp(cream[0], band[0], k) * d, lerp(cream[1], band[1], k) * d, lerp(cream[2], band[2], k) * d];
  });
}
