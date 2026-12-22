/**
 * What the country of Alice Ring is made with (country.ts and its parts): a vertex buffer whose vertices know what they are, a builder
 * that works in a thing's own frame (and can build the thing's mirror image from the same drawing), and the one lit material that
 * everything but the water and the printed boards shares.
 *
 * A vertex is one of five things (`aRig.x`):
 *   solid  a wall, a roof, a post. `aRig.y`: its own light after dark, per unit of its colour (below 0: a window with a warm lamp
 *          behind it); `aRig.z`: how weathered it is (0..1); `aRig.w`: the height of a course of it (m: thatch, tiles, brick; 0: none).
 *   leaf   a clipped hedge or a clipped tree. `aRig.y`: how open its leaf is (0..1: a hedge against a yew); `aRig.z`: the flowers in
 *          it (0 none, 1 white, 2 red); `aRig.w`: how much of the sky reaches it (0..1).
 *   lamp   a corner of a disc that faces the eye (`aRig.y`, `aRig.z`: which corner; `aRig.w`: the radius in metres), never drawn
 *          smaller than a pixel, not there by day.
 *   cloth  a sail. It is lit through when the sun is behind it. `aRig.y`: its light after dark.
 *   blade  a reed or a flower at the water: it moves in the wind by `aRig.y` metres.
 *
 * Handedness is the builder's: `Frame` has a mirror, and a thing built in a mirrored frame is the same drawing turned over.
 */
import * as THREE from 'three';
import type { EnvironmentState } from '../../core/contracts';
import type { Ctx } from './ctx';

export type V3 = [number, number, number];
/** Linear RGB. */
export type RGB = readonly [number, number, number];
export type Rig = readonly [number, number, number, number];

export const KIND = { solid: 0, leaf: 1, lamp: 2, cloth: 3, blade: 4 } as const;

const _c = new THREE.Color();
/** An sRGB hex colour as linear rgb, times k. */
export function lin(hex: number, k = 1): RGB {
  _c.set(hex);
  return [_c.r * k, _c.g * k, _c.b * k];
}
export function scaled(c: RGB, k: number): RGB {
  return [c[0] * k, c[1] * k, c[2] * k];
}
export function mixed(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
/** A solid's rig: how weathered it is, the height of its courses (m), its light after dark. */
export function solid(grain = 0.5, course = 0, glow = 0): Rig {
  return [KIND.solid, glow, grain, course];
}
/** A window: dark glass by day, a warm lamp behind it after dark. */
export const WINDOW: Rig = [KIND.solid, -1, 0, 0];

// ── the buffer ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export class CountryBuf {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  rig: number[] = [];
  idx: number[] = [];
  count = 0;

  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: RGB, rig: Rig): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.col.push(c[0], c[1], c[2]);
    this.rig.push(rig[0], rig[1], rig[2], rig[3]);
    return this.count++;
  }
  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }
  get triangles(): number {
    return this.idx.length / 3;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aRig', new THREE.Float32BufferAttribute(this.rig, 4));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// ── the frame ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A frame to build a thing in: x to the left of someone who looks along z, y up, z to its front (the world's own convention), standing
 * at a place on the map and turned by `yaw` (0: its front to the north, +90 degrees: to +x). With `mirror` its x is turned over: the
 * same drawing gives the thing's mirror image, faces and all.
 */
export class Frame {
  private readonly cs: number;
  private readonly sn: number;
  readonly sx: number;
  constructor(
    readonly buf: CountryBuf,
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly yaw: number,
    readonly mirror = false,
    readonly scale = 1,
  ) {
    this.cs = Math.cos(yaw);
    this.sn = Math.sin(yaw);
    this.sx = mirror ? -1 : 1;
  }
  /** A place in this frame, in the world. */
  at(p: V3): V3 {
    const x = p[0] * this.sx * this.scale;
    const z = p[2] * this.scale;
    return [this.x + x * this.cs + z * this.sn, this.y + p[1] * this.scale, this.z - x * this.sn + z * this.cs];
  }
  dir(n: V3): V3 {
    const x = n[0] * this.sx;
    return [x * this.cs + n[2] * this.sn, n[1], -x * this.sn + n[2] * this.cs];
  }
  /** A frame standing at a place of this one, turned by `yaw` more (a mirrored frame turns the other way, as its image does). */
  sub(p: V3, yaw = 0, scale = 1): Frame {
    const w = this.at(p);
    return new Frame(this.buf, w[0], w[1], w[2], this.yaw + yaw * this.sx, this.mirror, this.scale * scale);
  }
  vert(p: V3, n: V3, c: RGB, rig: Rig): number {
    const w = this.at(p);
    const d = this.dir(n);
    return this.buf.v(w[0], w[1], w[2], d[0], d[1], d[2], c, rig);
  }
  face(a: number, b: number, c: number): void {
    if (this.mirror) this.buf.tri(a, c, b);
    else this.buf.tri(a, b, c);
  }
  /** A flat quad, counter-clockwise seen from its front. */
  quad(a: V3, b: V3, c: V3, d: V3, col: RGB, rig: Rig, colTop: RGB = col): void {
    const n = normalOf(a, b, d);
    const i = this.vert(a, n, col, rig);
    this.vert(b, n, col, rig);
    this.vert(c, n, colTop, rig);
    this.vert(d, n, colTop, rig);
    this.face(i, i + 1, i + 2);
    this.face(i, i + 2, i + 3);
  }
  /** A flat triangle, counter-clockwise seen from its front. */
  tri(a: V3, b: V3, c: V3, col: RGB, rig: Rig): void {
    const n = normalOf(a, b, c);
    const i = this.vert(a, n, col, rig);
    this.vert(b, n, col, rig);
    this.vert(c, n, col, rig);
    this.face(i, i + 1, i + 2);
  }
  /** Both sides of a quad. */
  sheet(a: V3, b: V3, c: V3, d: V3, col: RGB, rig: Rig): void {
    this.quad(a, b, c, d, col, rig);
    this.quad(d, c, b, a, col, rig);
  }
  /** An upright box from its middle at the foot: half as wide (x), as high (y), half as deep (z). `open`: no underside. */
  box(x: number, y: number, z: number, hx: number, h: number, hz: number, col: RGB, rig: Rig, top: RGB = col): void {
    const x0 = x - hx;
    const x1 = x + hx;
    const y1 = y + h;
    const z0 = z - hz;
    const z1 = z + hz;
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], col, rig);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], col, rig);
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], col, rig);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], col, rig);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, rig);
  }
  /** A post or a beam from a to b, square, `r` half as thick at a and `r1` at b. */
  beam(a: V3, b: V3, r: number, col: RGB, rig: Rig, r1 = r): void {
    const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const ref: V3 = Math.abs(t[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    const u = unit(cross(ref, t));
    const w = cross(t, u);
    const corner = (p: V3, q: number, su: number, sw: number): V3 => [p[0] + (u[0] * su + w[0] * sw) * q, p[1] + (u[1] * su + w[1] * sw) * q, p[2] + (u[2] * su + w[2] * sw) * q];
    const ring: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let k = 0; k < 4; k++) {
      const [s0, w0] = ring[k];
      const [s1, w1] = ring[(k + 1) % 4];
      this.quad(corner(a, r, s0, w0), corner(a, r, s1, w1), corner(b, r1, s1, w1), corner(b, r1, s0, w0), col, rig);
    }
    this.quad(corner(b, r1, 1, 1), corner(b, r1, -1, 1), corner(b, r1, -1, -1), corner(b, r1, 1, -1), col, rig);
  }
  /**
   * A thing turned on a lathe about an upright axis at (x, z): rings of [radius, height], smooth round, `sides` round. `turn` winds the
   * rings one against the next (radians per metre of height: a twisted thing); `wave` flutes it (`n` ridges, each this deep).
   */
  lathe(x: number, z: number, rings: [number, number][], sides: number, col: RGB | ((ring: number, side: number) => RGB), rig: Rig, opt: { turn?: number; flutes?: number; depth?: number; flat?: boolean } = {}): void {
    const flutes = opt.flutes ?? 0;
    const depth = opt.depth ?? 0;
    const paint = typeof col === 'function' ? col : (): RGB => col;
    const pt = (r: number, y: number, k: number): V3 => {
      const a = (k / sides) * Math.PI * 2;
      const rr = r * (1 + (flutes ? depth * Math.cos(flutes * a) : 0));
      const b = a + (opt.turn ?? 0) * y;
      return [x + Math.sin(b) * rr, y, z + Math.cos(b) * rr];
    };
    const base = this.buf.count;
    for (let j = 0; j < rings.length; j++) {
      const lo = rings[Math.max(0, j - 1)];
      const hi = rings[Math.min(rings.length - 1, j + 1)];
      for (let k = 0; k <= sides; k++) {
        const p = pt(rings[j][0], rings[j][1], k);
        // the normal from differences round and up the thing
        const q0 = pt(Math.max(rings[j][0], 0.02), rings[j][1], k - 0.4);
        const q1 = pt(Math.max(rings[j][0], 0.02), rings[j][1], k + 0.4);
        const r0 = pt(lo[0], lo[1], k);
        const r1 = pt(hi[0], hi[1], k);
        const n = unit(cross([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], [r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]]));
        this.vert(p, n, paint(j, k % sides), rig);
      }
    }
    const row = sides + 1;
    for (let j = 0; j + 1 < rings.length; j++) {
      for (let k = 0; k < sides; k++) {
        const a = base + j * row + k;
        if (rings[j][0] > 1e-4) this.face(a, a + 1, a + row + 1);
        if (rings[j + 1][0] > 1e-4) this.face(a, a + row + 1, a + row);
      }
    }
  }
  /** A lamp: a small disc that faces the eye, brightest in the middle. */
  lamp(p: V3, r: number, c: RGB, k = 1): void {
    const n: V3 = [0, 1, 0];
    const centre = this.vert(p, n, scaled(c, k), [KIND.lamp, 0, 0, r]);
    const dim = scaled(c, k * 0.22);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.vert(p, n, dim, [KIND.lamp, Math.cos(a), Math.sin(a), r]);
    }
    for (let i = 0; i < 6; i++) this.buf.tri(centre, centre + 1 + i, centre + 1 + ((i + 1) % 6));
  }
}

export function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
export function unit(a: V3): V3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
export function normalOf(a: V3, b: V3, c: V3): V3 {
  return unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
}

// ── the material ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Radiance of a lamp at night per unit of its colour, and the least a lamp is drawn at (radians of the view: about a pixel). */
const LAMP = 8;
const LAMP_MIN_ANGLE = 0.0013;
/** The light of a window, and of a sail after dark. */
const WINDOW_GLOW = 2.4;

/** What the country's materials read: the lamps' level (0 by day .. 1), the clock (s), how hard it blows (1 on a dry day). */
export interface CountryShared {
  level: { value: number };
  time: { value: number };
  wind: { value: number };
}

/** How much of the night's light is on at a darkness: lamps come on at dusk, well before the sky is black (and under a storm's deck). */
export function lampLevel(darkness: number): number {
  const t = Math.min(1, Math.max(0, (darkness - 0.12) / 0.36));
  return t * t * (3 - 2 * t);
}

export function makeCountryMaterial(ctx: Ctx, shared: CountryShared): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.9 });
  m.name = 'country';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uCoLevel = shared.level;
    shader.uniforms.uCoTime = shared.time;
    shader.uniforms.uCoWind = shared.wind;
    shader.uniforms.uCoNoise = { value: ctx.tex.noise };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform float uCoLevel;
uniform float uCoTime;
uniform float uCoWind;
attribute vec4 aRig;
varying vec4 vCoRig;
varying vec3 vCoGlow;
varying vec3 vCoPos;
varying vec3 vCoNor;`,
      )
      .replace(
        '#include <color_vertex>',
        /* glsl */ `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
	// a sail's leading band: the colour the rest of it is not
	if (aRig.x > 2.5 && aRig.x < 3.5 && aRig.z > 0.5) vColor.rgb = color * (instanceColor.g > 0.5 ? vec3(0.5, 0.105, 0.075) : vec3(1.0));
#endif
	bool coLamp = aRig.x > 1.5 && aRig.x < 2.5;
	vCoRig = aRig;
	vCoGlow = vec3(0.0);
	if (coLamp) {
		// (its own colour, whatever the thing it hangs on is painted)
		vCoGlow = color * (uCoLevel * ${LAMP.toFixed(1)});
		vColor.rgb = vec3(0.0);
	} else if (aRig.x < 0.5) {
		vCoGlow = (aRig.y < 0.0 ? vec3(1.0, 0.62, 0.28) * (-aRig.y * ${WINDOW_GLOW.toFixed(2)}) : color * aRig.y) * uCoLevel;
	} else if (aRig.x > 2.5 && aRig.x < 3.5) {
		vCoGlow = vColor.rgb * (aRig.y * uCoLevel);
	}`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
	if (aRig.x > 3.5) {
		float coPh = position.x * 0.31 + position.z * 0.23;
		transformed.x += aRig.y * uCoWind * (0.35 + sin(uCoTime * 1.7 + coPh) + 0.4 * sin(uCoTime * 3.9 + coPh * 2.7));
		transformed.z += aRig.y * uCoWind * 0.6 * cos(uCoTime * 1.3 + coPh * 1.6);
	}`,
      )
      .replace(
        '#include <project_vertex>',
        /* glsl */ `#include <project_vertex>
	{
		vec4 coP = vec4(transformed, 1.0);
		vec3 coN = objectNormal;
#ifdef USE_INSTANCING
		coP = instanceMatrix * coP;
		coN = mat3(instanceMatrix) * coN;
#endif
		vCoPos = (modelMatrix * coP).xyz;
		vCoNor = coN;
	}
	if (coLamp) {
		// a disc that faces the eye, never smaller than a pixel or so, and fainter by as much as it is drawn larger; off, it is not there
		float coR = aRig.w;
		float coS = max(coR, -mvPosition.z * ${LAMP_MIN_ANGLE.toFixed(4)});
		mvPosition.xy += aRig.yz * (coS * step(0.004, uCoLevel));
		gl_Position = projectionMatrix * mvPosition;
		vCoGlow *= (coR * coR) / (coS * coS);
	}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform sampler2D uCoNoise;
varying vec4 vCoRig;
varying vec3 vCoGlow;
varying vec3 vCoPos;
varying vec3 vCoNor;
float gCoH;
float gCoBump;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
	{
		// the noise of the scene read from the three sides, by how much the face looks to each
		vec3 coW = abs(normalize(vCoNor));
		coW = coW * coW;
		coW /= (coW.x + coW.y + coW.z);
		vec3 coP = vCoPos * 0.36;
		vec4 coT = texture2D(uCoNoise, coP.zy) * coW.x + texture2D(uCoNoise, coP.xz) * coW.y + texture2D(uCoNoise, coP.xy) * coW.z;
		// how many metres a pixel is here: what is finer than that is left out
		float coPx = length(fwidth(vCoPos));
		gCoH = 0.0;
		gCoBump = 0.0;
		if (vCoRig.x > 0.5 && vCoRig.x < 1.5) {
			// clipped leaf: clumps and the dark between them, a sprig that catches the light, flowers
			float coFine = 1.0 - smoothstep(0.05, 0.3, coPx);
			float coH = coT.g * 0.45 + coT.b * 0.35 + mix(0.5, coT.a, coFine) * 0.2;
			float coD = smoothstep(0.3, 0.62, coH);
			diffuseColor.rgb *= mix(0.5, 1.25, coD) * (0.55 + 0.45 * vCoRig.w);
			diffuseColor.rgb *= mix(vec3(0.92, 0.98, 1.05), vec3(1.08, 1.03, 0.8), smoothstep(0.35, 0.75, coT.r));
			if (vCoRig.z > 0.5) {
				vec4 coF = texture2D(uCoNoise, coP.zy * 2.3 + 0.37) * coW.x + texture2D(uCoNoise, coP.xz * 2.3 + 0.37) * coW.y + texture2D(uCoNoise, coP.xy * 2.3 + 0.37) * coW.z;
				float coOn = smoothstep(0.7, 0.76, coF.b) * smoothstep(0.45, 0.6, coT.r);
				diffuseColor.rgb = mix(diffuseColor.rgb, vCoRig.z > 1.5 ? vec3(0.52, 0.03, 0.05) : vec3(0.78, 0.76, 0.68), coOn * mix(0.35, 1.0, coFine));
			}
			gCoH = coH;
			gCoBump = 0.5 * coFine;
		} else if (vCoRig.x < 0.5) {
			// weather on a wall: streaks and patches; and its courses, gone where they would be finer than a pixel
			float coG = vCoRig.z;
			diffuseColor.rgb *= 1.0 + coG * ((coT.r - 0.5) * 0.34 + (coT.b - 0.5) * 0.22);
			if (vCoRig.w > 0.001) {
				float coC = vCoPos.y / vCoRig.w;
				float coK = 1.0 - smoothstep(0.25, 0.7, fwidth(coC));
				float coE = fract(coC + (coT.g - 0.5) * 0.5);
				diffuseColor.rgb *= 1.0 - coK * 0.24 * smoothstep(0.62, 0.98, coE);
				// (its grain only: a course's edge is a step, and the bump of a step is a line of glints)
				gCoH = coT.a * 0.1;
				gCoBump = 0.35 * coK;
			}
		}
	}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
	if (gCoBump > 0.001) {
		// (the height of the leaf or of the course, as a bump on the face)
		vec3 coDx = dFdx(-vViewPosition);
		vec3 coDy = dFdy(-vViewPosition);
		float coHx = dFdx(gCoH) * gCoBump;
		float coHy = dFdy(gCoH) * gCoBump;
		vec3 coR1 = cross(coDy, normal);
		vec3 coR2 = cross(normal, coDx);
		float coDet = dot(coDx, coR1);
		vec3 coGr = sign(coDet) * (coHx * coR1 + coHy * coR2);
		normal = normalize(abs(coDet) * normal - coGr);
	}
	vec3 coThrough = vec3(0.0);
#if NUM_DIR_LIGHTS > 0
	if (vCoRig.x > 2.5) {
		float coBack = -dot(normal, directionalLights[0].direction);
		// (the sun is behind the cloth, or the reed, and comes through it, deeper in its colour)
		if (coBack > 0.0) coThrough = diffuseColor.rgb * (0.4 + 0.6 * diffuseColor.rgb) * directionalLights[0].color * (0.16 * (0.3 + 0.7 * coBack));
	}
#endif`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vCoGlow + coThrough;');
  };
  m.customProgramCacheKey = () => 'xr-country-v1';
  ctx.disposables.push(m);
  return m;
}

/** The clock, the lamps and the wind the country's parts share. */
export function makeShared(ctx: Ctx): CountryShared {
  const s: CountryShared = { level: { value: 0 }, time: { value: 0 }, wind: { value: 1 } };
  ctx.updaters.push((dt) => {
    s.time.value = (s.time.value + dt) % 7200;
  });
  ctx.envListeners.push((env: EnvironmentState) => {
    s.level.value = lampLevel(env.darkness);
    s.wind.value = 1 + 0.9 * env.rain;
  });
  return s;
}

/** A number in 0..1 from a whole number: the same one every time. */
export function hash(n: number): number {
  let h = (n | 0) * 0x27d4eb2d;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
