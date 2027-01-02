// All stage shaders. Coordinates: uv is (0,0) at the TOP left of the baked picture.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
#define texture(map, at) textureLod(map, at, 0.)
` // No texture here has smaller copies, so this changes no pixel. But a plain texture() inside an if makes Direct3D run both sides for every pixel: ten times slower in the villa.
export const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`

const VIEW = `
uniform vec4 uView; // tan(hfov/2), aspect, horizon, eye height
vec3 rayAt(vec2 uv){ return vec3((uv.x - .5) * 2. * uView.x, (uView.z - uv.y) * 2. * uView.x / uView.y, 1.); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
`
const SKY = `
uniform sampler2D uSky; uniform vec4 uSun; uniform vec3 uSunColor; uniform vec3 uNightSky; uniform vec3 uGrey; uniform float uVeil;
vec3 clearSky(vec3 d){
  float el = max(asin(clamp(d.y, -1., 1.)), 0.), az = atan(d.x, d.z) - uSun.x;
  az = abs(mod(az + 3.14159265, 6.2831853) - 3.14159265);
  vec2 q = vec2(sqrt(az / 3.14159265), sqrt(el / 1.5707963));
  vec3 c = texture(uSky, (q * vec2(63., 47.) + .5) / vec2(64., 48.)).rgb;
  c = max(c, 0.) + uNightSky * (.55 + 1.5 * exp(-el * 5.));
  return mix(c, uGrey * (.62 + .5 * smoothstep(0., .5, el)), uVeil);
}`

const TONE = `
vec3 tone(vec3 c){ // AgX, with a slightly punchy look
  c = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104) * max(c, 1e-7); c = clamp((log2(c) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = c*c, x4 = x2*x2; c = 15.5*x4*x2 - 40.14*x4*c + 31.96*x4 - 6.868*x2*c + .4298*x2 + .1191*c - .00232;
  float l = dot(c, vec3(.2126,.7152,.0722)); c = pow(max(c, 0.), vec3(1.22)) * 1.1; l = dot(c, vec3(.2126,.7152,.0722)); c = l + 1.3 * (c - l);
  return mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116) * c;
}`

/** The swell, shared by the water and by the spray it throws up. A crest is a line of equal travel time; `lag` is how much later it gets here than over deep water. */
const SWELL = `
uniform vec4 uSwellDir, uSeaBox; uniform float uSwellAmp; uniform sampler2D uSwell; const float PERIOD = 7.6;
float crest(vec2 p, float lag, out float amp, out float n){ // where we are between two crests, -.5 .. .5; more than 0 once one has passed
  float wob = texture(uNoise, vec3(p / 230., .37)).b - .5, phi = (uTime - dot(p, uSwellDir.xy) * uSwellDir.z - lag - wob * 5.) / PERIOD; n = floor(phi + .5);
  amp = uSwellAmp * (.40 + 1.35 * smoothstep(.36, .64, texture(uNoise, vec3(dot(p, vec2(-uSwellDir.y, uSwellDir.x)) / 150., n * .137, .71)).b)); return phi - n;
}
vec4 chart(vec2 p){ vec2 q = (p - uSeaBox.xy) / uSeaBox.zw; vec2 e = min(q, 1. - q); return min(e.x, e.y) < .002 ? vec4(0., 40., 1., -9.) : texture(uSwell, q); } // lag, metres from the rocks, exposure, height of rock or bed
`

/** Tileable noise volume: R = billowy base, G = fine erosion, B = smooth fbm. */
export const NOISE = HEAD + `
uniform float uSlice; uniform float uSize; out vec4 o;
vec3 h3(vec3 p){ uvec3 q = uvec3(ivec3(p) + 1000) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = q.x ^ q.y ^ q.z; return vec3(uvec3(n, n * 1664525u + 1013904223u, n * 22695477u + 12345u) * uvec3(1597334673u, 3812015801u, 2798796415u)) / 4294967295.; }
float worley(vec3 p, float n){ p *= n; vec3 i = floor(p), f = fract(p); float d = 1.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g = vec3(x,y,z); vec3 r = g + h3(mod(i + g, n)) - f; d = min(d, dot(r, r)); } return 1. - sqrt(d); }
float val(vec3 p, float n){ p *= n; vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float r = 0.; for(int k=0;k<8;k++){ vec3 g = vec3(k&1, (k>>1)&1, (k>>2)&1); vec3 w = mix(1.-f, f, g); r += h3(mod(i+g, n)).x * w.x*w.y*w.z; } return r; }
void main(){ vec3 p = vec3(gl_FragCoord.xy, uSlice + .5) / uSize;
  float f = val(p, 4.)*.5 + val(p+.3, 8.)*.27 + val(p+.6, 16.)*.15 + val(p, 32.)*.08;
  float w = worley(p, 5.)*.6 + worley(p, 10.)*.28 + worley(p, 20.)*.12;
  float b = clamp((f - (1. - w) * .55) / (1. - (1. - w) * .55), 0., 1.);
  o = vec4(b, worley(p, 12.)*.6 + worley(p, 24.)*.4, f, w); }`

/** Weather clouds, ray-marched into a small buffer a strip at a time. */
export const CLOUDS = HEAD + VIEW + `
uniform sampler3D uNoise; uniform vec2 uRes; uniform float uTop; uniform vec4 uDeck; // low cover, high cover, darkness, base altitude
uniform vec3 uKeyDir, uKeyColor, uIceColor, uAmbient, uUnder; uniform vec2 uDrift; uniform float uSeed; out vec4 o;
float thick;
float density(vec3 p, bool fine){
  float h = (p.y - uDeck.w) / thick; if (h < 0. || h > 1.) return 0.;
  vec3 q = vec3(p.x + uDrift.x, p.y * 1.4, p.z + uDrift.y);
  // The pattern repeats every few kilometres. Far off its rows would line up and fan out from one point, like an orchard's, so there they wander.
  q.x += smoothstep(26000., 75000., p.z) * (12000. * sin(p.z / 17000.) + 7000. * sin(p.z / 7300. + 1.));
  float cell = texture(uNoise, vec3(q.x, uSeed * 31000., q.z) / 31000.).b;
  float cover = clamp(uDeck.x + (cell - .47) * 1.5 * (1. - uDeck.x * uDeck.x), 0., 1.);
  float b = texture(uNoise, q / 9300.).r * .72 + texture(uNoise, q / 3700. + .37).b * .28;
  float round_ = smoothstep(0., .1, h) * smoothstep(1., mix(.25, .6, cover), h);
  float d = b * round_ - (1. - cover) * .56 - .06; if (d <= 0.) return 0.;
  if (fine) d -= (1. - texture(uNoise, q / 1150.).g) * .17 * (1. - uDeck.x * .6) + (1. - texture(uNoise, q / 420.).g) * .06;
  return max(d, 0.) * .021;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; uv.y *= uTop; vec3 r = rayAt(uv), d = normalize(r); d.y = max(d.y, .004);
  thick = mix(1500., 2600., uDeck.z) * mix(1., .55, smoothstep(.75, 1., uDeck.x) * (1. - uDeck.z));
  float R = 6.36e6, a = (sqrt(d.y*d.y*R*R + 2.*R*uDeck.w) - d.y*R), b = (sqrt(d.y*d.y*R*R + 2.*R*(uDeck.w + thick)) - d.y*R);
  // A closed deck runs on to the horizon, some 170 km off. Scattered cloud dissolves in the haze well before that, never at a line.
  float reach = mix(90000., 230000., smoothstep(.45, .68, uDeck.x)), far = smoothstep(1., .76, a / reach);
  a = min(a, reach); b = min(b, a + 14000.);
  float mu = dot(d, uKeyDir), T = 1.; vec3 L = vec3(0.);
  float ph = mix(.62 * (1.-.5) / pow(1. + .25 - 1.0*mu, 1.5) * 1.2, .9, .42) + .55 * pow(max(mu, 0.), 24.);
  if (uDeck.x > .02) {
    float n = 56., ds = (b - a) / n, t = a + ds * hash(gl_FragCoord.xy);
    for (int i = 0; i < 56; i++, t += ds) {
      vec3 p = d * t; p.y += t * t / (2. * R); float q = density(p, true) * far; if (q <= 0.) continue;
      float od = 0., s = 90.; for (int j = 0; j < 5; j++) { od += density(p + uKeyDir * s, j < 2) * s * .9; s *= 1.9; }
      float h = clamp((p.y - uDeck.w) / thick, 0., 1.);
      float beer = exp(-od) * .72 + exp(-od * .22) * .28, powder = 1. - .55 * exp(-q * 260.);
      vec3 c = uKeyColor * beer * ph * powder * 1.05 + uAmbient * (.42 + .62 * h) * mix(1., .55, uDeck.z) + uUnder * (1. - .8 * h) * (.3 + .7 * exp(-d.y * 9.));
      float st = exp(-q * ds), fade = exp(-t / 60000.); L += T * (1. - st) * c * fade; T *= mix(1., st, fade); if (T < .012) { T = 0.; break; }
    }
  }
  // Ice cloud: thin, stretched along the wind, seen through the gaps.
  if (uDeck.y > .02) {
    float t = min(8500. / d.y, 160000.); vec2 p = d.xz * t + uDrift * .6; vec2 w = vec2(p.x * .55 + p.y * .2, p.y * 1.7 - p.x * .3);
    float f = texture(uNoise, vec3(w / 52000., .21)).b * .55 + texture(uNoise, vec3(w / 19000. + .3, .57)).b * .3 + texture(uNoise, vec3(p.x / 3000., w.y / 9500., .83)).b * .15;
    float c = smoothstep(.62 - uDeck.y * .3, .98 - uDeck.y * .2, f) * .62 * smoothstep(.02, .12, d.y);
    vec3 col = uIceColor * (.5 + .9 * pow(max(mu, 0.), 6.)) + uAmbient * .55; L += T * c * col; T *= 1. - c;
  }
  o = vec4(L, T);
}`

/** Puts two single-channel layers in one texture: a pass may read 16 at most. */
export const PAIR = HEAD + `uniform sampler2D uR, uG; out vec4 o; void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(uR, p, 0).r, texelFetch(uG, p, 0).r, 0., 1.); }`

/** Northern lights: rays marched through thin folded curtains 95 to 300 km up. Units are 100 km. */
export const AURORA = HEAD + VIEW + `
uniform sampler3D uNoise; uniform vec2 uRes; uniform float uTop, uTime, uPower; out vec4 o;
float n3(vec2 p, float z){ return texture(uNoise, vec3(p, z)).b; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; uv.y *= uTop; vec3 d = normalize(rayAt(uv)); float y = max(d.y, .02), t = uTime; vec3 L = vec3(0.);
  const float N = 34.; vec2 dir = d.xz / y; float j = hash(gl_FragCoord.xy + fract(t * .37) * 91.), prev = .95, len = length(dir);
  for (float i = 0.; i < N; i++) {
    float k = (i + j) / N, h = .95 + 2.1 * k * k, dh = max(h - prev, .002); prev = h; vec2 p = dir * h; if (dot(p, p) > 700.) break;
    vec2 q = vec2(p.x * .80 + p.y * .60, p.x * -.60 + p.y * .80); // the arcs run up out of the fjord mouth and over the left shoulder
    float slow = t * .0011, along = q.y, F = q.x - .7 + 7. * (n3(vec2(along * .03, slow), .2) - .47) + 1.9 * (n3(vec2(along * .11 - slow * 3., .3), .55 + slow * 2.) - .47) + .42 * (n3(vec2(along * .42 + slow * 9., .6), .8 + slow * 4.) - .47);
    float foot = dh * len * .6, a = 0.; int hit = 0; // a sheet thinner than one step is widened and dimmed, never skipped
    for (int c = 0; c < 3; c++) { float at = c == 0 ? 0. : c == 1 ? 1.9 : -2.6, w = max(foot, c == 0 ? .05 : .08), s = (F - at) / w, g = exp(-s * s) * .06 / w * (c == 0 ? 1. : c == 1 ? .5 : .35); if (g > a) hit = c; a += g; }
    if (a < .004) continue;
    // Rays: fine pleats that slide along the curtain, brighter in some stretches than others.
    float sh = float(hit) * .37, fine = n3(vec2(along * 1.15 + t * .009, .31 + sh), t * .015), wide = n3(vec2(along * .3 - t * .006, .77 + sh), t * .008), ray = smoothstep(.36, .62, fine) * .65 + smoothstep(.36, .62, wide) * .35;
    float stretch_ = smoothstep(.36, .60, n3(vec2(along * .075 - t * .0014, .13 + sh), .4 + t * .001)), x = h - 1., tall = .05 + .30 * ray * ray * (.55 + .65 * uPower);
    float low = smoothstep(-.035, .012, x) * exp(-max(x, 0.) / tall), high = smoothstep(.1, .55, x) * exp(-x / .6) * ray;
    vec3 e = vec3(.17, 1., .40) * low * (.18 + 1.15 * ray) + vec3(.55, .13, .66) * high * .2 * (.35 + uPower) + vec3(1., .22, .55) * smoothstep(.03, 0., abs(x + .012)) * .35 * uPower * uPower * ray;
    L += e * a * (.10 + stretch_) * dh * len * exp(-dot(p, p) * .0035);
  }
  o = vec4(L * smoothstep(.0, .06, d.y) * uPower * 2.1, 1.);
}`

/** Relights the baked picture. Runs only when the light has changed. */
export const RELIGHT = HEAD + `
uniform sampler2D uAlbedo, uSnowTex, uDepth, uSkyF, uSkyB, uL0, uL1, uL2, uL3, uLamps, uWindows, uFlames; uniform vec2 uRooms; uniform float uFlame; uniform vec4 uW; uniform vec2 uRes; uniform vec4 uView;
uniform vec3 uKey, uFront, uBack; uniform float uLamp, uSnowCover, uSnowLine, uWet, uSunScale, uSkyScale, uLampScale, uMirror, uCrisp;
layout(location=0) out vec4 oDirect; layout(location=1) out vec4 oAmbient;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 a = texture(uAlbedo, uv).rgb;
  if (uCrisp > 0.) { vec2 e = 1. / uRes; vec3 m = (texture(uAlbedo, uv + vec2(e.x, 0.)).rgb + texture(uAlbedo, uv - vec2(e.x, 0.)).rgb + texture(uAlbedo, uv + vec2(0., e.y)).rgb + texture(uAlbedo, uv - vec2(0., e.y)).rgb) * .25; a = max(a + clamp((a - m) * uCrisp, -.09, .09), a * .5); } // brings back the grain that packing smooths away
  a *= a; float d = 2. * pow(15000., texture(uDepth, uv).r);
  float y = (uView.z - uv.y) * 2. * uView.x / uView.y, x = (uv.x - .5) * 2. * uView.x, alt = d * y / sqrt(1. + x*x + y*y);
  float far = smoothstep(500., 1200., d);
  // Snow lies everywhere when the ground is white; otherwise only above the live snow line.
  float line = mix(60., 2300., uSnowLine), s = max(uSnowCover, far * smoothstep(line - 130., line + 260., alt) * .95);
  if (uMirror < .5) { vec3 n = texture(uSnowTex, uv).rgb; a = mix(a, n * n, s); } else a = mix(a, vec3(.62, .66, .72), s * far * .75);
  float wet = uWet * (1. - far) * (1. - s); a *= mix(1., .62, wet); a = mix(a, a * a * 1.6 + a * .35, wet * .4);
  vec4 l = vec4(texture(uL0, uv).r, texture(uL1, uv).r, texture(uL2, uv).r, texture(uL3, uv).r); l *= l;
  float k = dot(l, uW) * uSunScale, f = texture(uSkyF, uv).r, b = texture(uSkyB, uv).r;
  vec3 e = texture(uLamps, uv).rgb; e *= e;
  // Rooms: brightness, the point in the evening when this one lights up, and whether its lamp is a warm bulb or a white tube.
  vec3 r = texture(uWindows, uv).rgb, own = r.r * r.r * uRooms.y * smoothstep(r.g * .9, r.g * .9 + .1, uRooms.x) * mix(vec3(.74, .88, .92), vec3(1.05, .56, .22), smoothstep(.22, .34, r.b));
  float fl = texture(uFlames, uv).r; own += fl * fl * uFlame * vec3(1., .47, .13);
  oDirect = vec4(a * k * uKey, 1.);
  oAmbient = vec4(a * (f*f*uFront + b*b*uBack) * uSkyScale + e * uLampScale * uLamp + own + a * dot(uFront + uBack, vec3(.012)), 1.);
}`

/** Works out once per frame, not per pixel, how much of the sun and moon shows past trees, ridges and cloud. */
export const COMPOSE_VERT = `#version 300 es
precision highp float; uniform sampler2D uAlpha, uCloudA, uCloudB; uniform vec4 uView, uSun, uMoon, uCA, uCB; uniform float uTop, uBlend, uMoonLight, uNight;
flat out vec2 vSunAt, vMoonAt, vGlare; flat out float vPath; flat out vec4 vLow; uniform sampler2D uDepth;
vec2 place(vec2 a){ vec3 s = vec3(sin(a.x) * cos(a.y), sin(a.y), cos(a.x) * cos(a.y)); return s.z < .1 ? vec2(-9.) : vec2(.5 + s.x / s.z / (2. * uView.x), uView.z - s.y / s.z * uView.y / (2. * uView.x)); }
float shows(vec2 at, float r){
  if (at.x < -.2 || at.x > 1.2) return 0.; float v = 0.;
  for (int i = 0; i < 9; i++) { vec2 q = i == 0 ? at : at + vec2(cos(float(i) * .785), sin(float(i) * .785)) * r; vec2 k = vec2(q.x, min(q.y / uTop, 1.)); v += (1. - textureLod(uAlpha, clamp(q, 0., 1.), 0.).r) * mix(textureLod(uCloudA, k - uCA.xy, 0.).a, textureLod(uCloudB, k - uCB.xy, 0.).a, uBlend) * step(0., q.y); }
  return v / 9.;
}
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.);
  vSunAt = place(uSun.xy); vMoonAt = place(uMoon.xy);
  // No path of light on the water while the sun or moon is behind a far ridge. Branches and posts nearby do not count.
  vec2 src = uSun.y < -.07 ? vMoonAt : vSunAt; vPath = 0.;
  for (int i = 0; i < 5; i++) { vec2 q = clamp(src + vec2(0., (float(i) - 2.) * .005), 0., 1.); vPath += .2 * (1. - textureLod(uAlpha, q, 0.).r * step(500., 2. * pow(15000., textureLod(uDepth, q, 0.).r))); }
  // Mean cloud just above the horizon: its light, and how much clear sky it lets through.
  vLow = vec4(0.); for (int i = 0; i < 24; i++) { vec2 k = vec2((float(i % 12) + .5) / 12., i < 12 ? .985 : .965); vLow += mix(textureLod(uCloudA, k - uCA.xy, 0.), textureLod(uCloudB, k - uCB.xy, 0.), uBlend) / 24.; }
  vGlare = vec2(uSun.z > .01 ? uSun.z * shows(vSunAt, .004) : 0., uMoon.w * uMoonLight * uNight > .01 ? uMoon.w * uMoonLight * uNight * shows(vMoonAt, .005) : 0.);
}`

/** The picture you see: sky, landscape, air, lake, weather. */
export const COMPOSE = HEAD + VIEW + SKY + `
uniform sampler2D uDirect, uAmbientT, uAlpha, uDepth, uWater, uVeg, uMDirect, uMAmbient, uMDepth, uCloudA, uCloudB, uGlow; uniform sampler3D uNoise;
uniform vec4 uCrop; uniform vec2 uRes, uTexel; uniform float uTime, uTop, uBlend, uExposure, uStars, uGlowAmt, uFlash, uNight, uShadow, uHaze, uMist, uFog, uCeil, uWind, uWindDir, uRain, uSnow, uSmoke, uKeyLum;
#ifndef SEA
uniform sampler2D uAurora;
#endif
uniform float uAuroraAmt; uniform vec4 uCA, uCB, uMoon, uChimney; uniform vec3 uFogColor, uKey, uKeyDir; uniform sampler2D uMoonTex; uniform vec3 uMoonLit; uniform vec2 uMoonPose; uniform vec3 uAir; uniform float uFoot; uniform vec2 uMug2, uDeck; uniform vec4 uPuddles; // is it paving, how wet, height of its raised part, height of the part below the step (negative)
 uniform float uMoonLight, uOver, uDull, uEve; uniform vec2 uDrift; uniform vec2 uBolt; flat in vec2 vSunAt, vMoonAt, vGlare; flat in float vPath; flat in vec4 vLow; out vec4 o;
vec4 clouds(vec2 uv, bool sharp){
  vec2 q = vec2(uv.x, min(uv.y / uTop, 1.)); if (!sharp) return mix(texture(uCloudA, q - uCA.xy), texture(uCloudB, q - uCB.xy), uBlend);
  vec2 e = 1. / vec2(textureSize(uCloudA, 0)); vec4 a = vec4(0.), b = vec4(0.); // small tent filter hides the ray-march grain
  for (int i = 0; i < 4; i++) { vec2 k = q + e * (vec2(i & 1, i >> 1) * 1.6 - .8); a += texture(uCloudA, k - uCA.xy); b += texture(uCloudB, k - uCB.xy); }
  return mix(a, b, uBlend) * .25;
}
vec3 stars(vec3 d){
  vec3 c = vec3(0.); float a = uTime * .00006; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)); vec3 q = d; q.xy = m * (q.xy - vec2(.1, .55)); vec2 p = q.xy / (.6 + q.z * .4);
  for (int i = 0; i < 3; i++) { float s = i == 0 ? 46. : i == 1 ? 92. : 170.; vec2 g = p * s + float(i) * 17.3, id = floor(g), h = hash2(id), f = fract(g) - .5 - (h - .5) * .7; float m1 = hash(id + 7.7);
    float mag = pow(m1, i == 0 ? 9. : 6.) * (i == 0 ? 3.4 : i == 1 ? 1.0 : .42); float w = (i == 0 ? .021 : .034) * (i == 2 ? 1.7 : 1.);
    float tw = 1. + .38 * sin(uTime * (1.3 + 3.5 * h.x) + h.y * 40.) * smoothstep(.45, .02, d.y);
    c += exp(-dot(f, f) / (w * w)) * mag * tw * mix(vec3(1., .78, .58), vec3(.68, .81, 1.), h.y); }
  float band = exp(-pow((p.x * .82 - p.y * .57 + .16) * 3.4, 2.)); float n = texture(uNoise, vec3(p * .9, .3)).b, n2 = texture(uNoise, vec3(p * 2.7, .6)).b;
  c += band * (smoothstep(.36, .75, n) * (.45 + n2) - .3 * smoothstep(.5, .62, n2)) * vec3(.052, .055, .075); return max(c, 0.) * smoothstep(.0, .1, d.y);
}
const float MOON_R = .0125, STARLIT = .6;
vec3 moonDir(){ return vec3(sin(uMoon.x) * cos(uMoon.y), sin(uMoon.y), cos(uMoon.x) * cos(uMoon.y)); }
// Returned already divided by exposure (uMoon.z), so the disc keeps its detail however dark the scene is.
vec3 moonDisc(vec3 d, out float cover){
  vec3 m = moonDir(), rt = normalize(cross(vec3(0, 1, 0), m)), up = cross(m, rt); float R = MOON_R * uMoonPose.y; vec2 p = vec2(dot(d, rt), dot(d, up)) / R; float r = length(p); cover = 0.;
  // Aureole: scattering in the air and in the eye, tight and bright, then wide and faint.
  vec3 g = (vec3(.95, .97, 1.) * .55 * exp(-max(r - 1., 0.) * 1.5) + vec3(.7, .82, 1.) * .15 * exp(-r * .3) + vec3(.5, .66, 1.) * .055 * exp(-r * .075)) * uMoonLight * uNight; if (r > 1.05) return g * uMoon.z;
  cover = smoothstep(1.02, .975, r); float z = sqrt(max(0., 1. - r * r)); vec3 n = vec3(p, z); float mu0 = dot(n, uMoonLit); // rough regolith: nearly flat to the edge, sharp at the terminator
  float lit = smoothstep(-.015, .09, mu0) * clamp(1.35 * max(mu0, 0.) / (max(mu0, 0.) + z * .75 + .02) + .22, 0., 1.15);
  float c = cos(uMoonPose.x), s = sin(uMoonPose.x); vec3 q = vec3(c * p.x + s * p.y, -s * p.x + c * p.y, z); vec2 t = vec2(.5 + atan(q.x, q.z) / 6.2831853, .5 - asin(clamp(q.y, -1., 1.)) / 3.14159265);
  vec3 a = textureLod(uMoonTex, t, 0.).rgb; a = pow(a, vec3(2.2)); a = pow(a / .22, vec3(1.35)) * vec3(1., .97, .91); float earth = .02 * (1. - uMoonLight);
  return (g + cover * a * (lit * mix(.5, 1.15, uNight) + earth * vec3(.6, .8, 1.2))) * uMoon.z;
}
vec3 skyAt(vec2 uv, bool sharp){
  vec3 d = normalize(rayAt(uv)); d.y = abs(d.y); vec3 c = clearSky(d); vec4 cl = clouds(uv, sharp);
  vec3 s = vec3(sin(uSun.x) * cos(uSun.y), sin(uSun.y), cos(uSun.x) * cos(uSun.y)); float a = acos(clamp(dot(d, s), -1., 1.));
  if (sharp) { float mc; vec3 mo = vec3(0.); mc = 0.; if (uMoon.w > .001) mo = moonDisc(d, mc); if (uStars > .01) c += stars(d) * uStars * .05 * (1. - mc); c += mo * uMoon.w; }
#ifndef SEA
  if (uAuroraAmt > .001) c += texture(uAurora, vec2(uv.x, min(uv.y / uTop, 1.))).rgb * uAuroraAmt;
#endif
  c += uSunColor * uSun.z * (smoothstep(.0105, .0085, a) * 60. + .55 * exp(-a * 42.) + .1 * exp(-a * 11.));
  return c * cl.a + cl.rgb + uFlash * vec3(.55, .62, .8) * (.25 + 1.2 * (1. - cl.a)) * exp(-3. * abs(uv.x - uBolt.x));
}
// Lake surface slope at world point p; detail finer than the pixel footprint fades to roughness.
#ifdef POND
const float POOL = 2.2, LOW = .34, EDGE = .30, SHINE = .55; // sheltered by trees and house: small, low waves
#elif defined(PADDY)
const float POOL = 1.7, LOW = .38, EDGE = .26, SHINE = .8; // a hand's depth of water between banks: hardly a ripple
#elif defined(CANAL)
const float POOL = 1., LOW = 1., EDGE = .26, SHINE = .8; // a wide canal, and planks that soak at the edge of each puddle
#else
const float POOL = 1., LOW = 1., EDGE = .09, SHINE = 1.;
#endif
vec2 slope(vec2 p, float foot, out float rough){
  p *= POOL; foot *= POOL; vec2 s = vec2(0.); float amp = mix(.012, .085, uWind) * (1. - .88 * uPuddles.x) * LOW; rough = 0.; vec2 w = vec2(uWindDir * .8, -.6); float t = uTime, gust = .55 + .9 * texture(uNoise, vec3(p / 260. - w * t * .004, .5)).b; amp *= gust;
  for (int i = 0; i < 5; i++) { float L = i == 0 ? 9. : i == 1 ? 4.1 : i == 2 ? 1.9 : i == 3 ? .85 : .37; float k = smoothstep(.55, .12, foot / L); vec2 q = p / (L * 4.) - w * t * (.035 + .02 * float(i)) / sqrt(L); float z = t * .018 / sqrt(L) + float(i) * .19;
    vec2 g = vec2(texture(uNoise, vec3(q, z)).b, texture(uNoise, vec3(q + .43, z + .3)).b) - .5; s += g * amp * k * (1.3 - float(i) * .12); rough += amp * amp * (1. - k) * .035; }
  if (uRain > .02 && foot < .12) { float fine = smoothstep(.022, .010, foot); vec2 g = p * (2.3 + 3. * uPuddles.x), id = floor(g); for (int i = 0; i < 2; i++) { vec2 j = id + float(i) * vec2(.0, 1.); vec2 h = hash2(j + floor(t * 1.4 + hash(j) * 9.) * 3.1); float a = fract(t * 1.4 + hash(j) * 9.); vec2 e = g - j - h; float r = length(e); s += normalize(e + 1e-4) * sin((r - a * .8) * 34.) * exp(-abs(r - a * .8) * 11.) * (1. - a) * .16 * mix(1., fine, uPuddles.x) * step(hash(j + .5), uRain * 1.3); } }
  rough += uRain * .0012; return s;
}
#if defined(RIVER) || defined(CALDERA)
// A tidal river seen from high up: long low swell, chop on top, and cat's paws where gusts touch down.
vec2 swell(vec2 p, float foot, out float rough){
  float t = uTime; vec2 w = vec2(uWindDir * .8, -.6), s = vec2(0.); vec2 c = p + 60. * (vec2(texture(uNoise, vec3(p / 1900., .15)).b, texture(uNoise, vec3(p / 1900., .65)).b) - .5);
  float paw = smoothstep(.36, .60, texture(uNoise, vec3((c * vec2(1., .42) - w * t * 1.6) / 760., .5 + t * .0006)).b * .65 + texture(uNoise, vec3((c * vec2(1., .5) - w * t * 2.2) / 210., .2 + t * .0012)).b * .35);
  float amp = (.050 + .085 * uWind) * mix(.30, 1.45, paw); rough = .0002;
  for (int i = 0; i < 5; i++) { float L = i == 0 ? 34. : i == 1 ? 15. : i == 2 ? 6.4 : i == 3 ? 2.8 : 1.2, k = smoothstep(.75, .16, foot / L); vec2 q = p * vec2(.62, 1.) / (L * 4.) - w * t * (.035 + .02 * float(i)) / sqrt(L); float z = t * .022 / sqrt(L) + float(i) * .19;
    vec2 g = vec2(texture(uNoise, vec3(q, z)).b, texture(uNoise, vec3(q + .43, z + .3)).b) - .5; s += g * amp * k * (i == 0 ? .55 : i == 1 ? .85 : 1.2); rough += amp * amp * (1. - k) * .045; }
  rough += uRain * .0012; return s;
}
#endif
/*SEA*/
float plume(vec2 uv, vec2 at){ // uChimney.w is its size next to a chimney's
  float t = uTime * (uChimney.w < 1. ? 2.6 : 1.); vec2 q = (uv - at) * vec2(uView.y, 1.) / uChimney.w; float h = -q.y; if (h < -.004 || h > .34 || abs(q.x) > .8) return 0.;
  float bend = uWindDir * (.1 + uWind * 1.3) * h * (1. + 1.8 * h), w = uChimney.z * .42 + h * (.2 + .16 * uWind);
  float sway = (texture(uNoise, vec3(h * 1.6 - t * .035, .3, t * .009)).b - .5) * h * 1.1 + (texture(uNoise, vec3(h * 5. - t * .1, .7, t * .02)).b - .5) * h * .4, x = (q.x - bend - sway) / w;
  vec2 k = vec2(q.x - bend + at.x * 9. * step(uChimney.w, .99), h); float n = texture(uNoise, vec3(k.x * 3.2, k.y * 3. - t * .055, t * .016)).b * .55 + texture(uNoise, vec3(k.x * 8.5 + .4, k.y * 7. - t * .12, t * .03)).b * .3 + texture(uNoise, vec3(k.x * 21., k.y * 17. - t * .26, .4)).b * .15;
  return exp(-x * x * 1.3) * smoothstep(.36 + h * .5, .66 + h * .35, n + .1 * exp(-h * 30.)) * exp(-h * 7.) * smoothstep(.34, .2, h) * smoothstep(-.004, .004, h) * .62 * uSmoke;
}
float fogNoise(vec3 p){ return texture(uNoise, p).b; }
#if defined(GARDEN) || defined(CANAL)
#ifdef CANAL
#define DULL .034 // standing water on old planks
#else
#define DULL .009
#endif
uniform float uSnowLies; uniform vec4 uGarden, uBasin0, uBasin1, uBasin2; // height of the eye above the terrace, how wet it is, how far the fountain runs (0 is ice), how much the rain drums; each basin: middle in the picture, radius, height of the eye above its water
// What a level surface \`eye\` metres below us mirrors. The picture shows the same things from above, so each stands lower in the mirror, the nearer the more: a few steps find how near.
vec3 mirrored(vec2 at, vec2 s, float eye, float spread, float j, float rays){
  float k = 2. * uView.x / uView.y, tilt = (at.y - uView.z) * k; vec3 sum = vec3(0.);
  for (float i = 0.; i < rays; i++) {
    float up = tilt + s.y * 1.6 + ((i + .5 + j) / rays - .5) * 4. * spread * k, D = 30.; vec2 q = at;
    for (int n = 0; n < 4; n++) { q = vec2(at.x + s.x * .5 + (fract(i * .618 + j) - .5) * spread * .3, uView.z - (up - 2. * eye / D) / k); q = clamp(q, vec2(.002), vec2(.998, at.y)); D = clamp(2. * pow(15000., texture(uDepth, q).r), eye / max(tilt, .01), 30000.); }
    vec3 far_ = skyAt(vec2(q.x, min(q.y, uView.z - .004)), false); far_ = mix(far_, uFogColor, 1. - exp(-uFog * uFog * 9. - uRain * 2.));
    sum += mix(far_, texture(uDirect, q).rgb + texture(uAmbientT, q).rgb, texture(uAlpha, q).r * (1. - texture(uWater, q).r));
  }
  return sum / rays;
}
#ifdef POND
uniform vec4 uKoi[7], uEaves; uniform float uKoiUp; // each fish: place, heading, effort. The roof we stand under: turn of the house (cos, sin), metres to the drip line beside us, and to the end of the eaves ahead
// How open to the sky the air is between us and what we see: nothing falls this side of the eaves.
float shelter(vec3 d, float dist){
  float side = d.x * uEaves.x - d.z * uEaves.y, along = d.x * uEaves.y + d.z * uEaves.x, t = min(side < 0. ? uEaves.z / -side : 1e9, along > 0. ? uEaves.w / along : 1e9); return smoothstep(0., 4., dist - t);
}
// Carp just under the surface, seen from above: colour and cover.
vec4 carp(vec2 p, float foot){
  vec4 c = vec4(0.);
  for (int i = 0; i < 7; i++) {
    vec4 k = uKoi[i]; vec2 d = p - k.xy; if (dot(d, d) > .3) continue;
    float f = float(i), size = .29 + .09 * hash(vec2(f, 3.)), co = cos(k.z), si = sin(k.z), l = (d.x * co + d.y * si) / size, tall = .26 * size * sqrt(max(1. - l * l * .92, .04)), side_ = clamp(d.y / tall, -1., 1.); // l runs from the tail, -1, to the nose, 1
    d.y -= side_ * tall; float w = (d.y * co - d.x * si) / size; // seen this low, the height of its back counts as much as its width: the far side of the shape is its back, the near side its flank
    w += sin(uTime * (2.2 + 2.6 * k.w) + l * 2.4 + f * 2.) * .10 * (.25 + .75 * k.w) * pow(clamp((1. - l) * .5, 0., 1.3), 1.6);
    float e = foot / size + .03, body = .27 * sqrt(max((1. - l) * (l + 1.12), 0.)) * (.70 + .28 * l) * step(-1.12, l), tail = (.03 + .34 * clamp((-.86 - l) / .55, 0., 1.)) * step(-1.42, l) * step(l, -.86), fin = max(0., 1. - length(vec2((l - .28 + abs(w) * .5) / .15, (abs(w) - .28) / .17)));
    float a = max(smoothstep(e, -e, abs(w) - body) * step(l, 1.), max(smoothstep(e, -e, abs(w) - tail) * step(.001, tail) * .75, smoothstep(0., .5, fin) * .55)); if (a < .01) continue;
    float n = texture(uNoise, vec3(l * .24 + f * .37, w * .20 + f * .13, .3)).b, kind = mod(f, 7.); vec3 white = vec3(.72, .68, .60), red = vec3(.74, .14, .018), gold = vec3(.72, .36, .035), ink = vec3(.030, .030, .034);
    vec3 col = kind < 3. ? mix(white, red, smoothstep(.47, .52, n)) : kind < 4. ? gold : kind < 5. ? mix(mix(white, red, smoothstep(.50, .55, n)), ink, smoothstep(.60, .64, texture(uNoise, vec3(l * .5 + 3., w * .4, .7)).b)) : kind < 6. ? red * vec3(1., 1.5, 1.4) : mix(ink, white, smoothstep(.55, .60, n)); 
    col *= mix(.50, 1.12, smoothstep(-1., .5, side_)) * (1. - .3 * abs(w) / max(body, .05) * step(.02, body)); c = mix(c, vec4(col, 1.), a);
  }
  return c;
}
#endif
vec2 ringFrom(vec2 p, vec2 c, float t){ vec2 e = p - c; float r = length(e); return e / max(r, .01) * sin(r * 20. - t * 8.) * exp(-r * 4.); }
#endif
${TONE}
#ifdef CALDERA
const float MIRRORED = 30000.;
#else
const float MIRRORED = 400.;
#endif
#ifdef RIVER
const float SKYFOG = 45.; // fog up here swallows the sky along with the towers
#else
const float SKYFOG = 9.;
#endif
void main(){
  vec2 sc = gl_FragCoord.xy / uRes; sc.y = 1. - sc.y; vec2 uv = uCrop.xy + sc * uCrop.zw;
  float t = uTime, veg = texture(uVeg, uv).r;
  if (veg > .05) { // wind: slow gust fronts bend whole trees, quick flutter moves the needles
    float D = 2. * pow(15000., texture(uDepth, uv).r), near = smoothstep(260., 20., D); 
#if defined(CANAL) && !defined(CALDERA)
    near *= 2.4; // long fronds on tall stems swing much further than twigs
#endif
    vec2 w = uv * vec2(1.78, 1.);
    float gust = texture(uNoise, vec3(w * .7 - vec2(uWindDir * t * .035, 0.), t * .008)).b, fl = sin(t * 3.1 + w.x * 90. + w.y * 47.) * .5 + sin(t * 5.3 + w.y * 130.) * .5;
    vec2 off = vec2(uWindDir * (gust - .42) * 5.5 + fl * .7, fl * .45) * near * (.12 + uWind * 1.15) * uTexel; float v2 = texture(uVeg, uv + off).r; uv += off * smoothstep(.1, .7, min(veg, v2));
  }
  vec3 ray = rayAt(uv), dir = normalize(ray); float A = texture(uAlpha, uv).r, dist = 2. * pow(15000., texture(uDepth, uv).r), water = texture(uWater, uv).r * step(uView.z, uv.y), film = 0.;
  if (uPuddles.x > .5) { // paving: water gathers in the lowest stones first, and a thin film shines on the rest
    float low = water, edge = mix(1.02, .46, sqrt(uPuddles.y)); water = smoothstep(edge, edge + .07, low) * step(.01, uPuddles.y); film = smoothstep(.02, .12, low) * uPuddles.y * .5 * (1. - water); water += film;
  }
  vec3 P = dir * dist; P.y += uView.w; float far = smoothstep(500., 1000., dist);
  // Sun patches drifting over the range while clouds pass.
  vec3 Q = P;
  if (dist > 8000. && uShadow + uOver > .01) { float e = 0., m = texture(uDepth, uv).r; for (int i = 0; i < 8; i++) e += clamp(texture(uDepth, uv + vec2(cos(float(i) * .785), sin(float(i) * .785)) * uTexel * (i % 2 == 0 ? 4. : 8.)).r, m - .008, m + .008); Q = dir * 2. * pow(15000., e / 8.); Q.y += uView.w; } // one step of the distance map is 700 m out there
  float sh = 1.; if (uShadow > .01) {
    vec2 g = (Q.xz + uKeyDir.xz / max(uKeyDir.y, .2) * 2300. + uDrift) / 15000.; sh = 1. - uShadow * smoothstep(.44, .56, texture(uNoise, vec3(g, .5)).b) * mix(.55, .82, far); }
  // Under stars alone snow and sky are equally bright, and a white summit would vanish; the eye still tells them apart.
  vec3 land = texture(uDirect, uv).rgb * sh + texture(uAmbientT, uv).rgb * (1. + uFlash * 9. * (.4 + uNight) + STARLIT * uNight * far);
#if defined(GARDEN) || defined(CANAL)
  vec3 marks = texture(uVeg, uv).rgb; marks.gb *= 1. - smoothstep(.10, .25, marks.r); // leaves in front; and compression leaks a little from one mask into the next
  if (uGarden.y > .01 && marks.b > .12 && uv.y > uView.z) { // rain on the flagstones: the low ones hold water, the others a dull shine
    float tilt = (uv.y - uView.z) * 2. * uView.x / uView.y, z = uGarden.x / tilt; vec2 p = vec2(ray.x, 1.) * z; float low = clamp((marks.b - .25) / .75, 0., 1.), lie = texture(uNoise, vec3(p * .11, .2)).b * .6 + texture(uNoise, vec3(p * .43, .6)).b * .4;
    float pool = smoothstep(.0, EDGE, low * .55 + lie * .62 - mix(.80, .58, uGarden.y)), rough; vec2 s = slope(p, z * uTexel.y * 1.2, rough) * .3 * mix(.4, 1., pool);
    vec3 rc = mirrored(uv, s, uGarden.x, mix(.05, DULL, pool), hash(gl_FragCoord.xy) - .5, 14.); float fr = .02 + .98 * pow(1. - clamp(-dir.y, 0., 1.), 5.);
    land = mix(land * mix(1., .7, pool * uGarden.y), rc, clamp(fr * mix(.55, 1.6, pool) + .05 * pool, 0., .8) * SHINE * uGarden.y * smoothstep(.12, .24, marks.b));
  }
#endif
#ifdef GARDEN
  if (marks.g > .25) { // the fountain's basins
    vec4 b = abs(uv.y - uBasin0.y) < abs(uv.y - uBasin1.y) ? uBasin0 : uBasin1; if (abs(uv.y - uBasin2.y) < abs(uv.y - b.y)) b = uBasin2;
    float k = 2. * uView.x / uView.y, z = b.w / max((uv.y - uView.z) * k, .001), z0 = b.w / ((b.y - uView.z) * k); vec2 p = vec2(ray.x * z, z) - vec2((b.x - .5) * 2. * uView.x * z0, z0); float r = length(p), run = uGarden.z, small = b.z < 1. ? 1. : 0., N = small > .5 ? 9. : 15., foam = 0.;
    vec2 w1 = p * vec2(.34, .13), w2 = p * vec2(.95, .30); // long across, short in depth: a pixel covers 6 cm of water that way, and finer waves would only flicker
    vec2 s = (vec2(texture(uNoise, vec3(w1 - t * .03, t * .07)).b, texture(uNoise, vec3(w1 + .43, t * .07 + .3)).b) - .5) * .22 + (vec2(texture(uNoise, vec3(w2 + t * .05, t * .17)).b, texture(uNoise, vec3(w2 + .43, t * .17 + .3)).b) - .5) * .12;
#ifdef POND
    s += ringFrom(p * 5., vec2(0.), t) * .16; foam = exp(-dot(p, p) * 2600.); // one thin stream into a small stone basin
#else
    float a0 = floor((atan(p.y, p.x) - .2) / 6.28319 * N), ring = b.z * .69; // where the falling threads land
    for (int i = -1; i <= 2; i++) { float q = (a0 + float(i)) / N * 6.28319 + (small > .5 ? .2 : .1) + .105; vec2 c = vec2(cos(q), sin(q)) * ring; s += ringFrom(p, c, t + q * 3.) * .13; float e = length((p - c) * vec2(1., .8)); foam += exp(-e * e * 230.) * (.55 + .9 * texture(uNoise, vec3(p * 5., t * .9)).b); }
#endif
    s *= run; vec2 rp = p * 6.; vec2 id = floor(rp), h = hash2(id + floor(t * 1.7 + hash(id) * 9.) * 3.1); float ra = fract(t * 1.7 + hash(id) * 9.); vec2 re = rp - id - h; s += normalize(re + 1e-4) * exp(-abs(length(re) - ra * .5) * 14.) * (1. - ra) * .22 * step(hash(id + .5), uGarden.w * 1.3);
    float tilt = normalize(vec3(ray.x, -(uv.y - uView.z) * k, 1.)).y, fr = .02 + .98 * pow(1. - clamp(-tilt + s.y * .5, 0., 1.), 5.); vec3 rc = mirrored(uv, s * .8, b.w, .045, hash(gl_FragCoord.xy) - .5, 12.), lit = (texture(uAmbientT, uv).rgb + texture(uDirect, uv).rgb) * mix(1., .03, uSnowLies); // the light layers have snow lying here, water is far darker
    vec3 body = lit * vec3(.75, .95, .85) * (.85 + .5 * s.x); vec3 hv = normalize(uKeyDir - dir); vec2 hs = -hv.xz / max(hv.y, .1); float spark = exp(-dot(hs + s * 2.6, hs + s * 2.6) * 60.);
    vec3 wc = mix(body, rc, clamp(fr * 1.5 + .03, 0., .9)) + uKey * spark * 1.1 * sh; float air_ = clamp(foam, 0., 1.) * .55 * run; wc = mix(wc, lit * 9. + uFogColor * .22, air_);
    float crack = abs(texture(uNoise, vec3(p * vec2(.20, .12), .35)).b - .5), frost = texture(uNoise, vec3(p * vec2(.42, .18), .8)).b; // hard frost: a skin of ice, white where it has cracked or trapped air
    vec3 ice = mix(lit * vec3(3.9, 4.3, 4.5) * (.6 + .9 * frost) + lit * 2.5 * smoothstep(.02, .004, crack), mirrored(uv, vec2(0.), b.w, .03, 0., 4.), clamp(fr * .6, 0., .28));
    land = mix(land, mix(mix(ice, land, uSnowLies), wc, smoothstep(0., .35, run)), smoothstep(.45, .9, marks.g));
  }
#endif
#ifdef WET_DECK
  if (uDeck.y > .01 && uv.y > uView.z) { // wet paving high above the city: it mirrors the sky and the lit tops of the towers
    vec3 D = ray * (uDeck.x / max(-ray.y, 1e-3)); float in_ = smoothstep(10.32, 10.22, D.z) * smoothstep(.0, .08, D.x + 5.02 + (10.5 - D.z) * .181) * smoothstep(.0, .08, 4.44 + (10.5 - D.z) * .205 - D.x) * step(length(D) * .93, dist)
      * (1. - step(9.69, D.z) * step(abs(D.x * 9.69 / D.z + 2.885), 2.06)); // not over the planters
    if (in_ > .001) {
      float foot = D.z * uTexel.y * 1.2, rough, lie = texture(uNoise, vec3(D.xz * .09, .2)).b * .65 + texture(uNoise, vec3(D.xz * .31, .6)).b * .35, pool = smoothstep(.50, .60, lie + .10 * uDeck.y); vec2 s = slope(D.xz, foot, rough) * .3 * mix(.35, 1., pool);
      float up = uDeck.x * (9.7 - D.z) / D.z, px = D.x * 9.7 / D.z, box = smoothstep(1.15, .8, up) * smoothstep(-5.3, -4.7, px) * smoothstep(-.6, -1.1, px), spread = mix(.045, .010, pool), j = hash(gl_FragCoord.xy) - .5; vec3 rc = vec3(0.);
      for (int i = 0; i < 4; i++) { vec2 q = clamp(vec2(uv.x + s.x * .5, 2. * uView.z - uv.y - s.y * .6 + (float(i) - 1.5 + j) * spread), .002, .99); q.y = min(q.y, uView.z - .004); vec3 k = skyAt(q, false); k = mix(k, uFogColor, 1. - exp(-uFog * uFog * 9. - uRain * 2.)); rc += mix(k, texture(uDirect, q).rgb + texture(uAmbientT, q).rgb, texture(uAlpha, q).r) * .25; }
      rc *= 1. - .72 * smoothstep(.34, .20, uDeck.x * (10.4 - D.z) / D.z + (lie - .5) * .08); // the low wall under the railing
      float fr = .02 + .98 * pow(1. - clamp(-dir.y, 0., 1.), 5.); land = mix(land * mix(1., .72, pool * uDeck.y), rc * mix(1., .15, box), clamp(fr * mix(.35, 1.45, pool), 0., .8) * uDeck.y * in_);
    }
  }
#endif
#ifdef POND
  if (uGarden.y > .01) land *= 1. - .30 * uGarden.y * shelter(dir, dist) * (1. - marks.b) * smoothstep(60., 30., dist); // earth, moss and bark darken as they soak
#endif
#ifdef SEA
  // The sea has height here: follow the eye's ray down to the wave it really meets, in front of or behind each rock.
  float seaT = 0., seaG = 0., seaA = 0., seaH = 0., under_ = 0.; vec4 seaM = vec4(0., 40., 1., -9.); vec3 foamC = uFogColor * 1.02 + uKey * (.16 + .46 * clamp(uKeyDir.y * 1.6, 0., 1.)) * sh;
  if (uv.y > uView.z + .0005) {
    float drop = max(-dir.y, 1e-4), zr = texelFetch(uWater, ivec2(uv * vec2(textureSize(uWater, 0))), 0).g * 8. - 4.; bool known = A > .02 && zr < 3.7 && uView.w - drop * dist < 5.; float t0 = uView.w / drop; seaT = t0;
    if ((water > .003 || known) && t0 < 190.) {
      float top = min(2.6 * uSwellAmp, 3.4), tr = known ? (uView.w - zr) / drop : 1e6, ta = (uView.w - top) / drop, tb = (uView.w + .32 * uSwellAmp) / drop, was = top, at = ta; bool hit = false;
      for (int i = 1; i <= 9; i++) { float tt = mix(ta, tb, float(i) / 9.), y = uView.w - drop * tt, gap_ = y - seaAt(dir.xz * tt, seaM, seaG, seaA); if (gap_ < 0.) { float a = at; at = mix(at, tt, clamp(was / (was - gap_), 0., 1.)); y = uView.w - drop * at; float g2 = y - seaAt(dir.xz * at, seaM, seaG, seaA); at = g2 < 0. ? mix(a, at, clamp(was / (was - g2), 0., 1.)) : mix(at, tt, clamp(g2 / (g2 - gap_), 0., 1.)); hit = true; break; } was = gap_; at = tt; }
      seaT = at; seaH = seaAt(dir.xz * at, seaM, seaG, seaA); float over = (tr - at) * drop; under_ = max(tr - at, 0.);
      if (known) { float cov = smoothstep(-.02, .10, over) * smoothstep(2.6, 1.9, zr); vec2 on_ = dir.xz * tr; if (zr > -.04) { 
          float age = seaG < 0. ? seaG + 1. : seaG, peak = seaH + .30 * uSwellAmp, film_ = smoothstep(peak * .25 + seaA * 1.15 + .25, seaA * .5, zr) * exp(-age * 7.5) * smoothstep(.25, .9, seaA * seaM.b); // what runs back off the rock
          land = mix(land, foamC * .8, film_ * smoothstep(.40, .62, texture(uNoise, vec3(on_.x * .55, zr * .16 + t * .05, on_.y * .55)).b * .6 + texture(uNoise, vec3(on_.x * 1.7, zr * .3 + t * .16, on_.y * 1.7)).b * .4) * .8); } water = zr > -3.4 ? max(cov, 1. - A) : 1.; }
    }
  }
#endif
  vec3 sky = vec3(0.); if (A < .995 && water < .995) sky = skyAt(uv, true);
#ifdef PADDY
  float lift = max(.035, ray.y * 1.15); // a volcano stands high in the sky: its haze is as dark as the sky up there
#else
  const float lift = .035;
#endif
  vec3 horizonC = clearSky(normalize(vec3(ray.x, lift, 1.))); horizonC = mix(horizonC, vec3(dot(horizonC, vec3(.2126, .7152, .0722))), smoothstep(.035, .08, lift) * .55); float veil = 1. - (1. - uRain * .9) * (1. - uSnow * .95); 
  // Haze takes the light of the sky that is really there: under cloud it turns grey with it, however bright the sunset in the gaps.
  horizonC = horizonC * vLow.a + vLow.rgb;
#ifdef RIVER
  // Seen from this high the land runs on for miles, and dissolves into the very sky that stands behind it.
  horizonC = mix(horizonC, uFogColor, max(uDull * (1. - smoothstep(3000., 16000., dist)), veil));
#else
  horizonC = mix(horizonC, uFogColor, max(uDull, veil));
#endif
  // Air between here and there: blue Rayleigh veil, haze, valley mist, fog, and the cloud base.
#ifdef PADDY
  float d = min(dist, 24000. - 11000. * smoothstep(.06, .01, uKeyLum)), hz = 1.4e-5 + 5.5e-5 * uHaze + 3e-5 * uRain + 2.6e-4 * uSnow; vec3 ext = exp(-d * (uAir + hz));
#else
  float d = min(dist, 24000.), hz = 1.4e-5 + 5.5e-5 * uHaze + 3e-5 * uRain + 2.6e-4 * uSnow; vec3 ext = exp(-d * (uAir + hz));
#endif
#ifdef RIVER
  ext *= 1. - .9 * smoothstep(9000., 26000., dist);
#endif
  float H = 42. + 60. * fogNoise(vec3(P.xz / 5200. + t * .0011 * uWindDir, .3)); float mistD = uMist * 3.6e-4 * d * (1. - exp(-max(P.y, .5) / H)) / (max(P.y, .5) / H) * smoothstep(60., 900., d) * (.35 + 1.3 * fogNoise(vec3(P.x / 2600. + t * .0016 * uWindDir, P.y / 420., P.z / 5200.)));
  float fogD = d * (uFog * uFog * .02 + uFog * 1.4e-3) * (.75 + .5 * fogNoise(vec3(ray.xy * .9 + vec2(t * .006 * uWindDir, 0.), t * .006))) + d * uRain * 3.5e-5;
  float ceil_ = far * smoothstep(uCeil - 420., uCeil + 260., Q.y + 520. * (fogNoise(vec3(Q.xz / 4300. + uDrift / 9000., .7)) - .5)) * uOver;
  float keep = exp(-mistD - fogD) * (1. - ceil_ * .96); vec3 airC = mix(horizonC, uFogColor * 1.02, clamp(uFog * 1.4 + ceil_, 0., 1.)) * (1. - .5 * uEve * exp(-d / 7000.)); // after sunset the air between the towers already lies in shadow, far off it still glows
  land = land * ext * keep + airC * A * (1. - ext * keep); sky = mix(sky, uFogColor, 1. - exp(-uFog * uFog * SKYFOG * exp(-max(ray.y, 0.) * 2.2) - veil * 2.6 * exp(-max(ray.y, 0.) * 5.5))); // rain and snow hang in front of the sky too
  // Shares of the pixel: water, then the land in front of it, then sky. Land beyond what is left of the pixel is lakebed, seen through the water below.
  // Below the horizon there is no sky to show: any gap between the two masks is water.
  float gap = max(0., 1. - A - water); if (uPuddles.x < .5 && water > .003 && uv.y > uView.z) { water += gap; gap = 0.; }
  vec3 c = land * min(1., (1. - water) / max(A, .001)) + sky * gap;
  if (water > .003) {
    float below = max(uv.y - uView.z, 1e-4); vec3 wd = normalize(vec3(ray.x, -below * 2. * uView.x / uView.y, 1.)); float raised = 
#ifdef PADDY
      (round(texelFetch(uWater, ivec2(uv * vec2(textureSize(uWater, 0))), 0).g * 16.) - 12.) * FIELD, 
#else
      (P.y < uPuddles.w * .5 ? uPuddles.w : uPuddles.z * step(uPuddles.z * .5, P.y)) * uPuddles.x, 
#endif
      wt = (uView.w - raised) / -wd.y; vec2 wp = wd.xz * wt; float foot = wt * uTexel.y * 1.2 / max(-wd.y, .01) * .25, rough;
#ifdef SEA
    wt = seaT; wp = dir.xz * wt; wd = dir; float shoal = shoalOf(seaM), foam = 0.; vec2 s = chop(wp, foot, rough);
    { float e = max(.35, foot * 1.5), g, a; vec4 m; float k = smoothstep(9., 2., foot), h0 = seaT < 190. ? seaH : seaAt(wp, seaM, seaG, seaA); // how the swell itself leans
      if (k > .01) { vec2 tilt_ = vec2(seaAt(wp + vec2(e, 0.), m, g, a) - h0, seaAt(wp + vec2(0., e), m, g, a) - h0) / e; s -= clamp(tilt_, -1.1, 1.1) * k; }
      float age = (seaG < 0. ? seaG + 1. : seaG) * PERIOD, size = clamp(seaA / 1.1, .25, 1.4), zone = smoothstep(15., .5, seaM.g) * seaM.b; vec2 fp = wp - uSwellDir.xy * seaA * 1.6 * sin(seaG * 6.2832);
      float much = zone * size * (.20 + .80 * exp(-age / 2.7)) + smoothstep(3.2, .2, seaM.g) * (.32 + .3 * seaM.b) * (.5 + .5 * uSwellAmp);
      much = max(much, shoal * size * 1.25 * smoothstep(-.085, -.02, seaG) * smoothstep(.10, .015, seaG)); // the roller itself
      float caps = smoothstep(.60 - .13 * uWind, .74 - .10 * uWind, texture(uNoise, vec3((wp * vec2(1., .55) - vec2(uWindDir, -.5) * t * 1.1) / 63., .3 + t * .006)).b * .62 + texture(uNoise, vec3(wp * vec2(1., .6) / 19. - t * .012, .7)).b * .38 + .10 * exp(-seaG * seaG * 60.)) * smoothstep(.22, .65, uWind);
      much = max(much, caps * .85); if (much > .02) foam = lace(fp, clamp(much, 0., .97), foot); }
#elif defined(RIVER)
    vec2 s = swell(wp, foot, rough);
#elif defined(CALDERA)
    bool open_sea = raised < -1.; vec2 s = open_sea ? swell(wp, foot, rough) : slope(wp, foot, rough); // the sea far below, or the pool beside us
#else
    vec2 s = slope(wp, foot, rough);
#endif
    rough += .010 * step(.001, film);
    vec3 n = normalize(vec3(s.x, 1., s.y)); float fr = .02 + .98 * pow(1. - clamp(dot(n, -wd), 0., 1.), 5.); fr = mix(fr, .7, smoothstep(.9, 1., 1. + wd.y) * .15);
#if defined(RIVER) || defined(SEA) || defined(CALDERA)
    // Seen this flat, only the sides of waves that lean towards us show: they mirror sky from higher up, and less of it.
    float lean = sqrt(rough) * .7 + .015 + .03 * uWind;
#ifdef CALDERA
    if (!open_sea) lean = 0.;
#endif
    fr = .02 + .98 * pow(1. - clamp(dot(n, -wd) + lean * 1.1, 0., 1.), 5.);
#else
    const float lean = 0.;
#endif
    vec2 r = vec2(uv.x + s.x * .55, 2. * uView.z - uv.y - (s.y * .85) - rough * 2. - lean * .55); 
    // The mirror was baked for the lower level. From a raised one everything stands lower in it, from a sunken one higher, the nearer the more; two steps find how near.
    if (raised != 0.) { float D = wt + 1., up = r.y; for (int i = 0; i < 3; i++) { r.y = max(up - 2. * raised / D * uView.y / (2. * uView.x), .002); D = clamp(2. * pow(15000., texture(uMDepth, clamp(r, .002, .998)).r), min(wt, MIRRORED), MIRRORED); } r.y = max(up - 2. * raised / D * uView.y / (2. * uView.x), .002); }
#ifdef POND
    float gap = 0.; // how much of what the water mirrors here is open sky: trees this close hide the sun from the pond
#endif
    vec3 rc = vec3(0.); float spread = .004 + sqrt(rough) * .35 + length(s) * .06, j = hash(gl_FragCoord.xy) - .5;
    for (int i = 0; i < 4; i++) { vec2 q = r - vec2(s.x * .05 * j, (float(i) - 1.5 + j) * spread * .5); 
#ifdef GARDEN
      q.y = min(q.y, uView.z - (uv.y - uView.z) * .97); // from this high, whatever stands on the far shore begins just here
#endif
      q.y = min(q.y, uView.z - uFoot); q = clamp(q, vec2(.002), vec2(.998)); vec2 md = texture(uMDepth, q).rg; float ma = md.g;
#ifdef CALDERA
      if (open_sea) ma *= smoothstep(300., 900., 2. * pow(15000., md.r)); // the terrace is not in the sea's mirror, the islands are
#endif
#ifdef SEA
      ma *= smoothstep(22., 3., seaM.g) * smoothstep(.45, .12, length(s)) * .9; // on a sea like this only the foot of a rock finds its reflection
#endif
      vec3 rl = texture(uMDirect, q).rgb + texture(uMAmbient, q).rgb * (1. + STARLIT * uNight * smoothstep(500., 1000., 2. * pow(15000., md.r)));
      // What the water mirrors sits behind its own stretch of air, whatever the lakebed under this pixel is doing.
      float dR = min(2. * pow(15000., md.r), 24000.), hR = max(dR * (uView.z - q.y) * 2. * uView.x / uView.y, .5), fR = uFog * uFog * .02 + uFog * 1.4e-3 + uRain * 3.5e-5;
      vec3 eR = exp(-dR * (uAir + hz)); float rk = exp(-uMist * 3.6e-4 * dR * (1. - exp(-hR / 60.)) / (hR / 60.) * smoothstep(60., 900., dR) * .9 - dR * fR);
      vec3 rs = mix(skyAt(q, i == 1), uFogColor, 1. - exp(-uFog * uFog * 9. - veil * 2.6)); rc += mix(rs, mix(airC, rl * eR * .93 + airC * (1. - eR), rk), ma);
#ifdef POND
      gap += .25 - .25 * ma;
#endif
    } rc *= .25;
    // Glitter path from the sun or moon.
    vec3 hv = normalize(uKeyDir - wd); vec2 hs = -hv.xz / hv.y; float tg = t, m2 = rough * 2.2 + .0011 + uWind * .004; vec2 e = hs + s * .9; float sp = exp(-dot(e, e) / (2. * m2)) / m2 * .013; 
#ifdef POND
    vec2 gp = wp * vec2(1.3, .42) + .9 * (vec2(texture(uNoise, vec3(wp * .21, .2)).b, texture(uNoise, vec3(wp * .17 + .4, .7)).b) - .5) + s * 9.; sp *= gap * gap; // so near, the pattern must not repeat
#else
    vec2 gp = wp * vec2(.3, .075) / max(foot * 2.4, .05); tg += dot(gp, vec2(1.18, 2.)); // each repeat of the noise comes from another depth of it, or the path shows a grid
#endif
    float gl = smoothstep(.5, .64, texture(uNoise, vec3(gp - t * vec2(.05, .03), tg * .22)).b * .6 + texture(uNoise, vec3(gp * 2.3 + .37 + t * vec2(.04, .07), tg * .31)).b * .4); rc += uKey * sp * (.45 + 1.3 * gl) * vPath * (1. - exp(-uKeyLum * 40.));
    float depth = dist > wt ? min(dist - wt, 60.) * .9 : 0.; if (A < .5 || uDeck.x > 0.) depth = 60.; /* a city river is too deep and murky to show its bed */ vec3 bed = texture(uDirect, uv).rgb * sh + texture(uAmbientT, uv).rgb; vec3 tr = exp(-depth * vec3(.62, .26, .21)); vec3 body = (uFogColor * .5 + uKey * .12) * vec3(.012, .052, .058); 
#ifdef RIVER
    body = (uFogColor * .8 + uKey * .1) * vec3(.040, .085, .105);
#endif
#ifdef SEA
    float thin = smoothstep(.25, 1.1, seaH + .3 * uSwellAmp) * smoothstep(-.14, .0, seaG) * smoothstep(.16, .0, seaG) * (.35 + .65 * shoal); // light comes through a crest just before it falls
    if (seaT < 190. && under_ > 0. && dist < 400.) depth = under_; body = (uFogColor * .62 + uKey * .14 * sh) * (vec3(.016, .050, .058) + vec3(.012, .075, .062) * thin + vec3(.03, .05, .048) * smoothstep(18., 2., seaM.g) * seaM.b); tr = exp(-depth * vec3(1.1, .55, .50));
#endif
#ifdef CANAL
    // Silt and leaf mould: green-brown, and nothing to be seen below a hand's depth.
#if defined(PADDY) && !defined(CALDERA)
    depth = .30;
#endif
    tr = exp(-depth * vec3(2.6, 2.2, 3.4)); body = (uFogColor * .5 + uKey * .14 * sh) * vec3(.046, .058, .024);
#endif
#ifdef CALDERA
    if (open_sea) { depth = 60.; body = (uFogColor * .72 + uKey * .10 * sh) * vec3(.012, .046, .092); tr = vec3(0.); } // a kilometre of clear salt water
    else { // clear water over plaster: what sun there is gathers into a net of light on the floor
      depth = A > .5 && dist > wt ? min((dist - wt) * .9, 4.) : 1.; vec2 bp = dir.xz * dist, j2 = s * .8; float net = 0.;
      for (int i = 0; i < 2; i++) { float z = float(i); net += pow(1. - min(1., abs(texture(uNoise, vec3(bp * (.17 + .11 * z) + j2 + vec2(t * .010, -t * .013) * (1. - 2. * z), t * .035 + z * .4)).b - .5) * 7.), 3.); }
      bed = texture(uDirect, uv).rgb * sh * (.74 + .62 * net) + texture(uAmbientT, uv).rgb; tr = exp(-depth * vec3(.46, .075, .055)); body = (uFogColor * .55 + uKey * .22 * sh) * vec3(.030, .26, .30);
    }
#endif
    vec3 under = bed * tr * .8 + body * (1. - tr);
#ifdef POND
    vec4 fish = uKoiUp > .01 ? carp(wp + s * .10, foot) : vec4(0.); under = mix(under, fish.rgb * exp(-vec3(.62, .26, .21) * .45) * (uFogColor * .42 + uKey * .10 * sh + texture(uGlow, uv).rgb * uGlowAmt * .5), fish.a * uKoiUp * .92);
#endif
    vec3 wc = mix(under, rc, clamp(fr, 0., 1.));
#ifdef SEA
    { float a = texture(uNoise, vec3(wp / 2.3, .2 + t * .05)).a, b = texture(uNoise, vec3(wp / 6.1 + .4, .6)).b, rise = clamp(dot(s, normalize(uKeyDir.xz + vec2(1e-3))) * -1.2, -1., 1.); // froth is lumpy: lit on one side, blue-grey in its hollows
      float bump_ = mix(1., .52 + .55 * smoothstep(.25, .75, a * .55 + b * .6 - .08), smoothstep(.35, .08, foot)); wc = mix(wc, foamC * mix(vec3(.78, .87, .95), vec3(1.), bump_) * bump_ * (1. + .26 * rise - .22 * clamp(s.y, 0., 1.)), foam * (.72 + .24 * bump_)); }
#endif
    float wk = exp(-(uFog * uFog * .02 + uFog * 1.4e-3) * wt - uMist * 3.6e-4 * min(wt, 3000.) * smoothstep(60., 900., wt)); wc = mix(uDeck.x > 0. ? airC : uFogColor, wc, wk);
#if defined(RIVER) || defined(SEA) || defined(CALDERA)
    wc = mix(airC, wc, exp(-min(wt, 24000.) * (uAir + hz)));
#endif
    c += wc * water;
  }
  // Chimney smoke, or the steam of hot drinks.
  if (uSmoke > .01 && uChimney.z > 0.) { float a = plume(uv, uChimney.xy); if (uMug2.x > 0.) a = max(a, plume(uv, uMug2)); c = mix(c, uFogColor * .85 + uKey * .14, a); }
  vec3 g = texture(uGlow, uv).rgb; c += g * g * 2. * uGlowAmt;
#ifdef SEA
  if (uBeam.y > .001) c += beams(dir, uv.y > uView.z && water > .5 ? seaT : dist, max(A, water), uv);
#endif
  // Lens glare while the sun or moon is actually visible.
  if (vGlare.x > .001) { float a = length((uv - vSunAt) * vec2(uView.y, 1.)); c += uSunColor * vGlare.x * (.2 * exp(-a * 9.) + .045 * exp(-a * 2.8)); }
  float lm = dot(c, vec3(.2126, .7152, .0722)); c = mix(c, lm * vec3(.9, 1., 1.2), uNight * .42 * exp(-lm * uExposure * 5.)); // eyes lose colour in the dark, lamps keep theirs
  if (vGlare.y > .001) { // moon glare: spills past branches and ridges, dies behind cloud
    vec2 e = (uv - vMoonAt) * vec2(uView.y, 1.); float a = length(e), ray = pow(abs(cos(atan(e.y, e.x) * 3. + .5)), 24.) * exp(-a * 26.);
    c += vec3(.66, .8, 1.) * vGlare.y * (.16 * exp(-a * 13.) + .045 * exp(-a * 3.) + .1 * ray) * uMoon.z;
  }
  c *= uExposure;
  // Precipitation, lit by whatever light there is.
  vec3 pl = (uFogColor * .8 + uKey * .08) * uExposure * (1. + 1.6 * uNight * step(.01, uDeck.x)); vec2 pv = sc * vec2(uRes.x / uRes.y, 1.);
#ifdef POND
  float open_ = shelter(dir, dist);
#else
  const float open_ = 1.;
#endif
  if (uRain > .01 && open_ > .01) {
    float a = 0.;
    for (int i = 0; i < 5; i++) {
      float z = float(i), k = 7. + z * 8.; vec2 q = pv; q.x += q.y * uWindDir * -(.03 + uWind * .26) * (1. + .12 * sin(z * 4.)); q *= vec2(k * 4.2, k * .2); q.y -= t * (3.1 + z * .3);
      float col = floor(q.x); q.y += hash(vec2(col, z)) * 17.; vec2 f = fract(q); float h = hash(vec2(col, floor(q.y)) + z * 31.), len = .35 + .4 * h;
      float px = k * 4.2 / uRes.y, wd = max(.045, px * .8); // never thinner than a pixel, so it cannot flicker
      a += smoothstep(wd, 0., abs(f.x - .5)) * smoothstep(0., len * .8, f.y) * smoothstep(len, len * .85, f.y) * step(hash(vec2(col * 1.7, floor(q.y)) + z), uRain * .5 + .06) * (.24 - z * .028) * (.045 / wd * .5 + .5);
    }
    c += pl * a * (.4 + .5 * uRain) * open_;
  }
  if (uSnow > .01) { float a = 0.; for (int i = 0; i < 6; i++) { float z = float(i), s2 = 5. + z * 5.5; vec2 q = pv * s2; q.y -= t * (.75 + .12 * z); q.x -= uWindDir * t * (.2 + uWind * 2.6) + sin(t * .7 + q.y * .8 + z) * .22; vec2 id = floor(q), h = hash2(id + z * 57.), f = fract(q) - .5 - (h - .5) * .6; float r = .045 + .05 * h.x; a += smoothstep(r, r * .25, length(f)) * step(hash(id + z * 11.), .2 + uSnow * .75) * (.85 - z * .1); } c = mix(c, pl * 1.35, clamp(a, 0., .92) * open_); }
  c = tone(c); vec2 v = sc - .5; c *= 1. - dot(v, v) * .34; c += (hash(gl_FragCoord.xy + fract(t) * 61.) - .5) / 255. * 1.4; o = vec4(c, 1.);
}`

/** The same over a river, and then with a wet terrace too. Kept apart, because graphics drivers pay for such parts in every frame, used or not. */
export const COMPOSE_RIVER = COMPOSE.replace('#version 300 es\n', '#version 300 es\n#define RIVER\n')
/** A garden above a lake: a running fountain, and paving that shines in the rain. */
export const COMPOSE_GARDEN = COMPOSE.replace('#version 300 es\n', '#version 300 es\n#define GARDEN\n')
/** A small garden pond seen from under the eaves of a house: still water, carp, and no rain this side of the roof. */
export const COMPOSE_POND = COMPOSE_GARDEN.replace('#define GARDEN\n', '#define GARDEN\n#define POND\n')

export const COMPOSE_CANAL = COMPOSE.replace('#version 300 es\n', '#version 300 es\n#define CANAL\n')
/** Flooded fields on a hillside: each lies a whole number of steps above or below the nearest, and mirrors from its own height. */
/** A pool on a terrace, and the sea a long way below it: two waters that have nothing in common but the sky. `fall` is the drop between them. */
export const COMPOSE_CALDERA = (fall: number) => COMPOSE_PADDY(fall / 12).replace('#define PADDY\n', '#define PADDY\n#define CALDERA\n')
export const COMPOSE_PADDY = (step: number) => COMPOSE_CANAL.replace('#define CANAL\n', `#define CANAL\n#define PADDY\n#define FIELD ${step.toFixed(3)}\n`)
const SEA = `
#ifdef SEA
float shoalOf(vec4 m){ return smoothstep(13., 1.5, m.g) * m.b; }
float seaAt(vec2 p, out vec4 m, out float g, out float amp){
  float n; m = chart(p); g = crest(p, m.r, amp, n); float near = shoalOf(m); amp *= mix(.35, 1., m.b) * (1. + .75 * near);
  float w = g < 0. ? mix(.17, .060, near) : mix(.20, .15, near), h = amp * exp(-g * g / (w * w)); // steep in front, long behind
  h += amp * .55 * smoothstep(1.2, -1.2, m.g) * exp(-max(g, 0.) * 9.) * smoothstep(-.06, .0, g); // it piles up where it cannot go on
  return min(h - .30 * uSwellAmp, 3.2);
}
// Wind waves on the backs of the swell, and cat's paws where gusts touch down.
vec2 chop(vec2 p, float foot, out float rough){
  float t = uTime; vec2 w = vec2(uWindDir * .8, -.6), s = vec2(0.); float paw = smoothstep(.36, .60, texture(uNoise, vec3((p * vec2(1., .42) - w * t * 1.6) / 760., .5 + t * .0006)).b * .65 + texture(uNoise, vec3((p * vec2(1., .5) - w * t * 2.2) / 190., .2 + t * .0012)).b * .35);
  float amp = (.075 + .17 * uWind) * mix(.45, 1.35, paw); rough = .0004;
  for (int i = 0; i < 6; i++) { float L = i == 0 ? 31. : i == 1 ? 14. : i == 2 ? 6.1 : i == 3 ? 2.7 : i == 4 ? 1.2 : .5, k = smoothstep(.75, .14, foot / L); if (k < .01) { rough += amp * amp * .05; continue; } vec2 q = p * vec2(.72, 1.) / (L * 4.) - w * t * (.035 + .02 * float(i)) / sqrt(L); float z = t * .022 / sqrt(L) + float(i) * .19;
    vec2 g = vec2(texture(uNoise, vec3(q, z)).b, texture(uNoise, vec3(q + .43, z + .3)).b) - .5; s += g * amp * k * (i == 0 ? .55 : i == 1 ? .9 : 1.2); rough += amp * amp * (1. - k) * .05; }
  rough += uRain * .0012; return s;
}
// Lace: foam tears open into cells as it ages. The second number is how much of it is left, 0..1.
float lace(vec2 p, float much, float foot){
  p += 1.5 * (vec2(texture(uNoise, vec3(p / 9., .15)).b, texture(uNoise, vec3(p / 9. + .4, .65)).b) - .5); float a = texture(uNoise, vec3(p / 13., uTime * .006)).a, b = texture(uNoise, vec3(p / 5.1 + .3, .4 + uTime * .010)).a, c = texture(uNoise, vec3(p / 3.1, .8)).b;
  float v = 1. - (a * .50 + b * .32 + (1. - c) * .18); v = clamp((v - .28) * 2.3, 0., 1.); float soft = .10 + .5 * smoothstep(.05, .6, foot); return smoothstep(1. - much, 1. - much + soft + .22 * much, v) * smoothstep(0., .12, much);
}
uniform vec4 uBeam, uLampAt; // turn, strength, air, sine of the dip; where the lamp stands
vec3 beams(vec3 dir, float dist, float solid, vec2 uv){
  vec3 L = uLampAt.xyz; float I = 0., r = length(L), face = -1.; vec3 back = -L / r; if (dist > r - 7. && dist < r + 40.) dist = r; // the tower itself: one clean distance for all of it
  for (int i = 0; i < 4; i++) { float a = uBeam.x + float(i) * 1.5707963; vec3 B = vec3(sin(a), uBeam.w, cos(a)); float b = dot(dir, B), d = -dot(dir, L), e = -dot(B, L), q = 1. - b * b + .0005, s = (e - b * d) / q, t = (b * e - d) / q; face = max(face, dot(B, back));
    if (s > 0. && t > 0.) { vec3 v = L + B * s - dir * t; float w = .55 + .020 * s; I += exp(-dot(v, v) / (2. * w * w)) / (w * sqrt(q)) * exp(-s * (.0012 + .012 * uBeam.z)) * smoothstep(.2, 1.3, s) * (.55 + 1.5 * smoothstep(.2, -1., b)) * mix(1., smoothstep(-4., 8., dist - t), solid); } }
  vec2 at = vec2(.5 + L.x / L.z / (2. * uView.x), uView.z - L.y / L.z * uView.y / (2. * uView.x)); float o_ = length((uv - at) * vec2(uView.y, 1.)), f = smoothstep(.965, 1., face);
  return vec3(1., .87, .66) * uBeam.y * (I * (.10 + 1.1 * uBeam.z) + (.03 + f * f) * (.9 * exp(-o_ * 170.) + .10 * exp(-o_ * 26.) + .022 * exp(-o_ * 6.)) * 5.);
}
#endif
`
/** An open sea breaking on rocks, and a lighthouse. */
export const COMPOSE_SEA = COMPOSE.replace('#version 300 es\n', '#version 300 es\n#define SEA\n').replace('/*SEA*/', SWELL + SEA)
export const COMPOSE_WET = COMPOSE_RIVER.replace('#define RIVER\n', '#define RIVER\n#define WET_DECK\n')

/** An oil flame: a small bright leaf of light with a dark foot, in a wide soft glow. */
export const FLAME_FRAG = HEAD + `in float v; uniform float uTime, uLean; out vec4 o; void main(){
  vec2 p = (gl_PointCoord - .5) * 2.; p.y = -p.y; float r = length(p); vec2 q = p * 6.5; q.x -= (q.y + 1.) * (uLean * .5 + (v - 1.) * .7); float h = clamp((q.y + 1.) / (2.1 * max(v, .01)), 0., 1.), w = .52 * sqrt(h) * (1. - h) * 2.2 + .02;
  float body = smoothstep(w, w * .35, abs(q.x)) * step(-1., q.y) * smoothstep(1., .85, h); vec3 c = mix(vec3(1., .42, .08), vec3(1., .86, .52), smoothstep(.0, .5, h) * body) * body;
  o = vec4(c + vec3(1., .46, .13) * (exp(-r * 6.5) * .42 + exp(-r * 2.6) * .07) * smoothstep(1., .6, r) * v, 0.) * step(.01, v); }`

export const FIREFLY_VERT = `#version 300 es
layout(location=0) in vec4 a; uniform float uPx; out float v; void main(){ gl_Position = vec4(a.xy, 0., 1.); gl_PointSize = a.z * uPx; v = a.w; }`
export const FIREFLY_FRAG = HEAD + `in float v; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; float g = exp(-r * r * 26.) * 1.5 + exp(-r * 4.2) * .34 * smoothstep(1., .5, r); o = vec4(vec3(.86, 1., .38) * g * v, 0.); }`

/** A swallow-tailed flag, 20 by 5 patches bent by the wind: it hangs in folds when the air is still and streams out as the wind rises. */
export const FLAG_VERTS = 20 * 5 * 6
export const FLAG_VERT = `#version 300 es
uniform vec4 uHoist, uCrop; uniform float uAspect, uPhase, uStream, uShake, uWay; out vec2 q; out float fold; // hoist: top corner x and y, height, length, in widths of the picture
void main(){
  int c = gl_VertexID / 6, k = gl_VertexID % 6; q = (vec2(c % 20, c / 20) + vec2(k == 1 || k == 2 || k == 4, k == 2 || k == 4 || k == 5)) / vec2(20., 5.);
  float s = q.x * (1. - .36 * (1. - abs(q.y * 2. - 1.))), a = mix(mix(1.02, 1.44, q.y), .06, uStream) * smoothstep(-.30, .30, s) + .07 * sin(uPhase * .23) * uStream;
  float w = s * 8.5 - uPhase + q.y * 1.2, grow = smoothstep(0., .5, s); fold = cos(w) * smoothstep(0., .25, s) * mix(.6, 1., uShake);
  vec2 along = vec2(cos(a), sin(a)), p = (along * s + vec2(-along.y, along.x) * mix(.020, .060, uShake) * grow * sin(w)) * uHoist.w;
  p.y += q.y * uHoist.z * mix(1., mix(.6, 1., uStream), grow); p.x *= uWay;
  vec2 uv = (vec2(uHoist.x + p.x, uHoist.y + p.y * uAspect) - uCrop.xy) / uCrop.zw; gl_Position = vec4(uv.x * 2. - 1., 1. - uv.y * 2., 0., 1.);
}`
export const FLAG_FRAG = HEAD + `in vec2 q; in float fold; uniform vec3 uColor, uAmb, uSunlit, uLit, uFogColor; uniform float uExposure, uKeep; out vec4 o;` + TONE + `
void main(){
  vec2 e = vec2(1. - q.x, min(q.y, 1. - q.y)) / max(fwidth(q), vec2(1e-4)); float edge = clamp(e.x, 0., 1.) * clamp(e.y + .3, 0., 1.); // soft for one pixel, as the canvas does not smooth edges
  vec3 lit = uColor * (uAmb * (1. + .28 * fold) + uSunlit * (.62 + .38 * fold) + uLit * (.8 + .35 * fold)); // sun comes through the cloth from either side
  o = vec4(tone(mix(uFogColor, lit, uKeep) * uExposure), edge);
}`

/** Flash lamps on a far tower: each goes off for a moment, again and again, at its own times. */
export const SPARK_VERT = `#version 300 es
layout(location=0) in vec2 a; uniform vec4 uCrop; uniform float uPx, uTime; out float v; float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
void main(){ float id = float(gl_VertexID), rate = .9 + 1.3 * h(id + 3.), turn = uTime * rate + h(id) * 7., n = floor(turn), f = fract(turn); v = step(h(n * 1.7 + id * 3.1), .55) * smoothstep(0., .04, f) * (1. - smoothstep(.05, .17, f)) * (.5 + .8 * h(id * 7. + n));
  vec2 uv = (a + (vec2(h(id + n), h(id * 2. + n)) - .5) * .003 - uCrop.xy) / uCrop.zw; gl_Position = v > .01 ? vec4(uv.x * 2. - 1., 1. - uv.y * 2., 0., 1.) : vec4(2., 2., 2., 1.); gl_PointSize = uPx; }`
export const SPARK_FRAG = HEAD + `in float v; uniform float uPower; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; o = vec4(vec3(1., .97, .90) * (exp(-r * r * 22.) * 1.5 + exp(-r * 4.5) * .30 * smoothstep(1., .5, r)) * v * uPower, 0.); }`

/** People passing by. Three passes: the soft shadow at their feet, their reflection in a wet street, and themselves. The ground they walk on tells how much light falls on them. */
export const WALKER_VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 a; layout(location=1) in vec4 b; // where they are, size and whether turned left; cell of the picture, shade, umbrella
uniform vec4 uCrop, uView; uniform vec2 uCell, uGrid; uniform int uPass; uniform sampler2D uDirect, uAmbientT, uAlbedo; out vec2 q, cell; flat out vec3 lit; flat out vec4 k; out vec2 at; out float away;
vec2 see(vec3 p){ return vec2(.5 + p.x / (p.y * 2. * uView.x), uView.z + (uView.w - p.z) / (p.y * 2. * uView.x) * uView.y); }
void main(){
  int n = gl_VertexID; q = vec2(n == 1 || n == 2 || n == 4, n == 2 || n == 4 || n == 5); cell = (b.xy + vec2(a.w > .5 ? 1. - q.x : q.x, q.y)) / uGrid; k = vec4(a.w > .5 ? -1. : 1., b.z, b.w, a.y);
  vec3 p = vec3(a.x + (q.x - .5) * uCell.x * a.z, a.y, ((1. - q.y) * uCell.y - .04) * a.z); if (uPass == 0) p = vec3(a.x + (q.x - .5) * 1.1, a.y + (.5 - q.y) * .8, 0.); else if (uPass == 1) p.z = -p.z;
  vec3 sum = vec3(0.); float w = 0.; // light on the paving round their feet, whatever it comes from
  for (int i = 0; i < 9; i++) { vec2 g = see(vec3(a.x + (float(i % 3) - 1.) * .7, a.y + (float(i / 3) - 1.) * .8, 0.)); if (g.x < .0 || g.x > 1. || g.y > .995) continue; vec3 al = texture(uAlbedo, g).rgb; al *= al; float f = smoothstep(.02, .06, dot(al, vec3(.33))); sum += f * (texture(uDirect, g).rgb + texture(uAmbientT, g).rgb) / max(al, vec3(.03)); w += f; }
  lit = sum / max(w, .001); at = see(p); away = length(vec3(p.x, p.y, p.z - uView.w)); vec2 uv = (at - uCrop.xy) / uCrop.zw; gl_Position = vec4(uv.x * 2. - 1., 1. - uv.y * 2., 0., 1.);
}`
export const WALKER_FRAG = HEAD + `in vec2 q, cell, at; in float away; flat in vec3 lit; flat in vec4 k; uniform int uPass; uniform sampler2D uFolk, uShape, uDepth; uniform vec3 uFogColor; uniform float uExposure, uAir, uWet; out vec4 o;` + TONE + `
void main(){
  float stand = 2. * pow(15000., texture(uDepth, at).r), clear = uPass == 0 ? 1. : smoothstep(-.9, -.3, stand - (uPass == 1 ? min(away, stand) : away)), keep = exp(-away * uAir);
  if (uPass == 0) { float r = length((q - .5) * 2.); o = vec4(0., 0., 0., .5 * exp(-r * r * 3.) * smoothstep(1., .7, r) * keep * step(k.w - 1.2, stand)); return; }
  vec4 c = texture(uFolk, cell); vec2 s = texture(uShape, cell).rg * 2. - 1.; s.x *= k.x; float a = c.a * clear; if (a < .01) discard;
  vec3 col = c.rgb * c.rgb * mix(.75, 1.15, k.y) * lit * (.50 + .30 * s.y + .42 * s.x * s.x); // lamps and sky from above, shop windows from both sides
  col = tone(mix(uFogColor, col, keep) * uExposure); o = vec4(col, a * (uPass == 1 ? uWet * .34 * q.y * q.y : 1.));
}`

/** Prayer flags on a line: each cloth hangs from its top edge, lifts with the gust that is passing along the line, and ripples. */
export const PRAYER_VERTS = 6 * 8 * 6
export const PRAYER_VERT = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uCrop; uniform float uAspect, uPhase, uLift, uShake, uWay, uTime, uPx; out vec2 q; out float fold; flat out vec3 k; // a: the ends of the top edge; b: length, colour, phase, metres away
void main(){
  int c = gl_VertexID / 6, n = gl_VertexID % 6; q = (vec2(c % 6, c / 6) + vec2(n == 1 || n == 2 || n == 4, n == 2 || n == 4 || n == 5)) / vec2(6., 8.); float len = b.x, along = a.x * 9.; vec2 rim = min(vec2(.8 * uPx) / vec2(length(a.zw - a.xy), len / uAspect), .35); q = mix(-rim, 1. + rim, q); // a pixel of margin all round, for soft edges
  float gust = .5 + .5 * sin(uTime * 1.1 - along * uWay + b.z * .25), lift = clamp(uLift * (.55 + .75 * gust) + .05 * sin(uTime * .9 + b.z), 0., 1.) * 1.25, w = q.y * 5.2 - uPhase - along * 1.5 * uWay + b.z + q.x * 1.7; float deep = q.y * q.y * .5 + q.y * .5;
  vec2 top = mix(a.xy, a.zw, q.x); top.y += len * (.05 * sin(q.x * 3.1416) + uShake * .07 * sin(uTime * 3.1 - along * 2.));                    // the cloth sags between its two stitches, and the line jumps
  vec2 hang = vec2(sin(lift) * .80 * uWay + .05 * sin(b.z * 3.), cos(lift)) * deep, side = vec2(hang.y, -hang.x); hang += side * mix(.03, .11, uShake) * sin(w); hang.x += (q.x - .5) * .10 * q.y * sin(b.z * 5. + uTime * .7) + .04 * sin(w * .7 + q.x * 3.) * q.y;
  fold = cos(w) * (.25 + .75 * uShake) * smoothstep(0., .35, q.y) + .35 * sin(q.x * 9. + b.z * 4.) * q.y * (1. - uShake); k = b.yzw;
  vec2 p = top + hang * len * vec2(1., uAspect), uv = (p - uCrop.xy) / uCrop.zw; gl_Position = vec4(uv.x * 2. - 1., 1. - uv.y * 2., 0., 1.);
}`
export const PRAYER_FRAG = HEAD + `in vec2 q; in float fold; flat in vec3 k; uniform vec3 uAmb, uSunlit, uLit, uFogColor; uniform float uExposure, uAir, uWet; out vec4 o;` + TONE + `
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 w = max(fwidth(q), vec2(1e-4)), e = min(q, 1. - q) / max(vec2(length(vec2(dFdx(q.x), dFdy(q.x))), length(vec2(dFdx(q.y), dFdy(q.y)))), vec2(1e-4)); float edge = clamp(e.x + .5, 0., 1.) * clamp(e.y + .5, 0., 1.);
  int i = int(k.x + .5); vec3 c = i == 0 ? vec3(.075, .135, .36) : i == 1 ? vec3(.58, .56, .52) : i == 2 ? vec3(.42, .060, .050) : i == 3 ? vec3(.060, .25, .115) : vec3(.60, .43, .070);
  float age = fract(sin(k.y * 91.7) * 437.5); c = mix(c, vec3(dot(c, vec3(.35, .5, .15))) * 1.1 + .05, .18 + .34 * age);                       // sun and wind have bleached some more than others
  float line = q.y * 13., ink = step(.38, fract(line)) * step(.30, h2(vec2(floor(q.x * 34.), floor(line)) + floor(k.y * 9.))) * step(.1, q.x) * step(q.x, .9) * step(.08, q.y) * step(q.y, .93); vec2 m = abs(q - vec2(.5, .48)); float seal = step(max(m.x, m.y * .9), .20); ink = mix(ink, step(.5, h2(floor(q * vec2(22., 24.)) + floor(k.y * 5.))) * step(max(m.x, m.y * .9), .18), seal);
  c *= 1. - .42 * ink * smoothstep(.030, .012, w.y); c *= 1. - .35 * uWet;                                                                    // woodblock prayers, where they are near enough to read
  float hem = smoothstep(.05, .0, min(q.x, 1. - q.x)) * .18 + smoothstep(.06, .0, q.y) * .25; c *= 1. - hem;
  vec3 lit = c * (uAmb * (1. + .30 * fold) + uSunlit * (.58 + .42 * fold) + uLit * step(k.z, 30.) * (.8 + .3 * fold)); o = vec4(tone(mix(uFogColor, lit, exp(-k.z * uAir)) * uExposure), edge * .97);
}`

/** Threads of water falling in an arc: a string of beads that keep their shape on the way down. */
export const FALL_STEPS = 10
export const FALL_VERT = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in float c; uniform vec4 uCrop; uniform vec2 uLean; uniform float uSize; out vec2 q; out vec2 clock; // from, to; bow, seconds, distance, first seen; last seen
void main(){
  int step_ = gl_VertexID / 6, k = gl_VertexID % 6; float s = mix(b.w, c, (float(step_) + float(k == 2 || k == 4 || k == 5)) / 10.), side = (k == 1 || k == 2 || k == 4) ? 1. : -1.;
  vec2 p = mix(a.xy, a.zw, s) + vec2(uLean.x * s * s / b.z, 4. * b.x * s * (1. - s)); p.x += side * uSize / b.z * mix(1.1, .8, s); q = vec2(side, s); clock = vec2(b.y, float(gl_InstanceID) * 7.31);
  vec2 uv = (p - uCrop.xy) / uCrop.zw; gl_Position = vec4(uv.x * 2. - 1., 1. - uv.y * 2., 0., 1.);
}`
export const FALL_FRAG = HEAD + `in vec2 q; in vec2 clock; uniform sampler3D uNoise; uniform vec3 uAmb, uSunlit, uLit, uFogColor; uniform float uTime, uExposure, uKeep, uFlow; out vec4 o;` + TONE + `
void main(){
  float when = q.y * clock.x - uTime, n = texture(uNoise, vec3(when * 2.1 + clock.y, clock.y * .37, .2)).b, m = texture(uNoise, vec3(when * 7.3 + clock.y, clock.y * .61, .7)).b; // the same drop all the way down
  float wide = mix(.42, .95, smoothstep(.35, .65, m)) * mix(1., .75, q.y), bead = mix(1., smoothstep(.40, .58, n * .5 + m * .5), smoothstep(.15, .8, q.y)), body = smoothstep(wide, wide * .35, abs(q.x + (n - .5) * .9 * q.y)) * bead;
  vec3 lit = uAmb * (.55 + .9 * m) + uSunlit * (.25 + 2.2 * pow(m, 4.) * 4.) + uLit; o = vec4(tone(mix(uFogColor, lit, uKeep) * uExposure), body * .62 * uFlow);
}`

/** Spray: each puff leaves the rock when its crest arrives, and falls back where the wind takes it. */
export const SPRAY_VERT = `#version 300 es
precision highp float; precision highp sampler3D;
#define texture(map, at) textureLod(map, at, 0.)
layout(location=0) in vec4 a; layout(location=1) in vec2 nrm; uniform sampler3D uNoise; uniform float uTime, uWind, uWindDir; uniform vec4 uCrop, uView; out vec2 q; flat out vec4 k;
` + SWELL + `float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
void main(){
  int c = gl_VertexID % 6, puff = gl_VertexID / 6; vec2 side = vec2(c == 1 || c == 2 || c == 4 ? 1. : -1., c == 2 || c == 4 || c == 5 ? 1. : -1.); float id = float(gl_InstanceID) * 31. + float(puff), amp, n, g = crest(a.xy, a.z, amp, n); if (g < 0.) { amp = 0.; g = 9.; }
  float r1 = h1(id + n * 7.1), r2 = h1(id * 1.7 + n * 3.3 + 5.), r3 = h1(id * 2.3 + n + 9.), age = g * PERIOD - r2 * .32, punch = amp * (.55 + .9 * a.w), high = max(punch - .28, 0.) * 2.9 * (.25 + .75 * r1 * r1 + .25 * r1), up = sqrt(19.6 * high), life = 2. * up / 9.8 + .25;
  vec3 p = vec3(a.x, .15 + up * age - 4.9 * age * age * .92, a.y); vec2 out_ = nrm * (.4 + 2.2 * r3) * sqrt(punch) + vec2(nrm.y, -nrm.x) * (r2 - .5) * 2.6 - uSwellDir.xy * -1.1 + vec2(uWindDir, -.35) * uWind * 5. * (.3 + age); p.xz += out_ * age + vec2(-nrm.y, nrm.x) * (r1 - .5) * 1.6;
  float f = age / max(life, .1), on = step(0., age) * step(f, 1.) * step(.02, high), size = (.22 + .42 * r3 + .75 * f) * (.55 + .5 * sqrt(high)), fall = up - 9. * age; vec2 way = normalize(vec2(out_.x * .8, abs(fall) + .6)), wide = vec2(way.y, -way.x); float long_ = 1. + .9 * clamp(abs(fall) / 6., 0., 1.); vec2 at = wide * side.x * size * .8 + way * side.y * size * long_; p.x += at.x; p.y += at.y; // flung water is drawn out along its flight
  vec2 uv = vec2(.5 + p.x / p.z / (2. * uView.x), uView.z - (p.y - uView.w) / p.z * uView.y / (2. * uView.x)); vec2 s = (uv - uCrop.xy) / uCrop.zw; q = side; k = vec4(r1 * 7. + r3, (1. - f) * (1. - f * .4) * smoothstep(0., .08, f) * clamp(high * .9, .2, 1.), length(p - vec3(0., uView.w, 0.)), f);
  gl_Position = on > .5 ? vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.) : vec4(2., 2., 2., 1.);
}`
export const SPRAY_FRAG = HEAD + `in vec2 q; flat in vec4 k; uniform sampler3D uNoise; uniform sampler2D uDepth; uniform vec2 uRes; uniform vec4 uCrop; uniform vec3 uFogColor, uKey; uniform float uExposure, uTime; out vec4 o;` + TONE + `
void main(){
  float r = length(q); if (r > 1.) discard; float n = texture(uNoise, vec3(q * .16 + k.x, k.x * .31)).b, m = texture(uNoise, vec3(q * .55 + k.x * 1.7, k.x * .7 + k.w * .2)).b, d = texture(uNoise, vec3(q * 1.9 + k.x * 2.3, k.x)).g;
  float e = texture(uNoise, vec3(q.x * 1.25 + k.x * 3.1, q.y * .5 - k.w * .35, k.x * .9)).b, body = smoothstep(.40 + .26 * r + .20 * k.w, .66 + .14 * r, n * .30 + m * .32 + e * .38 + .14 * (1. - r)), drops = smoothstep(.60, .74, d) * smoothstep(1., .3, r) * (.5 + .5 * k.w); vec2 uv = uCrop.xy + vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes * uCrop.zw; float there = 2. * pow(15000., texture(uDepth, uv).r);
  float a = clamp(body + drops, 0., 1.) * smoothstep(1., .55, r) * k.y * smoothstep(-.06, .0, there / k.z - 1.) ; o = vec4(tone((uFogColor * .82 + uKey * .34) * uExposure), a * .78);
}`

/** Petals or leaves on the air: small turning shapes, lit like everything else in the picture. */
export const PETAL_VERT = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform float uPx; out vec4 v; void main(){ gl_Position = vec4(a.xy, 0., 1.); gl_PointSize = a.z * uPx; v = vec4(a.w, b.xyz); }`
export const PETAL_FRAG = HEAD + `in vec4 v; uniform vec3 uColor, uAmb, uSunlit, uLit; uniform float uExposure, uLobes; out vec4 o;` + TONE + `
void main(){
  vec2 p = (gl_PointCoord - .5) * 2.; float c = cos(v.y), s = sin(v.y); p = mat2(c, -s, s, c) * p; p.x /= max(abs(v.z), .16); // turned towards or away from us
  float r = length(vec2(p.x * 1.35, p.y)), notch = .16 * smoothstep(.35, 0., abs(p.x)) * step(0., p.y);
  if (uLobes > .5) { // a maple leaf: five pointed lobes, the middle one longest, and a stalk
    float a = abs(atan(p.x, p.y)), one = 1. - a * 1.25, two = .97 - abs(a - .98) * 1.2, low = .74 - abs(a - 1.92) * 1.1, out_ = max(max(one, two), max(low, .36 * smoothstep(3.1, 2.2, a) + .08)) + .035 * sin(a * 17.);
    r = min(length(p) / max(out_, .05) * .72, p.y < 0. && p.y > -.8 ? abs(p.x) * 11. : 9.); notch = 0.; }
  float edge = 1. - smoothstep(.62 - v.w, .8 + v.w, r + notch); vec3 lit = uColor * (uAmb + uLit + uSunlit * (.25 + .75 * abs(v.z)));
  o = vec4(tone(lit * uExposure), edge * v.x);
}`
