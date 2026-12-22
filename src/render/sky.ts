/**
 * Sky dome (owner: render): the mesh, material and uniform plumbing around skyShader.ts.
 */
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LessEqualDepth,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RGBAFormat,
  RepeatWrapping,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { LUT_E0, type SkyModel } from './atmosphere';
import type { EnvSolution } from './environment';
import { makeCloudNoise } from './noise';
import { shadeSunPhase, SOLAR } from './orbital';
import { skyFragmentShader, skyVertexShader } from './skyShader';

/**
 * Angular radius of the drawn sun disc (rad). The real sun is 0.0047 (0.53 degrees across); a larger one reads better on a monitor.
 * The sun visibility map (sunVisibility.ts) uses the same radius, so that the light on the ground fades as the disc one sees sinks
 * behind a ridge: the sun that is half hidden in the sky is half a sun on the road.
 */
export const SUN_ANGULAR_RADIUS = 0.0135;

export class SkyDome {
  readonly mesh: Mesh;
  readonly envMesh: Mesh;
  readonly material: ShaderMaterial;
  /** The same shader compiled with the sky of an orbital ring (orbitalShader.ts): the two meshes wear it on a circuit inside one. */
  readonly orbitalMaterial: ShaderMaterial;
  /** And with the sky of a great ring (archShader.ts): the ordinary sky, and the arch of the ring across it. */
  readonly archMaterial: ShaderMaterial;
  /** And with the sky of a ring that goes round its star: the arch in stripes of day and night, the shades, the walls of the band. */
  readonly shadeMaterial: ShaderMaterial;
  /** And with the night of a place far outside the galaxy: no star, no moon, and the galaxy (`EnvironmentSettings.home`). */
  readonly homeMaterial: ShaderMaterial;
  private lutTexture: DataTexture | null = null;
  /** The sky model the LUT texture was made from: a solution made of the same model (a blend) keeps the texture. */
  private lutModel: SkyModel | null = null;
  /** The LUT textures of a turning day's hours, by model: made once (`warmLut`, behind the loading screen) and kept until the next day. */
  private readonly dayLuts = new Map<SkyModel, DataTexture>();
  private readonly noiseTexture: DataTexture;
  private time = 0;

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

    const noise = makeCloudNoise(256);
    this.noiseTexture = new DataTexture(noise, 256, 256, RGBAFormat, UnsignedByteType);
    this.noiseTexture.wrapS = RepeatWrapping;
    this.noiseTexture.wrapT = RepeatWrapping;
    this.noiseTexture.magFilter = LinearFilter;
    this.noiseTexture.minFilter = LinearMipmapLinearFilter;
    this.noiseTexture.generateMipmaps = true;
    this.noiseTexture.anisotropy = 4;
    this.noiseTexture.needsUpdate = true;
    this.noiseTexture.name = 'xr.cloudNoise';

    this.material = new ShaderMaterial({
      name: 'xr.sky',
      uniforms: {
        uLut: { value: null },
        uNoise: { value: this.noiseTexture },
        uSunDir: { value: new Vector3(0, 1, 0) },
        uSunAz: { value: new Vector2(1, 0) },
        uLutE0: { value: LUT_E0 },
        uSkyScale: { value: 1 },
        uSunRadiance: { value: new Vector3() },
        uSunRadius: { value: Math.sin(SUN_ANGULAR_RADIUS) },
        uGround: { value: new Vector3(0.05, 0.05, 0.04) },
        uOvercast: { value: 0 },
        uShowSun: { value: 1 },
        uCloudLight: { value: new Vector3() },
        uCloudAmb: { value: new Vector3() },
        uHaze: { value: new Vector3() },
        uCoverage: { value: 0.3 },
        uSoft: { value: 0.1 },
        uCloudDark: { value: 0.4 },
        uCirrus: { value: 0.5 },
        uTime: { value: 0 },
        uWind: { value: new Vector2(0.0042, 0.0016) },
        uStars: { value: 0 },
        uMoonDir: { value: new Vector3(0, 1, 0) },
        uMoonVis: { value: 0 },
        uTrueSunDir: { value: new Vector3(0, -1, 0) },
        uMoonLight: { value: new Vector3() },
        uQuality: { value: 1 },
        uDeck: { value: 0 },
        uDeckDark: { value: 0 },
        uScud: { value: 0 },
        uDeckLo: { value: new Vector3() },
        uDeckHi: { value: new Vector3() },
        uGlow: { value: new Vector3() },
        uFlash: { value: 0 },
        uFlashAdd: { value: new Vector3() },
        uFlashDir: { value: new Vector2(0, 1) },
        uFogTab: { value: Array.from({ length: 8 }, () => new Vector3()) },
        uAurora: { value: 0 },
        uCity: { value: new Vector3() },
        uHome: { value: new Vector4(0, 1, 0, 0) },
        uHomeShape: { value: new Vector3(0.14, 1, 0) },
        uRing: { value: new Vector4(22400, 0, 0, 2600) },
        uRims: { value: new Vector2(-3000, 3000) },
        uSkyRot: { value: new Vector2(1, 0) },
        uPlanet: { value: new Vector4(1, 0, 0, 0) },
        uPlanetPole: { value: new Vector3(0, 1, 0) },
        uLandSun: { value: new Vector3() },
        uLandAmb: { value: new Vector3() },
        uLandLights: { value: 0 },
        uStructure: { value: new Vector3() },
        uFogDens: { value: 0 },
        uLocalLight: { value: new Vector3() },
        uLocalAmb: { value: new Vector3() },
        uShade: { value: new Vector4(90, 0.3, 9, 1e9) },
        uShadeBand: { value: new Vector4(0, 1e6, 16, 0) },
        uFilmE: { value: new Vector4(1, 1, 1, 1) },
        uFilmM: { value: new Vector4(1, 1, 1, 1) },
        uFilmDepth: { value: new Vector2(1, 1) },
        uFilmDeepE: { value: new Vector3(1, 1, 1) },
        uFilmDeepM: { value: new Vector3(1, 1, 1) },
        uSunFilter: { value: new Vector3(1, 1, 1) },
        uLutB: { value: null },
        uSkyScaleB: { value: 1 },
        uLutMix: { value: 0 },
      },
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      depthWrite: false,
      depthTest: true,
      depthFunc: LessEqualDepth,
      toneMapped: false,
      fog: false,
    });

    // (it shares the uniform table; the extra uniforms are simply not in the ordinary program)
    this.orbitalMaterial = new ShaderMaterial({
      name: 'xr.sky.orbital',
      uniforms: this.material.uniforms,
      defines: { XR_ORBITAL: '' },
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      depthWrite: false,
      depthTest: true,
      depthFunc: LessEqualDepth,
      toneMapped: false,
      fog: false,
    });

    this.archMaterial = new ShaderMaterial({
      name: 'xr.sky.arch',
      uniforms: this.material.uniforms,
      defines: { XR_ARCH: '' },
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      depthWrite: false,
      depthTest: true,
      depthFunc: LessEqualDepth,
      toneMapped: false,
      fog: false,
    });

    this.shadeMaterial = new ShaderMaterial({
      name: 'xr.sky.shades',
      uniforms: this.material.uniforms,
      defines: { XR_ARCH: '', XR_SHADES: '' },
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      depthWrite: false,
      depthTest: true,
      depthFunc: LessEqualDepth,
      toneMapped: false,
      fog: false,
    });

    this.homeMaterial = new ShaderMaterial({
      name: 'xr.sky.home',
      uniforms: this.material.uniforms,
      defines: { XR_HOME: '' },
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      depthWrite: false,
      depthTest: true,
      depthFunc: LessEqualDepth,
      toneMapped: false,
      fog: false,
    });

    this.mesh = new Mesh(geometry, this.material);
    this.mesh.name = 'xr.sky';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 100000;
    // Second mesh sharing everything, used for the PMREM capture scene.
    this.envMesh = new Mesh(geometry, this.material);
    this.envMesh.frustumCulled = false;
    this.envMesh.matrixAutoUpdate = false;
  }

  setQuality(high: boolean): void {
    this.material.uniforms.uQuality.value = high ? 1 : 0;
  }

  /** Storm lightning: 0..1 brightening of the cloud deck, the radiance it adds, and the direction of the strike. */
  setFlash(v: number, addR = 0, addG = 0, addB = 0, dirX = 0, dirZ = 1): void {
    const u = this.material.uniforms;
    u.uFlash.value = v;
    (u.uFlashAdd.value as Vector3).set(addR, addG, addB);
    (u.uFlashDir.value as Vector2).set(dirX, dirZ);
  }

  setShowSun(on: boolean): void {
    this.material.uniforms.uShowSun.value = on ? 1 : 0;
  }

  private static lutOf(m: SkyModel): DataTexture {
    const half = new Uint16Array(m.lut.length);
    for (let i = 0; i < m.lut.length; i++) half[i] = DataUtils.toHalfFloat(Math.min(m.lut[i], 65000));
    const tex = new DataTexture(half, m.width, m.height, RGBAFormat, HalfFloatType);
    tex.magFilter = LinearFilter;
    tex.minFilter = LinearFilter;
    tex.wrapS = ClampToEdgeWrapping;
    tex.wrapT = ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    tex.name = 'xr.skyLut';
    return tex;
  }

  /** The hours of a turning day: their LUT textures are made now (replacing the last day's), so that none is made while the day turns. */
  warmDay(models: readonly SkyModel[]): void {
    const keep = new Set(models);
    for (const [m, t] of this.dayLuts) {
      if (!keep.has(m)) {
        t.dispose();
        this.dayLuts.delete(m);
      }
    }
    for (const m of models) if (!this.dayLuts.has(m)) this.dayLuts.set(m, SkyDome.lutOf(m));
  }

  apply(sol: EnvSolution): void {
    const u = this.material.uniforms;
    // LUT -> half float texture (only when the sky model is a new one: every frame of a changing weather applies a blend of two
    // solutions that share the dry one's model; the hours of a turning day have theirs ready)
    const m = sol.model;
    const dayTex = this.dayLuts.get(m);
    if (dayTex) {
      u.uLut.value = dayTex;
      this.lutModel = null;
    } else if (m !== this.lutModel) {
      const tex = SkyDome.lutOf(m);
      this.lutTexture?.dispose();
      this.lutTexture = tex;
      this.lutModel = m;
      u.uLut.value = tex;
    } else u.uLut.value = this.lutTexture;
    const lb = sol.lutB;
    const texB = lb ? this.dayLuts.get(lb.model) : undefined;
    u.uLutB.value = texB ?? u.uLut.value;
    u.uLutMix.value = lb && texB ? lb.mix : 0;

    const sd = sol.sunDir;
    (u.uSunDir.value as Vector3).set(sd[0], sd[1], sd[2]);
    (u.uSunAz.value as Vector2).set(sol.skyAz[0], sol.skyAz[1]);
    // a circuit inside an orbital ring wears the ring's sky
    const ob = sol.orbital;
    // (and one far outside the galaxy has a night with nothing in it but the galaxy)
    const hm = ob ? undefined : sol.settings.home;
    const mat = ob ? (ob.ring.shades ? this.shadeMaterial : ob.ring.great ? this.archMaterial : this.orbitalMaterial) : hm ? this.homeMaterial : this.material;
    if (hm) {
      const el = (hm.elDeg * Math.PI) / 180;
      const az = (hm.azDeg * Math.PI) / 180;
      (u.uHome.value as Vector4).set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az), sol.home);
      (u.uHomeShape.value as Vector3).set((hm.spanDeg * Math.PI) / 360, hm.winding, 0.6);
    }
    this.mesh.material = mat;
    this.envMesh.material = mat;
    if (ob) {
      (u.uRing.value as Vector4).set(ob.ring.radius, ob.ring.y, ob.ring.z, ob.ring.canopy);
      (u.uRims.value as Vector2).set(ob.ring.rims[0], ob.ring.rims[1]);
      (u.uSkyRot.value as Vector2).set(ob.rot[0], ob.rot[1]);
      (u.uPlanet.value as Vector4).set(ob.planet[0], ob.planet[1], ob.planet[2], ob.planetLum);
      (u.uPlanetPole.value as Vector3).set(ob.pole[0], ob.pole[1], ob.pole[2]);
      (u.uLandSun.value as Vector3).set(ob.landSun[0], ob.landSun[1], ob.landSun[2]);
      (u.uLandAmb.value as Vector3).set(ob.landAmb[0], ob.landAmb[1], ob.landAmb[2]);
      u.uLandLights.value = ob.lights;
      (u.uStructure.value as Vector3).set(ob.structure[0], ob.structure[1], ob.structure[2]);
      const sh = ob.ring.shades;
      if (sh && ob.sunFilter) {
        // (the shades are as wide across the band as hides the drawn sun, with a third to spare)
        const half = ob.ring.radius * (1 - sh.orbit) * Math.tan(1.3 * SOLAR.sunRadius);
        (u.uShade.value as Vector4).set(ob.phase, sh.orbit, sh.count, half);
        (u.uShadeBand.value as Vector4).set((ob.ring.rims[0] + ob.ring.rims[1]) / 2, sh.wall, shadeSunPhase(sh), 0);
        (u.uFilmE.value as Vector4).set(SOLAR.evening.tint[0], SOLAR.evening.tint[1], SOLAR.evening.tint[2], SOLAR.evening.width);
        (u.uFilmM.value as Vector4).set(SOLAR.morning.tint[0], SOLAR.morning.tint[1], SOLAR.morning.tint[2], SOLAR.morning.width);
        (u.uFilmDepth.value as Vector2).set(SOLAR.evening.depth, SOLAR.morning.depth);
        (u.uFilmDeepE.value as Vector3).set(SOLAR.evening.deep[0], SOLAR.evening.deep[1], SOLAR.evening.deep[2]);
        (u.uFilmDeepM.value as Vector3).set(SOLAR.morning.deep[0], SOLAR.morning.deep[1], SOLAR.morning.deep[2]);
        (u.uSunFilter.value as Vector3).set(ob.sunFilter[0], ob.sunFilter[1], ob.sunFilter[2]);
      }
      u.uFogDens.value = sol.fogDensity;
      const li = sol.lightIntensity / Math.PI;
      (u.uLocalLight.value as Vector3).set(sol.lightColor[0] * li, sol.lightColor[1] * li, sol.lightColor[2] * li);
      (u.uLocalAmb.value as Vector3).set(sol.skyAmbient[0], sol.skyAmbient[1], sol.skyAmbient[2]);
    }
    u.uSkyScale.value = sol.skyScale * (lb && texB ? lb.shareA : 1);
    u.uSkyScaleB.value = sol.skyScale * (lb && texB ? lb.shareB : 1);
    (u.uSunRadiance.value as Vector3).set(sol.sunRadiance[0], sol.sunRadiance[1], sol.sunRadiance[2]);
    (u.uGround.value as Vector3).set(sol.ground[0], sol.ground[1], sol.ground[2]);
    u.uOvercast.value = sol.weather.overcast;
    (u.uCloudLight.value as Vector3).set(sol.cloudLight[0], sol.cloudLight[1], sol.cloudLight[2]);
    (u.uCloudAmb.value as Vector3).set(sol.cloudAmbient[0], sol.cloudAmbient[1], sol.cloudAmbient[2]);
    (u.uHaze.value as Vector3).set(sol.haze[0], sol.haze[1], sol.haze[2]);
    u.uCoverage.value = sol.weather.coverage;
    u.uSoft.value = sol.weather.soft;
    u.uCloudDark.value = sol.weather.dark;
    u.uCirrus.value = sol.weather.cirrus;
    u.uStars.value = sol.stars;
    u.uAurora.value = sol.aurora;
    (u.uCity.value as Vector3).set(sol.city[0], sol.city[1], sol.city[2]);
    u.uMoonVis.value = sol.moonVis;
    u.uDeck.value = sol.deck;
    u.uDeckDark.value = sol.deckDark;
    u.uScud.value = sol.scud;
    (u.uDeckLo.value as Vector3).set(sol.deckLo[0], sol.deckLo[1], sol.deckLo[2]);
    (u.uDeckHi.value as Vector3).set(sol.deckHi[0], sol.deckHi[1], sol.deckHi[2]);
    (u.uGlow.value as Vector3).set(sol.glow[0], sol.glow[1], sol.glow[2]);
    for (let k = 0; k < 8; k++) (u.uFogTab.value as Vector3[])[k].set(sol.fogTable[k * 3], sol.fogTable[k * 3 + 1], sol.fogTable[k * 3 + 2]);
    (u.uMoonDir.value as Vector3).set(sd[0], sd[1], sd[2]);
    const ts = sol.trueSunDir;
    (u.uTrueSunDir.value as Vector3).set(ts[0], ts[1], ts[2]);
    (u.uMoonLight.value as Vector3).set(sol.moonLight[0] * sol.skyScale * 0.9, sol.moonLight[1] * sol.skyScale * 0.9, sol.moonLight[2] * sol.skyScale * 0.9);
  }

  /** Advance cloud drift. */
  update(dt: number): void {
    this.time += dt;
    this.material.uniforms.uTime.value = this.time;
  }

  setTime(t: number): void {
    this.time = t;
    this.material.uniforms.uTime.value = t;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.orbitalMaterial.dispose();
    this.archMaterial.dispose();
    this.shadeMaterial.dispose();
    this.homeMaterial.dispose();
    this.lutTexture?.dispose();
    for (const t of this.dayLuts.values()) t.dispose();
    this.dayLuts.clear();
    this.noiseTexture.dispose();
  }
}
