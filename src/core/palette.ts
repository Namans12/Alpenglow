export interface ScenePalette {
  /** Sky gradient, zenith → horizon (4 stops). */
  sky: [string, string, string, string]
  /** Horizon bloom color around the sun at dawn/dusk. */
  glow: string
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

// Keyed to SUN ELEVATION (degrees), not clock time, so colors always match
// the sun's actual position in every season. Symmetric dawn/dusk. Ramps are
// modeled on the Firewatch / WPA-poster look: warm light at the horizon
// stepping down to dark saturated foregrounds, greens by day, indigo at night.
const KEYFRAMES: Array<[number, ScenePalette]> = [
  [-90, {
    sky: ['#050614', '#0a0d24', '#101530', '#1a2138'],
    glow: '#1a2138',
    haze: '#0d1226',
    ramp: ['#262f4d', '#46527a', '#1c2440', '#12182e', '#0c111f', '#070b16'],
    ambient: '#202944',
    lightIntensity: 0.06,
  }],
  [-18, {
    sky: ['#060818', '#0c1128', '#131a38', '#1e2745'],
    glow: '#253052',
    haze: '#101731',
    ramp: ['#2b3557', '#4d5a84', '#202a4a', '#141b34', '#0e1324', '#080d1a'],
    ambient: '#232f4f',
    lightIntensity: 0.08,
  }],
  [-12, {
    sky: ['#0a0f2a', '#171d42', '#2b2b55', '#4a3963'],
    glow: '#7a4a68',
    haze: '#2c2650',
    ramp: ['#3c3a66', '#6a5f92', '#2e2f56', '#1e2140', '#14172c', '#0c101f'],
    ambient: '#35395e',
    lightIntensity: 0.14,
  }],
  [-6, {
    sky: ['#131641', '#33265c', '#613a6b', '#a04c62'],
    glow: '#e0705c',
    haze: '#533762',
    ramp: ['#55406f', '#8f6e93', '#45355e', '#2d2547', '#1d1a33', '#121425'],
    ambient: '#5c4467',
    lightIntensity: 0.25,
  }],
  [0, {
    sky: ['#2a2a5e', '#6a3d6e', '#b44e63', '#ef6a4c'],
    glow: '#ffb347',
    haze: '#8a4f63',
    ramp: ['#7c4a63', '#d99a86', '#5d3a55', '#3c2a46', '#282038', '#1a1830'],
    ambient: '#b06a54',
    lightIntensity: 0.4,
  }],
  [6, {
    sky: ['#33549e', '#7d6394', '#cf8a6f', '#ffc078'],
    glow: '#ffd194',
    haze: '#b98a80',
    ramp: ['#8a6a80', '#ecc2a4', '#6d5570', '#4a3f58', '#333048', '#232640'],
    ambient: '#d29a70',
    lightIntensity: 0.62,
  }],
  [15, {
    sky: ['#3d7ac0', '#6b9cd4', '#a5c6e8', '#dbeafa'],
    glow: '#ffe9c4',
    haze: '#b9d0e6',
    ramp: ['#7d99bb', '#f4f8fc', '#52759b', '#2e5a50', '#48734a', '#2c5c86'],
    ambient: '#f0e8dc',
    lightIntensity: 0.9,
  }],
  [90, {
    sky: ['#2f6fd0', '#4f9be5', '#8cc3f0', '#cfe8fa'],
    glow: '#ffffff',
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
  return {
    sky: lerpTuple(a.sky, b.sky, t),
    glow: lerpHex(a.glow, b.glow, t),
    haze: lerpHex(a.haze, b.haze, t),
    ramp: lerpTuple(a.ramp, b.ramp, t),
    ambient: lerpHex(a.ambient, b.ambient, t),
    lightIntensity: a.lightIntensity + (b.lightIntensity - a.lightIntensity) * t,
  }
}
