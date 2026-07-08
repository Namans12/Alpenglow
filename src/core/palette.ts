export interface SkyPalette {
  top: string
  mid: string
  horizon: string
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
// the sun's actual position in every season. Symmetric dawn/dusk.
const KEYFRAMES: Array<[number, SkyPalette]> = [
  [-90, { top: '#02030a', mid: '#070d1f', horizon: '#0d1428', ambient: '#1b2440', lightIntensity: 0.05 }],
  [-18, { top: '#030712', mid: '#0f1b33', horizon: '#16223d', ambient: '#233052', lightIntensity: 0.08 }],
  [-9,  { top: '#0b1a3a', mid: '#1e3c72', horizon: '#614385', ambient: '#3b4a75', lightIntensity: 0.2 }],
  [-3,  { top: '#16305e', mid: '#7f5a83', horizon: '#f3904f', ambient: '#8a6a5a', lightIntensity: 0.4 }],
  [0,   { top: '#2a4d86', mid: '#c97b63', horizon: '#ffb347', ambient: '#c98d5f', lightIntensity: 0.55 }],
  [6,   { top: '#3f74b8', mid: '#f5b271', horizon: '#ffd194', ambient: '#e6b980', lightIntensity: 0.75 }],
  [15,  { top: '#4facfe', mid: '#7cc4f8', horizon: '#cfe9ff', ambient: '#f2ede8', lightIntensity: 0.95 }],
  [90,  { top: '#2f80ed', mid: '#56ccf2', horizon: '#b3e0ff', ambient: '#ffffff', lightIntensity: 1 }],
]

export function skyPalette(elevationDeg: number): SkyPalette {
  const e = clamp(elevationDeg, -90, 90)
  let i = 0
  while (i < KEYFRAMES.length - 2 && e > KEYFRAMES[i + 1][0]) i++
  const [e0, a] = KEYFRAMES[i]
  const [e1, b] = KEYFRAMES[i + 1]
  const t = clamp((e - e0) / (e1 - e0), 0, 1)
  return {
    top: lerpHex(a.top, b.top, t),
    mid: lerpHex(a.mid, b.mid, t),
    horizon: lerpHex(a.horizon, b.horizon, t),
    ambient: lerpHex(a.ambient, b.ambient, t),
    lightIntensity: a.lightIntensity + (b.lightIntensity - a.lightIntensity) * t,
  }
}
