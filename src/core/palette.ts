export interface ScenePalette {
  /**
   * Sky gradient, zenith → horizon (6 stops):
   * [zenith, upperMid, mid, lowerMid, nearHorizon, horizon].
   * Six rather than four so twilight's indigo-over-orange stack — the whole
   * character of dawn and dusk — is actually representable.
   */
  sky: [string, string, string, string, string, string]
  /**
   * Tight, hot halo immediately around the sun (Mie forward-scatter).
   * Alias of `glowCore`; kept as `glow` because layers key their warm accents
   * off it.
   */
  glow: string
  /** Tight, hot halo immediately around the sun. */
  glowCore: string
  /**
   * The far, wide dome of the bloom. A single `glow` cannot drive both a 60px
   * halo and a 1000px sky aureole — they are different colors at sunset, when
   * the core stays yellow-white while the edge goes deep orange-red.
   */
  glowEdge: string
  /** Distance-fog tint layered between mountain ranges. */
  haze: string
  /**
   * Firewatch-style silhouette ramp, far → near:
   * [0] far peaks, [1] snow caps, [2] mid range, [3] forest,
   * [4] meadow, [5] water base.
   */
  ramp: [string, string, string, string, string, string]
  ambient: string
  lightIntensity: number
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function lerpHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const channel = (shift: number) => {
    const ca = (pa >> shift) & 0xff
    const cb = (pb >> shift) & 0xff
    return Math.round(ca + (cb - ca) * t)
  }
  return (
    '#' +
    [channel(16), channel(8), channel(0)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  )
}

export function shadeHex(hex: string, factor: number): string {
  return lerpHex('#000000', hex, clamp(factor, 0, 1))
}

function hexToRgbChannels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  switch (max) {
    case r:
      h = (g - b) / d + (g < b ? 6 : 0)
      break
    case g:
      h = (b - r) / d + 2
      break
    default:
      h = (r - g) / d + 4
  }
  return [h / 6, s, l]
}

function hueToRgbChannel(p: number, q: number, t: number): number {
  if (t < 0) t += 1
  if (t > 1) t -= 1
  if (t < 1 / 6) return p + (q - p) * 6 * t
  if (t < 1 / 2) return q
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
  return p
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255)
    return [v, v, v]
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return [
    Math.round(hueToRgbChannel(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgbChannel(p, q, h) * 255),
    Math.round(hueToRgbChannel(p, q, h - 1 / 3) * 255),
  ]
}

/**
 * Re-lightens a palette hex authored as a FINAL, unlit on-screen pixel color
 * into a neutral reflectance suitable as a REAL (lit) material's albedo.
 *
 * Every ScenePalette color (ramp, ambient, haze, ...) bakes in day/night
 * brightness, because the SVG and WebGL-hybrid renderers paint these values
 * directly with no lighting model at all — for them, the color IS the final
 * pixel. The 3D scene's lit meshes (terrain, forest, ground, cabin, dock,
 * rocks) feed these same palette colors in as a `meshStandardMaterial`'s
 * `color`/vertex-color — i.e. as albedo, which then gets multiplied by
 * SceneLighting's own independently-computed day/night light intensity.
 * Feeding an already-near-black night ramp color to a material that's ALSO
 * about to be lit by near-zero night light multiplies two darkening curves
 * together, crushing the result to near-total black — this is what made the
 * cabin walls disappear at night while the (unlit, emissive) windows kept
 * glowing right next to them.
 *
 * The fix is the standard PBR separation of concerns: a surface's albedo is
 * a property of the surface, not of the light falling on it. This keeps a
 * color's hue and saturation — the actual "what color, what mood" content,
 * genuinely worth preserving as time-of-day color-grading (rock reading
 * cooler at night, warmer at golden hour) — while flooring its lightness so
 * it never goes so dark that multiplying by a second, real darkening curve
 * crushes it past readable. Real lights are then 100% of what makes a lit
 * surface dim at night, exactly once, instead of twice.
 */
export function albedoHex(hex: string, minLightness = 0.4): string {
  const [r, g, b] = hexToRgbChannels(hex)
  const [h, s, l] = rgbToHsl(r, g, b)
  const [nr, ng, nb] = hslToRgb(h, s, Math.max(l, minLightness))
  return (
    '#' +
    [nr, ng, nb]
      .map((v) => clamp(v, 0, 255).toString(16).padStart(2, '0'))
      .join('')
  )
}

// Keyed to SUN ELEVATION (degrees), not clock time, so colors always match
// the sun's actual position in every season. Symmetric dawn/dusk. Ramps are
// modeled on the Firewatch / WPA-poster look: warm light at the horizon
// stepping down to dark saturated foregrounds, greens by day, indigo at night.
type Keyframe = Omit<ScenePalette, 'glow'>

const KEYFRAMES: Array<[number, Keyframe]> = [
  [-90, {
    sky: ['#050614', '#080b1c', '#0a0d24', '#101530', '#151b33', '#1a2138'],
    glowCore: '#2a3352',
    glowEdge: '#1a2540',
    haze: '#0d1226',
    ramp: ['#262f4d', '#46527a', '#1c2440', '#12182e', '#0c111f', '#070b16'],
    ambient: '#202944',
    lightIntensity: 0.06,
  }],
  [-18, {
    sky: ['#060818', '#090e20', '#0c1128', '#131a38', '#182040', '#1e2745'],
    glowCore: '#3c4468',
    glowEdge: '#232c4e',
    haze: '#101731',
    ramp: ['#2b3557', '#4d5a84', '#202a4a', '#141b34', '#0e1324', '#080d1a'],
    ambient: '#232f4f',
    lightIntensity: 0.08,
  }],
  [-12, {
    sky: ['#0a0f2a', '#101538', '#171d42', '#22244c', '#2b2b55', '#4a3963'],
    glowCore: '#8b4f6c',
    glowEdge: '#553a66',
    haze: '#2c2650',
    ramp: ['#3c3a66', '#6a5f92', '#2e2f56', '#1e2140', '#14172c', '#0c101f'],
    ambient: '#35395e',
    lightIntensity: 0.14,
  }],
  [-6, {
    sky: ['#131641', '#232050', '#33265c', '#4a3064', '#613a6b', '#a04c62'],
    glowCore: '#e0705c',
    glowEdge: '#95436a',
    haze: '#533762',
    ramp: ['#55406f', '#8f6e93', '#45355e', '#2d2547', '#1d1a33', '#121425'],
    ambient: '#5c4467',
    lightIntensity: 0.25,
  }],
  [0, {
    sky: ['#2a2a5e', '#4a3366', '#6a3d6e', '#8f4569', '#b44e63', '#ef6a4c'],
    glowCore: '#ffa261',
    glowEdge: '#ef653c',
    haze: '#8a4f63',
    ramp: ['#7c4a63', '#d99a86', '#5d3a55', '#3c2a46', '#282038', '#1a1830'],
    ambient: '#b06a54',
    lightIntensity: 0.4,
  }],
  [6, {
    sky: ['#33549e', '#585b99', '#7d6394', '#a67683', '#cf8a6f', '#ffc078'],
    glowCore: '#ffd79a',
    glowEdge: '#ffa257',
    haze: '#b98a80',
    ramp: ['#8a6a80', '#ecc2a4', '#6d5570', '#4a3f58', '#333048', '#232640'],
    ambient: '#d29a70',
    lightIntensity: 0.62,
  }],
  [15, {
    sky: ['#3d7ac0', '#548bca', '#6b9cd4', '#88b1de', '#a5c6e8', '#dbeafa'],
    glowCore: '#ffe9c2',
    glowEdge: '#ffc97f',
    haze: '#b9d0e6',
    ramp: ['#7d99bb', '#f4f8fc', '#52759b', '#2e5a50', '#48734a', '#2c5c86'],
    ambient: '#f0e8dc',
    lightIntensity: 0.9,
  }],
  [90, {
    sky: ['#2f6fd0', '#3f85db', '#4f9be5', '#6eafeb', '#8cc3f0', '#cfe8fa'],
    glowCore: '#fff8e8',
    glowEdge: '#ffe9bd',
    haze: '#cfe2f2',
    ramp: ['#8fb0cf', '#ffffff', '#5b82a8', '#2f6055', '#4f7f4c', '#2f6da0'],
    ambient: '#ffffff',
    lightIntensity: 1,
  }],
]

function lerpTuple<N extends readonly string[]>(a: N, b: N, t: number): N {
  return a.map((c, i) => lerpHex(c, b[i], t)) as unknown as N
}

export function scenePalette(elevationDeg: number): ScenePalette {
  const e = clamp(elevationDeg, -90, 90)
  let i = 0
  while (i < KEYFRAMES.length - 2 && e > KEYFRAMES[i + 1][0]) i++
  const [e0, a] = KEYFRAMES[i]
  const [e1, b] = KEYFRAMES[i + 1]
  const t = clamp((e - e0) / (e1 - e0), 0, 1)
  const glowCore = lerpHex(a.glowCore, b.glowCore, t)
  return {
    sky: lerpTuple(a.sky, b.sky, t),
    glow: glowCore,
    glowCore,
    glowEdge: lerpHex(a.glowEdge, b.glowEdge, t),
    haze: lerpHex(a.haze, b.haze, t),
    ramp: lerpTuple(a.ramp, b.ramp, t),
    ambient: lerpHex(a.ambient, b.ambient, t),
    lightIntensity: a.lightIntensity + (b.lightIntensity - a.lightIntensity) * t,
  }
}
