/**
 * What is written in a chessboard's country (country.ts): the poem on its boards, the clock on the grandstand, the finger-posts, and the
 * faces of the round bales (a spiral is a kind of writing). One atlas drawn on a canvas, one mesh, one program.
 *
 * The poem is printed as the book prints it, in mirror writing: on the first lap nobody can read it; on the second everybody can. The
 * clock is an ordinary clock that tells the time (the driver's own): its hands are drawn by the shader, and in the glass they go
 * backwards without anybody's doing. In the middle of its dial it has the face of a little old man, who grins, as the one on the
 * chimney-piece of Looking-Glass House did.
 */
import * as THREE from 'three';
import type { EnvironmentState } from '../../core/contracts';
import type { TrackRuntimeImpl } from '../runtime';
import type { StandDef } from '../types';
import type { Ctx } from './ctx';
import { type CountryBuf, type CountryShared, Frame, type RGB, type V3, lin, scaled, solid } from './countryKit';
import type { Land } from './countryPlan';

/** Rectangles of the atlas (px of a 2048 canvas: x, y, w, h). */
const A = 2048;
export const TILE = {
  poem: [
    [0, 0, 1024, 416],
    [1024, 0, 1024, 416],
    [0, 416, 1024, 416],
    [1024, 416, 1024, 416],
  ],
  dial: [0, 832, 832, 832],
  bale: [832, 832, 416, 416],
  hands: [
    [832, 1248, 1024, 208],
    [832, 1456, 1024, 208],
  ],
} as const;

/** A board of the poem (m): its size, and how high its foot is over the ground. */
export const BOARD = { w: 19, h: 7.7, foot: 7.2 } as const;
/** How bright a board of the poem is after dark. */
const BOARD_LIGHT = 0.46;
const PAPER: RGB = lin(0xf3ecd9);

class PrintBuf {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  /** How bright it is after dark; the place on the clock's dial (x, y in radii), and 1 on a dial. */
  mark: number[] = [];
  idx: number[] = [];
  count = 0;
  /** A printed panel, the four corners counter-clockwise seen from its front, from the lower left. `mirror`: printed the other way round. */
  panel(f: Frame, a: V3, b: V3, c: V3, d: V3, tile: readonly number[], glow: number, mirror = false, dial = false): void {
    const [tx, ty, tw, th] = tile;
    const u0 = (tx + 2) / A;
    const u1 = (tx + tw - 2) / A;
    const v0 = 1 - (ty + th - 2) / A;
    const v1 = 1 - (ty + 2) / A;
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = d[0] - a[0];
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    const n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    const w = f.dir([n[0] / l, n[1] / l, n[2] / l]);
    [a, b, c, d].forEach((p, i) => {
      const q = f.at(p);
      const right = i === 1 || i === 2;
      const up = i >= 2;
      this.pos.push(q[0], q[1], q[2]);
      this.nor.push(w[0], w[1], w[2]);
      this.uv.push(right !== mirror ? u1 : u0, up ? v1 : v0);
      this.mark.push(glow, right ? 1 : -1, up ? 1 : -1, dial ? 1 : 0);
    });
    const i = this.count;
    this.count += 4;
    if (f.mirror) this.idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
    else this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** A printed disc about a point of the frame, looking along +z (or -z). */
  disc(f: Frame, c: V3, r: number, side: 1 | -1, tile: readonly number[]): void {
    const N = 10;
    const [tx, ty, tw, th] = tile;
    const n = f.dir([0, 0, side]);
    const base = this.count;
    const put = (x: number, y: number): void => {
      const q = f.at([c[0] + x * r * side, c[1] + y * r, c[2]]);
      this.pos.push(q[0], q[1], q[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push((tx + tw * (0.5 + 0.49 * x)) / A, 1 - (ty + th * (0.5 - 0.49 * y)) / A);
      this.mark.push(0, 0, 0, 0);
      this.count++;
    };
    put(0, 0);
    for (let k = 0; k < N; k++) put(Math.cos((k / N) * Math.PI * 2), Math.sin((k / N) * Math.PI * 2));
    for (let k = 0; k < N; k++) {
      const a = base + 1 + k;
      const b = base + 1 + ((k + 1) % N);
      if (f.mirror) this.idx.push(base, b, a);
      else this.idx.push(base, a, b);
    }
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aMark', new THREE.Float32BufferAttribute(this.mark, 4));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}
export { PrintBuf };

// ── where the written things stand ──────────────────────────────────────────────────────────────────────────────────────────────

export interface Board {
  x: number;
  y: number;
  z: number;
  /** Where its face looks (rad). */
  yaw: number;
  /** Metres along the lap. */
  s: number;
  /** Metres from the centre line to its near edge. */
  near: number;
}

/** The boards of the poem: in the order of its lines, each turned a little to the road it is read from. */
export function planPoem(land: Land): Board[] {
  const poem = land.def.poem;
  if (!poem) return [];
  const { rt } = land;
  const sgn = poem.side === 'L' ? 1 : -1;
  const s0 = land.mark(poem.from);
  const turn = 0.2;
  return poem.lines.map((_, i) => {
    const s = s0 + i * poem.every;
    const k = Math.round(rt.wrapS(s) / rt.spacing) % rt.count;
    const wall = (sgn > 0 ? rt.L : rt.R).wall[k];
    // (its near edge \`gap\` metres behind the barrier where the barrier is near, and never nearer the road than at the first board)
    const near = Math.max(wall + poem.gap, 0);
    const d = near + (BOARD.w / 2) * Math.cos(turn);
    const x = rt.X[k] + rt.HLX[k] * sgn * d;
    const z = rt.Z[k] + rt.HLZ[k] * sgn * d;
    // it looks back down the road, turned in toward it
    const back = Math.atan2(-rt.HTX[k], -rt.HTZ[k]);
    // (from the way back, the road is to the left on the left side: heading grows to the left)
    return { x, z, y: land.y(x, z), yaw: back + turn * sgn, s, near };
  });
}

/** Where a stand's roof is over the ground of its front row, `q` metres back from it (see buildStand in props.ts). */
export function roofOver(def: StandDef, q: number): number {
  const rise = def.rise ?? 0.46;
  const depth = def.depth ?? 0.84;
  const R = def.rows;
  const f = Math.min(R - 1, 4);
  const q0 = f * depth;
  const q1 = R * depth + 1.5;
  const yF = 0.8 + f * rise + 5.6;
  const yB = 0.8 + (R - 1) * rise + 6.4;
  return yF + ((yB - yF) * (Math.min(q1, Math.max(q0, q)) - q0)) / (q1 - q0);
}

/** The dial of the clock (m across half of it) and how far its middle is over the roof under it. */
export const CLOCK = { r: 2.9, up: 5.2, half: 3.35, back: 7.4 } as const;

export interface ClockPlace {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** The road's level beside it. */
  road: number;
  d: number;
}
export function planClock(rt: TrackRuntimeImpl, land: Land): ClockPlace | null {
  const c = land.def.clock;
  const st = c && rt.def.scenery?.stands?.[c.stand];
  if (!c || !st) return null;
  const k = Math.round(rt.wrapS(land.mark(c.at)) / rt.spacing) % rt.count;
  const sgn = st.side === 'L' ? 1 : -1;
  const front = (sgn > 0 ? rt.L : rt.R).wall[k] + st.gap;
  const d = front + CLOCK.back;
  const x = rt.X[k] + rt.HLX[k] * sgn * d;
  const z = rt.Z[k] + rt.HLZ[k] * sgn * d;
  const y = rt.heightSD(k * rt.spacing, sgn * front) + roofOver(st, CLOCK.back);
  // one face looks square at the road
  return { x, y, z, yaw: Math.atan2(-rt.HLX[k] * sgn, -rt.HLZ[k] * sgn), road: rt.Y[k], d };
}

// ── what they are made of ───────────────────────────────────────────────────────────────────────────────────────────────────────

const POST: RGB = lin(0xe8e3d6);
const FRAME: RGB = lin(0x7d2b24);
const LAMP: RGB = lin(0xffd9a0);

/** A board of the poem: the panel, its frame, its posts and struts, lamps on arms over its top. */
export function emitBoard(print: PrintBuf, buf: CountryBuf, b: Board, line: number): void {
  const f = new Frame(buf, b.x, b.y, b.z, b.yaw);
  const w = BOARD.w / 2;
  const y0 = BOARD.foot;
  const y1 = BOARD.foot + BOARD.h;
  print.panel(f, [-w, y0, 0.12], [w, y0, 0.12], [w, y1, 0.12], [-w, y1, 0.12], TILE.poem[line % 4], BOARD_LIGHT, true);
  const rig = solid(0.3);
  f.box(0, y0, -0.1, w, BOARD.h, 0.14, scaled(PAPER, 0.5), rig);
  for (const s of [-1, 1]) f.box(s * (w + 0.15), y0 - 0.3, 0, 0.17, BOARD.h + 0.6, 0.24, FRAME, rig);
  f.box(0, y1, 0, w + 0.3, 0.3, 0.24, FRAME, rig);
  f.box(0, y0 - 0.3, 0, w + 0.3, 0.3, 0.24, FRAME, rig);
  for (const s of [-0.62, 0.62]) {
    f.box(s * w, -1.2, -0.42, 0.2, y1 + 1.0, 0.2, POST, rig);
    f.beam([s * w, -0.8, -3.2], [s * w, y0 + 2.6, -0.5], 0.14, POST, rig);
  }
  for (const s of [-0.66, 0, 0.66]) {
    f.beam([s * w, y1 + 0.2, 0], [s * w, y1 + 0.85, 1.5], 0.05, FRAME, rig);
    f.lamp([s * w, y1 + 0.75, 1.55], 0.17, LAMP);
  }
}

/** The clock's turret: four dials, a pointed roof that curls over as the caps of the mills do, on the roof of the stand. */
export function emitClock(print: PrintBuf, buf: CountryBuf, c: ClockPlace): void {
  const H = CLOCK.half;
  const base = new Frame(buf, c.x, c.y, c.z, c.yaw);
  const rig = solid(0.25);
  const y0 = CLOCK.up - H - 0.25;
  const y1 = CLOCK.up + H + 0.25;
  base.box(0, -3.6, 0, H * 0.72, y0 + 3.6, H * 0.72, POST, rig);
  base.box(0, y0 - 0.35, 0, H + 0.35, 0.35, H + 0.35, FRAME, rig);
  base.box(0, y0, 0, H, y1 - y0, H, POST, rig);
  base.box(0, y1, 0, H + 0.5, 0.4, H + 0.5, FRAME, rig);
  for (let k = 0; k < 4; k++) {
    const f = base.sub([0, 0, 0], (k * Math.PI) / 2);
    const R = CLOCK.r;
    const y = CLOCK.up;
    print.panel(f, [-R, y - R, H + 0.08], [R, y - R, H + 0.08], [R, y + R, H + 0.08], [-R, y + R, H + 0.08], TILE.dial, 0.8, false, true);
    // the corners: a pilaster each
    f.box(-H, y0, H, 0.3, y1 - y0, 0.3, FRAME, rig);
  }
  const N = 8;
  const at = (k: number, a: number): V3 => {
    const t = k / N;
    const r = (H + 0.75) * 1.3 * (1 - t) ** 1.35;
    return [Math.sin(a) * r + 2.2 * t * t * t, y1 + 0.4 + 6.4 * t - 1.5 * t * t * t, Math.cos(a) * r];
  };
  for (let k = 0; k < N; k++) {
    for (let s = 0; s < 4; s++) {
      const a0 = Math.PI / 4 + (s * Math.PI) / 2;
      const a1 = a0 + Math.PI / 2;
      if (k === N - 1) base.tri(at(k, a0), at(k, a1), at(N, 0), lin(0x4d565c), solid(0.4, 0.5));
      else base.quad(at(k, a0), at(k, a1), at(k + 1, a1), at(k + 1, a0), lin(0x4d565c), solid(0.4, 0.5));
    }
  }
  const tip = at(N, 0);
  base.lamp([tip[0], tip[1] + 0.25, tip[2]], 0.4, LAMP);
}

/** A finger-post: two hands, one over the other, that point the same way; the upper is written as we write, the lower is not. */
export function emitPost(print: PrintBuf, buf: CountryBuf, f: Frame, point: 1 | -1): void {
  const rig = solid(0.3);
  f.box(0, -1, -0.05, 0.22, 7.6, 0.22, POST, rig);
  f.lathe(0, -0.05, [[0.32, 6.6], [0.36, 6.8], [0.02, 7.5]], 8, FRAME, rig);
  const L = 7.6;
  const H = 0.78;
  void buf;
  for (const k of [0, 1] as const) {
    const y = 5.6 - k * 2.0;
    const x0 = -L / 2 + point * 1.4;
    const x1 = L / 2 + point * 1.4;
    print.panel(f, [x0, y - H, 0.32], [x1, y - H, 0.32], [x1, y + H, 0.32], [x0, y + H, 0.32], TILE.hands[k], 0.45, k === 1);
    f.quad([x1, y - H, 0.18], [x0, y - H, 0.18], [x0, y + H, 0.18], [x1, y + H, 0.18], scaled(POST, 0.7), rig);
    // the point of the finger
    const e = point > 0 ? x1 : x0;
    const p: V3 = [e + point * 1.0, y, 0.32];
    const lo: V3 = [e, y - H - 0.25, 0.32];
    const hi: V3 = [e, y + H + 0.25, 0.32];
    if (point > 0) {
      f.tri(lo, p, hi, FRAME, rig);
      f.tri([hi[0], hi[1], 0.18], [p[0], p[1], 0.18], [lo[0], lo[1], 0.18], FRAME, rig);
    } else {
      f.tri(p, lo, hi, FRAME, rig);
      f.tri([hi[0], hi[1], 0.18], [lo[0], lo[1], 0.18], [p[0], p[1], 0.18], FRAME, rig);
    }
  }
}

// ── the atlas ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const SERIF = "Georgia, 'Times New Roman', 'Liberation Serif', serif";

function drawAtlas(land: Land): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = A;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f3ecd9';
  g.fillRect(0, 0, A, A);
  /** A line of text as large as fits. */
  const fit = (text: string, x: number, y: number, w: number, size: number, style = ''): void => {
    g.font = `${style} ${size}px ${SERIF}`;
    const m = g.measureText(text).width;
    if (m > w) g.font = `${style} ${Math.floor((size * w) / m)}px ${SERIF}`;
    g.fillText(text, x, y);
  };
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  (land.def.poem?.lines ?? []).forEach((line, i) => {
    const [x, y, w, h] = TILE.poem[i % 4];
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.strokeStyle = '#7d2b24';
    g.lineWidth = 6;
    g.strokeRect(x + 14, y + 14, w - 28, h - 28);
    g.fillStyle = '#17130f';
    // (one size for all eight half lines: a page of a book, not eight posters)
    fit(line[0], x + w / 2, y + h * 0.3, w - 60, 132, 'bold');
    fit(line[1], x + w / 2, y + h * 0.71, w - 60, 132, 'bold');
    g.restore();
  });
  drawDial(g, TILE.dial);
  drawBale(g, TILE.bale);
  (land.def.posts?.[0]?.hands ?? []).forEach((t, i) => {
    const [x, y, w, h] = TILE.hands[i];
    g.fillStyle = '#f3ecd9';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#17130f';
    fit(t, x + w / 2, y + h * 0.54, w - 50, 156, 'bold');
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function drawDial(g: CanvasRenderingContext2D, tile: readonly number[]): void {
  const [x, y, w, h] = tile;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const R = w / 2 - 6;
  g.save();
  g.fillStyle = '#7d2b24';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#c9a24a';
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f7f2e4';
  g.beginPath();
  g.arc(cx, cy, R * 0.955, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#17130f';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    g.fillRect(big ? -6 : -2.5, -R * 0.93, big ? 12 : 5, R * (big ? 0.085 : 0.05));
    g.restore();
  }
  // figures, not Roman numerals: a figure says at once which way round it is
  g.font = `bold ${Math.round(R * 0.24)}px ${SERIF}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillText(String(i), cx + Math.sin(a) * R * 0.71, cy - Math.cos(a) * R * 0.71 + R * 0.015);
  }
  // the little old man
  g.strokeStyle = 'rgba(60,44,30,0.62)';
  g.lineCap = 'round';
  g.lineWidth = R * 0.016;
  const arc = (px: number, py: number, r: number, a0: number, a1: number): void => {
    g.beginPath();
    g.arc(cx + px * R, cy + py * R, r * R, a0 * Math.PI, a1 * Math.PI);
    g.stroke();
  };
  for (const s of [-1, 1]) {
    arc(s * 0.17, -0.14, 0.07, 1.1, 1.9);
    arc(s * 0.17, -0.27, 0.11, 1.15, 1.85);
    arc(s * 0.17, -0.11, 0.085, 0.2, 0.8);
    g.fillStyle = 'rgba(60,44,30,0.7)';
    g.beginPath();
    g.arc(cx + (s * 0.17 + 0.02) * R, cy - 0.145 * R, R * 0.024, 0, Math.PI * 2);
    g.fill();
    arc(s * 0.31, 0.12, 0.06, s > 0 ? 0.6 : 0, s > 0 ? 1 : 0.4);
  }
  // (a grin that goes up further on one side)
  g.beginPath();
  g.moveTo(cx - 0.25 * R, cy + 0.17 * R);
  g.bezierCurveTo(cx - 0.12 * R, cy + 0.36 * R, cx + 0.16 * R, cy + 0.36 * R, cx + 0.31 * R, cy + 0.1 * R);
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 0.25 * R, cy + 0.17 * R);
  g.bezierCurveTo(cx - 0.1 * R, cy + 0.26 * R, cx + 0.14 * R, cy + 0.25 * R, cx + 0.31 * R, cy + 0.1 * R);
  g.stroke();
  g.beginPath();
  g.moveTo(cx - 0.01 * R, cy - 0.1 * R);
  g.quadraticCurveTo(cx + 0.09 * R, cy + 0.06 * R, cx - 0.02 * R, cy + 0.08 * R);
  g.stroke();
  g.restore();
}

/** The face of a bale: straw rolled up, from the middle outward with the clock. */
function drawBale(g: CanvasRenderingContext2D, tile: readonly number[]): void {
  const [x, y, w, h] = tile;
  const cx = x + w / 2;
  const cy = y + h / 2;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = '#c8a552';
  g.fillRect(x, y, w, h);
  const spiral = (width: number, style: string, off: number): void => {
    g.strokeStyle = style;
    g.lineWidth = width;
    g.beginPath();
    for (let i = 0; i <= 400; i++) {
      const t = i / 400;
      const a = t * Math.PI * 2 * 3.6 + off;
      const r = t * w * 0.49;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
  };
  spiral(22, '#dcc07a', 1.2);
  spiral(12, '#6e5426', 0);
  g.restore();
}

// ── the mesh ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The angles of the hands (rad, with the clock from twelve) at a time of day in seconds. */
export function handAngles(sec: number, out: { x: number; y: number; z: number }): void {
  const T = Math.PI * 2;
  out.x = ((sec / 43200) % 1) * T;
  out.y = ((sec / 3600) % 1) * T;
  out.z = ((sec / 60) % 1) * T;
}

export function buildPrint(ctx: Ctx, land: Land, print: PrintBuf, shared: CountryShared): THREE.Mesh | null {
  if (!print.count) return null;
  const tex = drawAtlas(land);
  if (tex) {
    tex.anisotropy = ctx.q.aniso;
    ctx.disposables.push(tex);
  }
  const hands = { value: new THREE.Vector3() };
  const lit = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0, envMapIntensity: 0.8 });
  mat.name = 'countryPrint';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCpHands = hands;
    shader.uniforms.uCpLit = lit;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMark;\nvarying vec4 vCpMark;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvCpMark = aMark;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform vec3 uCpHands;
uniform float uCpLit;
varying vec4 vCpMark;
// how much of a hand of the clock covers a point of its dial: from a little behind the middle to its tip, tapering
float cpHand(vec2 p, float a, float len, float wide, float px) {
	vec2 d = vec2(sin(a), cos(a));
	float along = dot(p, d);
	float across = abs(p.x * d.y - p.y * d.x);
	float w = wide * mix(1.0, 0.45, clamp(along / len, 0.0, 1.0));
	return (1.0 - smoothstep(w - px, w + px, across)) * smoothstep(-0.16 - px, -0.16 + px, along) * (1.0 - smoothstep(len - px, len + px, along));
}`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
	if (vCpMark.w > 0.5) {
		vec2 cpP = vCpMark.yz;
		float cpPx = max(0.004, 0.7 * length(fwidth(cpP)));
		float cpInk = max(cpHand(cpP, uCpHands.x, 0.5, 0.055, cpPx), cpHand(cpP, uCpHands.y, 0.84, 0.04, cpPx));
		diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.01, 0.01), cpInk);
		float cpSec = max(cpHand(cpP, uCpHands.z, 0.88, 0.022, cpPx), 1.0 - smoothstep(0.07 - cpPx, 0.07 + cpPx, length(cpP)));
		diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.02, 0.02), cpSec);
	}`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.93, 0.8) * (vCpMark.x * uCpLit);');
  };
  mat.customProgramCacheKey = () => 'xr-country-print-v1';
  ctx.disposables.push(mat);
  ctx.envListeners.push((_env: EnvironmentState) => {
    lit.value = 0.5 * shared.level.value;
  });
  // the time of day where the driver is
  const zone = new Date().getTimezoneOffset() * 60;
  ctx.updaters.push(() => {
    handAngles((((Date.now() / 1000 - zone) % 86400) + 86400) % 86400, hands.value);
  });
  const geo = print.build();
  ctx.disposables.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'country_print';
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
