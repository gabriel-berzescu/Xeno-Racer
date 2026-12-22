/**
 * The looking-glass of a circuit that has one (owner: render; ARCHITECTURE.md, "The looking-glass"): the disc across the road, the hoop
 * round it, and the reflection in it. The arithmetic of who has been through it is src/core/alice.ts; the turning over of the picture
 * is in renderSystem.ts (FLIP_VERTEX).
 *
 * It is a mirror like the car's own (mirrorMath.ts): the scene drawn from the eye reflected in the plane of the glass, out through the
 * part of it that is in the picture as through a window, after the view it belongs to (so with that view's shadow maps), to be shown on
 * the next frame. It is opaque, and that is what makes the crossing work: whatever has gone through is hidden behind it, so nobody
 * sees a car change hands. Close to the eye the reflection goes over to plain silver, which the picture keeps for a blink on the other
 * side (FinalEffect.silver).
 *
 * The hoop is a plain ring of bright metal, `HOOP`: nothing on it says who made it or how it works. The glass has a bevel round its
 * edge (the fragment shader), so that it is seen to be a glass.
 */
import { CircleGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, ShaderMaterial, TorusGeometry, Uniform, Vector2, Vector3, Vector4, type Texture, type WebGLRenderer } from 'three';
import { Matrix4 } from 'three';
import type { GlassPlane } from '../core/alice';
import type { QualityLevel } from '../core/contracts';
import { glassLive, glassRate, glassWindow, makeWindow } from './aliceView';
import { applyWindowView, makeQuad, makeWindowView, windowView } from './mirrorMath';
import { MirrorTarget, type MirrorSystem } from './mirrors';

/** The hoop: how thick its tube is (m) and what it is made of. */
export const HOOP = { tube: 0.8, color: 0xc9d2da, metalness: 1, roughness: 0.22 };

const FAR = 6000;
/** The eye is this near the glass (m) when it is all silver, and the silver begins at this distance. */
const SILVER_AT = 3;
const SILVER_FROM = 16;
/** Metres the reflection goes on below the road at the glass (the ground dips beside it). */
const BELOW = 6;

/** Pixels of the reflection to a pixel of the screen. */
function glassScale(q: QualityLevel, split: boolean): number {
  const k = q === 'low' ? 0.5 : q === 'medium' ? 0.65 : q === 'high' ? 0.8 : 1;
  return split ? k * 0.8 : k;
}

const vertex = /* glsl */ `
varying vec2 vP;
varying vec3 vW;
void main() {
  vP = position.xy;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
uniform sampler2D uMap;
uniform vec4 uRect;    // middle of the drawn part of the glass (m), and 1 / its size (the first negative seen from behind)
uniform vec2 uPart;    // the part of the target that was drawn into
uniform float uLive;   // 0 a plain sky .. 1 the reflection
uniform float uSilver; // 0 a mirror .. 1 silver
uniform vec3 uSky;
uniform vec3 uHaze;
uniform vec3 uPlate;
uniform float uRadius;
varying vec2 vP;
varying vec3 vW;

void main() {
  // what an upright mirror shows of an open sky: the elevation of the ray is the same either side of it
  float up = normalize(vW - cameraPosition).y;
  vec3 col = mix(uHaze, uSky, smoothstep(0.0, 0.5, up)) * mix(0.55, 1.0, smoothstep(-0.03, 0.01, up));
  if (uLive > 0.0) {
    vec2 q = (vP - uRect.xy) * uRect.zw + 0.5;
    vec2 e = min(q, 1.0 - q);
    if (min(e.x, e.y) > 0.0) {
      // (the eye behind the glass sees it the other way round, as in mirrorMath.ts)
      vec3 m = min(textureLod(uMap, clamp(vec2(1.0 - q.x, q.y), 0.002, 0.998) * uPart, 0.0).rgb, vec3(64.0));
      col = mix(col, m * vec3(0.93, 0.955, 0.97), uLive);
    }
  }
  // A bevel: the last three metres of the glass lean back a little and show the sky's own light instead of the road, and the whole of
  // it has a breath of silver on it. From a way off the disc is then a thing with an edge and a face, not a hole in a hoop.
  float rim = smoothstep(uRadius - 3.2, uRadius - 0.3, length(vP));
  col = mix(mix(col, uPlate, 0.04), uPlate * 0.8 + col * 0.3, rim * 0.62);
  gl_FragColor = vec4(mix(col, uPlate, uSilver), 1.0);
}
`;

/** One view's reflection: where it is drawn, and what of the glass it holds. */
interface Shot {
  target: MirrorTarget | null;
  rect: Vector4;
  part: Vector2;
  live: number;
  silver: number;
  has: boolean;
}

const _right = new Vector3();
const _up = new Vector3(0, 1, 0);
const _eye = new Vector3();
const _vp = new Matrix4();
const _win = makeWindow();
const _quad = makeQuad();
const _wv = makeWindowView();

export class AliceMirror {
  readonly group = new Group();
  private readonly glass: Mesh;
  private readonly hoop: Mesh;
  private readonly material: ShaderMaterial;
  private readonly center: Vector3;
  /** Across the glass, to the right of whoever drives toward it; and the way it faces them. */
  private readonly across: Vector3;
  private readonly front: Vector3;
  private readonly cam = new PerspectiveCamera(60, 1, 0.1, FAR);
  private readonly shots: Shot[] = [0, 1].map(() => ({ target: null, rect: new Vector4(0, 0, 1, 1), part: new Vector2(1, 1), live: 0, silver: 0, has: false }));
  private frame = 0;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly mirrors: MirrorSystem,
    readonly plane: GlassPlane,
  ) {
    const p = plane;
    this.center = new Vector3(p.x, p.y, p.z);
    this.across = new Vector3(-p.nz, 0, p.nx);
    this.front = new Vector3(-p.nx, 0, -p.nz);
    this.material = new ShaderMaterial({
      name: 'xr.alice.glass',
      uniforms: {
        uMap: new Uniform<Texture | null>(null),
        uRect: new Uniform(new Vector4(0, 0, 1, 1)),
        uPart: new Uniform(new Vector2(1, 1)),
        uLive: new Uniform(0),
        uSilver: new Uniform(0),
        uSky: new Uniform(new Vector3(0.3, 0.4, 0.5)),
        uHaze: new Uniform(new Vector3(0.5, 0.5, 0.5)),
        uPlate: new Uniform(new Vector3(0.6, 0.65, 0.7)),
        uRadius: new Uniform(p.radius),
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: DoubleSide,
      toneMapped: false,
      fog: false,
    });
    this.glass = new Mesh(new CircleGeometry(p.radius, 160), this.material);
    this.glass.name = 'xr.alice.glass';
    this.hoop = new Mesh(new TorusGeometry(p.radius + HOOP.tube * 0.5, HOOP.tube, 14, 200), new MeshStandardMaterial({ color: HOOP.color, metalness: HOOP.metalness, roughness: HOOP.roughness }));
    this.hoop.name = 'xr.alice.hoop';
    this.group.name = 'xr.alice';
    this.group.add(this.glass, this.hoop);
    this.group.matrix.makeBasis(this.across, _up, this.front).setPosition(this.center);
    this.group.matrix.decompose(this.group.position, this.group.quaternion, this.group.scale);
    this.group.updateMatrixWorld(true);
  }

  /** The colours of the plain sky the glass shows from afar, and of the silver (scene radiance). */
  setSky(sky: readonly number[], haze: readonly number[], exposure: number): void {
    const u = this.material.uniforms;
    (u.uSky.value as Vector3).set(sky[0], sky[1], sky[2]);
    (u.uHaze.value as Vector3).set(haze[0], haze[1], haze[2]);
    const k = 0.55 / Math.max(exposure, 1e-4);
    (u.uPlate.value as Vector3).set(0.9 * k, 0.96 * k, 1.04 * k);
  }

  /** Before view `i` is drawn: the glass shows the reflection made for it. */
  show(i: number): void {
    const s = this.shots[i];
    const u = this.material.uniforms;
    u.uMap.value = s.target?.texture ?? null;
    (u.uRect.value as Vector4).copy(s.rect);
    (u.uPart.value as Vector2).copy(s.part);
    u.uLive.value = s.has ? s.live : 0;
    u.uSilver.value = s.silver;
  }

  /** For the car's own mirrors: the glass as it looks from afar. */
  plain(): void {
    this.material.uniforms.uLive.value = 0;
    this.material.uniforms.uSilver.value = 0;
  }

  /**
   * After view `i` is drawn from `camera`: its reflection, for the next frame. `w` and `h` are the view's size in pixels. `body` is
   * asked for before and after, to have the player's car whole in it (from the driver's seat its cabin has nobody in it). `force`: the
   * hidden warm-up frame, which draws it whatever the camera sees.
   */
  draw(i: number, camera: PerspectiveCamera, w: number, h: number, quality: QualityLevel, split: boolean, body: ((whole: boolean) => void) | null, force: boolean): void {
    if (i === 0) this.frame++;
    const s = this.shots[i];
    const c = this.center;
    camera.getWorldPosition(_eye);
    if (force) _eye.copy(c).addScaledVector(this.front, 40).setY(this.plane.road + 2);
    const dx = _eye.x - c.x;
    const dz = _eye.z - c.z;
    const d = dx * this.front.x + dz * this.front.z;
    const side = Math.abs(dx * this.across.x + dz * this.across.z);
    const near = Math.abs(d);
    const over = Math.hypot(side, _eye.y - c.y);
    s.silver = over < this.plane.radius ? Math.min(1, Math.max(0, (SILVER_FROM - near) / (SILVER_FROM - SILVER_AT))) : 0;
    s.live = force ? 1 : glassLive(d, side);
    if (s.live <= 0) {
      s.has = false;
      return;
    }
    if (!force && s.has && (this.frame + i) % glassRate(near, side, this.plane.radius, split) !== 0) return;
    const sign = d >= 0 ? 1 : -1;
    const win = _win;
    if (force) {
      win.a0 = win.b0 = -this.plane.radius;
      win.a1 = win.b1 = this.plane.radius;
      win.sw = win.sh = 1;
    } else {
      _vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!glassWindow(_vp, c, this.across, _up, this.plane.radius, this.plane.road - c.y - BELOW, 0.1, win)) return;
    }
    const ac = (win.a0 + win.a1) / 2;
    const bc = (win.b0 + win.b1) / 2;
    _quad.halfW = (win.a1 - win.a0) / 2;
    _quad.halfH = (win.b1 - win.b0) / 2;
    _quad.right.copy(this.across).multiplyScalar(sign);
    _quad.up.copy(_up);
    _quad.normal.copy(this.front).multiplyScalar(sign);
    _quad.center.copy(c).addScaledVector(this.across, ac).addScaledVector(_up, bc);
    if (!windowView(_eye, _quad, 1, FAR, _wv)) return;
    // the target is as big as the view at its own scale, once; what is drawn is a corner of it as big as the glass on the screen
    const k = glassScale(quality, split);
    const tw = Math.max(16, Math.round((w * k) / 8) * 8);
    const th = Math.max(16, Math.round((h * k) / 8) * 8);
    if (!s.target) s.target = new MirrorTarget(this.renderer, tw, th, 'glass' + i);
    else if (s.target.w !== tw || s.target.h !== th) s.target.resize(tw, th);
    const vw = Math.min(tw, Math.max(16, Math.ceil(tw * win.sw)));
    const vh = Math.min(th, Math.max(16, Math.ceil(th * win.sh)));
    s.target.color.viewport.set(0, 0, vw, vh);
    applyWindowView(this.cam, _wv);
    // (after the projection: only the cars' level of detail reads it, and they are as far behind the glass as in front of it)
    this.cam.zoom = 0.6;
    this.glass.visible = false;
    body?.(true);
    this.mirrors.drawScene(s.target, this.cam, camera);
    body?.(false);
    this.glass.visible = true;
    s.rect.set(ac, bc, sign / (2 * _quad.halfW), 1 / (2 * _quad.halfH));
    s.part.set(vw / tw, vh / th);
    s.has = !force;
  }

  /** The screen is one view again: the second view's reflection is not needed. */
  releaseSecond(): void {
    this.drop(this.shots[1]);
  }

  private drop(s: Shot): void {
    s.target?.dispose();
    s.target = null;
    s.has = false;
    s.live = 0;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const s of this.shots) this.drop(s);
    this.glass.geometry.dispose();
    this.hoop.geometry.dispose();
    this.material.dispose();
    (this.hoop.material as MeshStandardMaterial).dispose();
  }
}
