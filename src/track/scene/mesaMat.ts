/**
 * What the rock of `SceneryDef.mesa` is drawn with: the ground's own sandstone (the beds, the grain and the varnish are the terrain
 * shader's statements, `MESA_WALL_GLSL` and `MESA_SLICK_GLSL`, read at the same world heights), on meshes that are not the ground.
 *
 * One material for all of it, and so two programs: one for the rock that is built where it stands, one for the stones that are
 * one shape set down in many places (instanced). Beside its place a vertex carries `aRock`: the share of the zenith's light that
 * reaches it under the ledges above (mesaStone.ts `bakeZenith`), how open it lies, and how much sand is on it. An instance carries
 * `aInst`: the height of the bed a fallen stone came from (it keeps that bed's colour wherever it lies, tilted as it fell; under
 * -500: it stands where it grew, and takes the beds of the place), and a tone of its own.
 *
 * `caster` draws nothing: it is the material of the stand-ins that cast the rock's shadows into the cascades (mesa.ts).
 */
import * as THREE from 'three';
import type { Ctx } from './ctx';
import { MESA_SLICK_GLSL, MESA_WALL_GLSL } from './terrainMat';

const VERT_DECL = /* glsl */ `
attribute vec3 aRock;
#ifdef USE_INSTANCING
attribute vec2 aInst;
#endif
varying vec3 vWPos;
varying vec3 vWNormal;
varying vec4 vRock;
`;

const VERT_BEGIN = /* glsl */ `#include <begin_vertex>
  {
    vec4 mesaP = vec4(transformed, 1.0);
    vec3 mesaN = objectNormal;
    float tone = 1.0;
#ifdef USE_INSTANCING
    mesaP = instanceMatrix * mesaP;
    mat3 mesaI = mat3(instanceMatrix);
    mesaN /= vec3(dot(mesaI[0], mesaI[0]), dot(mesaI[1], mesaI[1]), dot(mesaI[2], mesaI[2]));
    mesaN = mesaI * mesaN;
    tone = aInst.y;
#endif
    vWPos = (modelMatrix * mesaP).xyz;
    vWNormal = normalize(mat3(modelMatrix) * mesaN);
#ifdef USE_INSTANCING
    // a fallen stone: the beds run through it as they did in the wall it fell from
    if (aInst.x > -500.0) vWPos.y = aInst.x + position.y * length(mesaI[1]);
#endif
    vRock = vec4(aRock, tone);
  }`;

const FRAG_DECL = /* glsl */ `
uniform sampler2D uNoise;
uniform sampler2D uRock;
uniform sampler2D uRockN;
uniform vec3 uAvgRock;
uniform float uWet;
varying vec3 vWPos;
varying vec3 vWNormal;
varying vec4 vRock;
float gMesaSteep;
float gMesaBedY;
vec3 flattenTex(sampler2D t, vec2 uv, vec3 avg, float lod) {
  vec3 c = texture2D(t, uv).rgb;
  vec3 low = textureLod(t, uv, lod).rgb;
  return c * avg / max(low, vec3(0.01));
}
`;

const FRAG_MAP = /* glsl */ `
  {
    vec2 wuv = vWPos.xz;
    vec4 gN1 = texture2D(uNoise, wuv * 0.0037 + 0.31);
    vec4 gN2 = texture2D(uNoise, wuv * 0.0173 + 0.62);
    vec4 gN3 = texture2D(uNoise, wuv * 0.057 + 0.77);
    vec2 ruv = mat2(0.8, -0.6, 0.6, 0.8) * wuv;
    float slope = 1.0 - clamp(normalize(vWNormal).y, 0.0, 1.0);
${MESA_WALL_GLSL}    vec4 wB = texture2D(uNoise, ruv * 0.0083 + (gN3.rg - 0.5) * 0.04 + 0.5);
${MESA_SLICK_GLSL}    vec3 col = mix(cSlick, cWall, steep);
    // the red sand that lies at its foot and in its hollows
    vec3 cSand = vec3(0.6, 0.31, 0.165) * (0.86 + 0.28 * gN2.r) * (0.93 + 0.14 * gN3.r);
    float sand = vRock.z * (0.55 + 0.45 * smoothstep(0.5, 0.2, slope));
    col = mix(col, cSand, sand);
    // in a crack or under a ledge less of the sky is seen
    col *= vRock.w * (0.55 + 0.45 * vRock.y);
    // wet rock is darker, wet sand darker still
    col *= mix(1.0, mix(0.6, 0.5, sand), uWet);
    diffuseColor.rgb *= col;
  }
`;

/** The rock's own relief, mapped from three sides as its grain is. */
const FRAG_NORMAL = /* glsl */ `#include <normal_fragment_maps>
  {
    vec3 nwd = normalize(vWNormal);
    vec3 bw = abs(nwd);
    bw = bw * bw * bw * bw;
    bw /= bw.x + bw.y + bw.z;
    vec2 tx = texture2D(uRockN, vWPos.zy / 6.5).xy * 2.0 - 1.0;
    vec2 ty = texture2D(uRockN, vWPos.xz / 6.5).xy * 2.0 - 1.0;
    vec2 tz = texture2D(uRockN, vWPos.xy / 6.5).xy * 2.0 - 1.0;
    vec3 bump = vec3(0.0, tx.y, tx.x) * bw.x + vec3(ty.x, 0.0, ty.y) * bw.y + vec3(tz.x, tz.y, 0.0) * bw.z;
    vec3 nb = normalize(nwd + 1.1 * bump);
    normal = normalize((viewMatrix * vec4(nb, 0.0)).xyz);
    // the beds are ledges of light and shadow, as on the ground's own cliffs (terrainMat.ts, the XR_MESA part of its normal: the
    // same statements, kept in step with it by hand)
    float thin = texture2D(uNoise, vec2(0.127, (gMesaBedY + 0.28) * 0.21)).b - texture2D(uNoise, vec2(0.127, (gMesaBedY - 0.28) * 0.21)).b;
    float thick = texture2D(uNoise, vec2(0.713, (gMesaBedY + 1.1) * 0.043)).g - texture2D(uNoise, vec2(0.713, (gMesaBedY - 1.1) * 0.043)).g;
    vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float far = smoothstep(60.0, 300.0, length(vViewPosition));
    normal = normalize(normal - upV * ((thin * 1.3 + thick * 1.1) * gMesaSteep * (1.0 - 0.6 * far)));
  }`;

/** The direct light, times the share of it that comes down past the ledges. */
const FRAG_LIGHT = '#include <lights_fragment_begin>\n  reflectedLight.directDiffuse *= vRock.x;\n  reflectedLight.directSpecular *= vRock.x;';

export interface MesaMaterials {
  rock: THREE.MeshStandardMaterial;
  caster: THREE.MeshBasicMaterial;
}

export function makeMesaMaterials(ctx: Ctx): MesaMaterials {
  const t = ctx.tex;
  const rock = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, envMapIntensity: 0.7 });
  rock.name = 'mesaRock';
  rock.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: t.noise };
    shader.uniforms.uRock = { value: t.rock.diff };
    shader.uniforms.uRockN = { value: t.rock.nor };
    shader.uniforms.uAvgRock = { value: t.rock.avg.clone() };
    shader.uniforms.uWet = ctx.wet.uWet;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL).replace('#include <begin_vertex>', VERT_BEGIN);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_DECL)
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = 0.84 * (1.0 - 0.16 * uWet);')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
      .replace('#include <lights_fragment_begin>', FRAG_LIGHT);
  };
  rock.customProgramCacheKey = () => 'mesa-rock-2';
  // (its shader darkens it in the rain itself)
  rock.userData.wetShader = true;

  const caster = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
  caster.name = 'mesaCaster';
  caster.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
  };
  caster.customProgramCacheKey = () => 'mesa-caster-1';
  caster.userData.noWet = true;
  ctx.disposables.push(rock, caster);
  return { rock, caster };
}
