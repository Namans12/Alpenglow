// ---------------------------------------------------------------------------
// GLSL sources for the sky+water WebGL2 prototype.
// Plain <script> globals (no modules) so this opens via file:// with zero
// build step. Everything is ES3-style GLSL (#version 300 es).
// ---------------------------------------------------------------------------

// Fullscreen triangle, no vertex buffer needed - positions derived from
// gl_VertexID (classic "big triangle" trick covering the whole viewport).
const VERT_SRC = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  v_uv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Main scene pass: sky (Rayleigh + Mie approximation) and water (Fresnel +
// wave-perturbed reflection + Cox-Munk-ish sun glitter). Written to an HDR
// (RGBA16F) render target so the sun disc can genuinely exceed 1.0 before
// tonemapping happens in the composite pass.
// ---------------------------------------------------------------------------
const SCENE_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform vec2  u_resolution;
uniform float u_time;
uniform float u_sunElevation;   // radians, -PI/2..PI/2
uniform float u_wind;           // 0..1
uniform float u_haze;           // 0..1
uniform float u_horizon;        // uv.y of the horizon line

const float PI = 3.14159265359;

// Relative Rayleigh scattering coefficients per channel (R,G,B). Blue
// scatters far more than red -- this ratio is the entire reason skies are
// blue and sunsets are red/orange, not a hand-authored gradient stop.
const vec3 BETA_R = vec3(5.5, 13.0, 22.4);

// ---- camera ---------------------------------------------------------------
// Builds a view ray for a screen uv. Horizontal FOV widens with aspect so
// the frame always reads as a believable lens rather than a stretched plane.
vec3 getViewDir(vec2 uv) {
  float aspect = u_resolution.x / u_resolution.y;
  float fovY = radians(70.0);
  float horizonNdcY = (u_horizon - 0.5) * 2.0;
  float ndcX = (uv.x - 0.5) * 2.0;
  float ndcY = (uv.y - 0.5) * 2.0 - horizonNdcY;
  float camX = ndcX * aspect * tan(fovY * 0.5);
  float camY = ndcY * tan(fovY * 0.5);
  return normalize(vec3(camX, camY, -1.0));
}

// ---- sky / atmosphere -------------------------------------------------
// Cheap Rayleigh+Mie approximation. Not Bruneton-accurate, but every term is
// continuous in sun elevation and view angle -- no lookup tables, no
// keyframes, no gradient stops, so there is nothing that can "band".
vec3 atmosphere(vec3 dir, vec3 sunDir, float sunElevSin, float haze, out vec3 sunColorOut) {
  float cosTheta = dot(dir, sunDir);

  // Optical depth proxies: how much "air" a ray travels through, expressed
  // as *excess* air mass relative to looking/shining straight up (so it is
  // exactly 0 at the zenith and grows as the ray/sun approaches the
  // horizon). Using excess-vs-zenith (instead of a raw 1/sin term, which
  // never reaches 0) is what lets the sky actually go clean and neutral at
  // high sun instead of staying permanently reddened.
  const float ZENITH_OD = 1.0483; // 1/sqrt(1.0*0.85+0.06)
  float odView = 1.0 / sqrt(max(dir.y, 0.0) * 0.85 + 0.06) - ZENITH_OD;
  float odSun  = 1.0 / sqrt(max(sunElevSin, 0.0) * 0.85 + 0.06) - ZENITH_OD;

  // Extra reddening/extinction contribution once the sun itself dips toward
  // and below the horizon (twilight) -- purely a function of elevation, so
  // it sweeps continuously through sunset into night with no pop at zero.
  float belowSun = max(-sunElevSin, 0.0);
  odSun += belowSun * 8.0;

  float hazeMul = 1.0 + haze * 1.4;
  vec3 extinctionSun  = exp(-BETA_R * odSun * 0.15 * hazeMul);
  vec3 extinctionView = exp(-BETA_R * odView * 0.11 * hazeMul);

  sunColorOut = extinctionSun;

  // Rayleigh phase function: brighter toward and away from the sun axis,
  // dimmest at 90 degrees from it.
  float rayleighPhase = (1.0 + cosTheta * cosTheta) * 0.75;

  // In-scattered light along the view path: a baseline floor (so the zenith
  // isn't pure black) rising toward full as the path lengthens near the
  // horizon, tinted by how reddened the sunlight feeding that scatter is.
  vec3 scatterAmount = vec3(1.0) - extinctionView * 0.8;
  vec3 rayleighColor = BETA_R * 0.075 * rayleighPhase * scatterAmount * extinctionSun;

  // Mie aureole: tight & bright at high sun, wide & intense at the horizon.
  float sunHeight = clamp(sunElevSin, -1.0, 1.0);
  float miePower = mix(6.0, 42.0, smoothstep(-0.2, 0.55, sunHeight));
  float mieShape = pow(max(cosTheta, 0.0), miePower);
  float mieBoost = mix(14.0, 2.0, smoothstep(-0.2, 0.4, sunHeight));
  vec3 mieColor = extinctionSun * mieShape * mieBoost;

  // Night floor: as the sun sinks well below the horizon, fade everything
  // toward a very dim indigo instead of pure black.
  float nightAmt = smoothstep(0.05, -0.35, sunElevSin);
  vec3 nightColor = vec3(0.012, 0.016, 0.03) * (0.3 + 0.7 * (1.0 - dir.y * 0.5));

  vec3 color = mix(rayleighColor + mieColor, nightColor, nightAmt);

  // Haze: desaturate + lift black point a touch, simulating cloud/mist
  // scatter without needing actual cloud geometry.
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(color, vec3(luma) * 1.15 + 0.02, haze * 0.6);

  // Sun disc itself, drawn as a genuinely HDR bright core so the tonemap
  // pass has something real to compress instead of a flat clipped patch.
  float discCos = cos(radians(1.35));
  float discEdge = cos(radians(1.55));
  float discMask = smoothstep(discEdge, discCos, cosTheta);
  float coreMask = smoothstep(cos(radians(0.55)), cos(radians(0.15)), cosTheta);
  float hdrIntensity = mix(60.0, 220.0, smoothstep(-0.1, 0.5, sunHeight));
  vec3 sunDisc = extinctionSun * (discMask * 3.0 + coreMask * hdrIntensity) * (1.0 - nightAmt);

  return color + sunDisc;
}

// ---- water waves --------------------------------------------------------
// Sum of a handful of directional sine waves (a lightweight stand-in for
// full Gerstner waves). Amplitude and frequency both scale with wind so
// low wind reads as near-glassy and high wind reads as properly choppy.
vec3 waveNormal(vec2 p, float time, float wind) {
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
  return normalize(vec3(-dHdx, 1.0, -dHdz));
}

vec3 tonemapReinhard(vec3 c) {
  return c / (c + vec3(1.0));
}

void main() {
  vec2 uv = v_uv;
  vec3 dir = getViewDir(uv);

  float sunElevSin = sin(u_sunElevation);
  vec3 sunDir = normalize(vec3(0.0, sunElevSin, -cos(u_sunElevation)));

  vec3 sunColor;

  if (uv.y >= u_horizon) {
    // ---- SKY ----
    vec3 col = atmosphere(dir, sunDir, sunElevSin, u_haze, sunColor);
    outColor = vec4(col, 1.0);
    return;
  }

  // ---- WATER ----
  // Reconstruct an approximate world-space point on the water plane so wave
  // sampling has real spatial coordinates rather than pure view-angle noise.
  float camH = 1.6;
  float t = -camH / min(dir.y, -0.001);
  t = min(t, 260.0);
  vec2 worldP = dir.xz * t;

  // Perspective foreshortening: far water (near horizon) naturally flattens
  // out, both physically (grazing angle compresses ripples) and because it
  // keeps the reflection legible instead of turning to noise at the horizon.
  float distFade = 1.0 - smoothstep(40.0, 240.0, t);

  vec3 n = waveNormal(worldP, u_time, u_wind);
  n = normalize(mix(vec3(0.0, 1.0, 0.0), n, distFade));

  vec3 reflectedDir = reflect(dir, n);
  if (reflectedDir.y < 0.0) reflectedDir.y = abs(reflectedDir.y);
  vec3 reflSky = atmosphere(reflectedDir, sunDir, sunElevSin, u_haze, sunColor);

  // Fresnel (Schlick). cosTheta=1 -> straight down at near/bottom water,
  // cosTheta->0 -> grazing angle at the far horizon edge.
  float cosTheta = clamp(dot(-dir, n), 0.0, 1.0);
  float F0 = 0.02;
  float fresnel = F0 + (1.0 - F0) * pow(1.0 - cosTheta, 5.0);

  // Deep water body color: dark, slightly tinted by time of day so it isn't
  // a flat hardcoded blue.
  float nightAmt = smoothstep(0.05, -0.35, sunElevSin);
  vec3 waterBody = mix(vec3(0.02, 0.07, 0.10), vec3(0.10, 0.14, 0.14), clamp(sunElevSin * 0.5 + 0.5, 0.0, 1.0));
  waterBody = mix(waterBody, vec3(0.01, 0.012, 0.02), nightAmt);

  vec3 water = mix(waterBody, reflSky, fresnel);

  // ---- specular sun glitter (Cox-Munk-ish) ----
  vec3 viewFromSurface = -dir;
  vec3 halfV = normalize(sunDir + viewFromSurface);
  float nh = max(dot(n, halfV), 0.0);

  float variance = mix(0.006, 0.35, u_wind);
  float shininess = mix(4200.0, 55.0, u_wind);
  float spec = pow(nh, shininess);
  // Energy conservation: same reflected energy spread over a wider lobe as
  // wind grows means the peak must drop, not just the lobe widening.
  float peakDim = mix(1.0, 0.12, u_wind);
  float glitterHDR = spec * peakDim * (60.0 + 260.0 * (1.0 - nightAmt)) / (variance * 8.0 + 1.0);

  vec3 glitter = sunColor * glitterHDR * (1.0 - nightAmt * 0.85);

  water += glitter;

  // Thin dark grounding silhouette right at the shoreline / horizon band so
  // sky and water don't feel like they're floating in a void (per spec,
  // "a simple horizon line or dark silhouette shape" is enough).
  float ridge = u_horizon - 0.006
    - 0.004 * sin(uv.x * 18.0 + 1.0)
    - 0.002 * sin(uv.x * 47.0 + 4.0);
  float silAmt = 1.0 - smoothstep(ridge, ridge + 0.006, uv.y);
  vec3 silColor = mix(vec3(0.01, 0.012, 0.016), reflSky * 0.15, 0.3);
  water = mix(water, silColor, silAmt * step(u_horizon - 0.02, uv.y));

  outColor = vec4(water, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Bright-pass: extract HDR content above a threshold so the blur passes only
// spread genuinely overexposed pixels (sun core, glitter, mie glow) rather
// than blurring the whole frame into mush.
// ---------------------------------------------------------------------------
const BRIGHT_FRAG_SRC = `#version 300 es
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
`;

// ---------------------------------------------------------------------------
// Separable gaussian blur (single direction per pass; call twice for H+V).
// ---------------------------------------------------------------------------
const BLUR_FRAG_SRC = `#version 300 es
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
`;

// ---------------------------------------------------------------------------
// Composite: scene + bloom, tonemapped (ACES filmic approx) and gamma
// corrected. This is where the "impossibly bright sun compressed back into
// displayable range" effect actually happens.
// ---------------------------------------------------------------------------
const COMPOSITE_FRAG_SRC = `#version 300 es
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
`;
