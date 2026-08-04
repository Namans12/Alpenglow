// Pure ray-fan geometry shared by the SVG crepuscular rays (layers/GodRays.tsx)
// and their 3D counterpart, so both renderers draw the exact same set of
// shafts instead of two independently-tuned looks.

import { mulberry32 } from '../core/prng'

export interface GodrayShaft {
  /** Degrees from straight down — rays fan downward across the scene. */
  angle: number
  halfWidthDeg: number
  length: number
  opacity: number
}

export interface ClipVertex {
  x: number
  y: number
  u: number
  v: number
}

function intersectAtMaxY(a: ClipVertex, b: ClipVertex, maxY: number): ClipVertex {
  const t = (maxY - a.y) / (b.y - a.y)
  return { x: a.x + (b.x - a.x) * t, y: maxY, u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t }
}

/**
 * Sutherland–Hodgman clip of a convex polygon against the half-plane
 * `y <= maxY`, interpolating UVs along with position. Used to stop a godray
 * shaft's triangle at the shoreline: the lake lives on a separate raw-WebGL
 * canvas with no shared depth buffer (see webgl/SkyWaterCanvas.tsx), so real
 * terrain can occlude these shafts above the shoreline but nothing occludes
 * them over the water itself without this manual cut — same situation
 * RainbowArc.tsx is in for the same reason.
 */
export function clipPolygonBelowY(poly: ClipVertex[], maxY: number): ClipVertex[] {
  const out: ClipVertex[] = []
  const n = poly.length
  for (let i = 0; i < n; i++) {
    const curr = poly[i]
    const prev = poly[(i - 1 + n) % n]
    const currIn = curr.y <= maxY
    const prevIn = prev.y <= maxY
    if (currIn) {
      if (!prevIn) out.push(intersectAtMaxY(prev, curr, maxY))
      out.push(curr)
    } else if (prevIn) {
      out.push(intersectAtMaxY(prev, curr, maxY))
    }
  }
  return out
}

/**
 * Uneven angular spacing, and occasionally a close pair, the way real gaps
 * in a cloud deck do — a uniform fan reads as a stage-light rig, not weather.
 */
export function buildGodrayShafts(seed: number): GodrayShaft[] {
  const rng = mulberry32(seed)
  const out: GodrayShaft[] = []
  let angle = -100
  while (angle < 100) {
    const halfWidthDeg = 0.9 + rng() * 3.4
    out.push({
      angle,
      halfWidthDeg,
      length: 900 + rng() * 700,
      opacity: 0.3 + rng() * 0.7,
    })
    angle += rng() < 0.22 ? 1.5 + rng() * 1.5 : 9 + rng() * 16
  }
  return out
}
