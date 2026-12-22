/**
 * Terrain splat material: grass / moss / dirt / rock blended by slope and noise in world space, with
 * tile-breaking and distance fading. Built on MeshStandardMaterial via onBeforeCompile.
 */
import * as THREE from 'three';
import type { Ctx } from './ctx';

const VERT_DECL = /* glsl */ `
attribute float aSurf;
attribute float aEdge;
varying vec3 vWPos;
varying vec3 vWNormal;
varying float vSurf;
varying float vEdge;
#ifdef XR_URBAN
attribute float aUrban;
varying float vUrban;
#endif
`;

const FRAG_DECL = /* glsl */ `
uniform sampler2D uGrass;
uniform sampler2D uGrassN;
uniform sampler2D uMoss;
uniform sampler2D uDirt;
uniform sampler2D uDirtN;
uniform sampler2D uRock;
uniform sampler2D uRockN;
uniform sampler2D uNoise;
uniform float uLayers;
uniform vec3 uTint;
uniform vec2 uRockRange;
uniform vec3 uDirtSlope;
uniform vec3 uRockTint;
uniform vec4 uCanopy;
uniform vec3 uCanopyCol;
uniform vec3 uAvgGrass;
uniform vec3 uAvgDry;
uniform vec3 uAvgDirt;
uniform vec3 uAvgRock;
uniform float uWet;
#ifdef XR_SHORE
uniform vec2 uShore;
#endif
#ifdef XR_WOOD
uniform vec3 uWood[8];
uniform vec3 uWoodTint;
#endif
#ifdef XR_BOARD
uniform vec4 uBoard;
uniform vec3 uBoardS;
#endif
varying vec3 vWPos;
varying vec3 vWNormal;
varying float vSurf;
varying float vEdge;
#ifdef XR_URBAN
varying float vUrban;
#endif
#ifdef XR_CITY_NEON
uniform float uCityNight;
vec3 gCityGlow;
#endif
#ifdef XR_SHORE
float gShore;
#endif
#ifdef XR_MESA
float gMesaSteep;
float gMesaBedY;
#endif
float gWRock;
float gWDirt;
float gWMoss;
float gWGrass;
float gFar;
vec4 gN0;
vec4 gN1;
vec4 gN2;
vec4 gN3;
vec4 gN4;
vec4 gN5;
vec3 unpackN(vec4 t, float k) { vec3 n = t.xyz * 2.0 - 1.0; n.xy *= k; return n; }
vec3 flattenTex(sampler2D t, vec2 uv, vec3 avg, float lod) {
  vec3 c = texture2D(t, uv).rgb;
  vec3 low = textureLod(t, uv, lod).rgb;
  return c * avg / max(low, vec3(0.01));
}
`;

/** Large-scale meadow colour variation (shared with the grass tufts so they match the ground they stand on). */
export const GRASS_MACRO_GLSL = /* glsl */ `
vec3 xrGrassMacro(vec4 n0, vec4 n1, vec4 n2, vec4 n3, vec3 tint) {
  float hueN = n1.r * 0.5 + n2.g * 0.3 + n3.b * 0.2;
  // lush <-> sun-bleached patches at field, meadow and lawn scales
  return tint * mix(vec3(0.68, 1.0, 0.72), vec3(1.1, 1.04, 0.88), smoothstep(0.3, 0.85, hueN)) * (0.9 + 0.2 * n0.r) * mix(0.9, 1.1, n3.g);
}
`;

/**
 * The stone of canyon country, for whatever is made of it: the ground's own walls (XR_MESA below) and the rock that stands on the
 * ground (mesaMat.ts). Both chunks are statements, not functions, and read what the terrain's shader has in scope where they stand:
 * `vWPos` (the world position; its y picks the bed), `vWNormal`, `slope`, `wuv`, the noise samples `gN1` and `gN2` (`gN3` and
 * `wB` for the slickrock), `uNoise`, `uRock`, `uAvgRock` and `flattenTex`. The first leaves `nw`, `steep`, `bed`, `grain`, `sw`
 * and the wall's colour `cWall`, and sets the globals `gMesaSteep` and `gMesaBedY` for the ledges of the normal; the second leaves
 * the colour of the same stone seen from above, `cSlick`.
 */
export const MESA_WALL_GLSL = /* glsl */ `    vec3 nw = normalize(vWNormal);
    float steep = smoothstep(0.3, 0.62, slope);
    // the beds: a column of the noise is a stack of them (they are not quite level, and not quite the same from place to place)
    float bedY = vWPos.y + 2.6 * (gN1.r - 0.5) + 0.9 * (gN2.g - 0.5);
    float bedA = texture2D(uNoise, vec2(0.371, bedY * 0.0113)).r;
    float bedB = texture2D(uNoise, vec2(0.713, bedY * 0.043)).g;
    float bedC = texture2D(uNoise, vec2(0.127, bedY * 0.21)).b;
    float bed = bedA * 0.62 + bedB * 0.38;
    vec3 cBed = mix(vec3(0.34, 0.145, 0.095), vec3(0.5, 0.21, 0.115), smoothstep(0.28, 0.44, bed));
    cBed = mix(cBed, vec3(0.63, 0.33, 0.18), smoothstep(0.44, 0.56, bed));
    cBed = mix(cBed, vec3(0.72, 0.5, 0.33), smoothstep(0.6, 0.74, bed));
    // thin beds within the thick ones, and a ledge of shadow under the hard ones
    cBed *= 0.86 + 0.28 * bedC;
    gMesaSteep = steep;
    gMesaBedY = bedY;
    // the rock's own grain, from above on the flats and from the side on the walls
    vec2 sw = nw.xz * nw.xz;
    sw /= max(sw.x + sw.y, 1e-4);
    vec3 grainTop = flattenTex(uRock, wuv / 6.5, uAvgRock, 4.0);
    vec3 grainSide = flattenTex(uRock, vWPos.zy / 6.5, uAvgRock, 4.0) * sw.x + flattenTex(uRock, vWPos.xy / 6.5, uAvgRock, 4.0) * sw.y;
    vec3 grain = mix(grainTop, grainSide, steep) / max(uAvgRock, vec3(0.02));
    // desert varnish: dark where water runs down the face, in streaks from the lip (read from the side, as the grain is)
    vec4 stA = texture2D(uNoise, vec2(vWPos.z * 0.043, vWPos.y * 0.0037 + 0.4)) * sw.x + texture2D(uNoise, vec2(vWPos.x * 0.043, vWPos.y * 0.0037 + 0.4)) * sw.y;
    vec4 stB = texture2D(uNoise, vec2(vWPos.z * 0.151 + 0.3, vWPos.y * 0.011)) * sw.x + texture2D(uNoise, vec2(vWPos.x * 0.151 + 0.3, vWPos.y * 0.011)) * sw.y;
    float streak = stA.r * 0.62 + stB.a * 0.38;
    float varnish = smoothstep(0.52, 0.72, streak) * steep * (0.3 + 0.7 * smoothstep(0.3, 0.6, stA.a));
    // (a face the light rakes down is rough with its own small shadows: darker and deeper in colour than the same stone lying flat)
    vec3 cWall = cBed * (0.5 + 0.46 * grain) * (0.86 + 0.28 * stB.r);
    cWall = mix(cWall, cWall * vec3(0.3, 0.25, 0.26), varnish * 0.7);
`;
export const MESA_SLICK_GLSL = /* glsl */ `    // slickrock: the same stone seen from above, paler (the sky has bleached it), in swells
    vec3 cSlick = mix(vec3(0.55, 0.29, 0.17), vec3(0.67, 0.43, 0.28), smoothstep(0.3, 0.7, wB.r * 0.6 + bed * 0.4)) * (0.72 + 0.34 * grain) * (0.9 + 0.2 * gN3.g);
`;

const FRAG_MAP = /* glsl */ `
  vec2 wuv = vWPos.xz;
  gN0 = texture2D(uNoise, wuv * 0.00093 + 0.13);
  gN1 = texture2D(uNoise, wuv * 0.0037 + 0.31);
  gN2 = texture2D(uNoise, wuv * 0.0173 + 0.62);
  gN3 = texture2D(uNoise, wuv * 0.057 + 0.77);
  vec2 ruv = mat2(0.8, -0.6, 0.6, 0.8) * wuv; // rotated copies break the noise tile's regularity
  gN4 = texture2D(uNoise, ruv * 0.0443 + 0.3);
  gN5 = texture2D(uNoise, ruv * 0.113 + 0.7);
  float camDist = length(vViewPosition);
  gFar = smoothstep(60.0, 300.0, camDist);
  float slope = 1.0 - clamp(normalize(vWNormal).y, 0.0, 1.0);
  gWRock = smoothstep(uRockRange.x, uRockRange.y, slope + 0.07 * (gN1.g - 0.5) + 0.04 * (gN2.r - 0.5));
  gWDirt = 0.0;
  gWMoss = 0.0;
  if (uLayers > 2.5) {
    float dirtPatch = smoothstep(0.78, 0.88, gN0.g * 0.6 + gN1.b * 0.4) * (1.0 - 0.8 * gFar);
    gWDirt = clamp(clamp(vSurf, 0.0, 1.0) + dirtPatch * 0.6 + smoothstep(uDirtSlope.x, uDirtSlope.y, slope) * uDirtSlope.z, 0.0, 1.0) * (1.0 - gWRock);
  }
  if (uLayers > 3.5) {
    gWMoss = smoothstep(0.4, 0.75, gN0.b * 0.5 + gN1.r * 0.5) * (1.0 - gWRock) * (1.0 - gWDirt) * 0.3 * (1.0 - 0.7 * gFar);
  }
  gWGrass = max(0.0, 1.0 - gWRock - gWDirt - gWMoss);

  // albedo: detail-only samples (the texture's own large-scale tone is divided out so it cannot tile visibly),
  // re-coloured by world-space noise at several scales
  vec3 grassNear = flattenTex(uGrass, wuv / 3.1, uAvgGrass, 4.0);
  vec3 grassMid = flattenTex(uGrass, wuv / 11.3 + vec2(0.37, 0.11), uAvgGrass, 4.0);
  vec3 cGrass = mix(grassNear, grassMid, 0.35 + 0.5 * gFar);
  cGrass *= xrGrassMacro(gN0, gN1, gN2, gN3, uTint);
  vec3 cRock = flattenTex(uRock, wuv / 6.5, uAvgRock, 4.0) * (0.85 + 0.3 * gN2.g) * uRockTint;
  // mown stripes parallel to the track in the grass beside it (only on strip meshes: vEdge > 0)
  if (vEdge > 0.0) {
    float band = floor(vEdge / 5.5);
    float mow = mix(0.9, 1.1, mod(band, 2.0)) ;
    float k = smoothstep(26.0, 6.0, vEdge);
    cGrass *= mix(1.0, mow, k);
  }
  vec3 col = cGrass * gWGrass + cRock * gWRock;
  if (uLayers > 2.5) {
    vec3 cDirt = flattenTex(uDirt, wuv / 4.2, uAvgDirt, 4.0) * (0.85 + 0.3 * gN2.b);
    col += cDirt * gWDirt;
  }
  if (uLayers > 3.5) {
    vec3 cDry = flattenTex(uMoss, wuv / 4.6 + 0.19, uAvgDry, 4.0) * mix(0.9, 1.1, gN1.b);
    col += cDry * gWMoss;
  }
  if (uCanopy.x > 0.0) {
    // far hillsides read as forest: a dark, clumpy canopy colour fades in with distance (real trees only exist near the road)
    // uCanopy.w = 0: forest everywhere (mountains); 1: patches of forest in meadow (noise mask)
    float forestMask = mix(1.0, smoothstep(0.42, 0.7, gN0.g * 0.55 + gN1.b * 0.45), uCanopy.w);
    float cw = uCanopy.x * smoothstep(uCanopy.y, uCanopy.z, camDist) * (1.0 - gWRock * 0.85) * forestMask;
    vec3 cCan = uCanopyCol * (0.8 + 0.4 * gN1.g) * (0.9 + 0.2 * gN2.r) * (0.9 + 0.2 * gN0.r) * mix(vec3(0.88, 1.0, 0.82), vec3(1.12, 1.0, 1.0), gN0.g);
    // tree-clump speckle, only visible from afar (up close the real trees and ground detail take over)
    cCan *= mix(1.0, 0.55 + 0.9 * mix(gN4.r, gN5.g, 0.5), smoothstep(150.0, 650.0, camDist));
    col = mix(col, cCan, cw);
  }
#ifdef XR_BOARD
  // The chessboard country (TerrainParams.board): the meadow is sown in squares, white clover and crimson clover turn about, with
  // a headland of plain grass along every line of the board (where the hedges and the brooks run). From a car a field is leaves
  // and flower heads; from a hill it is one colour, and the land is a board. The drills run across the white squares and along the
  // red ones. The mown verge beside the road stays a verge, and rock, earth and gravel stay what they are.
  {
    vec2 bp = vec2(dot(vWPos.xz, uBoard.xy) - uBoardS.y, dot(vWPos.xz, uBoard.zw) - uBoardS.z) / uBoardS.x;
    vec2 cell = floor(bp);
    vec2 bf = fract(bp);
    float white = 1.0 - mod(cell.x + cell.y, 2.0);
    vec2 be = min(bf, 1.0 - bf) * uBoardS.x;
    float px = fwidth(bp.x) * uBoardS.x + fwidth(bp.y) * uBoardS.x;
    float field = smoothstep(2.6, 5.2 + px, min(be.x, be.y) + 1.6 * (gN3.r - 0.5));
    if (vEdge > 0.0) field *= smoothstep(4.0, 11.0, vEdge);
    field *= gWGrass + gWMoss;
    // the heads: specks a few centimetres across, near; their share of the field's colour, far
    // (the meadow texture's own grain says where a head stands; its contrast goes with the distance, so that where the heads are
    // too small to draw the field is their mean)
    float head = dot(grassNear, vec3(1.0)) / dot(uAvgGrass, vec3(1.0)) - 1.0 + 0.5 * (gN5.r - 0.5);
    float near = 1.0 - smoothstep(6.0, 38.0, camDist);
    float share = mix(0.74, 0.5, white);
    float heads = clamp(head * 3.2 * near + share, 0.0, 1.0);
    vec3 cHead = mix(vec3(0.27, 0.012, 0.032), vec3(0.62, 0.64, 0.52), white);
    vec3 cLeaf = cGrass * mix(vec3(0.72, 0.8, 0.7), vec3(1.0, 1.08, 0.95), white);
    vec3 cCrop = mix(cLeaf, cHead, heads) * (0.9 + 0.2 * gN1.g) * (0.94 + 0.12 * gN2.b);
    // the drills, six metres apart, as far as they can be told apart
    float drill = mix(bp.x, bp.y, white) * uBoardS.x / 6.0;
    cCrop *= 1.0 + 0.07 * (smoothstep(0.42, 0.5, abs(fract(drill) - 0.5)) - 0.16) * (1.0 - smoothstep(60.0, 260.0, camDist));
    col = mix(col, cCrop, field);
  }
#endif
#ifdef XR_WOOD
  // under an old wood (the groves of SceneryDef.giants: x, z and radius) no meadow grows: the ground is centuries of fallen bark
  // and needles, red-brown and dark, with a little green where the light gets in. The mown verge beside the road stays a verge.
  {
    float wood = 0.0;
    for (int i = 0; i < 8; i++) {
      vec3 g = uWood[i];
      wood = max(wood, 1.0 - smoothstep(g.z - 42.0, g.z + 6.0, distance(vWPos.xz, g.xy) + 26.0 * (gN1.g - 0.5)));
    }
    if (vEdge > 0.0) wood *= smoothstep(5.0, 15.0, vEdge);
    wood *= (0.72 + 0.28 * smoothstep(0.3, 0.6, gN2.r * 0.6 + gN3.b * 0.4)) * (1.0 - gWRock);
    vec3 cFloor = flattenTex(uDirt, wuv / 4.2, uAvgDirt, 4.0) * uWoodTint * (0.8 + 0.4 * gN2.b) * (0.86 + 0.28 * gN3.r);
    col = mix(col, cFloor, wood);
    gWGrass *= 1.0 - wood;
    gWMoss *= 1.0 - wood;
    gWDirt = max(gWDirt, wood);
  }
#endif
#ifdef XR_SHORE
  // an island: sand from the bed of the sea to a little above the wash (how far above wanders), and in the run-offs that are beach.
  // Pale and dry up the beach, darker where the sea wets it; the rock of a cliff stays rock.
  {
    float hs = vWPos.y - uShore.x;
    float top = uShore.y * (0.55 + 0.9 * gN1.r) + 0.5 * (gN3.g - 0.5);
    float sandW = max(1.0 - smoothstep(top * 0.5, top, hs), smoothstep(0.35, 0.8, vSurf)) * (1.0 - gWRock);
    vec3 cSand = vec3(0.6, 0.52, 0.375) * (0.9 + 0.2 * gN2.r) * (0.93 + 0.14 * gN3.r) * (0.95 + 0.1 * gN5.g);
    cSand *= mix(0.6, 1.0, smoothstep(0.02, 0.55, hs));
    col = mix(col, cSand, sandW);
    gWGrass *= 1.0 - sandW;
    gWMoss *= 1.0 - sandW;
    gWDirt = max(gWDirt * (1.0 - sandW), 0.0);
    gShore = sandW;
  }
#endif
#ifdef XR_MESA
  // Canyon country: no meadow anywhere. Sand on the flats, bare slickrock where the ground swells, and on every wall sandstone in
  // its beds: level bands of cream, salmon, red and maroon, the same bed at the same height on every wall of the land, with the
  // dark streaks that water leaves down a cliff. A steep face is mapped from the side (the map from above is stretched there).
  {
${MESA_WALL_GLSL}    // sand: fine, red, rippled by the wind; paler where it is loose (the run-offs that are sand), darker where it is packed (a verge of dirt)
    vec3 cSand = vec3(0.6, 0.31, 0.165) * (0.86 + 0.28 * gN2.r) * (0.93 + 0.14 * gN3.r) * (0.95 + 0.1 * gN5.g);
    cSand = mix(cSand, cSand * vec3(1.16, 1.14, 1.1), smoothstep(0.35, 0.8, vSurf) * (1.0 - smoothstep(0.8, 1.0, vSurf)));
    cSand = mix(cSand, cSand * vec3(0.8, 0.76, 0.74), smoothstep(0.8, 1.0, vSurf));
    // where the rock comes through the sand: on the swells of the plateau, and wherever the ground tilts at all
    // (the noise is read where a finer one pushes it: a lattice shows until it is warped)
    vec4 wA = texture2D(uNoise, wuv * 0.0021 + (gN2.rg - 0.5) * 0.05 + (gN3.ba - 0.5) * 0.012);
    vec4 wB = texture2D(uNoise, ruv * 0.0083 + (gN3.rg - 0.5) * 0.04 + 0.5);
    float bare = clamp(smoothstep(0.42, 0.66, wA.r * 0.6 + wB.a * 0.4) * (1.0 - 0.6 * smoothstep(0.3, 0.9, vSurf)) + smoothstep(0.05, 0.2, slope), 0.0, 1.0);
${MESA_SLICK_GLSL}    vec3 cFlat = mix(cSand, cSlick, bare);
    col = mix(cFlat, cWall, steep);
    gWRock = max(steep, bare);
    gWDirt = 1.0 - gWRock;
    gWGrass = 0.0;
    gWMoss = 0.0;
  }
#endif
#ifdef XR_URBAN
#ifdef XR_CITY_NEON
  // a megacity: no meadow anywhere. Asphalt between the towers, slabs of concrete paving at their feet, and after dark the light of
  // their shop fronts lying on it
  {
    vec3 cAsph = vec3(0.036, 0.037, 0.04) * (0.75 + 0.5 * gN2.r) * (0.85 + 0.3 * gN3.g);
    // patches of newer and older surface, a seam here and there
    cAsph *= mix(0.8, 1.15, smoothstep(0.4, 0.6, gN1.r));
    vec2 sl = wuv / 3.2;
    vec2 sf = abs(fract(sl) - 0.5);
    float sw = max(fwidth(sl.x), fwidth(sl.y));
    float joint = smoothstep(0.5 - 0.012 - sw, 0.5 - 0.004, max(sf.x, sf.y));
    float slabTone = 0.85 + 0.3 * fract(sin(dot(floor(sl), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 cPave = vec3(0.075, 0.075, 0.078) * slabTone * (0.85 + 0.3 * gN3.r) * (1.0 - 0.45 * joint * (1.0 - smoothstep(0.1, 0.4, sw)));
    float pave = smoothstep(0.45, 0.8, vUrban + 0.25 * (gN2.g - 0.5));
    col = mix(cAsph, cPave, pave);
    gWGrass = 0.0;
    gWRock = 0.0;
    gWDirt = 1.0;
    gWMoss = 0.0;
    gCityGlow = mix(vec3(0.03, 0.42, 0.34), vec3(0.5, 0.05, 0.2), smoothstep(0.35, 0.65, gN1.g)) * (0.4 + 0.6 * gN2.b) * smoothstep(0.45, 1.0, vUrban) * uCityNight * col * 0.5;
  }
#else
  // a built-up area: packed earth, paving and yards instead of meadow
  if (vUrban > 0.001) {
    vec3 cUrban = vec3(0.34, 0.31, 0.27) * (0.8 + 0.4 * gN2.r) * (0.9 + 0.2 * gN3.g);
    col = mix(col, cUrban, vUrban * 0.9);
    gWGrass *= 1.0 - vUrban * 0.5;
  }
#endif
#endif
  // wet ground is darker: grass a little, bare earth and rock a lot
#ifdef XR_SHORE
  col *= mix(1.0, 0.74 * gWGrass + 0.6 * gWRock + 0.5 * gWDirt + 0.68 * gWMoss + 0.66 * gShore, uWet);
#else
  col *= mix(1.0, 0.74 * gWGrass + 0.6 * gWRock + 0.5 * gWDirt + 0.68 * gWMoss, uWet);
#endif
  diffuseColor.rgb *= col;
`;

const FRAG_NORMAL = /* glsl */ `
#if defined( USE_NORMALMAP_TANGENTSPACE )
  vec3 nG = unpackN(texture2D(uGrassN, wuv / 3.1), 1.0) - unpackN(textureLod(uGrassN, wuv / 3.1, 4.0), 1.0);
  vec3 nR = unpackN(texture2D(uRockN, wuv / 6.5), 1.2) - unpackN(textureLod(uRockN, wuv / 6.5, 4.0), 1.2) * 0.6;
  vec2 nxy = nG.xy * gWGrass * (1.0 - 0.7 * gFar) + nR.xy * gWRock;
  if (uLayers > 2.5) nxy += (unpackN(texture2D(uDirtN, wuv / 4.2), 1.0).xy - unpackN(textureLod(uDirtN, wuv / 4.2, 4.0), 1.0).xy) * gWDirt;
  vec3 mapN = normalize(vec3(nxy, 1.0));
  normal = normalize( tbn * mapN );
#ifdef XR_MESA
  // The beds of a cliff stand out of it by their hardness: every hard one is a ledge, lit on top and dark beneath under a light that
  // falls straight down. The face's normal is tipped up and down by the slope of the beds' own profile (the thin beds, and a little
  // of the thick ones), where the face is steep.
  {
    float thin = texture2D(uNoise, vec2(0.127, (gMesaBedY + 0.28) * 0.21)).b - texture2D(uNoise, vec2(0.127, (gMesaBedY - 0.28) * 0.21)).b;
    float thick = texture2D(uNoise, vec2(0.713, (gMesaBedY + 1.1) * 0.043)).g - texture2D(uNoise, vec2(0.713, (gMesaBedY - 1.1) * 0.043)).g;
    vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    normal = normalize(normal - upV * ((thin * 1.3 + thick * 1.1) * gMesaSteep * (1.0 - 0.6 * gFar)));
  }
#endif
#endif
`;

/** Multiplier on the meadow texture's average colour (turns the moss-field texture into grass). */
export function grassTint(ctx: Ctx): THREE.Vector3 {
  const t = LOOKS[ctx.rt.info.id]?.tint ?? DEFAULT_LOOK.tint;
  return new THREE.Vector3(...t);
}

/** Per-track ground look: rock and dirt slope ranges, rock tint and the far-hillside canopy (strength, fade-in start/end, forest mask). */
interface TerrainLook {
  tint: [number, number, number];
  rockRange: [number, number];
  dirtSlope: [number, number, number];
  rockTint: [number, number, number];
  canopy: [number, number, number, number];
  canopyCol: [number, number, number];
}

/** Lowland meadows with patches of forest on the far hills. */
const DEFAULT_LOOK: TerrainLook = {
  tint: [1.0, 1.62, 2.5],
  rockRange: [0.2, 0.4],
  dirtSlope: [0.16, 0.26, 0.45],
  rockTint: [1, 1, 1],
  canopy: [0.8, 260, 1100, 1],
  canopyCol: [0.05, 0.095, 0.035],
};

const LOOKS: Record<string, TerrainLook> = {
  // mountains: rock only where it is really steep (and dark); far hillsides take a forest-canopy colour
  kuroyama: {
    tint: [0.9, 1.35, 2.2],
    rockRange: [0.34, 0.68],
    dirtSlope: [0.36, 0.72, 0.3],
    rockTint: [0.62, 0.66, 0.6],
    canopy: [0.92, 90, 650, 0],
    canopyCol: [0.05, 0.085, 0.05],
  },
  // a Mediterranean hillside: sun-dried scrub and pale ground, little rock; the far hills are olive and pine, lighter than a forest
  portovela: {
    tint: [1.5, 1.55, 1.25],
    rockRange: [0.3, 0.6],
    dirtSlope: [0.2, 0.5, 0.5],
    rockTint: [1.1, 1.0, 0.85],
    canopy: [0.55, 300, 1400, 1],
    canopyCol: [0.075, 0.095, 0.045],
  },
  // deep forest: the far hills are almost all canopy (a little broken up), darker and bluer than the meadow tracks
  brennwald: {
    tint: [0.95, 1.45, 2.3],
    rockRange: [0.3, 0.6],
    dirtSlope: [0.3, 0.6, 0.35],
    rockTint: [0.8, 0.8, 0.76],
    canopy: [0.9, 140, 800, 0.15],
    canopyCol: [0.045, 0.08, 0.04],
  },
  // canyon country: rock wherever the ground tilts, and no forest on any far hill (the ground's own colours are XR_MESA's)
  // downland sown in squares (XR_BOARD paints the crops): no forest on any far hill, the board runs to the horizon
  alice: {
    tint: [1.0, 1.62, 2.5],
    rockRange: [0.2, 0.4],
    dirtSlope: [0.16, 0.26, 0.45],
    rockTint: [1, 1, 1],
    canopy: [0, 260, 1100, 1],
    canopyCol: [0.05, 0.095, 0.035],
  },
  solstice: {
    tint: [1.3, 1.2, 0.8],
    rockRange: [0.3, 0.62],
    dirtSlope: [0.3, 0.6, 0.3],
    rockTint: [1.25, 0.78, 0.55],
    canopy: [0, 300, 1400, 1],
    canopyCol: [0.05, 0.1, 0.04],
  },
  // an atoll: lush ground, pale rock wherever it is steep (the shoulders of a causeway, a cliff over the sea), a little forest on the far land
  halcyon: {
    tint: [1.05, 1.7, 2.2],
    rockRange: [0.07, 0.19],
    dirtSlope: [0.3, 0.6, 0.3],
    rockTint: [1.12, 1.06, 0.96],
    canopy: [0.6, 300, 1400, 1],
    canopyCol: [0.05, 0.1, 0.04],
  },
};

export function makeTerrainMaterial(ctx: Ctx): THREE.MeshStandardMaterial {
  const t = ctx.tex;
  const dummyN = t.moss.nor.clone();
  dummyN.needsUpdate = true;
  ctx.disposables.push(dummyN);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    normalMap: dummyN,
    roughness: 0.93,
    metalness: 0,
    envMapIntensity: 0.7,
  });
  mat.name = 'terrain';
  const look = LOOKS[ctx.rt.info.id] ?? DEFAULT_LOOK;
  const tint = grassTint(ctx);
  const rockRange = new THREE.Vector2(...look.rockRange);
  const dirtSlope = new THREE.Vector3(...look.dirtSlope);
  const rockTint = new THREE.Vector3(...look.rockTint);
  const canopy = new THREE.Vector4(...look.canopy);
  const canopyCol = new THREE.Vector3(...look.canopyCol);
  const neon = ctx.rt.def.scenery?.city?.style === 'neon';
  const shore = ctx.rt.def.terrain.ocean;
  const groves = ctx.rt.def.scenery?.giants?.wood?.groves ?? ctx.rt.def.scenery?.twine?.floor;
  const mesa = !!ctx.rt.def.terrain.canyon;
  const board = ctx.rt.def.terrain.board;
  const uCityNight = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrass = { value: t.moss.diff }; // lush meadow is the base layer
    shader.uniforms.uGrassN = { value: t.moss.nor };
    shader.uniforms.uMoss = { value: t.grass.diff }; // drier, browner grass patches
    shader.uniforms.uDirt = { value: t.dirt.diff };
    shader.uniforms.uDirtN = { value: t.dirt.nor };
    shader.uniforms.uRock = { value: t.rock.diff };
    shader.uniforms.uRockN = { value: t.rock.nor };
    shader.uniforms.uNoise = { value: t.noise };
    shader.uniforms.uLayers = { value: ctx.q.splatLayers };
    shader.uniforms.uTint = { value: tint };
    shader.uniforms.uRockRange = { value: rockRange };
    shader.uniforms.uDirtSlope = { value: dirtSlope };
    shader.uniforms.uRockTint = { value: rockTint };
    shader.uniforms.uCanopy = { value: canopy };
    shader.uniforms.uCanopyCol = { value: canopyCol };
    shader.uniforms.uAvgGrass = { value: t.moss.avg.clone() };
    shader.uniforms.uAvgDry = { value: t.grass.avg.clone() };
    shader.uniforms.uAvgDirt = { value: t.dirt.avg.clone() };
    shader.uniforms.uAvgRock = { value: t.rock.avg.clone() };
    shader.uniforms.uWet = ctx.wet.uWet;
    if (shore) shader.uniforms.uShore = { value: new THREE.Vector2(shore.level, 1.9) };
    // (bark and needles, red-brown; under the broad leaves of the Twine, moss and leaf mould)
    if (groves) shader.uniforms.uWoodTint = { value: ctx.rt.def.scenery?.twine ? new THREE.Vector3(0.36, 0.42, 0.2) : new THREE.Vector3(0.78, 0.5, 0.36) };
    if (board) {
      shader.uniforms.uBoard = { value: new THREE.Vector4(board.ux, board.uz, board.vx, board.vz) };
      shader.uniforms.uBoardS = { value: new THREE.Vector3(board.square, board.u0, board.v0) };
    }
    if (groves) shader.uniforms.uWood = { value: Array.from({ length: 8 }, (_, i) => (groves[i] ? new THREE.Vector3(groves[i].x, groves[i].z, groves[i].r * Math.sqrt(groves[i].density ?? 1)) : new THREE.Vector3(1e7, 1e7, -100))) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_DECL)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNormal = normalize(mat3(modelMatrix) * objectNormal); vSurf = aSurf; vEdge = aEdge;\n#ifdef XR_URBAN\n vUrban = aUrban;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_DECL + GRASS_MACRO_GLSL)
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.8, gWRock) * (1.0 - 0.16 * uWet);')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL);
    if (neon) {
      shader.uniforms.uCityNight = uCityNight;
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += gCityGlow;');
    }
  };
  // a city's ground carries a built-up measure per vertex (see city.ts); the other circuits do not pay for it
  if (ctx.rt.def.scenery?.city) mat.defines = { ...(mat.defines ?? {}), XR_URBAN: '' };
  // a megacity's ground is asphalt and paving from end to end (megacity.ts), lit by its shop fronts after dark
  if (neon) {
    mat.defines = { ...(mat.defines ?? {}), XR_CITY_NEON: '' };
    ctx.envListeners.push((env) => {
      uCityNight.value = Math.min(1, Math.max(0, (env.darkness - 0.12) / 0.3));
    });
  }
  // an island's ground is sand at the sea's edge and under it; the other circuits do not pay for it
  if (shore) mat.defines = { ...(mat.defines ?? {}), XR_SHORE: '' };
  // the ground under an old wood is the wood's
  if (groves) mat.defines = { ...(mat.defines ?? {}), XR_WOOD: '' };
  // canyon country is rock and sand from end to end
  if (mesa) mat.defines = { ...(mat.defines ?? {}), XR_MESA: '' };
  // a chessboard country's meadow is sown in squares
  if (board) mat.defines = { ...(mat.defines ?? {}), XR_BOARD: '' };
  mat.customProgramCacheKey = () => 'terrain-splat-v12-' + ctx.q.splatLayers + (neon ? '-neon' : '') + (shore ? '-shore' : '') + (groves ? '-wood' : '') + (mesa ? '-mesa' : '') + (board ? '-board' : '');
  mat.userData.wetShader = true;
  return mat;
}
