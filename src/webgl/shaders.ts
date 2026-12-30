// GLSL sources for the hybrid sky+water renderer. Adapted from the standalone
// prototype (webgl-prototype/shaders.js) with two changes for production use:
//
//  1. The water's reflection now samples a real terrain-profile texture
//     (built from the actual SVG mountain/cabin geometry, see
//     sceneUniforms.ts) instead of a fake procedural sine-wave ridge.
//  2. `u_showSunDisc` / `u_mieStrength` let the sun's disc and Mie aureole be
//     suppressed here, because the SVG <Sun> layer already draws a fully
//     art-directed disc/glare/starburst/lens-flare stack on top of this
//     canvas — drawing a second sun here would either double it or, worse,
//     draw a slightly misaligned one (this shader's camera is a proper 3D
//     projection; the SVG sun is a simple 2D screen-fraction position).
//     WebGL's job in the hybrid is the continuous atmosphere color field and
//     the water — not another sun.

export const VERT_SRC = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  v_uv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}
`

export const SCENE_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform vec2  u_resolution;
uniform vec2  u_frameCenter;
uniform float u_time;
uniform float u_sunElevation;   // radians, -PI/2..PI/2 — drives extinction/colour only
uniform float u_sunX;           // 0..1 screen fraction — MUST match the SVG sun's real x
uniform float u_sunY;           // 0..1 screen fraction — MUST match the SVG sun's real y
  uniform float u_wind;           // 0..1
  uniform float u_haze;           // 0..1
  uniform float u_rain;           // 0..1 — roughens water and softens reflection
  uniform float u_fog;            // 0..1 — hides distant reflection
uniform float u_horizon;        // uv.y of the horizon line
uniform float u_showSunDisc;    // 0..1 — 0 in hybrid mode, see header note
uniform float u_mieStrength;    // 0..1 — dimmed in hybrid mode
uniform sampler2D u_terrainProfile; // 1D (Nx1) — rgb = reflected colour, a = ridge v
uniform float u_moonX;
uniform float u_moonY;
uniform float u_moonStrength;
uniform float u_directLight;
uniform float u_cloudCover;

const float PI = 3.14159265359;

// Relative Rayleigh scattering coefficients per channel (R,G,B). Blue
// scatters far more than red -- this ratio is the entire reason skies are
// blue and sunsets are red/orange, not a hand-authored gradient stop.
const vec3 BETA_R = vec3(5.5, 13.0, 22.4);

vec3 getViewDir(vec2 uv) {
  float aspect = 1600.0 / 900.0;
  float fovY = radians(70.0);
  float horizonNdcY = (u_horizon - 0.5) * 2.0;
  float ndcX = (uv.x - 0.5) * 2.0;
  float ndcY = (uv.y - 0.5) * 2.0 - horizonNdcY;
  float camX = ndcX * aspect * tan(fovY * 0.5);
  float camY = ndcY * tan(fovY * 0.5);
  return normalize(vec3(camX, camY, -1.0));
}

vec3 atmosphere(vec3 dir, vec3 sunDir, float sunElevSin, float haze, out vec3 sunColorOut) {
  float cosTheta = dot(dir, sunDir);

  const float ZENITH_OD = 1.0483;
  float odView = 1.0 / sqrt(max(dir.y, 0.0) * 0.85 + 0.06) - ZENITH_OD;
  float odSun  = 1.0 / sqrt(max(sunElevSin, 0.0) * 0.85 + 0.06) - ZENITH_OD;

  float belowSun = max(-sunElevSin, 0.0);
  odSun += belowSun * 8.0;

  float hazeMul = 1.0 + haze * 1.4;
  // extinctionSun's coefficient was 0.15 — since BETA_R's blue coefficient
  // (22.4) is ~4x red's (5.5), that made blue's transmission crash so much
  // faster than red/green's that by ~15° sun elevation blue had become the
  // WEAKEST channel in rayleighColor below, everywhere in the sky (not just
  // near the horizon) — the antisolar side, with no Mie glow to mask it,
  // read as a flat muddy olive instead of a still-blue (if darkening) sky.
  // 0.05 keeps the real warm-horizon effect at low elevations (odSun grows
  // large regardless as the sun nears 0°) while no longer inverting the
  // blue-dominant sky at moderate elevations where it should just look blue.
  vec3 extinctionSun  = exp(-BETA_R * odSun * 0.05 * hazeMul);
  vec3 extinctionView = exp(-BETA_R * odView * 0.11 * hazeMul);

  sunColorOut = extinctionSun;

  float rayleighPhase = (1.0 + cosTheta * cosTheta) * 0.75;

  vec3 scatterAmount = vec3(1.0) - extinctionView * 0.8;
  vec3 rayleighColor = BETA_R * 0.075 * rayleighPhase * scatterAmount * extinctionSun;

  float sunHeight = clamp(sunElevSin, -1.0, 1.0);
  float miePower = mix(6.0, 42.0, smoothstep(-0.2, 0.55, sunHeight));
  float mieShape = pow(max(cosTheta, 0.0), miePower);
  float mieBoost = mix(14.0, 2.0, smoothstep(-0.2, 0.4, sunHeight));
  vec3 mieColor = extinctionSun * mieShape * mieBoost * u_mieStrength;

  float nightAmt = 1.0 - smoothstep(-0.35, 0.05, sunElevSin);
  vec3 nightColor = vec3(0.012, 0.016, 0.03) * (0.3 + 0.7 * (1.0 - dir.y * 0.5));

  vec3 color = mix(rayleighColor + mieColor, nightColor, nightAmt);
  vec3 overcast = mix(vec3(0.20, 0.25, 0.30), nightColor, nightAmt);
  color = mix(color, overcast, pow(u_cloudCover, 1.4) * 0.88);

  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(color, vec3(luma) * 1.15 + 0.02, haze * 0.6);

  float discCos = cos(radians(1.35));
  float discEdge = cos(radians(1.55));
  float discMask = smoothstep(discEdge, discCos, cosTheta);
  float coreMask = smoothstep(cos(radians(0.55)), cos(radians(0.15)), cosTheta);
  float hdrIntensity = mix(60.0, 220.0, smoothstep(-0.1, 0.5, sunHeight));
  vec3 sunDisc = extinctionSun * (discMask * 3.0 + coreMask * hdrIntensity) * (1.0 - nightAmt) * u_showSunDisc;

  return color + sunDisc;
}

vec3 waveNormal(vec2 p, float time, float wind, float rain) {
  vec2 dirs[4];
  dirs[0] = normalize(vec2(1.0, 0.15));
  dirs[1] = normalize(vec2(-0.6, 0.4));
  dirs[2] = normalize(vec2(0.3, -0.8));
  dirs[3] = normalize(vec2(-0.9, -0.25));

  float baseFreq[4];
  baseFreq[0] = 0.9; baseFreq[1] = 1.7; baseFreq[2] = 3.1; baseFreq[3] = 5.3;
  float baseAmp[4];
  baseAmp[0] = 0.55; baseAmp[1] = 0.32; baseAmp[2] = 0.16; baseAmp[3] = 0.09;
  float speed[4];
  speed[0] = 0.6; speed[1] = 0.9; speed[2] = 1.4; speed[3] = 2.1;

  float freqScale = mix(0.7, 2.2, wind);
  float ampScale = mix(0.04, 1.0, wind);

  float dHdx = 0.0;
  float dHdz = 0.0;
  for (int i = 0; i < 4; i++) {
    float freq = baseFreq[i] * freqScale;
    float amp = baseAmp[i] * ampScale;
    float phase = dot(p, dirs[i]) * freq + time * speed[i];
    float c = cos(phase) * amp * freq;
    dHdx += c * dirs[i].x;
    dHdz += c * dirs[i].y;
  }
  // Raindrops add a fine, fast ripple layer without turning the lake into
  // noisy static. Its amplitude is deliberately small; the broad wind waves
  // should remain the primary shape cue.
  float rainPhase = dot(p, normalize(vec2(1.7, -2.3))) * 7.0 + time * 3.4;
  float rainSlope = cos(rainPhase) * rain * 0.12;
  dHdx += rainSlope * 1.7;
  dHdz -= rainSlope * 2.3;
  return normalize(vec3(-dHdx, 1.0, -dHdz));
}

vec3 tonemapReinhard(vec3 c) {
  return c / (c + vec3(1.0));
}

void main() {
  vec2 uv = v_uv;
  // Match SVG/R3F cover framing instead of stretching the optical scene.
  float viewportAspect = u_resolution.x / max(u_resolution.y, 1.0);
  float designAspect = 1600.0 / 900.0;
  if (viewportAspect > designAspect) uv.y = u_frameCenter.y + (uv.y - 0.5) * designAspect / viewportAspect;
  else uv.x = u_frameCenter.x + (uv.x - 0.5) * viewportAspect / designAspect;
  vec3 dir = getViewDir(uv);

  float sunElevSin = sin(u_sunElevation);
  // The sun's ANGULAR direction is derived from its real screen position
  // (u_sunX, u_sunY) — the same values driving the SVG <Sun> disc — rather
  // than a fixed straight-ahead vector. The prototype's original
  // elevation-only sunDir has no horizontal component at all, so the
  // aureole/glitter would stay screen-centred all day while the actual SVG
  // sun (and its glitter path) moves to the frame edge at sunrise/sunset.
  // Physical extinction/colour still comes from the true elevation via
  // sunElevSin above; only the ANGLE the glow is centred on comes from here.
  vec3 sunDir = getViewDir(vec2(u_sunX, u_sunY));

  vec3 sunColor;

  if (uv.y >= u_horizon) {
    vec3 col = atmosphere(dir, sunDir, sunElevSin, u_haze, sunColor);
    outColor = vec4(col, 1.0);
    return;
  }

  // ---- WATER ----
  float camH = 1.6;
  float t = -camH / min(dir.y, -0.001);
  t = min(t, 260.0);
  vec2 worldP = dir.xz * t;

  float distFade = 1.0 - smoothstep(40.0, 240.0, t);

  vec3 n = waveNormal(worldP, u_time, clamp(u_wind, 0.0, 1.0), clamp(u_rain, 0.0, 1.0));
  n = normalize(mix(vec3(0.0, 1.0, 0.0), n, distFade));

  // The reflected 3D ray still drives the specular glitter lobe below (a
  // real point-light reflection off the wave facets). What the water shows
  // as its *background* reflection, though, is looked up as a 2D
  // screen-space mirror about the waterline — the same technique the SVG
  // Lake used — because the terrain behind it is a flat illustration with no
  // real depth for this ray to intersect.
  vec3 reflectedDir = reflect(dir, n);
  if (reflectedDir.y < 0.0) reflectedDir.y = abs(reflectedDir.y);
  vec3 reflSky = atmosphere(reflectedDir, sunDir, sunElevSin, u_haze, sunColor);

  float wobble = (n.x + n.z) * 0.018 * mix(0.4, 1.0, clamp(u_wind * 2.0, 0.0, 1.0));
  // Mirror ABOVE the shoreline. Subtracting here sampled below the lake,
  // so the terrain reflection could never intersect its silhouette.
  float mirroredV = u_horizon + (u_horizon - uv.y) * (1.0 + 0.015 * distFade);
  float sampleU = clamp(uv.x + wobble, 0.0, 1.0);
  vec4 profile = texture(u_terrainProfile, vec2(sampleU, 0.5));
  // A binary switch here reads as a flat, hard-edged rectangle wherever a
  // profile boundary sits close to the shoreline (the cabin's reflection
  // band is only ~90px tall, so this was very visible there) — blend across
  // a narrow band instead so the transition matches the water's own soft,
  // wave-broken character rather than looking like a sticker.
  float edgeSoftness = 0.012;
  float terrainAmt = 1.0 - smoothstep(profile.a - edgeSoftness, profile.a + edgeSoftness, mirroredV);
  vec3 terrainLinear = mix(profile.rgb / 12.92, pow((profile.rgb + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), profile.rgb));
  reflSky = mix(reflSky, terrainLinear, terrainAmt);

  float cosTheta = clamp(dot(-dir, n), 0.0, 1.0);
  float F0 = 0.02;
  float fresnel = F0 + (1.0 - F0) * pow(1.0 - cosTheta, 5.0);

  float nightAmt = 1.0 - smoothstep(-0.35, 0.05, sunElevSin);
  vec3 waterBody = mix(vec3(0.02, 0.07, 0.10), vec3(0.10, 0.14, 0.14), clamp(sunElevSin * 0.5 + 0.5, 0.0, 1.0));
  waterBody = mix(waterBody, vec3(0.01, 0.012, 0.02), nightAmt);

  // Keep reflected sky legible without letting the sun's HDR colour wash the
  // whole lake into a white stripe on bright, low-wind scenes.
  float reflectionVisibility = clamp((1.0 - u_rain * 0.72) * (1.0 - u_fog * 0.58) * 0.84, 0.0, 1.0);
  vec3 water = mix(waterBody, reflSky, fresnel * reflectionVisibility);

  // ---- specular sun glitter (Cox-Munk-ish) ----
  vec3 viewFromSurface = -dir;
  vec3 moonDir = getViewDir(vec2(u_moonX, u_moonY));
  vec3 keyDir = normalize(mix(sunDir, moonDir, nightAmt));
  vec3 halfV = normalize(keyDir + viewFromSurface);
  float nh = max(dot(n, halfV), 0.0);

  float variance = mix(0.006, 0.35, u_wind);
  float shininess = mix(4200.0, 55.0, u_wind);
  float spec = pow(nh, shininess);
  float peakDim = mix(1.0, 0.12, u_wind);
  // This is intentionally restrained: the atmosphere shader is HDR, so the
  // old multiplier could produce a blown-out, camera-centred patch at the
  // bottom of the frame rather than a readable path of reflected light.
  float glitterHDR = spec * peakDim * (60.0 + 260.0 * (1.0 - nightAmt)) * 0.52 / (variance * 8.0 + 1.0);

  float sunGate = smoothstep(0.0, 0.10, sunElevSin);
  float keyStrength = mix(sunGate, u_moonStrength * 0.12, nightAmt) * u_directLight;
  vec3 keyColor = mix(sunColor, vec3(0.62, 0.75, 1.0), nightAmt);
  vec3 glitter = keyColor * glitterHDR * keyStrength * (1.0 - u_rain * 0.55) * (1.0 - u_fog * 0.35);

  water += glitter;

  outColor = vec4(water, 1.0);
}
`

export const BRIGHT_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_tex;
uniform float u_threshold;

void main() {
  vec3 c = texture(u_tex, v_uv).rgb;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  float m = smoothstep(u_threshold, u_threshold * 2.5, luma);
  outColor = vec4(c * m, 1.0);
}
`

export const BLUR_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_tex;
uniform vec2 u_texelSize;
uniform vec2 u_direction;

void main() {
  float weights[5];
  weights[0] = 0.227027;
  weights[1] = 0.1945946;
  weights[2] = 0.1216216;
  weights[3] = 0.054054;
  weights[4] = 0.016216;

  vec3 result = texture(u_tex, v_uv).rgb * weights[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = u_direction * u_texelSize * float(i) * 1.6;
    result += texture(u_tex, v_uv + off).rgb * weights[i];
    result += texture(u_tex, v_uv - off).rgb * weights[i];
  }
  outColor = vec4(result, 1.0);
}
`

// The canvas is the bottommost, fully OPAQUE, full-bleed layer — it fully
// replaces the SVG sky's own base gradient and the Lake's water fill. The SVG
// stack sits on top of it in its own transparent-background <svg>, drawing
// only discrete objects (sun disc, clouds, mountains, cabin, ...) plus a few
// extra atmospheric effects the shader doesn't model (twilight bands, haze
// tint) as semi-transparent overlays. So no alpha channel logic is needed
// here: every pixel this pass writes is meant to be fully visible.
export const COMPOSITE_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform sampler2D u_scene;
uniform sampler2D u_bloom;
uniform float u_bloomStrength;
uniform float u_exposure;

vec3 acesFilmic(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 scene = texture(u_scene, v_uv).rgb;
  vec3 bloom = texture(u_bloom, v_uv).rgb;
  vec3 hdr = scene + bloom * u_bloomStrength;
  hdr *= u_exposure;
  vec3 mapped = acesFilmic(hdr);
  mapped = pow(mapped, vec3(1.0 / 2.2));
  outColor = vec4(mapped, 1.0);
}
`
