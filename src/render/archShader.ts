/**
 * The sky of a great ring (owner: render): the part of the sky dome's fragment shader that is compiled only for a circuit on an
 * Orbital (XR_ARCH; see orbital.ts for the world and skyShader.ts for where this is used).
 *
 * A great ring is millions of kilometres across: its floor is flat as far as the eye can tell, its air is a whole atmosphere, and
 * its sky is the ordinary one. What is not ordinary is the rest of the ring: a band of land and sea that leaves the horizon to the
 * north, goes up over the zenith 3.7 million kilometres away and comes down to the south, half of it in its day and half in its
 * night. It is beyond the air and in front of the stars, like a moon, and like a moon it is drawn here: a ray from the eye meets
 * the floor of the ring again (the eye is on that floor, so there is nothing to solve: t = 2 R dy / (dy^2 + dz^2)), and what it
 * meets is a world seen from space: ocean, shelf seas, land, weather, the line between day and night, the sun's glint on the sea,
 * the lights of the night side. Its own air lies over it as a veil, thicker where it is seen at a slant; ours reddens and dims it
 * toward the horizon, where it stands like a pillar a few degrees wide, and overhead it is a thread no wider than the moon.
 *
 * A dozen texture reads on a pixel of the arch, none anywhere else.
 *
 * A ring that goes round its star (XR_SHADES, with XR_ARCH; `OrbitalRing.shades`) is the same arch, lit another way. Its sun is at
 * the zenith of every place on it, so there is no line between day and night that the sun's height draws: a place is in its day
 * when it is not under a shade. The shades stand still round the star, on a circle inside the ring, and the arch is striped with
 * their shadows: a stripe of day and a stripe of night for each of them, a day's worth of land apiece, and at both ends of every
 * stripe of day the colour of the film the shades are edged with (rose where the day begins, amber where it ends). The shades
 * themselves are drawn where a ray meets their circle: a blade of foil over the sun at night and across its disc at dusk, and the
 * others in a line each side of the zenith, in front of the thread of the arch. And the band has walls at its edges, a thousand
 * kilometres high, to hold its air: the near one stands along the horizon like a range of mountains with a level top.
 */
export const archSkyChunk = /* glsl */ `
uniform vec4 uRing;        // radius of the floor (m); the rest is a habitat ring's
uniform vec2 uRims;        // world x of the two edges of the band
uniform vec3 uLandSun;     // sunlight on the ring's land: radiance per unit albedo at normal incidence
uniform vec3 uLandAmb;     // the light of its own sky
uniform float uLandLights; // the lights of its night side
#ifdef XR_SHADES
uniform vec4 uShade;       // the phase of the day here (degrees), the shades' circle (a share of the ring's radius), how many they are, their half-width across the band (m)
uniform vec4 uShadeBand;   // world x of the middle of the band (the star is over it), the height of the rim walls (m), the sun's radius in degrees of phase
uniform vec4 uFilmE;       // the film along a shade's evening edge: its colour at depth 1, and its width (degrees of phase)
uniform vec4 uFilmM;       // and along its morning edge
uniform vec2 uFilmDepth;   // how deep each is where it meets the foil
uniform vec3 uFilmDeepE;   // what the inner half of each goes over to: what it lets through beside the foil
uniform vec3 uFilmDeepM;

// What a shade lets through at a phase of the day (0 sunrise, 90 noon, 180 sunset): a is how far the phase is out from under the
// foil (degrees; negative under it). Nothing under the foil, the colour of the film beside it, everything in the open.
vec3 shadeFilmAt(float e, float a) {
  vec4 film = e < 0.0 ? uFilmE : uFilmM;
  float u = clamp(1.0 - a / film.w, 0.0, 1.0);
  float g = (e < 0.0 ? uFilmDepth.x : uFilmDepth.y) * pow(u, 1.5);
  return mix(pow(film.rgb, vec3(g)), e < 0.0 ? uFilmDeepE : uFilmDeepM, smoothstep(0.5, 1.0, u));
}
// through the edge of a shade, as a line of sight meets it: w is the width of a pixel there (degrees of phase)
vec3 shadeFilm(float ph, float w) {
  float e = mod(ph - 90.0, 360.0) - 180.0;
  float a = abs(e) - 90.0;
  return shadeFilmAt(e, max(a, 0.0)) * smoothstep(-w, w, a);
}
// the light on the land at that phase: the sun is a disc, and the edge of the foil takes a while to cross it
vec3 shadeLand(float ph) {
  float e = mod(ph - 90.0, 360.0) - 180.0;
  float a = abs(e) - 90.0;
  return shadeFilmAt(e, max(a, 0.0)) * smoothstep(-uShadeBand.z, uShadeBand.z, a);
}

// What the shades let through along a ray, of the sky beyond their circle (the ray meets the circle twice: on this side of the star
// and beyond it); near is the share that comes through the nearer one alone, which is the one the sun is behind.
vec3 shadesOver(vec3 d, out vec3 near) {
  near = vec3(1.0);
  float pix = length(fwidth(d));                            // a pixel of sky (radians)
  float f = uShade.y;
  float q = max(dot(d.yz, d.yz), 1e-9);
  float iq = inversesqrt(q);
  float uy = d.y * iq;
  float disc = uy * uy - (1.0 - f * f);
  if (d.y <= 0.0 || disc <= 0.0) return vec3(1.0);
  float sq = sqrt(disc);
  float px = pix * 57.2958 * uShade.z / f;                  // a pixel, in degrees of phase, for a shade as far as the star
  vec3 T = vec3(1.0);
  for (int k = 0; k < 2; k++) {
    float t = k == 0 ? uy - sq : uy + sq;                   // along the ray in the plane of the ring, in radii of the ring
    vec2 P = vec2(d.z, d.y) * (iq * t);
    float th = atan(P.x, 1.0 - P.y);                        // the angle round the star: 0 over our heads, north positive
    float x = cameraPosition.x + d.x * (t * iq) * uRing.x - uShadeBand.x;
    float wx = max(pix * t * iq * uRing.x, 1.0);
    float within = 1.0 - smoothstep(uShade.w - wx, uShade.w + wx, abs(x));
    vec3 through = mix(vec3(1.0), shadeFilm(uShade.x + degrees(th) * uShade.z, px * (k == 0 ? 1.0 - f : 1.0 + f) * 0.75), within);
    if (k == 0) near = through;
    T *= through;
  }
  return T;
}
#endif

const float ARCH_TWO_PI = 6.28318530718;

// rgb: the radiance of the arch as it reaches the eye through the air here; a: how much of what is behind it it hides
vec4 archOf(vec3 d) {
  float R = uRing.x;
  float q = max(dot(d.yz, d.yz), 1e-9);
  float dy = max(d.y, 0.0);
  float t = 2.0 * R * dy / q;                          // to where the ray meets the floor again
  float lx = cameraPosition.x + d.x * t;               // where across the band that is
  // the angle round the ring from here: 0 at our feet to the north, pi overhead, 2 pi at our feet to the south
  float turn = 2.0 * atan(dy, d.z);
  // A pixel of sky is some 4000 km of the ring's turn at any height (the turn runs at twice the angle), while across the band it is
  // a few hundred near the horizon and as many overhead: seen so slantwise, the weather of a world is hairlines, and drawn as it
  // is it would be a column of dashes. What the eye can have of it is its largest shapes: oceans, continents and the great cloud
  // masses, tens of thousands of kilometres long. So the land is drawn long (four times as far round the ring as across it: what
  // is then seen is about round), read from the texture at the pixel's longer side, and an octave says less and less as a pixel
  // comes to hold a whole feature of it (OCT): nothing finer than a few pixels is ever drawn.
  vec2 uv = vec2(turn / (ARCH_TWO_PI * 4.0), lx / (ARCH_TWO_PI * R));
  float fp = max(length(dFdx(uv)), length(dFdy(uv)));
  vec2 gx = vec2(fp, 0.0);
  vec2 gy = vec2(0.0, fp);
  float fw = max(abs(dFdx(lx)) + abs(dFdy(lx)), 1.0);
#ifdef XR_SHADES
  float pixW = length(fwidth(d));
#endif
  if (d.y < 0.006) return vec4(0.0);
  float cover = clamp((lx - uRims.x) / fw + 0.5, 0.0, 1.0) * clamp((uRims.y - lx) / fw + 0.5, 0.0, 1.0);
#ifdef XR_SHADES
  // The walls at the edges of the band: a ray that would come down beyond an edge has gone through the wall's plane on the way, and
  // meets the wall if it is no higher than the wall there. (The height over the floor is R less the distance from the axis: written
  // so that two numbers of a hundred million kilometres are never subtracted.)
  float slantW = 1.0 / max(d.y, 0.03);
  if (cover < 1.0 && abs(d.x) > 1e-7) {
    float rimX = d.x < 0.0 ? uRims.x : uRims.y;
    float tw = (rimX - cameraPosition.x) / d.x;
    float hw = tw * (2.0 * R * dy - q * tw) / (R + length(vec2(R - dy * tw, d.z * tw)));
    if (tw > 0.0 && hw > 0.0) {
      float fh = max(pixW * tw, 1.0);
      float wall = (1.0 - cover) * (1.0 - smoothstep(uShadeBand.y - fh, uShadeBand.y + fh, hw));
      if (wall > 0.0) {
        float zw = d.z * tw;
        float turnW = atan(zw, R - dy * tw);
        vec3 lightW = shadeLand(uShade.x + degrees(turnW) * uShade.z);
        // bare rock above the air, a face that leans back from the land: the sun rakes down it, and every rib of it has a shaded side
        vec2 wuv = vec2(turnW * R, hw) / 2.6e6;
        float gw = pixW * tw / 2.6e6;
        #define WALL(U) textureGrad(uNoise, U, vec2(gw, 0.0), vec2(0.0, gw))
        float ribs = WALL(vec2(wuv.x * 1.0, wuv.y * 0.16)).r * 0.6 + WALL(vec2(wuv.x * 3.1 + 0.4, wuv.y * 0.5)).a * 0.4 * (1.0 - smoothstep(0.02, 0.06, gw * 3.1));
        float strata = WALL(vec2(wuv.x * 0.07, wuv.y * 2.3)).g;
        #undef WALL
        // (pale rock in steps: the ledges of a wall a thousand kilometres high take the sun full on)
        vec3 rock = mix(vec3(0.42, 0.33, 0.27), vec3(0.62, 0.53, 0.45), strata) * (0.5 + 0.95 * ribs);
        vec3 wcol = rock * (uLandSun * lightW * 0.85 + uLandAmb * (0.3 + 0.7 * lightW));
        // the foot of it stands in the air of the land beyond the horizon
        float foot = 1.0 - smoothstep(2.0e4, 1.1e5, hw);
        wcol = mix(wcol, uLandSun * vec3(0.24, 0.37, 0.62) * lightW * 0.55, foot * 0.85);
        vec3 Tw = exp(-vec3(0.05, 0.085, 0.165) * slantW);
        return vec4(wcol * Tw * wall, wall * (1.0 - 0.6 * (1.0 - exp(-0.035 * slantW))));
      }
    }
  }
#endif
  if (cover <= 0.0) return vec4(0.0);

  #define ARCH(N, off) textureGrad(uNoise, uv * N + off, gx * N, gy * N)
  #define OCT(N) (1.0 - smoothstep(0.02, 0.06, fp * N))
  // (each octave is read where the coarser one pushes it: value noise on a lattice shows the lattice until it is warped; the
  // outlines come from the two fbm channels of the noise, R and A)
  vec4 a = ARCH(148.0, vec2(0.13, 0.71));                                   // oceans and continents
  vec4 b = ARCH(444.0, vec2(0.37, 0.19) + (a.ra - 0.5) * 0.6);
  float kb = OCT(444.0);
  float lh = a.r * 0.62 + mix(0.19, b.a * 0.38, kb);
#ifdef XR_SHADES
  // (more land than sea on this one, and more of it dry)
  lh += 0.055;
#endif
  float land = smoothstep(0.53, 0.58, lh);
  float shelf = smoothstep(0.44, 0.53, lh) * (1.0 - land);
  float dry = smoothstep(0.36, 0.66, a.a * 0.7 + mix(0.15, b.r * 0.3, kb));
  vec3 ground = mix(vec3(0.03, 0.07, 0.022), vec3(0.2, 0.165, 0.09), dry);
  ground = mix(ground, vec3(0.5, 0.5, 0.52), smoothstep(0.66, 0.74, lh));    // the snow of the high ranges
  vec3 sea = mix(vec3(0.006, 0.024, 0.065), vec3(0.02, 0.17, 0.19), shelf);
  vec3 alb = mix(sea, ground, land);

#ifdef XR_SHADES
  // that land's own hour: its sun is at its zenith, as ours is, and what it has of it is what its shade lets through
  vec3 shadeT = shadeLand(uShade.x + degrees(turn) * uShade.z);
  float lit = max(shadeT.r, max(shadeT.g, shadeT.b));
  float ndl = lit - 0.5;
  vec3 sun = uLandSun * shadeT;
  vec3 amb = uLandAmb * (0.12 + 0.88 * lit);
  float cosl = 1.0;
  vec3 col = alb * (sun + amb);
#else
  // that land's own hour: its floor faces the axis, which from here is this way
  vec3 n = vec3(0.0, cos(turn), -sin(turn));
  float ndl = dot(n, uTrueSunDir);
  float lit = smoothstep(-0.03, 0.09, ndl);
  // the sun is low and red along the line between day and night
  vec3 sun = uLandSun * mix(vec3(1.0, 0.4, 0.16), vec3(1.0), smoothstep(0.0, 0.3, ndl)) * lit;
  vec3 amb = uLandAmb * (0.12 + 0.88 * lit);
  float cosl = max(ndl, 0.0);
  vec3 col = alb * (sun * cosl + amb);
  // the sun's glint on the sea
  float gl = pow(max(dot(reflect(-uTrueSunDir, n), -d), 0.0), 140.0);
  col += uLandSun * ((1.0 - land) * lit * gl * 2.2);
#endif

  // the weather of that world, seen from over it: the cloud masses of whole oceans
  vec2 w = uWind * uTime * 0.004;
  vec4 w1 = ARCH(204.0, w + vec2(0.73, 0.21));
  vec4 w2 = ARCH(512.0, w * 2.0 + vec2(0.09, 0.61) + (w1.ra - 0.5) * 0.7);
  float cl = w1.r * 0.6 + mix(0.2, w2.a * 0.4, OCT(512.0));
  float cloud = smoothstep(0.4, 0.68, cl);
  vec3 ccol = 0.84 * (sun * (0.25 + 0.75 * cosl) + amb);
  col = mix(col, ccol, cloud * 0.93);

  // the lights of the night side: few, on the coasts
  float coast = land * (1.0 - smoothstep(0.575, 0.63, lh));
  float dens = coast * smoothstep(0.4, 0.65, a.a);
  col += vec3(1.0, 0.72, 0.4) * (uLandLights * dens * (1.0 - lit) * (1.0 - cloud));

  // its own air over it: a veil of blue where that land is in its day, thicker the more slantwise it is seen (the ray meets the
  // far floor at the angle it left this one: d.y)
  float slant = 1.0 / max(d.y, 0.03);
  float veil = 1.0 - exp(-0.24 * slant);
  // (it goes out with the day too: warm and dim along the line between day and night, as the land under it is)
#ifdef XR_SHADES
  // (the air over it is lit by what its shade lets through: rose and amber at the two ends of its day)
  float dayk = lit;
  vec3 air = uLandSun * vec3(0.24, 0.37, 0.62) * shadeT + uLandAmb * 0.6 * dayk;
#else
  float dayk = smoothstep(-0.02, 0.22, ndl);
  vec3 air = uLandSun * vec3(0.24, 0.37, 0.62) * mix(vec3(1.0, 0.5, 0.3), vec3(1.0), dayk) * dayk * (0.4 + 0.6 * cosl) + uLandAmb * 0.6 * dayk;
#endif
  col = mix(col, air, veil * 0.9);
  #undef ARCH
  #undef OCT

  // our own air on the way out: it takes the blue first (a rising moon is orange), and nearly all of it at the horizon
  vec3 T = exp(-vec3(0.05, 0.085, 0.165) * slant);
  float through = exp(-0.035 * slant);
  return vec4(col * T * cover, cover * (1.0 - 0.6 * (1.0 - through)));
}
`;
